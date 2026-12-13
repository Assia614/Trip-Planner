package com.pfe.semaine1.repository;

import com.pfe.semaine1.entity.Message;
import com.pfe.semaine1.entity.Trip;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MessageRepository extends JpaRepository<Message, Long> {
    List<Message> findByTripOrderByDateEnvoiAsc(Trip trip);
}