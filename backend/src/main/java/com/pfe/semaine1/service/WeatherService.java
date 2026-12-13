package com.pfe.semaine1.service;

import com.pfe.semaine1.dto.WeatherResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * WeatherService
 *
 * Strategy:
 *  1. Try Open-Meteo forecast API (free, no key, up to 16 days ahead)
 *  2. For dates beyond 16 days: use climate seasonal averages based on month
 *
 * Open-Meteo docs: https://open-meteo.com/en/docs
 */
@Service
@RequiredArgsConstructor
public class WeatherService {

    private final RestTemplate restTemplate;

    // Geocoding: destination → coordinates
    private static final Map<String, double[]> CITY_COORDS = Map.ofEntries(
        Map.entry("marrakech",    new double[]{31.6295, -7.9811}),
        Map.entry("fes",          new double[]{34.0181, -5.0078}),
        Map.entry("casablanca",   new double[]{33.5731, -7.5898}),
        Map.entry("chefchaouen", new double[]{35.1688, -5.2636}),
        Map.entry("tanger",       new double[]{35.7595, -5.8340}),
        Map.entry("agadir",       new double[]{30.4278, -9.5981}),
        Map.entry("rabat",        new double[]{34.0209, -6.8416}),
        Map.entry("sahara",       new double[]{31.0000, -4.0000}),
        Map.entry("essaouira",    new double[]{31.5125, -9.7749}),
        Map.entry("meknes",       new double[]{33.8935, -5.5473}),
        Map.entry("ouarzazate",   new double[]{30.9189, -6.8934}),
        // International
        Map.entry("paris",        new double[]{48.8566, 2.3522}),
        Map.entry("rome",         new double[]{41.9028, 12.4964}),
        Map.entry("barcelona",    new double[]{41.3851, 2.1734}),
        Map.entry("london",       new double[]{51.5074, -0.1278}),
        Map.entry("dubai",        new double[]{25.2048, 55.2708}),
        Map.entry("istanbul",     new double[]{41.0082, 28.9784}),
        Map.entry("new york",     new double[]{40.7128, -74.0060}),
        Map.entry("tokyo",        new double[]{35.6762, 139.6503})
    );

    // Climate averages per month [tempMin, tempMax, rainProb] for Morocco (Marrakech base)
    private static final double[][] MOROCCO_CLIMATE = {
        {5, 18, 0.25},  // Jan
        {7, 20, 0.20},  // Feb
        {10, 23, 0.18}, // Mar
        {13, 27, 0.12}, // Apr
        {17, 32, 0.08}, // May
        {21, 37, 0.05}, // Jun
        {24, 40, 0.02}, // Jul
        {24, 39, 0.03}, // Aug
        {20, 34, 0.06}, // Sep
        {15, 29, 0.12}, // Oct
        {10, 22, 0.18}, // Nov
        {6,  18, 0.22}  // Dec
    };

    public WeatherResponse getWeatherForTrip(String destination, String startDate, String endDate) {
        LocalDate start = LocalDate.parse(startDate);
        LocalDate end   = LocalDate.parse(endDate);

        String destKey = destination.toLowerCase().trim();
        // Try to find matching city
        double[] coords = CITY_COORDS.entrySet().stream()
            .filter(e -> destKey.contains(e.getKey()) || e.getKey().contains(destKey.split(",")[0].toLowerCase().trim()))
            .map(Map.Entry::getValue)
            .findFirst()
            .orElse(CITY_COORDS.get("marrakech")); // default to Marrakech

        LocalDate today = LocalDate.now();
        LocalDate forecastLimit = today.plusDays(16);

        WeatherResponse response = new WeatherResponse();
        response.setDestination(destination);
        response.setStartDate(startDate);
        response.setEndDate(endDate);

        List<WeatherResponse.DayWeather> forecast;

        // If trip is within forecast window, use real API
        if (!start.isAfter(forecastLimit)) {
            LocalDate effectiveEnd = end.isAfter(forecastLimit) ? forecastLimit : end;
            forecast = fetchForecast(coords, start, effectiveEnd, destination);

            // Pad remaining days with climate averages if trip goes beyond forecast
            if (end.isAfter(forecastLimit)) {
                List<WeatherResponse.DayWeather> climatedays = buildClimateDays(
                    forecastLimit.plusDays(1), end, destination);
                forecast.addAll(climatedays);
                response.setDataSource("forecast+climate_average");
            } else {
                response.setDataSource("forecast");
            }
        } else {
            // Entirely in the future beyond forecast — use climate averages
            forecast = buildClimateDays(start, end, destination);
            response.setDataSource("climate_average");
        }

        response.setForecast(forecast);
        return response;
    }

    // ── Open-Meteo API call ──────────────────────────────────────────────────
    @SuppressWarnings("unchecked")
    private List<WeatherResponse.DayWeather> fetchForecast(
            double[] coords, LocalDate start, LocalDate end, String destination) {
        try {
            String url = String.format(
                "https://api.open-meteo.com/v1/forecast" +
                "?latitude=%.4f&longitude=%.4f" +
                "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode" +
                "&start_date=%s&end_date=%s&timezone=auto",
                coords[0], coords[1],
                start.format(DateTimeFormatter.ISO_DATE),
                end.format(DateTimeFormatter.ISO_DATE)
            );

            Map<String, Object> apiResp = restTemplate.getForObject(url, Map.class);
            if (apiResp == null) return buildClimateDays(start, end, destination);

            Map<String, Object> daily = (Map<String, Object>) apiResp.get("daily");
            List<String> dates      = (List<String>) daily.get("time");
            List<Double> maxTemps   = (List<Double>) daily.get("temperature_2m_max");
            List<Double> minTemps   = (List<Double>) daily.get("temperature_2m_min");
            List<Integer> rainProbs = (List<Integer>) daily.get("precipitation_probability_max");
            List<Integer> codes     = (List<Integer>) daily.get("weathercode");

            List<WeatherResponse.DayWeather> result = new ArrayList<>();
            for (int i = 0; i < dates.size(); i++) {
                WeatherResponse.DayWeather d = new WeatherResponse.DayWeather();
                d.setDate(dates.get(i));
                d.setTempMin(minTemps.get(i) != null ? minTemps.get(i) : 20.0);
                d.setTempMax(maxTemps.get(i) != null ? maxTemps.get(i) : 28.0);
                d.setTempAvg((d.getTempMin() + d.getTempMax()) / 2);
                int rain = rainProbs.get(i) != null ? rainProbs.get(i) : 0;
                d.setRainProbability(rain / 100.0);
                int code = codes.get(i) != null ? codes.get(i) : 0;
                d.setCondition(wmoCodeToCondition(code));
                d.setIcon(wmoCodeToIcon(code));
                d.setDescription(buildDescription(d));
                d.setActivityRecommendations(buildRecommendations(d, destination));
                result.add(d);
            }
            return result;
        } catch (Exception e) {
            // Fallback to climate averages
            return buildClimateDays(start, end, destination);
        }
    }

    // ── Climate average fallback ─────────────────────────────────────────────
    private List<WeatherResponse.DayWeather> buildClimateDays(
            LocalDate start, LocalDate end, String destination) {
        List<WeatherResponse.DayWeather> list = new ArrayList<>();
        LocalDate curr = start;
        while (!curr.isAfter(end)) {
            int month = curr.getMonthValue() - 1; // 0-indexed
            double[] climate = MOROCCO_CLIMATE[month];
            WeatherResponse.DayWeather d = new WeatherResponse.DayWeather();
            d.setDate(curr.format(DateTimeFormatter.ISO_DATE));
            d.setTempMin(climate[0]);
            d.setTempMax(climate[1]);
            d.setTempAvg((climate[0] + climate[1]) / 2);
            d.setRainProbability(climate[2]);
            d.setCondition(climate[2] > 0.3 ? "Partiellement nuageux" : "Ensoleillé");
            d.setIcon(climate[2] > 0.3 ? "🌤️" : "☀️");
            d.setDescription(buildDescription(d));
            d.setActivityRecommendations(buildRecommendations(d, destination));
            list.add(d);
            curr = curr.plusDays(1);
        }
        return list;
    }

    private String wmoCodeToCondition(int code) {
        if (code == 0) return "Clair";
        if (code <= 3) return "Partiellement nuageux";
        if (code <= 49) return "Brouillard";
        if (code <= 67) return "Pluie";
        if (code <= 77) return "Neige";
        if (code <= 82) return "Averses";
        return "Orageux";
    }

    private String wmoCodeToIcon(int code) {
        if (code == 0) return "☀️";
        if (code <= 3) return "⛅";
        if (code <= 49) return "🌫️";
        if (code <= 67) return "🌧️";
        if (code <= 77) return "❄️";
        if (code <= 82) return "🌦️";
        return "⛈️";
    }

    private String buildDescription(WeatherResponse.DayWeather d) {
        String rain = d.getRainProbability() > 0.5 ? " — probabilité de pluie élevée."
                    : d.getRainProbability() > 0.25 ? " — quelques chances de pluie."
                    : " — journée sèche.";
        return String.format("%.0f°C / %.0f°C, %s%s",
            d.getTempMin(), d.getTempMax(), d.getCondition(), rain);
    }

    private List<String> buildRecommendations(WeatherResponse.DayWeather d, String destination) {
        List<String> recs = new ArrayList<>();
        double avg = d.getTempAvg();
        double rain = d.getRainProbability();

        if (rain > 0.6) {
            recs.add("Musées et galeries d'art");
            recs.add("Cuisine locale dans un restaurant couvert");
            recs.add("Shopping dans les souks couverts");
        } else if (avg > 35) {
            recs.add("Visites matinales (avant 10h)");
            recs.add("Piscine ou activités aquatiques");
            recs.add("Dîner en terrasse le soir");
        } else if (avg > 20) {
            recs.add("Randonnée et activités de plein air");
            recs.add("Visites de monuments");
            recs.add("Balade dans la médina");
        } else {
            recs.add("Visites culturelles (musées, palais)");
            recs.add("Excursions en journée");
            recs.add("Cafés et restaurants chaleureux");
        }
        return recs;
    }
}
