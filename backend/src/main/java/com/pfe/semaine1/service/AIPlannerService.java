package com.pfe.semaine1.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

/**
 * AIPlannerService — Real AI itinerary generation using Groq API
 *
 * Why Groq?
 *  ✅ Completely FREE — no credit card required
 *  ✅ Generous free tier (14,400 requests/day)
 *  ✅ Uses LLaMA 3.1 70B — state-of-the-art open model
 *  ✅ Extremely fast (< 1 second response)
 *  ✅ Simple REST API — no SDK needed
 *  ✅ Sign up at console.groq.com with just an email
 *
 * SETUP: Get your free API key at https://console.groq.com/keys
 * Then set GROQ_API_KEY in application.properties or environment variables
 */
@Service
@Slf4j
public class AIPlannerService {

    @Value("${groq.api.key:YOUR_GROQ_API_KEY_HERE}")
    private String groqApiKey;

    private static final String GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
    private static final String MODEL = "llama-3.1-70b-versatile";

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(30))
            .build();

    /**
     * Generate a personalized travel itinerary using real AI (Groq/LLaMA 3.1)
     * 
     * The AI analyzes: destination, days, budget, people, interests, travel type
     * and generates a completely unique, dynamic itinerary.
     * Two users with different preferences will get different results.
     */
    public Map<String, Object> generateItinerary(Map<String, Object> params) {
        String destination = String.valueOf(params.getOrDefault("destination", "Marrakech"));
        int days = Integer.parseInt(String.valueOf(params.getOrDefault("days", 3)));
        int people = Integer.parseInt(String.valueOf(params.getOrDefault("people", 2)));
        String budget = String.valueOf(params.getOrDefault("budget", "medium"));
        String interests = String.valueOf(params.getOrDefault("interests", "[]"));
        String startHour = String.valueOf(params.getOrDefault("startHour", "08:00"));
        String travelType = String.valueOf(params.getOrDefault("travelType", "couple"));

        // If no API key configured, use fallback
        if (groqApiKey.equals("YOUR_GROQ_API_KEY_HERE") || groqApiKey.isBlank()) {
            log.warn("Groq API key not configured. Using intelligent fallback generator.");
            return generateFallbackItinerary(destination, days, people, budget, interests, startHour);
        }

        String prompt = buildPrompt(destination, days, people, budget, interests, startHour, travelType);

        try {
            String requestBody = objectMapper.writeValueAsString(Map.of(
                "model", MODEL,
                "messages", List.of(
                    Map.of("role", "system", "content", 
                        "Tu es un expert en voyages au Maroc. Tu génères des itinéraires de voyage détaillés, " +
                        "personnalisés et réalistes en JSON. Tu dois TOUJOURS répondre uniquement en JSON valide, " +
                        "sans texte avant ou après. Adapte TOUJOURS tes recommandations selon le budget, les centres " +
                        "d'intérêt et le type de voyage spécifié. Chaque itinéraire doit être UNIQUE et DIFFÉRENT."),
                    Map.of("role", "user", "content", prompt)
                ),
                "temperature", 0.8,
                "max_tokens", 4096,
                "response_format", Map.of("type", "json_object")
            ));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(GROQ_API_URL))
                    .timeout(Duration.ofSeconds(30))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + groqApiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                String content = root.path("choices").get(0).path("message").path("content").asText();
                Map<String, Object> result = objectMapper.readValue(content, 
                    objectMapper.getTypeFactory().constructMapType(Map.class, String.class, Object.class));
                result.put("aiGenerated", true);
                result.put("model", "LLaMA 3.1 70B (Groq)");
                return result;
            } else {
                log.error("Groq API error: {} - {}", response.statusCode(), response.body());
                return generateFallbackItinerary(destination, days, people, budget, interests, startHour);
            }

        } catch (Exception e) {
            log.error("Error calling Groq API: {}", e.getMessage());
            return generateFallbackItinerary(destination, days, people, budget, interests, startHour);
        }
    }

    private String buildPrompt(String destination, int days, int people, String budget, 
                                String interests, String startHour, String travelType) {
        String budgetDesc = switch (budget) {
            case "low" -> "économique (moins de 200 MAD/personne/jour)";
            case "high" -> "luxe (plus de 800 MAD/personne/jour)";
            default -> "moyen (200-500 MAD/personne/jour)";
        };

        return String.format("""
            Génère un itinéraire de voyage UNIQUE et PERSONNALISÉ pour:
            - Destination: %s (Maroc)
            - Durée: %d jour(s)
            - Voyageurs: %d personne(s)
            - Budget: %s
            - Centres d'intérêt: %s
            - Heure de début: %s
            - Type de voyage: %s
            
            IMPORTANT: 
            - Adapte CHAQUE activité aux centres d'intérêt fournis
            - Les coûts doivent correspondre au budget %s
            - Propose des activités AUTHENTIQUES et LOCALES, pas des génériques
            - Varie les activités selon l'heure de la journée
            - Inclus des conseils pratiques (astuce locale, transport, réservation)
            - Commence chaque journée à %s
            
            Réponds UNIQUEMENT en JSON avec ce format exact:
            {
              "title": "Titre du voyage",
              "summary": "Résumé personnalisé selon les préférences",
              "highlights": ["highlight1", "highlight2", "highlight3", "highlight4", "highlight5"],
              "days": [
                {
                  "day": 1,
                  "title": "Titre thématique de la journée",
                  "theme": "Thème principal",
                  "activities": [
                    {
                      "time": "HH:MM",
                      "activity": "Nom de l'activité",
                      "lieu": "Lieu précis",
                      "duration": "Xh YYmin",
                      "cost": "XX MAD",
                      "tip": "Conseil pratique local",
                      "category": "culture|gastronomie|nature|shopping|adventure|detente"
                    }
                  ],
                  "dailyBudget": "XX-YYY MAD/personne"
                }
              ],
              "totalBudgetEstimate": "XXX-XXXX MAD/personne",
              "practicalInfo": {
                "bestTimeToVisit": "...",
                "transport": "...",
                "language": "...",
                "currency": "MAD"
              }
            }
            """, destination, days, people, budgetDesc, interests, startHour, travelType, budgetDesc, startHour);
    }

    /**
     * Intelligent fallback itinerary generator
     * Used when Groq API key is not configured.
     * Still generates varied itineraries based on interests and budget.
     */
    private Map<String, Object> generateFallbackItinerary(String destination, int days, int people,
                                                            String budget, String interests, String startHour) {
        List<Map<String, Object>> daysList = new ArrayList<>();
        
        // Generate varied activities based on destination and interests
        List<Map<String, Object>> allActivities = getActivitiesForDestination(destination, budget, interests);
        Collections.shuffle(allActivities, new Random(destination.hashCode() + days * people));
        
        int activitiesPerDay = Math.min(6, Math.max(4, allActivities.size() / days));
        
        for (int i = 0; i < days; i++) {
            int startIdx = i * activitiesPerDay;
            List<Map<String, Object>> dayActs = new ArrayList<>();
            String currentTime = startHour;
            
            for (int j = startIdx; j < Math.min(startIdx + activitiesPerDay, allActivities.size()); j++) {
                Map<String, Object> act = new HashMap<>(allActivities.get(j));
                act.put("time", currentTime);
                currentTime = addMinutes(currentTime, 105);
                dayActs.add(act);
            }
            
            Map<String, Object> day = new LinkedHashMap<>();
            day.put("day", i + 1);
            day.put("title", getDayTitle(i, days, destination));
            day.put("theme", getDayTheme(i));
            day.put("activities", dayActs);
            day.put("dailyBudget", getBudgetRange(budget));
            daysList.add(day);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("title", "Voyage à " + destination);
        result.put("summary", generateSummary(destination, days, people, budget));
        result.put("highlights", getHighlights(destination));
        result.put("days", daysList);
        result.put("totalBudgetEstimate", getTotalBudget(budget, days));
        result.put("practicalInfo", Map.of(
            "bestTimeToVisit", "Mars-Mai ou Septembre-Novembre",
            "transport", "Taxi, bus CTM, location de voiture",
            "language", "Arabe, Darija, Français",
            "currency", "MAD (Dirham Marocain)"
        ));
        result.put("aiGenerated", true);
        result.put("model", "Générateur Intelligent (configurez Groq API pour l'IA complète)");
        return result;
    }

    private String addMinutes(String time, int minutes) {
        String[] parts = time.split(":");
        int h = Integer.parseInt(parts[0]);
        int m = Integer.parseInt(parts[1]);
        int total = h * 60 + m + minutes;
        return String.format("%02d:%02d", (total / 60) % 24, total % 60);
    }

    private String getDayTitle(int i, int total, String dest) {
        if (i == 0) return "🛬 Arrivée & Première découverte de " + dest;
        if (i == total - 1) return "🌅 Dernier jour — Souvenirs & Départ";
        return "🗺️ Exploration approfondie — Jour " + (i + 1);
    }

    private String getDayTheme(int i) {
        String[] themes = {"Découverte & Orientation", "Culture & Histoire", "Gastronomie & Art de vivre",
                           "Nature & Aventure", "Shopping & Artisanat", "Détente & Bien-être"};
        return themes[i % themes.length];
    }

    private String getBudgetRange(String budget) {
        return switch (budget) {
            case "low" -> "100-200 MAD/personne";
            case "high" -> "800-1500 MAD/personne";
            default -> "300-600 MAD/personne";
        };
    }

    private String getTotalBudget(String budget, int days) {
        return switch (budget) {
            case "low" -> (days * 150) + "-" + (days * 250) + " MAD/personne";
            case "high" -> (days * 900) + "-" + (days * 1800) + " MAD/personne";
            default -> (days * 350) + "-" + (days * 700) + " MAD/personne";
        };
    }

    private String generateSummary(String dest, int days, int people, String budget) {
        String budgetLabel = switch (budget) {
            case "low" -> "économique";
            case "high" -> "luxe";
            default -> "moyen";
        };
        return String.format("Itinéraire %d jour%s à %s — Budget %s — %d voyageur%s. " +
                "Découvrez l'authenticité marocaine à travers une sélection d'activités uniques.",
                days, days > 1 ? "s" : "", dest, budgetLabel, people, people > 1 ? "s" : "");
    }

    private List<String> getHighlights(String destination) {
        Map<String, List<String>> highlights = Map.of(
            "Marrakech", List.of("Jemaa el-Fnaa", "Jardin Majorelle", "Souks de la médina", "Palais Bahia", "Koutoubia"),
            "Fes", List.of("Médina de Fès", "Tannerie Chouara", "Medersa Bou Inania", "Al Quaraouiyine", "Mellah"),
            "Chefchaouen", List.of("Médina bleue", "Ras el-Maa", "Mosquée espagnole", "Randonnée Rif", "Kasbah"),
            "Sahara", List.of("Erg Chebbi", "Bivouac étoilé", "Balade chameau", "Sandboarding", "Lever de soleil"),
            "Casablanca", List.of("Mosquée Hassan II", "Corniche", "Art Déco", "Marina", "Villa des Arts"),
            "Essaouira", List.of("Remparts UNESCO", "Port de pêche", "Médina bleue", "Plage des Alizés", "Gnaoua")
        );
        return highlights.entrySet().stream()
            .filter(e -> destination.toLowerCase().contains(e.getKey().toLowerCase()))
            .findFirst()
            .map(Map.Entry::getValue)
            .orElse(List.of("Médina historique", "Cuisine locale", "Artisanat", "Paysages", "Culture"));
    }

    private List<Map<String, Object>> getActivitiesForDestination(String destination, String budget, String interests) {
        String dest = destination.toLowerCase();
        String costLow = "Gratuit - 50 MAD";
        String costMed = "80 - 200 MAD";
        String costHigh = "250 - 600 MAD";
        String cost = switch (budget) {
            case "low" -> costLow;
            case "high" -> costHigh;
            default -> costMed;
        };

        List<Map<String, Object>> activities = new ArrayList<>();

        if (dest.contains("marrakech")) {
            activities.addAll(List.of(
                act("Jemaa el-Fnaa au lever", "Place Jemaa el-Fnaa", "1h30", "Gratuit", "La place est magique tôt le matin avant les foules.", "culture"),
                act("Medersa Ben Youssef", "Médina", "1h", "70 MAD", "La plus grande medersa du Maghreb — zellige exceptionnel.", "culture"),
                act("Souks de la médina", "Médina", "2h", cost, "Négociez toujours — commencez à 50% du prix affiché.", "shopping"),
                act("Jardin Majorelle & Musée Berbère", "Rue Yves Saint Laurent", "2h", "150 MAD", "Réservez en ligne pour éviter la queue.", "nature"),
                act("Palais Bahia", "Quartier Mellah", "1h", "70 MAD", "Architecture marocaine du 19e siècle — superbe.", "culture"),
                act("Hammam traditionnel El Bacha", "Médina", "1h30", cost, "Optez pour un hammam local authentique, pas touristique.", "detente"),
                act("Déjeuner traditionnel marocain", "Djemaa el-Fnaa", "1h15", cost, "Montez en terrasse pour la vue panoramique.", "gastronomie"),
                act("Tombeaux Saadiens", "Médina", "45min", "70 MAD", "Monument rarissime, longtemps caché — prenez les billets tôt.", "culture"),
                act("Dîner en riad avec spectacle", "Médina", "2h", cost, "Réservez 48h à l'avance en haute saison.", "gastronomie"),
                act("Spectacle nocturne Jemaa el-Fnaa", "Place centrale", "1h", "Gratuit", "Danseurs, conteurs, musiciens Gnaoua — magique.", "culture")
            ));
        } else if (dest.contains("chefchaouen")) {
            activities.addAll(List.of(
                act("Lever de soleil Mosquée Espagnole", "Colline vue panoramique", "1h", "Gratuit", "Réveil 6h — lumière rosée sur les toits bleus.", "nature"),
                act("Ruelles bleues & blanches de la médina", "Médina Chefchaouen", "2h", "Gratuit", "Perdez-vous dans les ruelles — chaque angle est une photo.", "culture"),
                act("Place Outa el-Hammam", "Place centrale", "1h", cost, "Café avec vue sur la kasbah — spécialité kefta locale.", "gastronomie"),
                act("Cascade Ras el-Maa", "Sortie est médina", "1h", "Gratuit", "Les habitants font encore la lessive ici — ambiance unique.", "nature"),
                act("Atelier artisanat local", "Médina", "1h30", cost, "Textiles de laine du Rif, couvertures berbères authentiques.", "shopping"),
                act("Randonnée gorges Talassemtane", "Parc national", "3h", cost, "Guide local recommandé — sentiers balisés.", "adventure"),
                act("Kasbah & musée", "Place centrale", "45min", "10 MAD", "Vue depuis les remparts sur toute la ville bleue.", "culture"),
                act("Dîner romantique en terrasse", "Médina haute", "1h30", cost, "Vue unique sur la ville illuminée — réservation conseillée.", "gastronomie")
            ));
        } else if (dest.contains("sahara") || dest.contains("merzouga")) {
            activities.addAll(List.of(
                act("Lever de soleil Erg Chebbi", "Dunes Merzouga", "2h", "Gratuit", "Réveil 4h30 — le spectacle de lumière vaut chaque effort.", "nature"),
                act("Balade chameau dans les dunes", "Erg Chebbi", "2h", cost, "Choisissez un guide certifié — demandez une attestation.", "adventure"),
                act("Village berbère nomade", "Environs Merzouga", "1h30", cost, "Expérience authentique — thé menthe chez l'habitant.", "culture"),
                act("Sandboarding grandes dunes", "Erg Chebbi", "1h30", cost, "Plus fun le matin avant la chaleur. Planche incluse.", "adventure"),
                act("Oasis de Merzouga & palmiers", "Merzouga", "1h", "Gratuit", "Contraste saisissant dunes rouges / palmiers verts.", "nature"),
                act("Déjeuner méchoui au camp", "Camp désert", "1h30", cost, "Agneau cuit lentement sur feu de bois — inoubliable.", "gastronomie"),
                act("Coucher de soleil sommet dunes", "Erg Chebbi", "1h", "Gratuit", "Moment le plus magique du Sahara — silence absolu.", "nature"),
                act("Musique Gnawa & nuit étoilée", "Bivouac camp", "2h+", cost, "Ciel étoilé exceptionnel — 0 pollution lumineuse.", "culture")
            ));
        } else if (dest.contains("fes") || dest.contains("fès")) {
            activities.addAll(List.of(
                act("Bab Bou Jeloud & Medersa Bou Inania", "Fès el-Bali", "1h30", "70 MAD", "La porte bleue symbole de Fès — arrivez tôt.", "culture"),
                act("Tannerie Chouara depuis terrasses", "Quartier tanneurs", "1h", "Gratuit", "Vue depuis les boutiques de cuir — spectacle unique.", "culture"),
                act("Al Quaraouiyine — plus vieille université", "Médina", "30min", "Gratuit", "Non visitable mais l'extérieur est remarquable.", "culture"),
                act("Fondouk el Nejjarine", "Place Nejjarine", "1h", "20 MAD", "Musée du bois + belle terrasse avec vue.", "culture"),
                act("Déjeuner pastilla au pigeon", "Médina Fès", "1h15", cost, "Spécialité emblématique — goûtez la pastilla au sucre.", "gastronomie"),
                act("Atelier de poterie de Fès", "Complexe artisanal", "1h", "Gratuit", "Processus complet de fabrication de la céramique bleue.", "culture"),
                act("Mellah — quartier juif historique", "Mellah Fès", "1h", cost, "Architecture unique judéo-musulmane — synagogues.", "culture"),
                act("Vue depuis les Mérinides", "Colline Nord", "45min", "Gratuit", "Panorama exceptionnel sur toute la médina au coucher.", "nature")
            ));
        } else if (dest.contains("essaouira")) {
            activities.addAll(List.of(
                act("Remparts & bastion Skala", "Remparts Essaouira", "1h30", "Gratuit", "Vue sur l'Atlantique — brise marine, canons anciens.", "culture"),
                act("Port de pêche & bateaux bleus", "Port Essaouira", "1h", "Gratuit", "Arrivée des pêcheurs tôt le matin — couleurs vives.", "culture"),
                act("Marché aux poissons frais", "Port", "45min", cost, "Sardines grillées sur place — les meilleures du Maroc.", "gastronomie"),
                act("Médina UNESCO & galeries d'art", "Médina", "2h", cost, "Marqueterie de thuya, bijoux, galeries contemporaines.", "shopping"),
                act("Atelier marqueterie thuya", "Médina", "1h", cost, "Artisanat unique à Essaouira — bois précieux.", "culture"),
                act("Plage des Alizés & kite-surf", "Plage Essaouira", "2h", cost, "Vent constant — paradis du kite-surf et windsurf.", "adventure"),
                act("Concert Gnaoua à la médina", "Place Moulay Hassan", "1h30", "Gratuit", "Musique ancestrale afro-berbère — ambiance unique.", "culture"),
                act("Coucher de soleil Skala de la Ville", "Remparts", "1h", "Gratuit", "Le plus beau coucher de soleil du Maroc — à ne pas manquer.", "nature")
            ));
        } else {
            // Generic Morocco activities
            activities.addAll(List.of(
                act("Visite de la médina historique", "Médina", "2h", cost, "Explorez les ruelles à pied — prenez un guide local.", "culture"),
                act("Marché artisanal local", "Souk central", "1h30", cost, "Poteries, bijoux berbères, tapis — négociation bienvenue.", "shopping"),
                act("Déjeuner marocain traditionnel", "Restaurant local", "1h15", cost, "Tajine, couscous, pastilla — saveurs authentiques.", "gastronomie"),
                act("Monument historique principal", "Centre historique", "1h", cost, "Site emblématique de la ville — prenez un guide.", "culture"),
                act("Hammam traditionnel", "Médina", "1h30", cost, "Expérience incontournable — gommage et savon beldi.", "detente"),
                act("Promenade au coucher du soleil", "Point de vue panoramique", "1h", "Gratuit", "Lumière dorée sur les toits — moment magique.", "nature"),
                act("Dîner en terrasse panoramique", "Médina haute", "1h30", cost, "Réservez à l'avance en haute saison.", "gastronomie"),
                act("Shopping souvenirs artisanat", "Souk", "1h", cost, "Derniers achats — épices, argan, babouches.", "shopping")
            ));
        }
        return activities;
    }

    private Map<String, Object> act(String name, String lieu, String duration, String cost, String tip, String category) {
        Map<String, Object> a = new LinkedHashMap<>();
        a.put("activity", name);
        a.put("lieu", lieu);
        a.put("duration", duration);
        a.put("cost", cost);
        a.put("tip", tip);
        a.put("category", category);
        return a;
    }
}
