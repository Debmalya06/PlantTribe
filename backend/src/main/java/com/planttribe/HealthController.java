package com.planttribe;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class HealthController {
  @GetMapping({"/health", "/api/health"})
  Map<String, String> health() {
    return Map.of("status", "ok", "revision", System.getenv().getOrDefault("APP_REVISION", "local"));
  }
}
