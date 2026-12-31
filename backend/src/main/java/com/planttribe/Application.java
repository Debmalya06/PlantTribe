package com.planttribe;

import static com.planttribe.Db.*;

import jakarta.persistence.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.*;
import org.springframework.context.annotation.Bean;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.cors.*;
import org.springframework.web.multipart.MultipartFile;

@SpringBootApplication
@EnableScheduling
public class Application {

  public static void main(String[] args) {
    SpringApplication.run(Application.class, args);
  }

  @Bean
  BCryptPasswordEncoder encoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  SecretKeySpec key(@Value("${JWT_SECRET}") String secret) {
    return new SecretKeySpec(
      secret.getBytes(StandardCharsets.UTF_8),
      "HmacSHA256"
    );
  }

  @Bean
  JwtDecoder decoder(SecretKeySpec key, Accounts accounts) {
    var decoder = NimbusJwtDecoder.withSecretKey(key).build();
    return token -> {
      var jwt = decoder.decode(token);
      var user = accounts
        .findById(Long.valueOf(jwt.getSubject()))
        .orElseThrow(() -> new BadJwtException("Invalid session"));
      if (
        !user.active ||
        user.revision !=
          jwt.getClaimAsString("rev").transform(Integer::parseInt)
      ) throw new BadJwtException("Session ended");
      return jwt;
    };
  }

  @Bean
  SecurityFilterChain security(
    HttpSecurity http,
    @Value("${planttribe.frontend-url}") String urls
  ) throws Exception {
    var cors = new CorsConfiguration();
    cors.setAllowedOrigins(
      Arrays.stream(urls.split(","))
        .map(String::trim)
        .filter(origin -> !origin.isEmpty())
        .toList()
    );
    cors.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
    cors.setAllowedHeaders(List.of("Content-Type", "Authorization"));
    return http
      .cors(c -> c.configurationSource(r -> cors))
      .csrf(c -> c.disable())
      .sessionManagement(s ->
        s.sessionCreationPolicy(
          org.springframework.security.config.http.SessionCreationPolicy.STATELESS
        )
      )
      .authorizeHttpRequests(a ->
        a
          .requestMatchers(
            "/api/auth/register",
            "/api/auth/login",
            "/api/auth/refresh",
            "/api/auth/forgot",
            "/api/auth/reset",
            "/api/auth/verify",
            "/api/marketplace/payments/webhook",
            "/swagger-ui/**",
            "/swagger-ui.html",
            "/v3/api-docs/**",
            "/error"
          )
          .permitAll()
          .requestMatchers(
            HttpMethod.GET,
            "/api/marketplace/products",
            "/api/marketplace/products/*",
            "/api/categories",
            "/api/guides",
            "/api/features",
            "/api/android/update",
            "/health",
            "/api/health"
          )
          .permitAll()
          .anyRequest()
          .authenticated()
      )
      .oauth2ResourceServer(o -> o.jwt(j -> {}))
      .build();
  }

  @Bean
  ApplicationRunner setup(
    Accounts users,
    BCryptPasswordEncoder encoder,
    @Value("${ADMIN_PASSWORD:}") String password,
    @Value("${ADMIN_EMAIL:}") String email
  ) {
    return args -> {
      if (
        !password.isBlank() &&
        !email.isBlank() &&
        users.findByUsername("admin").isEmpty()
      ) {
        checkPassword(password);
        Account a = new Account();
        a.username = "admin";
        a.firstName = "Team";
        a.email = email;
        a.password = encoder.encode(password);
        a.role = "ADMIN";
        users.save(a);
      }
    };
  }
}

@Entity
@Table(name = "users")
class Account {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  Long id;

  String username, email, firstName, lastName, phoneNumber, password, role;
  boolean active = true;
  int revision;
}

interface Accounts
  extends org.springframework.data.jpa.repository.JpaRepository<Account, Long>
{
  Optional<Account> findByUsername(String username);
}
