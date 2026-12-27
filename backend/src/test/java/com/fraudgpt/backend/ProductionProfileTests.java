package com.fraudgpt.backend;

import com.fraudgpt.backend.agent.AgentToolRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(properties = {
        "DATABASE_URL=jdbc:postgresql://localhost:5432/fraudgpt",
        "DB_USERNAME=fraudgpt_app",
        "FRAUDGPT_CORS_ALLOWED_ORIGINS=https://fraudgpt.example.com"
})
@ActiveProfiles("prod")
class ProductionProfileTests {

    @Autowired
    private AgentToolRegistry agentToolRegistry;

    @Test
    void productionProfileDisablesLocalAgentTools() {
        assertTrue(agentToolRegistry.definitions().isEmpty());
    }
}
