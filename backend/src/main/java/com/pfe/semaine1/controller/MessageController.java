package com.pfe.semaine1.controller;

import com.pfe.semaine1.dto.MessageRequest;
import com.pfe.semaine1.dto.MessageResponse;
import com.pfe.semaine1.service.MessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * MessageController — Fixed version
 *
 * Fix: Removed @CrossOrigin("*") — CORS is handled globally in SecurityConfig.
 *      Passes Authentication.getName() (email from JWT) into the service
 *      so MessageService can look up the real User entity safely.
 */
@RestController
@RequestMapping("/api/messages")
@RequiredArgsConstructor
public class MessageController {

    private final MessageService messageService;

    /**
     * POST /api/messages/send
     * Send a message to a trip's group chat.
     * Requires: Bearer JWT token.
     */
    @PostMapping("/send")
    public ResponseEntity<MessageResponse> envoyerMessage(
            @RequestBody MessageRequest request,
            Authentication auth) {
        // FIX: Pass email from JWT so service can find the User entity
        return ResponseEntity.ok(messageService.envoyerMessage(request, auth.getName()));
    }

    /**
     * GET /api/messages/trip/{tripId}
     * Retrieve all messages for a trip, ordered by send time ascending.
     */
    @GetMapping("/trip/{tripId}")
    public ResponseEntity<List<MessageResponse>> getMessages(
            @PathVariable Long tripId,
            Authentication auth) {
        return ResponseEntity.ok(messageService.getMessagesByTrip(tripId));
    }
}
