package com.pfe.semaine1.dto;

import lombok.Data;
import java.util.List;

@Data
public class DestinationVoteResult {
    private Long tripId;
    private String statut;
    private List<DestinationCount> results;
    private String gagnante;
    private boolean votingComplete;
    private int totalVotes;
    private int totalEligible;
    private boolean hasVoted;
    private String myVote;

    @Data
    public static class DestinationCount {
        private String destination;
        private long votes;
        private double percentage;
    }
}
