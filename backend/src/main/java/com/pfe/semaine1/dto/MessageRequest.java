package com.pfe.semaine1.dto;

import lombok.Data;

@Data
public class MessageRequest {
    private Long tripId;
    private String contenu;
    private String pieceJointe;
}