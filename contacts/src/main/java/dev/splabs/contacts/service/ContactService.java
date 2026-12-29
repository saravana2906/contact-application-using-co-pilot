package dev.splabs.contacts.service;

import dev.splabs.contacts.contact.Contact;
import dev.splabs.contacts.contact.ContactPhone;
import dev.splabs.contacts.contact.ContactPhoneRepository;
import dev.splabs.contacts.contact.ContactRepository;
import dev.splabs.contacts.dto.ContactDtos;
import dev.splabs.contacts.dto.UserDtos;
import dev.splabs.contacts.exception.ApiExceptions;
import dev.splabs.contacts.user.AppUser;
import dev.splabs.contacts.user.AppUserRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ContactService {
    private final AppUserRepository users;
    private final ContactRepository contacts;
    private final ContactPhoneRepository phones;

    public ContactService(AppUserRepository users, ContactRepository contacts, ContactPhoneRepository phones) {
        this.users = users;
        this.contacts = contacts;
        this.phones = phones;
    }

    @Transactional
    public void signup(Jwt jwt) {
        String email = claim(jwt, "email");
        if (users.existsByEmailIgnoreCase(email)) {
            throw new ApiExceptions.ConflictException("Email is already registered");
        }
        users.save(new AppUser(
                claim(jwt, "given_name"),
                claim(jwt, "family_name"),
                email,
                claimOrNull(jwt, "phone_number")));
    }

    @Transactional(readOnly = true)
    public UserDtos.MeResponse me(Jwt jwt) {
        AppUser user = findCurrentUser(jwt);
        return new UserDtos.MeResponse(
                user.getId(),
                claim(jwt, "given_name"),
                claim(jwt, "family_name"),
                roles(jwt),
                user.getEmail(),
                user.getPhoneNumber());
    }

    @Transactional(readOnly = true)
    public ContactDtos.AllContactsResponse getAllContacts(Jwt jwt) {
        AppUser user = findCurrentUser(jwt);
        List<ContactDtos.ContactDetailsResponse> contactResponses = contacts.findAllByUser(user)
                .stream()
                .map(this::toDetailsResponse)
                .toList();
        return new ContactDtos.AllContactsResponse(user.getId(), user.getEmail(), contactResponses);
    }

    @Transactional(readOnly = true)
    public ContactDtos.ContactDetailsResponse getContact(Jwt jwt, Long contactId) {
        AppUser user = findCurrentUser(jwt);
        Contact contact = ownedContact(contactId, user);
        return toDetailsResponse(contact);
    }

    @Transactional
    public ContactDtos.ContactResponse createContact(Jwt jwt, ContactDtos.CreateContactRequest request) {
        AppUser user = findCurrentUser(jwt);
        Contact contact = new Contact(request.contactName(), request.emailId(), user);
        for (ContactDtos.PhoneRequest phoneRequest : request.contactPhoneList()) {
            contact.addPhone(new ContactPhone(phoneRequest.phoneNumber(), phoneRequest.countryCode()));
        }
        return toResponse(contacts.save(contact));
    }

    @Transactional
    public ContactDtos.ContactResponse updateContact(Jwt jwt, Long contactId,
                                                     ContactDtos.UpdateContactRequest request) {
        AppUser user = findCurrentUser(jwt);
        Contact contact = ownedContact(contactId, user);
        contact.setName(request.contactName());
        contact.setEmail(request.emailId());
        return toResponse(contacts.save(contact));
    }

    @Transactional
    public ContactDtos.PhoneResponse createPhone(Jwt jwt, Long contactId,
                                                 ContactDtos.PhoneRequest request) {
        AppUser user = findCurrentUser(jwt);
        Contact contact = ownedContact(contactId, user);
        ContactPhone phone = new ContactPhone(request.phoneNumber(), request.countryCode());
        contact.addPhone(phone);
        phones.save(phone);
        return toPhoneResponse(phone);
    }

    @Transactional
    public ContactDtos.PhoneResponse updatePhone(Jwt jwt, Long contactId,
                                                 ContactDtos.UpdatePhoneRequest request) {
        AppUser user = findCurrentUser(jwt);
        ownedContact(contactId, user);
        ContactPhone phone = phones.findByIdAndContactId(request.contactPhoneId(), contactId)
                .orElseThrow(() -> new ApiExceptions.NotFoundException("Contact phone not found"));
        phone.setPhoneNumber(request.phoneNumber());
        phone.setCountryCode(request.countryCode());
        return toPhoneResponse(phones.save(phone));
    }

    @Transactional
    public void deleteContact(Jwt jwt, Long contactId) {
        AppUser user = findCurrentUser(jwt);
        Contact contact = ownedContact(contactId, user);
        contacts.delete(contact);
    }

    @Transactional
    public void deleteContactPhone(Jwt jwt, Long contactId, Long contactPhoneId) {
        AppUser user = findCurrentUser(jwt);
        Contact contact = ownedContact(contactId, user);
        ContactPhone phone = phones.findByIdAndContactId(contactPhoneId, contactId)
                .orElseThrow(() -> new ApiExceptions.NotFoundException("Contact phone not found"));

        if (contact.getPhones().size() == 1) {
            throw new ApiExceptions.BadRequestException(
                    "Can't delete the only phone number of the contact");
        }

        contact.removePhone(phone);
    }

    private AppUser findCurrentUser(Jwt jwt) {
        return users.findByEmailIgnoreCase(claim(jwt, "email"))
                .orElseThrow(() -> new ApiExceptions.NotFoundException("User is not signed up"));
    }

    private Contact ownedContact(Long contactId, AppUser user) {
        return contacts.findByIdAndUser(contactId, user)
                .orElseThrow(() -> new ApiExceptions.UnauthorizedException(
                        "Contact does not belong to the authenticated user"));
    }

    private ContactDtos.ContactResponse toResponse(Contact contact) {
        List<ContactDtos.PhoneResponse> phoneResponses = new ArrayList<>();
        for (ContactPhone phone : contact.getPhones()) {
            phoneResponses.add(toPhoneResponse(phone));
        }
        return new ContactDtos.ContactResponse(
                contact.getId(), contact.getName(), contact.getEmail(), phoneResponses);
    }

    private ContactDtos.PhoneResponse toPhoneResponse(ContactPhone phone) {
        return new ContactDtos.PhoneResponse(
                phone.getId(), phone.getPhoneNumber(), phone.getCountryCode(), phone.getContact().getId());
    }

    private ContactDtos.ContactDetailsResponse toDetailsResponse(Contact contact) {
        List<ContactDtos.ContactPhoneDetailsResponse> phoneResponses = contact.getPhones()
                .stream()
                .map(phone -> new ContactDtos.ContactPhoneDetailsResponse(
                        phone.getId(), phone.getPhoneNumber(), phone.getCountryCode()))
                .toList();
        return new ContactDtos.ContactDetailsResponse(
                contact.getName(), contact.getId(), contact.getEmail(), phoneResponses);
    }

    private String claim(Jwt jwt, String name) {
        String value = jwt.getClaimAsString(name);
        if (value == null || value.isBlank()) {
            throw new ApiExceptions.UnauthorizedException("Required token claim is missing: " + name);
        }
        return value;
    }

    private String claimOrNull(Jwt jwt, String name) {
        return jwt.getClaimAsString(name);
    }

    private List<String> roles(Jwt jwt) {
        Object root = jwt.getClaims().get("resource_access");
        if (root instanceof Map<?, ?> resourceAccess) {
            Object contactApp = resourceAccess.get("contact-app");
            if (contactApp instanceof Map<?, ?> client) {
                Object roleClaims = client.get("roles");
                if (roleClaims instanceof Collection<?> roles) {
                    return roles.stream().map(String::valueOf).toList();
                }
            }
        }
        return List.of();
    }
}
