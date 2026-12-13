package com.pfe.semaine1.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "budgets")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Budget {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Budget total du voyage
    private Double montantTotal;

    // Répartition par catégorie
    private Double transport;
    private Double hebergement;
    private Double activites;
    private Double nourriture;

    // Montant déjà dépensé
    private Double depenseActuelle;

    // Lié au voyage
    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;
}