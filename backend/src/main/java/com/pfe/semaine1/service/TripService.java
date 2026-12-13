package com.pfe.semaine1.service;

import com.pfe.semaine1.dto.*;
import com.pfe.semaine1.entity.*;
import com.pfe.semaine1.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TripService {

    private final TripRepository        tripRepository;
    private final ActivityRepository    activityRepository;
    private final UserRepository        userRepository;
    private final ParticipantRepository participantRepository;
    private final NotificationService   notificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final WebSocketEventService webSocket;          // ✅ user-channel broadcasts

    private User getUser(String email) {
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));
    }

    // ── Create ───────────────────────────────────────────────────────────────
    @Transactional
    public TripResponse createTrip(TripRequest req, String email) {
        User user = getUser(email);

        List<String> validDests = req.getDestinations() != null
            ? req.getDestinations().stream()
                .filter(d -> d != null && !d.isBlank())
                .distinct().collect(Collectors.toList())
            : Collections.emptyList();

        String primaryDest = validDests.isEmpty() ? req.getDestination() : validDests.get(0);
        String destJson = null;

        if (validDests.size() > 1) {
            List<String> all = validDests.size() > 3 ? validDests.subList(0, 3) : validDests;
            destJson = all.stream()
                .map(d -> "\"" + d.replace("\"", "\\\"") + "\"")
                .collect(Collectors.joining(",", "[", "]"));
        }

        Trip trip = Trip.builder()
            .titre(req.getTitre())
            .destination(primaryDest)
            .destinationsJson(destJson)
            .dateDebut(req.getDateDebut())
            .dateFin(req.getDateFin())
            .description(req.getDescription())
            .budgetEstime(req.getBudgetEstime())
            .organisateur(user)
            .statut("PLANNING")
            .build();

        return toTripResponse(tripRepository.save(trip));
    }

    // ── Update ───────────────────────────────────────────────────────────────
    @Transactional
    public TripResponse updateTrip(Long id, TripUpdateRequest req, String email) {
        Trip trip = tripRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));
        if (!trip.getOrganisateur().getEmail().equals(email))
            throw new RuntimeException("Non autorisé");

        if (req.getTitre()        != null) trip.setTitre(req.getTitre());
        if (req.getDateDebut()    != null) trip.setDateDebut(req.getDateDebut());
        if (req.getDateFin()      != null) trip.setDateFin(req.getDateFin());
        if (req.getDescription()  != null) trip.setDescription(req.getDescription());
        if (req.getBudgetEstime() != null) trip.setBudgetEstime(req.getBudgetEstime());

        if ("PLANNING".equals(trip.getStatut())) {
            List<String> dests = req.getDestinations() != null
                ? req.getDestinations().stream()
                    .filter(d -> d != null && !d.isBlank())
                    .distinct().collect(Collectors.toList())
                : Collections.emptyList();

            if (!dests.isEmpty()) {
                trip.setDestination(dests.get(0));
                trip.setDestinationsJson(dests.size() > 1
                    ? dests.stream().map(d -> "\"" + d + "\"").collect(Collectors.joining(",", "[", "]"))
                    : null);
            } else if (req.getDestination() != null && !req.getDestination().isBlank()) {
                trip.setDestination(req.getDestination());
                trip.setDestinationsJson(null);
            }
        }

        Trip saved = tripRepository.save(trip);

        List<Long> ids = participantRepository
            .findByTripAndStatut(saved, Participant.Statut.ACCEPTED)
            .stream().map(p -> p.getUser().getId()).collect(Collectors.toList());
        notificationService.notifyMultiple(ids, "TRIP_UPDATED",
            "✏️ Voyage modifié — " + saved.getTitre(),
            "Le voyage \"" + saved.getTitre() + "\" a été mis à jour.", saved.getId());

        return toTripResponse(saved);
    }

    // ── Delete ───────────────────────────────────────────────────────────────
    @Transactional
    public void deleteTrip(Long id, String email) {
        Trip trip = tripRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));
        if (!trip.getOrganisateur().getEmail().equals(email))
            throw new RuntimeException("Non autorisé");

        // ✅ REAL-TIME : collecter les destinataires AVANT suppression
        String orgNom = trip.getOrganisateur().getNom();
        List<String> recipientEmails = new ArrayList<>();
        recipientEmails.add(trip.getOrganisateur().getEmail());
        participantRepository.findByTrip(trip)
            .forEach(p -> recipientEmails.add(p.getUser().getEmail()));

        Map<String, Object> deletedEvent = new HashMap<>();
        deletedEvent.put("type", "TRIP_DELETED");
        deletedEvent.put("tripId", id);
        deletedEvent.put("titre", trip.getTitre());
        deletedEvent.put("organisateurNom", orgNom);

        // Prévenir les personnes actuellement DANS la room
        webSocket.broadcastTripUpdate(id, deletedEvent);
        // Prévenir chaque membre sur son canal perso → dashboard à jour
        recipientEmails.forEach(e -> webSocket.broadcastUserEvent(e, deletedEvent));

        // Delete in correct order to avoid FK constraint errors
        List<Activity> activities = activityRepository.findByTrip(trip);
        for (Activity act : activities) {
            activityRepository.deleteVotesByActivityId(act.getId());
        }
        activityRepository.deleteByTrip(trip);
        participantRepository.deleteByTrip(trip);
        tripRepository.deleteMessagesByTripId(id);
        tripRepository.deleteDestinationVotesByTripId(id);
        tripRepository.deleteBudgetByTripId(id);
        tripRepository.deleteNotificationsByTripId(id);
        tripRepository.delete(trip);
    }

    // ── Read ─────────────────────────────────────────────────────────────────
    public List<TripResponse> getMyTrips(String email) {
        User user = getUser(email);

        List<TripResponse> organised = tripRepository.findByOrganisateur(user)
            .stream().map(this::toTripResponse).collect(Collectors.toList());

        List<TripResponse> participating = participantRepository
            .findByUserAndStatut(user, Participant.Statut.ACCEPTED)
            .stream()
            .map(Participant::getTrip)
            .filter(t -> !t.getOrganisateur().getId().equals(user.getId()))
            .map(this::toTripResponse)
            .collect(Collectors.toList());

        return Stream.concat(organised.stream(), participating.stream())
            .collect(Collectors.toList());
    }

    public TripResponse getTripById(Long id, String email) {
        Trip trip = tripRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));
        return toTripResponse(trip);
    }

    public List<TripResponse> getPendingInvitations(String email) {
        User user = getUser(email);
        return participantRepository.findByUserAndStatut(user, Participant.Statut.PENDING)
            .stream().map(p -> toTripResponse(p.getTrip())).collect(Collectors.toList());
    }

    // ── Activities ────────────────────────────────────────────────────────────
    @Transactional
    public ActivityResponse addActivity(Long tripId, ActivityRequest req, String email) {
        Trip trip = tripRepository.findById(tripId)
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));
        User user = getUser(email);

        Activity act = Activity.builder()
            .titre(req.getTitre())
            .description(req.getDescription())
            .date(req.getDate())
            .heure(req.getHeure())
            .lieu(req.getLieu())
            .coutEstime(req.getCoutEstime())
            .latitude(req.getLatitude())
            .longitude(req.getLongitude())
            .trip(trip)
            .proposeur(user)
            .build();

        Activity saved = activityRepository.save(act);

        List<Long> otherIds = participantRepository
            .findByTripAndStatut(trip, Participant.Statut.ACCEPTED).stream()
            .map(p -> p.getUser().getId())
            .filter(uid -> !uid.equals(user.getId()))
            .collect(Collectors.toList());
        if (!trip.getOrganisateur().getId().equals(user.getId()))
            otherIds.add(trip.getOrganisateur().getId());
        notificationService.notifyMultiple(otherIds, "ACTIVITIES_UPDATED",
            "📍 Nouvelle activité — " + trip.getTitre(),
            user.getNom() + " a ajouté: " + saved.getTitre(), tripId);

        // 🔴 REAL-TIME: Broadcast new activity to all trip participants
        ActivityResponse actResponse = toActivityResponse(saved);
        messagingTemplate.convertAndSend("/topic/trip/" + tripId + "/activities", actResponse);
        return actResponse;
    }

    public List<ActivityResponse> getActivities(Long tripId, String email) {
        Trip trip = tripRepository.findById(tripId)
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));
        return activityRepository.findByTrip(trip)
            .stream().map(this::toActivityResponse).collect(Collectors.toList());
    }

    @Transactional
    public ActivityResponse updateActivity(Long tripId, Long actId, ActivityUpdateRequest req, String email) {
        Activity act = activityRepository.findById(actId)
            .orElseThrow(() -> new RuntimeException("Activité non trouvée"));
        if (req.getTitre()        != null) act.setTitre(req.getTitre());
        if (req.getDescription()  != null) act.setDescription(req.getDescription());
        if (req.getDate()         != null) act.setDate(req.getDate());
        if (req.getHeure()        != null) act.setHeure(req.getHeure());
        if (req.getLieu()         != null) act.setLieu(req.getLieu());
        if (req.getCoutEstime()   != null) act.setCoutEstime(req.getCoutEstime());
        if (req.getLatitude()     != null) act.setLatitude(req.getLatitude());
        if (req.getLongitude()    != null) act.setLongitude(req.getLongitude());
        ActivityResponse updated = toActivityResponse(activityRepository.save(act));
        // 🔴 REAL-TIME: Broadcast activity update
        messagingTemplate.convertAndSend("/topic/trip/" + tripId + "/activities", updated);
        return updated;
    }

    @Transactional
    public void deleteActivity(Long tripId, Long actId, String email) {
        activityRepository.deleteVotesByActivityId(actId);
        activityRepository.deleteById(actId);
        // 🔴 REAL-TIME: Broadcast activity deletion
        messagingTemplate.convertAndSend("/topic/trip/" + tripId + "/activities", 
            java.util.Map.of("id", actId, "_action", "DELETE", "tripId", tripId));
    }

    // ── Mappers ───────────────────────────────────────────────────────────────
    public TripResponse toTripResponse(Trip trip) {
        TripResponse r = new TripResponse();
        r.setId(trip.getId());
        r.setTitre(trip.getTitre());
        r.setDestination(trip.getDestination());
        r.setStatut(trip.getStatut() != null ? trip.getStatut() : "PLANNING");
        r.setDestinationGagnante(trip.getDestinationGagnante());
        r.setDateDebut(trip.getDateDebut());
        r.setDateFin(trip.getDateFin());
        r.setDescription(trip.getDescription());
        r.setBudgetEstime(trip.getBudgetEstime());
        r.setOrganisateurNom(trip.getOrganisateur().getNom());
        r.setOrganisateurEmail(trip.getOrganisateur().getEmail());
        r.setOrganisateurId(trip.getOrganisateur().getId());

        // Parse destinations JSON
        List<String> dests = new ArrayList<>();
        dests.add(trip.getDestination());
        if (trip.getDestinationsJson() != null && !trip.getDestinationsJson().isBlank()) {
            String json = trip.getDestinationsJson().replaceAll("[\\[\\]\"]", "");
            for (String d : json.split(",")) {
                String t = d.trim();
                if (!t.isEmpty() && !dests.contains(t)) dests.add(t);
            }
        }
        r.setDestinations(dests);
        r.setMultiDestination(dests.size() > 1);

        long accepted = participantRepository.countByTripAndStatut(trip, Participant.Statut.ACCEPTED);
        r.setParticipantsAcceptes((int) accepted);
        return r;
    }

    private ActivityResponse toActivityResponse(Activity a) {
        ActivityResponse r = new ActivityResponse();
        r.setId(a.getId());
        r.setTitre(a.getTitre());
        r.setDescription(a.getDescription());
        r.setDate(a.getDate() != null ? a.getDate().toString() : null);
        r.setHeure(a.getHeure());
        r.setLieu(a.getLieu());
        r.setCoutEstime(a.getCoutEstime());
        r.setLatitude(a.getLatitude());
        r.setLongitude(a.getLongitude());
        r.setProposeurNom(a.getProposeur() != null ? a.getProposeur().getNom() : null);
        return r;
    }
}
