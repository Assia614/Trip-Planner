package com.pfe.semaine1.controller;

import com.pfe.semaine1.dto.ActivityVoteResult;
import com.pfe.semaine1.dto.VoteRequest;
import com.pfe.semaine1.dto.VoteResponse;
import com.pfe.semaine1.service.VoteService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * VoteController — Vote system REST API
 *
 * All endpoints require a valid JWT Bearer token (handled by SecurityConfig).
 * CORS is managed globally — no @CrossOrigin needed here.
 *
 * Endpoints:
 *   POST   /api/votes                        → cast or update a vote on an activity
 *   DELETE /api/votes/activity/{activityId}  → withdraw your vote
 *   GET    /api/votes/activity/{activityId}  → vote counts + your own vote for one activity
 *   GET    /api/votes/trip/{tripId}          → vote counts for all activities of a trip
 */
@RestController
@RequestMapping("/api/votes")
@RequiredArgsConstructor
public class VoteController {

    private final VoteService voteService;

    /**
     * POST /api/votes
     * Body: { "activityId": 1, "positive": true }
     * Idempotent: voting again on the same activity updates the existing vote.
     */
    @PostMapping
    public ResponseEntity<VoteResponse> vote(@Valid @RequestBody VoteRequest request) {
        return ResponseEntity.ok(voteService.vote(request));
    }

    /**
     * DELETE /api/votes/activity/{activityId}
     * Removes the authenticated user's vote for the given activity.
     * Returns 204 No Content.
     */
    @DeleteMapping("/activity/{activityId}")
    public ResponseEntity<Void> removeVote(@PathVariable Long activityId) {
        voteService.removeVote(activityId);
        return ResponseEntity.noContent().build();
    }

    /**
     * GET /api/votes/activity/{activityId}
     * Returns positive count, negative count, total, and the current user's vote.
     */
    @GetMapping("/activity/{activityId}")
    public ResponseEntity<ActivityVoteResult> getVoteResults(@PathVariable Long activityId) {
        return ResponseEntity.ok(voteService.getVoteResults(activityId));
    }

    /**
     * GET /api/votes/trip/{tripId}
     * Returns vote results for every activity belonging to the trip.
     * Used to load the full Votes tab in TripDetail.
     */
    @GetMapping("/trip/{tripId}")
    public ResponseEntity<List<ActivityVoteResult>> getVoteResultsByTrip(
            @PathVariable Long tripId) {
        return ResponseEntity.ok(voteService.getVoteResultsByTrip(tripId));
    }
}
