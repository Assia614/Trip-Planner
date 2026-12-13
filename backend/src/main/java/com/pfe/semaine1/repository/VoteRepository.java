package com.pfe.semaine1.repository;

import com.pfe.semaine1.entity.Vote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * VoteRepository — Fixed version
 *
 * Fix applied:
 *   deleteByUserIdAndActivityId() is a Spring Data derived delete query.
 *   Spring Data requires @Transactional on derived delete methods in the
 *   repository interface — without it, a TransactionRequiredException is
 *   thrown at runtime even when the caller has @Transactional, because
 *   Spring Data's delete execution runs in its own method invocation context.
 */
public interface VoteRepository extends JpaRepository<Vote, Long> {

    Optional<Vote> findByUserIdAndActivityId(Long userId, Long activityId);

    List<Vote> findByActivityId(Long activityId);

    long countByActivityIdAndPositiveTrue(Long activityId);

    long countByActivityIdAndPositiveFalse(Long activityId);

    boolean existsByUserIdAndActivityId(Long userId, Long activityId);

    // FIX: @Transactional required for derived delete queries in Spring Data JPA
    @Transactional
    void deleteByUserIdAndActivityId(Long userId, Long activityId);

    // Tous les votes pour les activités d'un voyage donné
    @Query("SELECT v FROM Vote v WHERE v.activity.trip.id = :tripId")
    List<Vote> findByTripId(@Param("tripId") Long tripId);
}
