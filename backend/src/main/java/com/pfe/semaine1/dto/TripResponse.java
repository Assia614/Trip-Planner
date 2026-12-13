package com.pfe.semaine1.dto;

import lombok.Data;
import java.time.LocalDate;
import java.util.List;

@Data
public class TripResponse {
    private Long id;
    private String titre;
    private String destination;
    private List<String> destinations;  // all candidate destinations
    private String statut;              // PLANNING, VOTING, DESTINATION_SELECTED
    private String destinationGagnante; // set after voting concludes
    private LocalDate dateDebut;
    private LocalDate dateFin;
    private String description;
    private Double budgetEstime;
    private String organisateurNom;
    private String organisateurEmail;
    private Long organisateurId;
    private boolean multiDestination;   // true if 2-3 destinations
    private int totalVotes;             // how many destination votes cast
    private int participantsAcceptes;   // accepted participant count
}
