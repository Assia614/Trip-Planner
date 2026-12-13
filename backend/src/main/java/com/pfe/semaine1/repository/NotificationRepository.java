package com.pfe.semaine1.repository;

import com.pfe.semaine1.entity.Notification;
import com.pfe.semaine1.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByRecipientOrderByCreatedAtDesc(User recipient);
    List<Notification> findByRecipientAndLuFalseOrderByCreatedAtDesc(User recipient);
    long countByRecipientAndLuFalse(User recipient);
}
