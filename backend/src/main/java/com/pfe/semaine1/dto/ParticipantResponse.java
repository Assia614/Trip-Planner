package com.pfe.semaine1.dto;

import lombok.*;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ParticipantResponse {
    private Long id;
    private String nom;
    private String prenom;
    private String email;
    private String statut;
}