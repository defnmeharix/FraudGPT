package com.fraudgpt.backend.chat;

import com.fraudgpt.backend.ai.OllamaService;
import com.fraudgpt.backend.user.AuthRateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicBoolean;

@RestController
@RequestMapping("/api/guest")
public class GuestChatController {

    private static final Logger log = LoggerFactory.getLogger(GuestChatController.class);
    private static final int MAX_TOTAL_CHARS = 32_000;

    private final OllamaService ollamaService;
    private final AuthRateLimiter rateLimiter;

    public GuestChatController(OllamaService ollamaService, AuthRateLimiter rateLimiter) {
        this.ollamaService = ollamaService;
        this.rateLimiter = rateLimiter;
    }

    @GetMapping("/models")
    public ResponseEntity<Map<String, Object>> listModels() {
        List<String> models = ollamaService.listModels();
        return ResponseEntity.ok(Map.of(
                "models", models,
                "defaultModel", ollamaService.getDefaultModel(),
                "available", !models.isEmpty()));
    }

    @PostMapping(value = "/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamGuestChat(
            @Valid @RequestBody GuestChatRequest request,
            HttpServletRequest httpRequest) {

        rateLimiter.checkGuest(httpRequest.getRemoteAddr());

        List<Map<String, String>> history = new ArrayList<>();
        int totalChars = 0;
        for (GuestMessage message : request.messages()) {
            String role = message.role() == null ? "" : message.role().trim().toLowerCase();
            if (!"user".equals(role) && !"assistant".equals(role)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Guest messages may only use user or assistant roles");
            }
            totalChars += message.content().length();
            if (totalChars > MAX_TOTAL_CHARS) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Guest conversation is too long. Start a new chat.");
            }
            history.add(Map.of("role", role, "content", message.content()));
        }

        if (!"user".equals(history.get(history.size() - 1).get("role"))) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "The last message must be from the user");
        }

        String model = ollamaService.getDefaultModel();
        if (request.modelName() != null && !request.modelName().isBlank()) {
            if (!ollamaService.isModelAvailable(request.modelName())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Selected model is unavailable");
            }
            model = request.modelName();
        }

        final String selectedModel = model;
        SseEmitter emitter = new SseEmitter(300_000L);
        Object emitterLock = new Object();
        AtomicBoolean emitterClosed = new AtomicBoolean(false);

        emitter.onCompletion(() -> emitterClosed.set(true));
        emitter.onError(error -> emitterClosed.set(true));
        emitter.onTimeout(() -> {
            log.warn("Guest SSE stream timed out for model {}", selectedModel);
            synchronized (emitterLock) {
                if (emitterClosed.compareAndSet(false, true)) {
                    try {
                        emitter.send(SseEmitter.event()
                                .name("error")
                                .data("Response timed out. Try a faster model like qwen3.5:4b."));
                    } catch (Exception ignored) {
                        // Response already closed
                    }
                    try {
                        emitter.complete();
                    } catch (Exception ignored) {
                        // Already completed
                    }
                }
            }
        });

        CompletableFuture.runAsync(() -> {
            try {
                ollamaService.streamResponse(history, selectedModel, token -> {
                    synchronized (emitterLock) {
                        if (emitterClosed.get()) {
                            throw new IllegalStateException("Guest SSE stream closed");
                        }
                        try {
                            emitter.send(SseEmitter.event().name("token").data(token));
                        } catch (IOException | IllegalStateException exception) {
                            emitterClosed.set(true);
                            throw new RuntimeException(exception);
                        }
                    }
                });
                synchronized (emitterLock) {
                    if (emitterClosed.compareAndSet(false, true)) {
                        emitter.send(SseEmitter.event().name("done").data("{}"));
                        emitter.complete();
                    }
                }
            } catch (Exception exception) {
                log.warn("Guest streaming ended: {}", exception.getMessage());
                synchronized (emitterLock) {
                    if (emitterClosed.compareAndSet(false, true)) {
                        try {
                            emitter.send(SseEmitter.event()
                                    .name("error")
                                    .data("AI generation stopped or failed. Please try again."));
                        } catch (Exception ignored) {
                            // Client disconnected or stopped the response
                        }
                        try {
                            emitter.complete();
                        } catch (Exception ignored) {
                            // Already completed
                        }
                    }
                }
            }
        });

        return emitter;
    }

    public record GuestMessage(
            @NotBlank(message = "Message role is required")
            String role,
            @NotBlank(message = "Message cannot be empty")
            @Size(max = 4000, message = "Guest message must be at most 4000 characters")
            String content
    ) {}

    public record GuestChatRequest(
            @NotEmpty(message = "At least one message is required")
            @Size(max = 20, message = "Guest session supports up to 20 messages in context")
            List<@Valid GuestMessage> messages,
            @Size(max = 150)
            String modelName
    ) {}
}
