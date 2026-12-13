package com.pfe.semaine1.repository;

import com.pfe.semaine1.entity.Participant;
import com.pfe.semaine1.entity.Trip;
import com.pfe.semaine1.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Optional;

public interface ParticipantRepository extends JpaRepository<Participant, Long> {
    List<Participant> findByTrip(Trip trip);
    List<Participant> findByTripAndStatut(Trip trip, Participant.Statut statut);
    List<Participant> findByUserAndStatut(User user, Participant.Statut statut);
    Optional<Participant> findByTripAndUser(Trip trip, User user);
    boolean existsByTripAndUser(Trip trip, User user);
    long countByTripAndStatut(Trip trip, Participant.Statut statut);

    @Transactional
    void deleteByTrip(Trip trip);
}
