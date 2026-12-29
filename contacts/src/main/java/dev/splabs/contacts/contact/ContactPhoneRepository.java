package dev.splabs.contacts.contact;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContactPhoneRepository extends JpaRepository<ContactPhone, Long> {
    Optional<ContactPhone> findByIdAndContactId(Long id, Long contactId);
}
