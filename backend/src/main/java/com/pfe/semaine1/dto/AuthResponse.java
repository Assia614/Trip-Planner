package com.pfe.semaine1.dto;

import lombok.*;

@Data
@AllArgsConstructor
public class AuthResponse {
    private String token;
    private String email;
    private String nom;
    private String role;
}