package com.pfe.semaine1.repository;

import com.pfe.semaine1.entity.Trip;
import com.pfe.semaine1.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

public interface TripRepository extends JpaRepository<Trip, Long> {
    List<Trip> findByOrganisateur(User organisateur);

    @Modifying @Transactional
    @Query(value = "DELETE FROM message WHERE trip_id = :tripId", nativeQuery = true)
    void deleteMessagesByTripId(@Param("tripId") Long tripId);

    @Modifying @Transactional
    @Query(value = "DELETE FROM destination_votes WHERE trip_id = :tripId", nativeQuery = true)
    void deleteDestinationVotesByTripId(@Param("tripId") Long tripId);

    @Modifying @Transactional
    @Query(value = "DELETE FROM budgets WHERE trip_id = :tripId", nativeQuery = true)
    void deleteBudgetByTripId(@Param("tripId") Long tripId);

    @Modifying @Transactional
    @Query(value = "DELETE FROM notifications WHERE trip_id = :tripId", nativeQuery = true)
    void deleteNotificationsByTripId(@Param("tripId") Long tripId);
}
