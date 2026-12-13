package com.pfe.semaine1.repository;

import com.pfe.semaine1.entity.DestinationVote;
import com.pfe.semaine1.entity.Trip;
import com.pfe.semaine1.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface DestinationVoteRepository extends JpaRepository<DestinationVote, Long> {
    Optional<DestinationVote> findByUserAndTrip(User user, Trip trip);
    List<DestinationVote> findByTrip(Trip trip);
    long countByTrip(Trip trip);

    @Query("SELECT dv.destinationChoisie, COUNT(dv) as cnt FROM DestinationVote dv WHERE dv.trip = :trip GROUP BY dv.destinationChoisie ORDER BY cnt DESC")
    List<Object[]> countVotesByDestination(Trip trip);

    boolean existsByUserAndTrip(User user, Trip trip);
}
