package com.pfe.semaine1.dto;

import lombok.Builder;
import lombok.Data;

/**
 * ActivityVoteResult — unchanged from the source system_vote package.
 * Returned by GET /api/votes/activity/{id} and GET /api/votes/trip/{id}.
 *
 * currentUserVote: null = not yet voted | true = 👍 | false = 👎
 */
@Data
@Builder
public class ActivityVoteResult {
    private Long    activityId;
    private String  activityTitle;
    private long    positiveVotes;
    private long    negativeVotes;
    private long    totalVotes;
    private Boolean currentUserVote; // null if not yet voted
}
