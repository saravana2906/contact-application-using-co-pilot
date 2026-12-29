package dev.splabs.contacts.controller;

import dev.splabs.contacts.dto.ContactDtos;
import dev.splabs.contacts.service.ContactService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ContactController {
    private final ContactService service;

    public ContactController(ContactService service) {
        this.service = service;
    }

    @GetMapping("/contacts")
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ContactDtos.AllContactsResponse getAllContacts(@AuthenticationPrincipal Jwt jwt) {
        return service.getAllContacts(jwt);
    }

    @GetMapping("/contacts/{contactId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ContactDtos.ContactDetailsResponse getContact(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Long contactId) {
        return service.getContact(jwt, contactId);
    }

    @PostMapping("/contacts")
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ResponseEntity<ContactDtos.ContactResponse> createContact(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ContactDtos.CreateContactRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createContact(jwt, request));
    }

    @PutMapping("/contacts/{contactId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ResponseEntity<ContactDtos.ContactResponse> updateContact(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Long contactId,
            @Valid @RequestBody ContactDtos.UpdateContactRequest request) {
        return ResponseEntity.ok(service.updateContact(jwt, contactId, request));
    }

    @PostMapping({"/contact/{contactId}/contactphones", "/contacts/{contactId}/contactphones"})
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ResponseEntity<ContactDtos.PhoneResponse> createPhone(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Long contactId,
            @Valid @RequestBody ContactDtos.PhoneRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createPhone(jwt, contactId, request));
    }

    @PutMapping({"/contact/{contactId}/contactphones", "/contacts/{contactId}/contactphones"})
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ResponseEntity<ContactDtos.PhoneResponse> updatePhone(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Long contactId,
            @Valid @RequestBody ContactDtos.UpdatePhoneRequest request) {
        return ResponseEntity.ok(service.updatePhone(jwt, contactId, request));
    }

    @DeleteMapping("/contacts/{contactId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ResponseEntity<Void> deleteContact(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Long contactId) {
        service.deleteContact(jwt, contactId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping({
            "/contact/{contactId}/contact-phones/{contactPhoneId}",
            "/contacts/{contactId}/contact-phones/{contactPhoneId}"
    })
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ResponseEntity<Void> deleteContactPhone(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Long contactId,
            @PathVariable Long contactPhoneId) {
        service.deleteContactPhone(jwt, contactId, contactPhoneId);
        return ResponseEntity.noContent().build();
    }
}
