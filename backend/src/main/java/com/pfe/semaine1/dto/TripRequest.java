package com.pfe.semaine1.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import java.time.LocalDate;
import java.util.List;

@Data
public class TripRequest {
    @NotBlank private String titre;
    @NotBlank private String destination;

    // Optional: up to 2 extra destinations (total max 3)
    private List<String> destinations; // [dest1, dest2, dest3] — if provided, overrides 'destination'

    private LocalDate dateDebut;
    private LocalDate dateFin;
    private String description;
    private Double budgetEstime;
}
