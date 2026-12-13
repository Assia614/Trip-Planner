package com.pfe.semaine1.service;

import com.pfe.semaine1.dto.ActivityVoteResult;
import com.pfe.semaine1.dto.VoteRequest;
import com.pfe.semaine1.dto.VoteResponse;
import com.pfe.semaine1.entity.Activity;
import com.pfe.semaine1.entity.User;
import com.pfe.semaine1.entity.Vote;
import com.pfe.semaine1.repository.ActivityRepository;
import com.pfe.semaine1.repository.UserRepository;
import com.pfe.semaine1.repository.VoteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class VoteService {

    private final VoteRepository     voteRepository;
    private final ActivityRepository activityRepository;
    private final UserRepository     userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    private User getCurrentUser() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));
    }

    @Transactional
    public VoteResponse vote(VoteRequest request) {
        User currentUser = getCurrentUser();
        Activity activity = activityRepository.findById(request.getActivityId())
                .orElseThrow(() -> new RuntimeException("Activité non trouvée"));

        Optional<Vote> existing = voteRepository
                .findByUserIdAndActivityId(currentUser.getId(), activity.getId());

        Vote vote;
        if (existing.isPresent()) {
            vote = existing.get();
            vote.setPositive(request.getPositive());
        } else {
            vote = Vote.builder()
                    .user(currentUser)
                    .activity(activity)
                    .positive(request.getPositive())
                    .build();
        }
        VoteResponse response = mapToResponse(voteRepository.save(vote));

        // 🔴 REAL-TIME: Broadcast vote update to trip participants
        Long tripId = activity.getTrip().getId();
        ActivityVoteResult updatedResult = getVoteResults(activity.getId());
        messagingTemplate.convertAndSend("/topic/trip/" + tripId + "/votes", updatedResult);

        return response;
    }

    @Transactional
    public void removeVote(Long activityId) {
        User currentUser = getCurrentUser();
        voteRepository.deleteByUserIdAndActivityId(currentUser.getId(), activityId);

        // 🔴 REAL-TIME: Broadcast updated vote results
        Activity activity = activityRepository.findById(activityId).orElse(null);
        if (activity != null) {
            Long tripId = activity.getTrip().getId();
            ActivityVoteResult updatedResult = getVoteResults(activityId);
            messagingTemplate.convertAndSend("/topic/trip/" + tripId + "/votes", updatedResult);
        }
    }

    public ActivityVoteResult getVoteResults(Long activityId) {
        User currentUser = getCurrentUser();
        Activity activity = activityRepository.findById(activityId)
                .orElseThrow(() -> new RuntimeException("Activité non trouvée"));

        long positive = voteRepository.countByActivityIdAndPositiveTrue(activityId);
        long negative = voteRepository.countByActivityIdAndPositiveFalse(activityId);
        Boolean currentUserVote = voteRepository
                .findByUserIdAndActivityId(currentUser.getId(), activityId)
                .map(Vote::getPositive)
                .orElse(null);

        return ActivityVoteResult.builder()
                .activityId(activityId)
                .activityTitle(activity.getTitre())
                .positiveVotes(positive)
                .negativeVotes(negative)
                .totalVotes(positive + negative)
                .currentUserVote(currentUserVote)
                .build();
    }

    public List<ActivityVoteResult> getVoteResultsByTrip(Long tripId) {
        return activityRepository.findByTripId(tripId)
                .stream()
                .map(a -> getVoteResults(a.getId()))
                .collect(Collectors.toList());
    }

    private VoteResponse mapToResponse(Vote vote) {
        return VoteResponse.builder()
                .id(vote.getId())
                .activityId(vote.getActivity().getId())
                .activityTitle(vote.getActivity().getTitre())
                .userId(vote.getUser().getId())
                .username(vote.getUser().getPrenom() + " " + vote.getUser().getNom())
                .positive(vote.getPositive())
                .votedAt(vote.getVotedAt())
                .build();
    }
}
