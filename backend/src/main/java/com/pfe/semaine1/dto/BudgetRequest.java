package com.pfe.semaine1.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Data;

@Data
public class BudgetRequest {

    @NotNull(message = "Montant total obligatoire")
    @Positive(message = "Montant doit être positif")
    private Double montantTotal;

    // Répartition en pourcentage (admin choisit)
    private Double pourcentageTransport;     // ex: 30.0
    private Double pourcentageHebergement;  // ex: 35.0
    private Double pourcentageActivites;    // ex: 20.0
    private Double pourcentageNourriture;   // ex: 15.0

    @NotNull(message = "Trip ID obligatoire")
    private Long tripId;
}