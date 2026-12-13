package com.pfe.semaine1.controller;

import com.pfe.semaine1.dto.BudgetRequest;
import com.pfe.semaine1.dto.BudgetResponse;
import com.pfe.semaine1.service.BudgetService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/budgets")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class BudgetController {

    private final BudgetService budgetService;

    // Admin crée le budget d'un voyage
    @PostMapping
    public ResponseEntity<BudgetResponse> createBudget(
            @Valid @RequestBody BudgetRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(budgetService.createBudget(request));
    }

    // Récupérer le budget d'un voyage
    @GetMapping("/trip/{tripId}")
    public ResponseEntity<BudgetResponse> getBudgetByTrip(
            @PathVariable Long tripId) {
        return ResponseEntity.ok(budgetService.getBudgetByTrip(tripId));
    }

    // Ajouter une dépense
    @PutMapping("/trip/{tripId}/depense")
    public ResponseEntity<BudgetResponse> addDepense(
            @PathVariable Long tripId,
            @RequestParam Double montant) {
        return ResponseEntity.ok(budgetService.updateDepense(tripId, montant));
    }
}
