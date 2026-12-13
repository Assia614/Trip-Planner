package com.pfe.semaine1.dto;

import lombok.*;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class BudgetResponse {

    private Long id;

    private Double montantTotal;

    // Montants calculés automatiquement
    private Double transport;
    private Double hebergement;
    private Double activites;
    private Double nourriture;

    // Pourcentages
    private Double pourcentageTransport;
    private Double pourcentageHebergement;
    private Double pourcentageActivites;
    private Double pourcentageNourriture;

    // Dépense actuelle
    private Double depenseActuelle;

    // Reste du budget
    private Double resteADepenser;

    private Long tripId;
    private String tripTitre;
}