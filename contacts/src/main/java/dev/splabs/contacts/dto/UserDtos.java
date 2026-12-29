package dev.splabs.contacts.dto;

import java.util.List;

public final class UserDtos {
    private UserDtos() {
    }

    public record MeResponse(Long userId, String firstName, String lastName,
                             List<String> roles, String emailId, String phoneNumber) {
    }
}
