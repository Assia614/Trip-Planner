package com.pfe.semaine1.controller;

import com.pfe.semaine1.dto.*;
import com.pfe.semaine1.service.TripService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * TripController — Enhanced version
 *
 * New endpoints added:
 *  - GET /api/trips/invitations  → pending invitations for the current user
 *
 * Note: controllers moved from repository/controller/ to controller/
 * (the original package placement was structurally incorrect).
 */
@RestController
@RequestMapping("/api/trips")
@RequiredArgsConstructor
public class TripController {

    private final TripService tripService;

    // ─── Trip CRUD ───────────────────────────────────────────────────────────

    @PostMapping
    public ResponseEntity<TripResponse> createTrip(
            @Valid @RequestBody TripRequest req,
            Authentication auth) {
        return ResponseEntity.ok(tripService.createTrip(req, auth.getName()));
    }

    @GetMapping("/my-trips")
    public ResponseEntity<List<TripResponse>> getMyTrips(Authentication auth) {
        return ResponseEntity.ok(tripService.getMyTrips(auth.getName()));
    }

    /**
     * NEW: GET /api/trips/invitations
     * Returns trips where the current user has a PENDING invitation.
     * Used to show notification badges / accept-decline UI.
     */
    @GetMapping("/invitations")
    public ResponseEntity<List<TripResponse>> getPendingInvitations(Authentication auth) {
        return ResponseEntity.ok(tripService.getPendingInvitations(auth.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<TripResponse> getTripById(
            @PathVariable Long id,
            Authentication auth) {
        return ResponseEntity.ok(tripService.getTripById(id, auth.getName()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<TripResponse> updateTrip(
            @PathVariable Long id,
            @RequestBody TripUpdateRequest req,
            Authentication auth) {
        return ResponseEntity.ok(tripService.updateTrip(id, req, auth.getName()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTrip(
            @PathVariable Long id,
            Authentication auth) {
        tripService.deleteTrip(id, auth.getName());
        return ResponseEntity.noContent().build();
    }

    // ─── Activities ──────────────────────────────────────────────────────────

    @PostMapping("/{id}/activities")
    public ResponseEntity<ActivityResponse> addActivity(
            @PathVariable Long id,
            @Valid @RequestBody ActivityRequest req,
            Authentication auth) {
        return ResponseEntity.ok(tripService.addActivity(id, req, auth.getName()));
    }

    @GetMapping("/{id}/activities")
    public ResponseEntity<List<ActivityResponse>> getActivities(
            @PathVariable Long id,
            Authentication auth) {
        return ResponseEntity.ok(tripService.getActivities(id, auth.getName()));
    }

    @PutMapping("/{tripId}/activities/{activityId}")
    public ResponseEntity<ActivityResponse> updateActivity(
            @PathVariable Long tripId,
            @PathVariable Long activityId,
            @RequestBody ActivityUpdateRequest req,
            Authentication auth) {
        return ResponseEntity.ok(
            tripService.updateActivity(tripId, activityId, req, auth.getName()));
    }

    @DeleteMapping("/{tripId}/activities/{activityId}")
    public ResponseEntity<Void> deleteActivity(
            @PathVariable Long tripId,
            @PathVariable Long activityId,
            Authentication auth) {
        tripService.deleteActivity(tripId, activityId, auth.getName());
        return ResponseEntity.noContent().build();
    }
}
