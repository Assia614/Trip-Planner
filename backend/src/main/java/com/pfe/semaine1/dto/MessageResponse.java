package com.pfe.semaine1.dto;

import lombok.Data;
import java.time.LocalDateTime;

/**
 * MessageResponse — Fixed version
 *
 * Added expediteurEmail field so the frontend can identify
 * which messages belong to the current user (for styling "own" messages).
 */
@Data
public class MessageResponse {
    private Long          id;
    private String        contenu;
    private String        expediteurNom;
    private String        expediteurEmail;   // NEW: needed by frontend
    private LocalDateTime dateEnvoi;
    private String        pieceJointe;
}
