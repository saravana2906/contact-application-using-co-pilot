package dev.splabs.contacts.contact;

import dev.splabs.contacts.user.AppUser;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContactRepository extends JpaRepository<Contact, Long> {
    Optional<Contact> findByIdAndUser(Long id, AppUser user);
    List<Contact> findAllByUser(AppUser user);
}
