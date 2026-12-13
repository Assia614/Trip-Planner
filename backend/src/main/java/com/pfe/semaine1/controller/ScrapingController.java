package com.pfe.semaine1.controller;

import com.pfe.semaine1.service.ScrapingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * ScrapingController — Fixed version
 *
 * Fixes applied:
 *  1. Removed @CrossOrigin("*") — handled globally in SecurityConfig
 *  2. Now returns List<String> (activity names) instead of List<Activity>
 *     entities, since ScrapingService no longer tries to persist activities
 *     with null foreign keys (which caused DataIntegrityViolationException)
 *  3. Endpoint is now protected by JWT (requires Authentication)
 */
@RestController
@RequestMapping("/api/scraping")
@RequiredArgsConstructor
public class ScrapingController {

    private final ScrapingService scrapingService;

    /**
     * GET /api/scraping/activites/{ville}
     * Returns suggested activity names for the given Moroccan city.
     * The frontend can use these as suggestions when adding activities to a trip.
     */
    @GetMapping("/activites/{ville}")
    public ResponseEntity<List<String>> getActivitesByVille(
            @PathVariable String ville) {
        return ResponseEntity.ok(scrapingService.getActivitesByVille(ville));
    }
}
