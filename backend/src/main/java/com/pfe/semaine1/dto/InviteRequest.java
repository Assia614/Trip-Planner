package com.pfe.semaine1.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class InviteRequest {

    @Email(message = "Email invalide")
    @NotBlank(message = "Email obligatoire")
    private String email;
}