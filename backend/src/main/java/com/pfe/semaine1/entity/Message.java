package com.pfe.semaine1.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Entity
@Data
public class Message {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String contenu;

    private LocalDateTime dateEnvoi;

    @ManyToOne
    private Trip trip;  // Message lié à un voyage

    @ManyToOne
    private User expediteur;  // Qui a envoyé le message

    private String pieceJointe;  // Optionnel : URL d'une image/fichier
}