package com.pfe.semaine1.service;

import com.pfe.semaine1.dto.*;
import com.pfe.semaine1.entity.*;
import com.pfe.semaine1.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class ParticipantService {

    private final ParticipantRepository participantRepository;
    private final TripRepository        tripRepository;
    private final UserRepository        userRepository;
    private final WebSocketEventService webSocket;          // ✅ real-time broadcasts

    // ─── Inviter un participant ───────────────────────────────────────
    @Transactional
    public ParticipantResponse inviteParticipant(Long tripId,
                                                 InviteRequest req,
                                                 String emailOrganisateur) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));

        if (!trip.getOrganisateur().getEmail().equals(emailOrganisateur))
            throw new RuntimeException("Seul l'organisateur peut inviter des participants");

        User utilisateur = userRepository.findByEmail(req.getEmail())
                .orElseThrow(() -> new RuntimeException("Aucun compte trouvé avec cet email"));

        if (utilisateur.getEmail().equals(emailOrganisateur))
            throw new RuntimeException("Vous ne pouvez pas vous inviter vous-même");

        // FIX: utilise existsByTripAndUser (champ 'user' dans l'entité)
        if (participantRepository.existsByTripAndUser(trip, utilisateur))
            throw new RuntimeException("Cet utilisateur est déjà invité dans ce voyage");

        Participant participant = Participant.builder()
                .trip(trip)
                .user(utilisateur)          // FIX: 'user' au lieu de 'utilisateur'
                .statut(Participant.Statut.PENDING)
                .build();

        ParticipantResponse resp = toResponse(participantRepository.save(participant));

        // ✅ REAL-TIME #1 : prévenir l'invité sur son canal personnel → popup live
        Map<String, Object> inviteEvent = new HashMap<>();
        inviteEvent.put("type", "INVITED");
        inviteEvent.put("tripId", trip.getId());
        inviteEvent.put("titre", trip.getTitre());
        inviteEvent.put("destination", trip.getDestination());
        inviteEvent.put("organisateurNom", trip.getOrganisateur().getNom());
        webSocket.broadcastUserEvent(utilisateur.getEmail(), inviteEvent);

        // ✅ REAL-TIME #2 : prévenir la room → la liste d'équipe de l'organisateur s'actualise
        Map<String, Object> partEvent = new HashMap<>();
        partEvent.put("type", "PARTICIPANT");
        partEvent.put("data", resp);
        webSocket.broadcastTripUpdate(trip.getId(), partEvent);

        return resp;
    }

    // ─── Liste des participants d'un voyage ───────────────────────────
    public List<ParticipantResponse> getParticipants(Long tripId, String email) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));
        return participantRepository.findByTrip(trip)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    // ─── Accepter une invitation ──────────────────────────────────────
    @Transactional
    public ParticipantResponse acceptInvitation(Long tripId, String email) {
        return respond(tripId, email, Participant.Statut.ACCEPTED);
    }

    // ─── Refuser une invitation ───────────────────────────────────────
    @Transactional
    public ParticipantResponse refuseInvitation(Long tripId, String email) {
        return respond(tripId, email, Participant.Statut.REFUSED);
    }

    private ParticipantResponse respond(Long tripId, String email, Participant.Statut statut) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));

        Participant participant = participantRepository.findByTripAndUser(trip, user)
                .orElseThrow(() -> new RuntimeException("Invitation non trouvée"));

        participant.setStatut(statut);
        ParticipantResponse resp = toResponse(participantRepository.save(participant));

        // ✅ REAL-TIME : prévenir la room → l'organisateur voit le statut changer live
        Map<String, Object> statusEvent = new HashMap<>();
        statusEvent.put("type", "PARTICIPANT_STATUS");
        statusEvent.put("data", resp);
        webSocket.broadcastTripUpdate(trip.getId(), statusEvent);

        // ✅ REAL-TIME : prévenir l'organisateur sur son canal → dashboard à jour
        Map<String, Object> userEvent = new HashMap<>();
        userEvent.put("type", "INVITE_RESPONSE");
        userEvent.put("tripId", trip.getId());
        userEvent.put("statut", statut.name());
        webSocket.broadcastUserEvent(trip.getOrganisateur().getEmail(), userEvent);

        return resp;
    }

    // ─── Convertisseur ────────────────────────────────────────────────
    private ParticipantResponse toResponse(Participant p) {
        return ParticipantResponse.builder()
                .id(p.getId())
                .nom(p.getUser().getNom())          // FIX: getUser() au lieu de getUtilisateur()
                .prenom(p.getUser().getPrenom())
                .email(p.getUser().getEmail())
                .statut(p.getStatut().name())
                .build();
    }
}
