package com.fraudgpt.backend.ai;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.time.Instant;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

@Service
public class OllamaService {

        private static final Logger log =
        LoggerFactory.getLogger(OllamaService.class);

    private final RestClient restClient;
    private final String defaultModel;
    private final String systemPrompt;
    private final ObjectMapper objectMapper;

    public OllamaService(
            @Value("${fraudgpt.ollama.url}") String ollamaUrl,
            @Value("${fraudgpt.ollama.model}") String defaultModel,
            @Value("${fraudgpt.ai.system-prompt}") Resource promptResource,
            ObjectMapper objectMapper)
            throws IOException {

        this.restClient = RestClient.builder()
                .baseUrl(ollamaUrl)
                .build();

        this.defaultModel = defaultModel;
        this.objectMapper = objectMapper;

        try (var inputStream = promptResource.getInputStream()) {
            this.systemPrompt = new String(
                    inputStream.readAllBytes(),
                    StandardCharsets.UTF_8
            );
        }
    }

    // Standard non-streaming response
    public String generateResponse(String message) {

        return generateResponse(List.of(
                Map.of(
                        "role", "user",
                        "content", message
                )
        ));
    }

    public String generateResponse(List<Map<String, String>> history) {

        List<Map<String, String>> messages = new ArrayList<>();

        messages.add(Map.of(
                "role", "system",
                "content", systemPrompt
        ));

        messages.addAll(history);

        Map<String, Object> request = Map.of(
                "model", defaultModel,
                "messages", messages,
                "think", false,
                "stream", false
        );

        Map<?, ?> response = restClient.post()
                .uri("/api/chat")
                .body(request)
                .retrieve()
                .body(Map.class);

        if (response == null ||
                !(response.get("message") instanceof Map<?, ?> result)) {

            throw new IllegalStateException(
                    "Ollama returned an invalid response"
            );
        }

        Object content = result.get("content");

        if (content == null) {
            throw new IllegalStateException(
                    "Ollama returned empty message content"
            );
        }

        return content.toString();
    }

 // Streaming response from Ollama
public void streamResponse(
        List<Map<String, String>> history,
        Consumer<String> onToken) {

    long requestStart = System.nanoTime();

    List<Map<String, String>> messages = new ArrayList<>();

    messages.add(Map.of(
            "role", "system",
            "content", systemPrompt
    ));

    messages.addAll(history);

    Map<String, Object> request = Map.of(
            "model", defaultModel,
            "messages", messages,
            "think", false,
            "stream", true
    );

    log.info("[TIMING] Sending request to Ollama at {}", Instant.now());

    restClient.post()
            .uri("/api/chat")
            .body(request)
            .exchange((httpRequest, response) -> {

                if (!response.getStatusCode().is2xxSuccessful()) {
                    throw new IllegalStateException(
                            "Ollama returned HTTP " + response.getStatusCode()
                    );
                }

                boolean firstLineReceived = false;
                boolean firstContentReceived = false;

                try (BufferedReader reader = new BufferedReader(
                        new InputStreamReader(
                                response.getBody(),
                                StandardCharsets.UTF_8
                        ))) {

                    String line;

                    while ((line = reader.readLine()) != null) {

                        if (line.isBlank()) {
                            continue;
                        }

                        if (!firstLineReceived) {
                            firstLineReceived = true;

                            log.info("[TIMING] Raw Ollama line received: {}", line);

                            long elapsed = (System.nanoTime() - requestStart)
                                    / 1_000_000;

                            log.info(
                                    "[TIMING] First Ollama response line received: {} | Elapsed: {} ms",
                                    Instant.now(),
                                    elapsed
                            );
                        }

                        JsonNode json = objectMapper.readTree(line);

                        if (json.has("error")) {
                            throw new IllegalStateException(
                                    json.get("error").stringValue()
                            );
                        }

                        JsonNode content = json.path("message")
                                .path("content");

                        if (!content.isMissingNode() &&
                                !content.isNull()) {

                            String token = content.stringValue();

                            if (!token.isEmpty()) {

                                if (!firstContentReceived) {
                                    firstContentReceived = true;

                                    long elapsed = (System.nanoTime()
                                            - requestStart) / 1_000_000;

                                    log.info(
                                            "[TIMING] First visible content token received: {} | Elapsed: {} ms",
                                            Instant.now(),
                                            elapsed
                                    );
                                }

                                onToken.accept(token);
                            }
                        }
                    }
                }

                long totalElapsed = (System.nanoTime() - requestStart)
                        / 1_000_000;

                log.info(
                        "[TIMING] Ollama stream completed at {} | Total: {} ms",
                        Instant.now(),
                        totalElapsed
                );

                return null;
            });
}
    }