package com.pfe.semaine1.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class RegisterRequest {

    @NotBlank(message = "Nom obligatoire")
    private String nom;

    @NotBlank(message = "Prénom obligatoire")
    private String prenom;

    @Email(message = "Email invalide")
    @NotBlank(message = "Email obligatoire")
    private String email;

    @Size(min = 6, message = "Mot de passe minimum 6 caractères")
    @NotBlank(message = "Mot de passe obligatoire")
    private String motDePasse;
}