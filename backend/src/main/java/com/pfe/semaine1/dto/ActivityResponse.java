package com.pfe.semaine1.dto;

import lombok.Data;

@Data
public class ActivityResponse {
    private Long id;
    private String titre;
    private String description;
    private String date;
    private String heure;
    private String lieu;
    private Double coutEstime;
    private Double latitude;
    private Double longitude;
    private String proposeurNom;
}
