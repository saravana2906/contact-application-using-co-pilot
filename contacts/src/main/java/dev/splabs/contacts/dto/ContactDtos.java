package dev.splabs.contacts.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

public final class ContactDtos {
    private ContactDtos() {
    }

    public record CreateContactRequest(
            @NotBlank String contactName,
            @NotBlank @Email String emailId,
            @NotEmpty @Valid List<PhoneRequest> contactPhoneList) {
    }

    public record UpdateContactRequest(
            @NotBlank String contactName,
            @NotBlank @Email String emailId) {
    }

    public record PhoneRequest(
            @NotBlank @Size(max = 10) String phoneNumber,
            @NotBlank @Size(max = 3) String countryCode) {
    }

    public record UpdatePhoneRequest(
            Long contactPhoneId,
            @NotBlank @Size(max = 10) String phoneNumber,
            @NotBlank @Size(max = 3) String countryCode) {
    }

    public record PhoneResponse(Long contactPhoneId, String phoneNumber, String countryCode, Long contactId) {
    }

    public record ContactResponse(Long contactId, String contactName, String contactEmail,
                                  List<PhoneResponse> contactPhoneList) {
    }

    public record AllContactsResponse(
            @JsonProperty("userId") Long userId,
            @JsonProperty("emailId") String emailId,
            @JsonProperty("contacts") List<ContactDetailsResponse> contacts) {
    }

    public record ContactDetailsResponse(
            @JsonProperty("contactname") String contactName,
            @JsonProperty("contactId") Long contactId,
            @JsonProperty("emailId") String emailId,
            @JsonProperty("contactPhones") List<ContactPhoneDetailsResponse> contactPhones) {
    }

    public record ContactPhoneDetailsResponse(
            @JsonProperty("contactPhoneId") Long contactPhoneId,
            @JsonProperty("phoneNumber") String phoneNumber,
            @JsonProperty("countryCode") String countryCode) {
    }
}
