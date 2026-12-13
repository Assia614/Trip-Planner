package com.pfe.semaine1.controller;

import com.pfe.semaine1.entity.User;
import com.pfe.semaine1.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public record UserSummary(Long id, String nom, String prenom,
                              String email, String role) {}

    private UserSummary toSummary(User u) {
        return new UserSummary(u.getId(), u.getNom(), u.getPrenom(),
                               u.getEmail(), u.getRole().name());
    }

    // ── GET /api/users/me ────────────────────────────────────────────────
    @GetMapping("/users/me")
    public ResponseEntity<UserSummary> getCurrentUser(Authentication auth) {
        User user = userRepository.findByEmail(auth.getName())
            .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));
        return ResponseEntity.ok(toSummary(user));
    }

    // ── GET /api/users ───────────────────────────────────────────────────
    @GetMapping("/users")
    public ResponseEntity<List<UserSummary>> getAllUsers() {
        return ResponseEntity.ok(
            userRepository.findAll().stream().map(this::toSummary).collect(Collectors.toList())
        );
    }

    // ── GET /api/users/search?email=xxx ──────────────────────────────────
    @GetMapping("/users/search")
    public ResponseEntity<UserSummary> searchByEmail(@RequestParam String email) {
        return userRepository.findByEmail(email)
            .map(this::toSummary)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.notFound().build());
    }

    // ── PUT /api/auth/profile ─────────────────────────────────────────────
    @PutMapping("/auth/profile")
    public ResponseEntity<UserSummary> updateProfile(
            @RequestBody Map<String, String> body,
            Authentication auth) {
        User user = userRepository.findByEmail(auth.getName())
            .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));

        if (body.containsKey("nom")    && !body.get("nom").isBlank())
            user.setNom(body.get("nom").trim());
        if (body.containsKey("prenom"))
            user.setPrenom(body.get("prenom").trim());
        if (body.containsKey("email")  && !body.get("email").isBlank()) {
            String newEmail = body.get("email").trim().toLowerCase();
            if (!newEmail.equals(user.getEmail()) &&
                userRepository.findByEmail(newEmail).isPresent())
                throw new RuntimeException("Cet email est déjà utilisé");
            user.setEmail(newEmail);
        }

        userRepository.save(user);
        return ResponseEntity.ok(toSummary(user));
    }

    // ── PUT /api/auth/password ────────────────────────────────────────────
    @PutMapping("/auth/password")
    public ResponseEntity<Map<String, String>> updatePassword(
            @RequestBody Map<String, String> body,
            Authentication auth) {
        User user = userRepository.findByEmail(auth.getName())
            .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé"));

        String ancien  = body.get("ancienMotDePasse");
        String nouveau = body.get("nouveauMotDePasse");

        if (ancien == null || nouveau == null || nouveau.length() < 6)
            throw new RuntimeException("Données invalides");

        if (!passwordEncoder.matches(ancien, user.getMotDePasse()))
            throw new RuntimeException("Mot de passe actuel incorrect");

        user.setMotDePasse(passwordEncoder.encode(nouveau));
        userRepository.save(user);
        return ResponseEntity.ok(Map.of("message", "Mot de passe modifié avec succès"));
    }
}
