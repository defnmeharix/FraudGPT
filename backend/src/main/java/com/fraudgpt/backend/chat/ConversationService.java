package com.fraudgpt.backend.chat;

import com.fraudgpt.backend.ai.OllamaService;
import com.fraudgpt.backend.user.User;
import com.fraudgpt.backend.user.UserRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

@Service
public class ConversationService {

        private static final Logger log =
        LoggerFactory.getLogger(ConversationService.class);

    private final ConversationRepository conversationRepository;
    private final UserRepository userRepository;
    private final MessageRepository messageRepository;
    private final OllamaService ollamaService;

    public ConversationService(
            ConversationRepository conversationRepository,
            UserRepository userRepository,
            MessageRepository messageRepository,
            OllamaService ollamaService) {

        this.conversationRepository = conversationRepository;
        this.userRepository = userRepository;
        this.messageRepository = messageRepository;
        this.ollamaService = ollamaService;
    }

    // Create a new conversation
    @Transactional
    public Conversation createConversation(String email) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        Conversation conversation = new Conversation();
        conversation.setTitle("New Chat");
        conversation.setUser(user);

        return conversationRepository.save(conversation);
    }

    // Retrieve user's conversations
    @Transactional(readOnly = true)
    public List<ConversationResponse> getUserConversations(String email) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        return conversationRepository
                .findAllByUserIdOrderByUpdatedAtDesc(user.getId())
                .stream()
                .map(ConversationResponse::from)
                .toList();
    }

    // Existing non-streaming message method
    @Transactional
    public List<MessageResponse> sendMessage(
            Long conversationId,
            String email,
            String content) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        Conversation conversation = conversationRepository
                .findByIdAndUserId(conversationId, user.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Conversation not found"));

        Message userMessage = new Message();
        userMessage.setConversation(conversation);
        userMessage.setRole(Message.Role.USER);
        userMessage.setContent(content);

        messageRepository.save(userMessage);
        updateTitleFromFirstMessage(conversation, content);

        List<Message> previousMessages =
                messageRepository
                        .findAllByConversationIdOrderByCreatedAtAsc(conversationId);

        List<Map<String, String>> history = new ArrayList<>();

        for (Message message : previousMessages) {

            String role = message.getRole() == Message.Role.ASSISTANT
                    ? "assistant"
                    : "user";

            history.add(Map.of(
                    "role", role,
                    "content", message.getContent()
            ));
        }

        String aiContent = ollamaService.generateResponse(history);

        Message aiMessage = new Message();
        aiMessage.setConversation(conversation);
        aiMessage.setRole(Message.Role.ASSISTANT);
        aiMessage.setContent(aiContent);

        messageRepository.save(aiMessage);

        conversation.touch();

        return List.of(
                MessageResponse.from(userMessage),
                MessageResponse.from(aiMessage)
        );
    }

    // New streaming message method
    public SseEmitter streamMessage(
            Long conversationId,
            String email,
            String content) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        Conversation conversation = conversationRepository
                .findByIdAndUserId(conversationId, user.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Conversation not found"));

        // Save the user's message
        Message userMessage = new Message();
        userMessage.setConversation(conversation);
        userMessage.setRole(Message.Role.USER);
        userMessage.setContent(content);

        messageRepository.save(userMessage);
        updateTitleFromFirstMessage(conversation, content);

        // Load conversation history
        List<Message> previousMessages =
                messageRepository
                        .findAllByConversationIdOrderByCreatedAtAsc(conversationId);

        List<Map<String, String>> history = new ArrayList<>();

        for (Message message : previousMessages) {

            String role;

            if (message.getRole() == Message.Role.ASSISTANT) {
                role = "assistant";
            } else if (message.getRole() == Message.Role.SYSTEM) {
                role = "system";
            } else {
                role = "user";
            }

            history.add(Map.of(
                    "role", role,
                    "content", message.getContent()
            ));
        }

        Long userId = user.getId();

        SseEmitter emitter = new SseEmitter(300000L);

        // Generate the response asynchronously
        CompletableFuture.runAsync(() -> {

            StringBuilder completeResponse = new StringBuilder();

            try {

                ollamaService.streamResponse(history, token -> {

                    completeResponse.append(token);

                    try {
                        if (completeResponse.length() == token.length()) {

    log.info(
            "[TIMING] Sending first SSE token to frontend: {}",
            java.time.Instant.now()
    );
}

emitter.send(
        SseEmitter.event()
                .name("token")
                .data(token)
);

if (completeResponse.length() == token.length()) {

    log.info(
            "[TIMING] First SSE token sent successfully: {}",
            java.time.Instant.now()
    );
}
                    } catch (IOException exception) {
                        throw new RuntimeException(exception);
                    }
                });

                // Save the completed AI response
                Conversation updatedConversation =
                        conversationRepository
                                .findByIdAndUserId(conversationId, userId)
                                .orElseThrow(() ->
                                        new IllegalArgumentException(
                                                "Conversation not found"));

                Message aiMessage = new Message();
                aiMessage.setConversation(updatedConversation);
                aiMessage.setRole(Message.Role.ASSISTANT);
                aiMessage.setContent(completeResponse.toString());

                messageRepository.save(aiMessage);

                updatedConversation.touch();
                conversationRepository.save(updatedConversation);

                // Notify frontend that generation is complete
                emitter.send(
                        SseEmitter.event()
                                .name("done")
                                .data(MessageResponse.from(aiMessage))
                );

                emitter.complete();

            } catch (Exception exception) {

                try {
                    emitter.send(
                            SseEmitter.event()
                                    .name("error")
                                    .data("AI generation failed: "
                                            + exception.getMessage())
                    );
                } catch (IOException ignored) {
                    // Client may already have disconnected
                }

                emitter.completeWithError(exception);
            }

        });

        return emitter;
    }

    // Retrieve conversation messages
    @Transactional(readOnly = true)
    public List<MessageResponse> getConversationMessages(
            Long conversationId,
            String email) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        conversationRepository
                .findByIdAndUserId(conversationId, user.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Conversation not found"));

        return messageRepository
                .findAllByConversationIdOrderByCreatedAtAsc(conversationId)
                .stream()
                .map(MessageResponse::from)
                .toList();
    }

    /**
     * Give a conversation a title based on its first user message.
     * Existing titles are preserved so later messages do not keep renaming the chat.
     */
    private void updateTitleFromFirstMessage(
            Conversation conversation,
            String firstMessage) {

        String currentTitle = conversation.getTitle();

        if (currentTitle != null
                && !currentTitle.isBlank()
                && !currentTitle.equalsIgnoreCase("New Chat")) {
            return;
        }

        String title = firstMessage == null
                ? ""
                : firstMessage.replaceAll("\\s+", " ").trim();

        if (title.isEmpty()) {
            return;
        }

        final int maxLength = 60;
        if (title.length() > maxLength) {
            title = title.substring(0, maxLength - 3).trim() + "...";
        }

        conversation.setTitle(title);
        conversation.touch();
        conversationRepository.save(conversation);

        log.info("Set conversation {} title to '{}'",
                conversation.getId(), title);
    }
}