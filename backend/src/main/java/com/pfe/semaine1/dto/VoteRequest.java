package com.pfe.semaine1.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * VoteRequest — unchanged from the source system_vote package.
 * No fixes needed here; field names match what VoteService expects.
 */
@Data
public class VoteRequest {

    @NotNull(message = "L'ID de l'activité est obligatoire")
    private Long activityId;

    @NotNull(message = "Le type de vote est obligatoire")
    private Boolean positive; // true = 👍  |  false = 👎
}
