package dev.splabs.contacts.controller;

import dev.splabs.contacts.dto.UserDtos;
import dev.splabs.contacts.service.ContactService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class UserController {
    private final ContactService service;

    public UserController(ContactService service) {
        this.service = service;
    }

    @PostMapping("/signup")
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ResponseEntity<Void> signup(@AuthenticationPrincipal Jwt jwt) {
        service.signup(jwt);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @GetMapping("/me")
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public UserDtos.MeResponse me(@AuthenticationPrincipal Jwt jwt) {
        return service.me(jwt);
    }
}
