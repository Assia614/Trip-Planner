package com.pfe.semaine1.service;

import lombok.RequiredArgsConstructor;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * ScrapingService — Fixed version
 *
 * Critical bug fixed:
 *   The original service called activityRepository.save(activity) on Activity
 *   objects that had NULL trip and NULL proposeur — both are @Column(nullable=false)
 *   and @JoinColumn(nullable=false). This caused a DataIntegrityViolationException
 *   on every call to /api/scraping/activites/{ville}.
 *
 *   Fix: Return ScrapingResult DTOs (plain objects) instead of persisted entities.
 *   The frontend or another service can then create real Activity entities with
 *   proper trip/proposeur references.
 *
 * Additional improvements:
 *   - Removed dependency on ActivityRepository (no longer needed here)
 *   - Added more Moroccan cities
 *   - Graceful fallback list when scraping fails (TripAdvisor blocks bots)
 *   - Added @CrossOrigin removed (handled by SecurityConfig)
 */
@Service
@RequiredArgsConstructor
public class ScrapingService {

    // Fallback activities per city when scraping is blocked
    private static final Map<String, List<String>> FALLBACK_ACTIVITIES = Map.of(
        "marrakech", List.of(
            "Explore Jamaa El Fna square",
            "Visit Jardin Majorelle",
            "Walk through the vibrant souks",
            "Discover Bahia Palace",
            "Relax in a traditional Hammam",
            "Tour the Koutoubia Mosque",
            "Explore Mellah (Jewish Quarter)"
        ),
        "casablanca", List.of(
            "Visit Hassan II Mosque",
            "Stroll the Corniche",
            "Explore the Old Medina",
            "Visit Villa des Arts",
            "Browse the Central Market",
            "Tour La Sqala fortress"
        ),
        "fes", List.of(
            "Wander the ancient Medina (Fes el Bali)",
            "Visit the Chouara Tannery",
            "Explore Bou Inania Madrasa",
            "Discover the Royal Palace gates",
            "Enjoy panoramic views from Borj Nord",
            "Visit Al-Attarine Madrasa"
        ),
        "chefchaouen", List.of(
            "Explore the blue-painted Medina",
            "Visit Ras el-Maa waterfall",
            "Hike to the Spanish Mosque",
            "Browse local artisan shops",
            "Swim in Akchour waterfalls"
        ),
        "agadir", List.of(
            "Relax on Agadir Beach",
            "Visit Agadir Oufella ruins",
            "Explore Souk El Had",
            "Tour the Marina",
            "Visit the Berber Museum"
        ),
        "tanger", List.of(
            "Visit the Hercules Cave",
            "Explore the Kasbah Museum",
            "See Cap Spartel lighthouse",
            "Stroll the Grand Socco",
            "Visit the American Legation"
        ),
        "rabat", List.of(
            "Visit Hassan Tower",
            "Explore the Chellah necropolis",
            "Tour the Kasbah of the Udayas",
            "Visit Mohammed VI Museum of Modern Art",
            "Stroll the Andalusian Gardens"
        )
    );

    /**
     * Returns a list of suggested activity names for the given city.
     * Tries live scraping first; falls back to curated list on failure.
     *
     * @param ville city name (case-insensitive)
     * @return list of activity name strings (NOT persisted entities)
     */
    public List<String> getActivitesByVille(String ville) {
        List<String> scraped = tryScrape(ville);
        if (!scraped.isEmpty()) return scraped;
        return FALLBACK_ACTIVITIES.getOrDefault(
            ville.toLowerCase(),
            List.of("Explore the medina", "Visit local markets", "Try local cuisine")
        );
    }

    private List<String> tryScrape(String ville) {
        List<String> results = new ArrayList<>();
        try {
            String cityCode = getCityCode(ville);
            String url = "https://www.tripadvisor.fr/Attractions-" + cityCode
                       + "-Activities-" + capitalize(ville) + ".html";

            Document doc = Jsoup.connect(url)
                .userAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                         + "AppleWebKit/537.36 (KHTML, like Gecko) "
                         + "Chrome/120.0.0.0 Safari/537.36")
                .referrer("https://www.google.com")
                .timeout(8000)
                .get();

            // TripAdvisor selector — may change; fallback handles failures
            Elements cards = doc.select(".listing_title a, [data-automation='attractionName']");
            for (Element card : cards) {
                String titre = card.text().trim();
                if (!titre.isEmpty() && titre.length() < 120) {
                    results.add(titre);
                    if (results.size() >= 10) break;
                }
            }
        } catch (Exception e) {
            // Scraping blocked or failed — caller will use fallback
        }
        return results;
    }

    private String getCityCode(String ville) {
        return switch (ville.toLowerCase()) {
            case "marrakech"    -> "g293734";
            case "casablanca"   -> "g293732";
            case "fes"          -> "g293733";
            case "agadir"       -> "g293729";
            case "tanger"       -> "g293737";
            case "rabat"        -> "g293736";
            case "chefchaouen"  -> "g298549";
            case "essaouira"    -> "g293730";
            case "ouarzazate"   -> "g298548";
            default             -> "g293734"; // Marrakech fallback
        };
    }

    private String capitalize(String s) {
        if (s == null || s.isEmpty()) return s;
        return Character.toUpperCase(s.charAt(0)) + s.substring(1).toLowerCase();
    }
}
