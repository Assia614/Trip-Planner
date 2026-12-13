package com.pfe.semaine1.dto;

import lombok.Data;
import java.time.LocalDate;
import java.util.List;

@Data
public class TripUpdateRequest {
    private String titre;
    private String destination;
    private List<String> destinations;
    private LocalDate dateDebut;
    private LocalDate dateFin;
    private String description;
    private Double budgetEstime;
}
