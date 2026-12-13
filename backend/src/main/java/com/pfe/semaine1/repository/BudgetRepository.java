package com.pfe.semaine1.repository;

import com.pfe.semaine1.entity.Budget;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface BudgetRepository extends JpaRepository<Budget, Long> {

    // trouver le budget d'un voyage
    Optional<Budget> findByTripId(Long tripId);

    // vérifier si un voyage a déjà un budget
    boolean existsByTripId(Long tripId);
}