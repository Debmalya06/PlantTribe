package com.planttribe;

import static com.planttribe.Db.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.*;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@SpringBootTest(
  properties = {
    "FARMER_ENABLED=false",
    "spring.datasource.url=jdbc:h2:mem:disabled;MODE=MySQL;DATABASE_TO_LOWER=TRUE",
    "spring.datasource.username=${TEST_USER:sa}",
    "spring.datasource.password=${TEST_PASSWORD:}",
    "JWT_SECRET=only-for-tests-01234567890123456789",
    "ADMIN_EMAIL=admin@example.org",
    "ADMIN_PASSWORD=fixture-password",
    "RAZORPAY_KEY_ID=rzp_test_local",
    "RAZORPAY_SECRET=fixture",
    "RAZORPAY_WEBHOOK_SECRET=fixture",
  }
)
@AutoConfigureMockMvc
class FarmerDisabledTest {

  @Autowired
  MockMvc mvc;

  @Autowired
  Db db;

  @Autowired
  com.fasterxml.jackson.databind.ObjectMapper json;

  String send(
    String path,
    String token,
    String body,
    int code
  ) throws Exception {
    var req = post("/api/" + path)
      .contentType("application/json")
      .content(body);
    if (token != null) req.header("Authorization", "Bearer " + token);
    return mvc
      .perform(req)
      .andExpect(status().is(code))
      .andReturn()
      .getResponse()
      .getContentAsString();
  }

  @Test
  void publicSignupAndExistingAccounts() throws Exception {
    mvc.perform(get("/api/features")).andExpect(status().isOk())
      .andExpect(content().json("{\"farmerEnabled\":false}", true));
    var body = new HashMap<>(Map.of("username", "member", "email", "member@example.org",
      "firstName", "New", "lastName", "Member", "password", "fixture-password"));
    for (String role : List.of("ADMIN", "FARMER")) {
      body.put("role", role);
      send("auth/register", null, json.writeValueAsString(body), 400);
    }
    body.remove("role");
    var result = json.readTree(send("auth/register", null, json.writeValueAsString(body), 200));
    assertEquals("GARDENER", result.path("role").asText());
    String gardener = "Bearer " + result.path("token").asText();
    mvc.perform(get("/api/marketplace/cart").header("Authorization", gardener)).andExpect(status().isOk());
    mvc.perform(get("/api/admin").header("Authorization", gardener)).andExpect(status().isForbidden());

    db.sql.update("update users set role='FARMER' where username='member'");
    var login = json.writeValueAsString(Map.of("username", "member", "password", "fixture-password"));
    var farmer = json.readTree(send("auth/login", null, login, 200));
    assertEquals("FARMER", farmer.path("role").asText());
    String auth = "Bearer " + farmer.path("token").asText();
    mvc.perform(get("/api/plants").header("Authorization", auth)).andExpect(status().isOk());
    for (String path : List.of("inventory", "sales"))
      mvc.perform(get("/api/marketplace/" + path).header("Authorization", auth)).andExpect(status().isForbidden());
    mvc.perform(post("/api/marketplace/products/1/archive").header("Authorization", auth)).andExpect(status().isForbidden());
  }
}
