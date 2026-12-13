package com.pfe.semaine1.dto;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class NotificationResponse {
    private Long id;
    private String type;
    private String title;
    private String message;
    private boolean lu;
    private Long tripId;
    private LocalDateTime createdAt;
}
