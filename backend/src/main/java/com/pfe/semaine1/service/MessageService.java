package com.pfe.semaine1.service;

import com.pfe.semaine1.dto.MessageRequest;
import com.pfe.semaine1.dto.MessageResponse;
import com.pfe.semaine1.entity.Message;
import com.pfe.semaine1.entity.Trip;
import com.pfe.semaine1.entity.User;
import com.pfe.semaine1.repository.MessageRepository;
import com.pfe.semaine1.repository.TripRepository;
import com.pfe.semaine1.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

/**
 * MessageService — with real-time WebSocket broadcast
 * When a message is sent, it's broadcast to all trip participants via WebSocket.
 */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class MessageService {

    private final MessageRepository messageRepository;
    private final TripRepository    tripRepository;
    private final UserRepository    userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional
    public MessageResponse envoyerMessage(MessageRequest request, String email) {
        Trip trip = tripRepository.findById(request.getTripId())
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));

        User expediteur = userRepository.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));

        Message message = new Message();
        message.setContenu(request.getContenu());
        message.setTrip(trip);
        message.setExpediteur(expediteur);
        message.setDateEnvoi(LocalDateTime.now());
        message.setPieceJointe(request.getPieceJointe());

        MessageResponse response = toResponse(messageRepository.save(message));

        // 🔴 REAL-TIME: Broadcast message to all trip participants
        messagingTemplate.convertAndSend("/topic/trip/" + trip.getId() + "/messages", response);

        return response;
    }

    public List<MessageResponse> getMessagesByTrip(Long tripId) {
        Trip trip = tripRepository.findById(tripId)
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));

        return messageRepository.findByTripOrderByDateEnvoiAsc(trip)
            .stream()
            .map(this::toResponse)
            .collect(Collectors.toList());
    }

    private MessageResponse toResponse(Message message) {
        MessageResponse response = new MessageResponse();
        response.setId(message.getId());
        response.setContenu(message.getContenu());
        String fullName = message.getExpediteur().getPrenom()
                        + " " + message.getExpediteur().getNom();
        response.setExpediteurNom(fullName.trim());
        response.setExpediteurEmail(message.getExpediteur().getEmail());
        response.setDateEnvoi(message.getDateEnvoi());
        response.setPieceJointe(message.getPieceJointe());
        return response;
    }
}
