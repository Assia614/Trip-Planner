package com.pfe.semaine1.dto;

import lombok.Data;
import java.time.LocalDate;

@Data
public class ActivityUpdateRequest {
    private String titre;
    private String description;
    private LocalDate date;
    private String heure;
    private String lieu;
    private Double coutEstime;
    private Double latitude;
    private Double longitude;
}
