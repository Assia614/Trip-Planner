package com.pfe.semaine1.dto;

import lombok.Data;
import java.util.List;

@Data
public class WeatherResponse {
    private String destination;
    private String startDate;
    private String endDate;
    private List<DayWeather> forecast;
    private String dataSource; // "forecast" or "climate_average"

    @Data
    public static class DayWeather {
        private String date;
        private double tempMin;
        private double tempMax;
        private double tempAvg;
        private String condition;
        private String icon;
        private double rainProbability;
        private String description;
        private List<String> activityRecommendations;
    }
}
