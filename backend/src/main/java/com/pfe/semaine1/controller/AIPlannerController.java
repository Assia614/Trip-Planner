package com.pfe.semaine1.controller;

import com.pfe.semaine1.service.AIPlannerService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * AIPlannerController — AI-powered travel itinerary generation
 * 
 * Uses Groq API (free, no credit card required) with LLaMA 3.1 70B
 * to generate dynamic, personalized travel itineraries.
 * 
 * POST /api/ai/plan — Generate a personalized itinerary
 */
@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AIPlannerController {

    private final AIPlannerService aiPlannerService;

    @PostMapping("/plan")
    public ResponseEntity<Map<String, Object>> generatePlan(
            @RequestBody Map<String, Object> request,
            Authentication auth) {
        Map<String, Object> result = aiPlannerService.generateItinerary(request);
        return ResponseEntity.ok(result);
    }
}
