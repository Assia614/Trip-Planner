package com.pfe.semaine1.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

/**
 * Vote — Revised entity (replaces the old ville-based Vote)
 *
 * The original Vote entity stored a free-text "villeChoisie" + trip FK.
 * This version implements the proper activity-level voting system:
 *   • Each vote targets a specific Activity (not a city string)
 *   • A user can vote exactly ONCE per activity (unique constraint)
 *   • Vote is either positive (👍) or negative (👎)
 *   • votedAt is set automatically via @PrePersist
 *
 * DB migration note:
 *   If the votes table already exists from the old entity, run:
 *     DROP TABLE votes;
 *   Hibernate will recreate it with the correct schema on next startup
 *   (spring.jpa.hibernate.ddl-auto=update).
 */
@Entity
@Table(
    name = "votes",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_vote_user_activity",
        columnNames = {"user_id", "activity_id"}
    )
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Vote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "activity_id", nullable = false)
    private Activity activity;

    /** true = vote positif 👍 / false = vote négatif 👎 */
    @Column(nullable = false)
    private Boolean positive;

    @Column(nullable = false)
    private LocalDateTime votedAt;

    @PrePersist
    protected void onCreate() {
        votedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        votedAt = LocalDateTime.now();
    }
}
