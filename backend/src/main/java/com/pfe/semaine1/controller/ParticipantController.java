package com.pfe.semaine1.controller;

import com.pfe.semaine1.dto.*;
import com.pfe.semaine1.service.ParticipantService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/trips")
@RequiredArgsConstructor
public class ParticipantController {

    private final ParticipantService participantService;

    @PostMapping("/{id}/invite")
    public ResponseEntity<ParticipantResponse> invite(
            @PathVariable Long id,
            @Valid @RequestBody InviteRequest req,
            Authentication auth) {
        return ResponseEntity.ok(
                participantService.inviteParticipant(id, req, auth.getName())
        );
    }

    @GetMapping("/{id}/participants")
    public ResponseEntity<List<ParticipantResponse>> getParticipants(
            @PathVariable Long id,
            Authentication auth) {
        return ResponseEntity.ok(
                participantService.getParticipants(id, auth.getName())
        );
    }

    @PutMapping("/{id}/accept")
    public ResponseEntity<ParticipantResponse> accept(
            @PathVariable Long id,
            Authentication auth) {
        return ResponseEntity.ok(
                participantService.acceptInvitation(id, auth.getName())
        );
    }

    @PutMapping("/{id}/refuse")
    public ResponseEntity<ParticipantResponse> refuse(
            @PathVariable Long id,
            Authentication auth) {
        return ResponseEntity.ok(
                participantService.refuseInvitation(id, auth.getName())
        );
    }
}