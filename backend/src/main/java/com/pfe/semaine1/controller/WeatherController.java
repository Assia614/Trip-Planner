package com.pfe.semaine1.controller;

import com.pfe.semaine1.dto.WeatherResponse;
import com.pfe.semaine1.entity.Trip;
import com.pfe.semaine1.repository.TripRepository;
import com.pfe.semaine1.service.WeatherService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/weather")
@RequiredArgsConstructor
public class WeatherController {

    private final WeatherService weatherService;
    private final TripRepository tripRepository;

    /**
     * GET /api/weather/trip/{tripId}
     * Returns weather forecast for the trip's destination and dates.
     */
    @GetMapping("/trip/{tripId}")
    public ResponseEntity<WeatherResponse> getWeatherForTrip(@PathVariable Long tripId) {
        Trip trip = tripRepository.findById(tripId)
            .orElseThrow(() -> new RuntimeException("Voyage non trouvé"));

        if (trip.getDateDebut() == null || trip.getDateFin() == null) {
            return ResponseEntity.badRequest().build();
        }

        // Use winning destination if voted, otherwise primary
        String dest = trip.getDestinationGagnante() != null
            ? trip.getDestinationGagnante()
            : trip.getDestination();

        WeatherResponse resp = weatherService.getWeatherForTrip(
            dest,
            trip.getDateDebut().toString(),
            trip.getDateFin().toString()
        );
        return ResponseEntity.ok(resp);
    }

    /**
     * GET /api/weather?destination=Marrakech&startDate=2025-07-10&endDate=2025-07-15
     * Direct weather query without trip.
     */
    @GetMapping
    public ResponseEntity<WeatherResponse> getWeather(
            @RequestParam String destination,
            @RequestParam String startDate,
            @RequestParam String endDate) {
        return ResponseEntity.ok(weatherService.getWeatherForTrip(destination, startDate, endDate));
    }
}
