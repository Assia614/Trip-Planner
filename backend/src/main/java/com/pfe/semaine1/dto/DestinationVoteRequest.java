package com.pfe.semaine1.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class DestinationVoteRequest {
    @NotNull private Long tripId;
    @NotBlank private String destination;
}
