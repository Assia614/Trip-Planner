package com.pfe.semaine1.controller;

import com.pfe.semaine1.dto.DestinationVoteRequest;
import com.pfe.semaine1.dto.DestinationVoteResult;
import com.pfe.semaine1.service.DestinationVoteService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * DestinationVoteController
 *
 * POST /api/destination-votes/trips/{tripId}/start   → start voting (organizer)
 * POST /api/destination-votes/cast                   → cast a vote
 * GET  /api/destination-votes/trips/{tripId}         → get vote results
 */
@RestController
@RequestMapping("/api/destination-votes")
@RequiredArgsConstructor
public class DestinationVoteController {

    private final DestinationVoteService destVoteService;

    @PostMapping("/trips/{tripId}/start")
    public ResponseEntity<Object> startVoting(
            @PathVariable Long tripId,
            Authentication auth) {
        return ResponseEntity.ok(destVoteService.startVoting(tripId, auth.getName()));
    }

    @PostMapping("/cast")
    public ResponseEntity<DestinationVoteResult> castVote(
            @Valid @RequestBody DestinationVoteRequest req) {
        return ResponseEntity.ok(destVoteService.castVote(req));
    }

    @GetMapping("/trips/{tripId}")
    public ResponseEntity<DestinationVoteResult> getResults(@PathVariable Long tripId) {
        return ResponseEntity.ok(destVoteService.getResults(tripId));
    }
}
