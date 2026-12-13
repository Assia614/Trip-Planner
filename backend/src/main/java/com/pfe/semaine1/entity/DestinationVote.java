package com.pfe.semaine1.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

/**
 * DestinationVote — records which destination a participant chose
 * when a trip has 2 or 3 destination options.
 * One vote per user per trip (enforced by unique constraint).
 */
@Entity
@Table(
    name = "destination_votes",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_dest_vote_user_trip",
        columnNames = {"user_id", "trip_id"}
    )
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DestinationVote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    // The destination name the user voted for
    @Column(nullable = false)
    private String destinationChoisie;

    @Column(nullable = false)
    private LocalDateTime votedAt;

    @PrePersist
    protected void onCreate() { votedAt = LocalDateTime.now(); }
    @PreUpdate
    protected void onUpdate() { votedAt = LocalDateTime.now(); }
}
