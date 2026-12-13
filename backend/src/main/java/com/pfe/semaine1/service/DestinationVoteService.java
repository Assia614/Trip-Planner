package com.pfe.semaine1.service;

import com.pfe.semaine1.dto.DestinationVoteRequest;
import com.pfe.semaine1.dto.TripResponse;
import com.pfe.semaine1.dto.DestinationVoteResult;
import com.pfe.semaine1.entity.*;
import com.pfe.semaine1.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * DestinationVoteService
 *
 * Flow:
 *  1. Organizer creates trip with 2-3 destinations → statut=PLANNING
 *  2. Organizer starts voting → statut=VOTING
 *  3. Accepted participants vote for their preferred destination
 *  4. When ALL accepted participants voted → statut=DESTINATION_SELECTED,
 *     destinationGagnante is set to the winner (most votes)
 *  5. Frontend shows activities only for the winning destination
 */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class DestinationVoteService {

    private final DestinationVoteRepository destVoteRepository;
    private final TripRepository            tripRepository;
    private final UserRepository            userRepository;
    private final ParticipantRepository     participantRepository;
    private final NotificationService       notificationService;
    private final WebSocketEventService     webSocket;        // ✅ real-time broadcasts

    private User getCurrentUser() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));
    }

    /** Organizer starts the voting phase */
    @Transactional
    public TripResponse startVoting(Long tripId, String organizerEmail) {
        Trip trip = tripRepository.findById(tripId)
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));

        if (!trip.getOrganisateur().getEmail().equals(organizerEmail))
            throw new RuntimeException("Seul l'organisateur peut démarrer le vote");

        if (!isMultiDestination(trip))
            throw new RuntimeException("Ce voyage n'a qu'une seule destination — pas de vote nécessaire");

        trip.setStatut("VOTING");
        tripRepository.save(trip);

        // Notify all accepted participants
        List<Participant> accepted = participantRepository
            .findByTripAndStatut(trip, Participant.Statut.ACCEPTED);
        List<Long> recipientIds = accepted.stream()
            .map(p -> p.getUser().getId()).collect(Collectors.toList());

        notificationService.notifyMultiple(recipientIds,
            "VOTE_STARTED",
            "🗳️ Vote ouvert — " + trip.getTitre(),
            "L'organisateur a ouvert le vote pour la destination du voyage \"" + trip.getTitre() + "\". Votez maintenant!",
            tripId);

        // ✅ REAL-TIME : prévenir tout le monde dans la room → accès au vote live
        java.util.Map<String, Object> ev = new java.util.HashMap<>();
        ev.put("type", "VOTING_STARTED");
        ev.put("tripId", tripId);
        webSocket.broadcastTripUpdate(tripId, ev);

        return toTripResponse(trip, organizerEmail);
    }

    /** Accepted participant casts or updates their destination vote */
    @Transactional
    public DestinationVoteResult castVote(DestinationVoteRequest req) {
        User user = getCurrentUser();
        Trip trip = tripRepository.findById(req.getTripId())
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));

        if (!"VOTING".equals(trip.getStatut()))
            throw new RuntimeException("Le vote n'est pas ouvert pour ce voyage");

        // Validate destination is one of the options
        List<String> options = getAllDestinations(trip);
        if (!options.contains(req.getDestination()))
            throw new RuntimeException("Destination invalide: " + req.getDestination());

        // Check user is an accepted participant
        boolean canVote = trip.getOrganisateur().getId().equals(user.getId()) ||
            participantRepository.findByTripAndStatut(trip, Participant.Statut.ACCEPTED)
                .stream().anyMatch(p -> p.getUser().getId().equals(user.getId()));
        if (!canVote)
            throw new RuntimeException("Vous n'êtes pas participant accepté de ce voyage");

        // Upsert vote
        Optional<DestinationVote> existing = destVoteRepository.findByUserAndTrip(user, trip);
        DestinationVote vote = existing.orElse(DestinationVote.builder()
            .user(user).trip(trip).build());
        vote.setDestinationChoisie(req.getDestination());
        destVoteRepository.save(vote);

        // Check if all eligible voters have voted → finalize
        long totalEligible = countEligibleVoters(trip);
        long totalVotes = destVoteRepository.countByTrip(trip);

        if (totalVotes >= totalEligible) {
            finalizeVoting(trip);
        }

        DestinationVoteResult result = buildResult(trip, user);

        // ✅ REAL-TIME : diffuser les résultats agrégés à toute la room
        // (le front ignore hasVoted/myVote du payload — il garde l'état local)
        webSocket.broadcastDestinationVote(trip.getId(), result);

        return result;
    }

    /** Returns current vote state for a trip */
    public DestinationVoteResult getResults(Long tripId) {
        User user = getCurrentUser();
        Trip trip = tripRepository.findById(tripId)
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));
        return buildResult(trip, user);
    }

    // ── Private helpers ──────────────────────────────────────────────────────

    private void finalizeVoting(Trip trip) {
        List<Object[]> counts = destVoteRepository.countVotesByDestination(trip);
        if (counts.isEmpty()) return;

        String winner = (String) counts.get(0)[0]; // highest votes first
        trip.setStatut("DESTINATION_SELECTED");
        trip.setDestination(winner);
        trip.setDestinationGagnante(winner);
        tripRepository.save(trip);

        // Notify all participants
        List<Long> allIds = new ArrayList<>();
        allIds.add(trip.getOrganisateur().getId());
        participantRepository.findByTripAndStatut(trip, Participant.Statut.ACCEPTED)
            .forEach(p -> allIds.add(p.getUser().getId()));

        notificationService.notifyMultiple(allIds,
            "VOTE_ENDED",
            "🏆 Destination sélectionnée — " + trip.getTitre(),
            "La destination \"" + winner + "\" a été choisie pour le voyage \"" + trip.getTitre() + "\"!",
            trip.getId());

        // ✅ REAL-TIME : prévenir la room → bascule live vers la destination gagnante
        java.util.Map<String, Object> ev = new java.util.HashMap<>();
        ev.put("type", "DESTINATION_SELECTED");
        ev.put("tripId", trip.getId());
        ev.put("gagnante", winner);
        webSocket.broadcastTripUpdate(trip.getId(), ev);
    }

    private long countEligibleVoters(Trip trip) {
        long participants = participantRepository
            .findByTripAndStatut(trip, Participant.Statut.ACCEPTED).size();
        return participants + 1; // +1 for organizer
    }

    public boolean isMultiDestination(Trip trip) {
        return trip.getDestinationsJson() != null && !trip.getDestinationsJson().isBlank();
    }

    public List<String> getAllDestinations(Trip trip) {
        List<String> list = new ArrayList<>();
        list.add(trip.getDestination());
        if (trip.getDestinationsJson() != null && !trip.getDestinationsJson().isBlank()) {
            // Simple JSON array parsing without extra libs
            String json = trip.getDestinationsJson().trim();
            json = json.replaceAll("[\\[\\]\"]", "");
            for (String d : json.split(",")) {
                String trimmed = d.trim();
                if (!trimmed.isEmpty() && !list.contains(trimmed)) list.add(trimmed);
            }
        }
        return list;
    }

    private DestinationVoteResult buildResult(Trip trip, User user) {
        List<Object[]> counts = destVoteRepository.countVotesByDestination(trip);
        long totalVotes = destVoteRepository.countByTrip(trip);
        long totalEligible = countEligibleVoters(trip);

        Optional<DestinationVote> myVoteOpt = destVoteRepository.findByUserAndTrip(user, trip);

        List<String> allDests = getAllDestinations(trip);

        List<DestinationVoteResult.DestinationCount> results = allDests.stream().map(dest -> {
            DestinationVoteResult.DestinationCount dc = new DestinationVoteResult.DestinationCount();
            dc.setDestination(dest);
            long c = counts.stream()
                .filter(row -> dest.equals(row[0]))
                .mapToLong(row -> (Long) row[1]).findFirst().orElse(0L);
            dc.setVotes(c);
            dc.setPercentage(totalVotes > 0 ? (c * 100.0 / totalVotes) : 0);
            return dc;
        }).collect(java.util.stream.Collectors.toList());

        DestinationVoteResult result = new DestinationVoteResult();
        result.setTripId(trip.getId());
        result.setStatut(trip.getStatut());
        result.setResults(results);
        result.setGagnante(trip.getDestinationGagnante());
        result.setVotingComplete("DESTINATION_SELECTED".equals(trip.getStatut()));
        result.setTotalVotes((int) totalVotes);
        result.setTotalEligible((int) totalEligible);
        result.setHasVoted(myVoteOpt.isPresent());
        result.setMyVote(myVoteOpt.map(DestinationVote::getDestinationChoisie).orElse(null));
        return result;
    }

    private com.pfe.semaine1.dto.TripResponse toTripResponse(Trip trip, String email) {
        com.pfe.semaine1.dto.TripResponse r = new com.pfe.semaine1.dto.TripResponse();
        r.setId(trip.getId());
        r.setTitre(trip.getTitre());
        r.setDestination(trip.getDestination());
        r.setDestinations(getAllDestinations(trip));
        r.setStatut(trip.getStatut());
        r.setDestinationGagnante(trip.getDestinationGagnante());
        r.setDateDebut(trip.getDateDebut());
        r.setDateFin(trip.getDateFin());
        r.setDescription(trip.getDescription());
        r.setBudgetEstime(trip.getBudgetEstime());
        r.setOrganisateurNom(trip.getOrganisateur().getNom());
        r.setOrganisateurEmail(trip.getOrganisateur().getEmail());
        r.setOrganisateurId(trip.getOrganisateur().getId());
        r.setMultiDestination(isMultiDestination(trip));
        long accepted = participantRepository.countByTripAndStatut(trip, Participant.Statut.ACCEPTED);
        r.setParticipantsAcceptes((int) accepted);
        if (r.getStatut() == null) r.setStatut("PLANNING");
        return r;
    }
}
