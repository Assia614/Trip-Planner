package com.pfe.semaine1.dto;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDateTime;

/**
 * VoteResponse — unchanged from the source system_vote package.
 * Returned after a POST /api/votes call.
 */
@Data
@Builder
public class VoteResponse {
    private Long          id;
    private Long          activityId;
    private String        activityTitle;
    private Long          userId;
    private String        username;
    private Boolean       positive;
    private LocalDateTime votedAt;
}
