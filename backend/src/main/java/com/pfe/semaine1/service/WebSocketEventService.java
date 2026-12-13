package com.pfe.semaine1.service;

import com.pfe.semaine1.dto.MessageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

/**
 * WebSocketEventService — Broadcasts real-time events to connected clients
 *
 * Trip-scoped topics (clients in a trip room subscribe to these):
 *  /topic/trip/{tripId}/messages          — new chat messages
 *  /topic/trip/{tripId}/votes             — activity vote updates
 *  /topic/trip/{tripId}/activities        — activity changes
 *  /topic/trip/{tripId}/updates           — general trip updates
 *                                           (participant added, status changed,
 *                                            voting started, destination selected,
 *                                            trip deleted)
 *  /topic/trip/{tripId}/destination-votes — live destination vote results
 *
 * User-scoped topic (each logged-in client subscribes to its own):
 *  /topic/user/{sanitizedEmail}/events    — invitations received, trip deleted,
 *                                           anything that should refresh the
 *                                           dashboard / notifications live
 */
@Service
@RequiredArgsConstructor
public class WebSocketEventService {

    private final SimpMessagingTemplate messagingTemplate;

    /** Sanitize an email so it is safe to use inside a STOMP destination path. */
    public static String userKey(String email) {
        if (email == null) return "unknown";
        return email.replaceAll("[^a-zA-Z0-9]", "_");
    }

    public void broadcastMessage(Long tripId, MessageResponse message) {
        messagingTemplate.convertAndSend("/topic/trip/" + tripId + "/messages", message);
    }

    public void broadcastVoteUpdate(Long tripId, Object voteResult) {
        messagingTemplate.convertAndSend("/topic/trip/" + tripId + "/votes", voteResult);
    }

    public void broadcastActivityChange(Long tripId, Object payload) {
        messagingTemplate.convertAndSend("/topic/trip/" + tripId + "/activities", payload);
    }

    public void broadcastTripUpdate(Long tripId, Object payload) {
        messagingTemplate.convertAndSend("/topic/trip/" + tripId + "/updates", payload);
    }

    public void broadcastDestinationVote(Long tripId, Object payload) {
        messagingTemplate.convertAndSend("/topic/trip/" + tripId + "/destination-votes", payload);
    }

    /** Send an event to a single user's personal channel (by email). */
    public void broadcastUserEvent(String email, Object payload) {
        messagingTemplate.convertAndSend("/topic/user/" + userKey(email) + "/events", payload);
    }
}
