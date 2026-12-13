package com.pfe.semaine1.repository;

import com.pfe.semaine1.entity.Activity;
import com.pfe.semaine1.entity.Trip;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

public interface ActivityRepository extends JpaRepository<Activity, Long> {
    List<Activity> findByTrip(Trip trip);
    List<Activity> findByTripId(Long tripId);

    @Transactional
    void deleteByTrip(Trip trip);

    // Delete votes for an activity before deleting the activity
    @Modifying
    @Transactional
    @Query(value = "DELETE FROM votes WHERE activity_id = :activityId", nativeQuery = true)
    void deleteVotesByActivityId(@Param("activityId") Long activityId);
}
