package com.fraudgpt.backend;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.context.request.async.AsyncRequestTimeoutException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;

class GlobalExceptionHandlerTests {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void mapsAuthAndDomainIllegalArgumentsToProperStatuses() {
        assertEquals(
                HttpStatus.UNAUTHORIZED,
                handler.handleIllegalArgument(
                        new IllegalArgumentException("Invalid email or password")).getStatusCode());
        assertEquals(
                HttpStatus.CONFLICT,
                handler.handleIllegalArgument(
                        new IllegalArgumentException("An account with this email already exists")).getStatusCode());
        assertEquals(
                HttpStatus.NOT_FOUND,
                handler.handleIllegalArgument(
                        new IllegalArgumentException("Conversation not found")).getStatusCode());
        assertEquals(
                HttpStatus.BAD_REQUEST,
                handler.handleIllegalArgument(
                        new IllegalArgumentException("projectId is required")).getStatusCode());
    }

    @Test
    void preservesResponseStatusExceptionStatusAndReason() {
        ResponseEntity<Map<String, String>> response = handler.handleResponseStatus(
                new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many attempts"));

        assertEquals(HttpStatus.TOO_MANY_REQUESTS, response.getStatusCode());
        assertEquals("Too many attempts", response.getBody().get("message"));
    }

    @Test
    void hidesInternalDetailsOnUnexpectedAndIntegrityErrors() {
        ResponseEntity<Map<String, String>> conflict = handler.handleDataIntegrity(
                new DataIntegrityViolationException("duplicate key violates users_email_key"));
        assertEquals(HttpStatus.CONFLICT, conflict.getStatusCode());
        assertFalse(conflict.getBody().get("message").contains("users_email_key"));

        ResponseEntity<Map<String, String>> unexpected = handler.handleUnexpected(
                new RuntimeException("secret SQL connection failure"),
                new MockHttpServletResponse());
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, unexpected.getStatusCode());
        assertFalse(unexpected.getBody().get("message").contains("secret"));
    }

    @Test
    void skipsJsonBodyForSseAndCommittedResponsesOnTimeoutOrError() {
        MockHttpServletResponse sseResponse = new MockHttpServletResponse();
        sseResponse.setContentType(MediaType.TEXT_EVENT_STREAM_VALUE);
        assertNull(handler.handleAsyncTimeout(new AsyncRequestTimeoutException(), sseResponse));
        assertNull(handler.handleUnexpected(new RuntimeException("boom"), sseResponse));

        MockHttpServletResponse committed = new MockHttpServletResponse();
        committed.setCommitted(true);
        assertNull(handler.handleAsyncTimeout(new AsyncRequestTimeoutException(), committed));

        MockHttpServletResponse jsonResponse = new MockHttpServletResponse();
        jsonResponse.setContentType(MediaType.APPLICATION_JSON_VALUE);
        ResponseEntity<Map<String, String>> timeout =
                handler.handleAsyncTimeout(new AsyncRequestTimeoutException(), jsonResponse);
        assertEquals(HttpStatus.REQUEST_TIMEOUT, timeout.getStatusCode());
    }
}
