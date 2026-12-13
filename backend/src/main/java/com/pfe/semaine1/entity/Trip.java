package com.pfe.semaine1.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "trips")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Trip {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String titre;

    // Primary/selected destination (used when single dest OR after vote)
    @Column(nullable = false)
    private String destination;

    // JSON-stored additional destinations (destinations 2 & 3)
    @Column(columnDefinition = "TEXT")
    private String destinationsJson; // JSON array: ["Paris","Rome"]

    // Status: PLANNING, VOTING, DESTINATION_SELECTED, ACTIVE, COMPLETED
    @Column(nullable = false)
    @Builder.Default
    private String statut = "PLANNING";

    // Set once voting concludes
    private String destinationGagnante;

    private LocalDate dateDebut;
    private LocalDate dateFin;

    private String description;

    private Double budgetEstime;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "organisateur_id", nullable = false)
    private User organisateur;
}
