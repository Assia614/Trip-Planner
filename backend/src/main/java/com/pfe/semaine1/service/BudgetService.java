package com.pfe.semaine1.service;

import com.pfe.semaine1.dto.BudgetRequest;
import com.pfe.semaine1.dto.BudgetResponse;
import com.pfe.semaine1.entity.Budget;
import com.pfe.semaine1.entity.Trip;
import com.pfe.semaine1.repository.BudgetRepository;
import com.pfe.semaine1.repository.TripRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BudgetService {

    private final BudgetRepository budgetRepository;
    private final TripRepository   tripRepository;

    @Transactional
    public BudgetResponse createBudget(BudgetRequest request) {
        Trip trip = tripRepository.findById(request.getTripId())
            .orElseThrow(() -> new RuntimeException("Trip non trouvé"));

        Double total       = request.getMontantTotal();
        Double transport   = total * (request.getPourcentageTransport()   / 100.0);
        Double hebergement = total * (request.getPourcentageHebergement() / 100.0);
        Double activites   = total * (request.getPourcentageActivites()   / 100.0);
        Double nourriture  = total * (request.getPourcentageNourriture()  / 100.0);

        Budget budget = Budget.builder()
            .montantTotal(total)
            .transport(transport)
            .hebergement(hebergement)
            .activites(activites)
            .nourriture(nourriture)
            .depenseActuelle(0.0)
            .trip(trip)
            .build();

        return toResponse(budgetRepository.save(budget));
    }

    @Transactional(readOnly = true)
    public BudgetResponse getBudgetByTrip(Long tripId) {
        Budget budget = budgetRepository.findByTripId(tripId)
            .orElseThrow(() -> new RuntimeException("Budget non trouvé"));
        return toResponse(budget);
    }

    @Transactional
    public BudgetResponse updateDepense(Long tripId, Double montantDepense) {
        Budget budget = budgetRepository.findByTripId(tripId)
            .orElseThrow(() -> new RuntimeException("Budget non trouvé"));
        budget.setDepenseActuelle(budget.getDepenseActuelle() + montantDepense);
        return toResponse(budgetRepository.save(budget));
    }

    private BudgetResponse toResponse(Budget b) {
        Double reste = b.getMontantTotal() - b.getDepenseActuelle();
        return BudgetResponse.builder()
            .id(b.getId())
            .montantTotal(b.getMontantTotal())
            .transport(b.getTransport())
            .hebergement(b.getHebergement())
            .activites(b.getActivites())
            .nourriture(b.getNourriture())
            .depenseActuelle(b.getDepenseActuelle())
            .resteADepenser(reste)
            .tripId(b.getTrip().getId())
            .tripTitre(b.getTrip().getTitre())
            .build();
    }
}
