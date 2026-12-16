package com.fraudgpt.backend.user;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
public class UserController {

    @GetMapping("/me")
    public Object getCurrentUser(Authentication authentication) {

        return java.util.Map.of(
            "email", authentication.getName(),
            "authenticated", authentication.isAuthenticated()
        );
    }
}