package com.pfe.semaine1.service;

import com.pfe.semaine1.dto.NotificationResponse;
import com.pfe.semaine1.entity.Notification;
import com.pfe.semaine1.entity.User;
import com.pfe.semaine1.repository.NotificationRepository;
import com.pfe.semaine1.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notifRepo;
    private final UserRepository userRepo;

    private User getCurrentUser() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return userRepo.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));
    }

    @Transactional
    public void notify(Long recipientId, String type, String title, String message, Long tripId) {
        User recipient = userRepo.findById(recipientId)
            .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));
        Notification notif = Notification.builder()
            .recipient(recipient)
            .type(type)
            .titre(title)
            .message(message)
            .tripId(tripId)
            .lu(false)
            .build();
        notifRepo.save(notif);
    }

    @Transactional
    public void notifyMultiple(List<Long> recipientIds, String type, String title, String message, Long tripId) {
        for (Long id : recipientIds) {
            try { notify(id, type, title, message, tripId); } catch (Exception ignored) {}
        }
    }

    public List<NotificationResponse> getMyNotifications() {
        User user = getCurrentUser();
        return notifRepo.findByRecipientOrderByCreatedAtDesc(user)
            .stream().map(this::toResponse).collect(Collectors.toList());
    }

    public long countUnread() {
        User user = getCurrentUser();
        return notifRepo.countByRecipientAndLuFalse(user);
    }

    @Transactional
    public void markRead(Long notifId) {
        notifRepo.findById(notifId).ifPresent(n -> {
            n.setLu(true);
            notifRepo.save(n);
        });
    }

    @Transactional
    public void markAllRead() {
        User user = getCurrentUser();
        notifRepo.findByRecipientAndLuFalseOrderByCreatedAtDesc(user).forEach(n -> {
            n.setLu(true);
            notifRepo.save(n);
        });
    }

    private NotificationResponse toResponse(Notification n) {
        NotificationResponse r = new NotificationResponse();
        r.setId(n.getId());
        r.setType(n.getType());
        r.setTitle(n.getTitre());
        r.setMessage(n.getMessage());
        r.setLu(n.getLu());
        r.setTripId(n.getTripId());
        r.setCreatedAt(n.getCreatedAt());
        return r;
    }
}
