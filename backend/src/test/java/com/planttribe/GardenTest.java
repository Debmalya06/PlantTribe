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
    "FARMER_ENABLED=true",
    "PLANT_ID_CREDIT_LIMIT=4",
    "PLANT_ID_USER_LIMIT=2",
    "spring.datasource.url=${TEST_DATABASE:jdbc:h2:mem:test;MODE=MySQL;DATABASE_TO_LOWER=TRUE}",
    "spring.datasource.username=${TEST_USER:sa}",
    "spring.datasource.password=${TEST_PASSWORD:}",
    "JWT_SECRET=only-for-tests-01234567890123456789",
    "WEB_URL=http://localhost:5173,https://frontend.example.test",
    "ADMIN_EMAIL=admin@example.org",
    "ADMIN_PASSWORD=fixture-password",
    "RAZORPAY_KEY_ID=rzp_test_local",
    "RAZORPAY_SECRET=fixture",
    "RAZORPAY_WEBHOOK_SECRET=fixture",
  }
)
@AutoConfigureMockMvc
class GardenTest {
  @Test
  void healthChecksArePublic() throws Exception {
    for (String path : List.of("/health", "/api/health")) {
      mvc.perform(get(path))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ok"))
        .andExpect(jsonPath("$.revision").isString());
    }
  }

  @org.springframework.test.context.bean.override.mockito.MockitoBean GardenAdvisor advisor;

  @Test
  @org.junit.jupiter.api.condition.EnabledIfSystemProperty(named="test.freeRouter", matches="true")
  void liveChatHistory() throws Exception {
    var settings = new Properties();
    try (var stream = java.nio.file.Files.newInputStream(java.nio.file.Path.of("../config/application.properties"))) {
      settings.load(stream);
    }
    var live = new GardenAdvisor(settings.getProperty("LLM_API_KEY",""),"openrouter/free","openrouter");
    org.mockito.Mockito.when(advisor.enabled()).thenReturn(live.enabled());
    org.mockito.Mockito.when(advisor.reply(org.mockito.ArgumentMatchers.anyList()))
      .thenAnswer(call -> live.reply(call.getArgument(0)));
    String owner = user("chatfixture","GARDENER");
    String base = "ai/conversations";
    String path = base+"/"+json.readTree(send(base,owner,"{}",200)).get("id")+"/messages";
    send(path,owner,"{\"question\":\"Why are my plant’s leaves turning yellow?\"}",200);
    mvc.perform(get("/api/"+path).header("Authorization","Bearer "+owner))
      .andExpect(status().isOk()).andExpect(jsonPath("$[0].answer").isNotEmpty());
  }

  @Test void privateGardenChat() throws Exception {
    org.mockito.Mockito.when(advisor.provider()).thenReturn("Test provider");
    String owner = user("chatowner","GARDENER"), other = user("chatother","GARDENER");
    String plant = send("plants",owner,"{\"name\":\"Rose\",\"plantingDate\":\"2025-01-01\",\"currentStage\":\"FLOWERING\",\"plantType\":\"FLOWERING\"}",200);
    String body = "{\"plantId\":"+json.readTree(plant).get("id")+"}";
    String base = "ai/conversations";
    send(base,other,body,404);
    String path = base+"/"+json.readTree(send(base,owner,body,200)).get("id")+"/messages";
    String question = "{\"question\":\"When should I water?\"}";
    send(path,other,question,404);
    mvc.perform(get("/api/"+path).header("Authorization","Bearer "+other)).andExpect(status().isNotFound());
    send(path,owner,question,503);
    String list = "{\"question\":\"my current plannts\"}";
    String general = base+"/"+json.readTree(send(base,owner,"{}",200)).get("id")+"/messages";
    String separate = base+"/"+json.readTree(send(base,other,"{}",200)).get("id")+"/messages";
    org.junit.jupiter.api.Assertions.assertTrue(send(general,owner,list,200).contains("Rose"));
    org.junit.jupiter.api.Assertions.assertTrue(send(separate,other,list,200).contains("No plants saved"));
    org.mockito.Mockito.when(advisor.enabled()).thenReturn(true);
    org.mockito.Mockito.when(advisor.reply(org.mockito.ArgumentMatchers.anyList())).thenAnswer(call -> {
      org.junit.jupiter.api.Assertions.assertTrue(call.getArgument(0).toString().contains("Rose"));
      return "Check soil first";
    });
    send(path,owner,question,200);
    mvc.perform(get("/api/"+base).header("Authorization","Bearer "+owner))
      .andExpect(status().isOk()).andExpect(jsonPath("$.threads[1].title").value("When should I water?"));
    mvc.perform(get("/api/"+path).header("Authorization","Bearer "+owner))
      .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
      .andExpect(jsonPath("$[0].answer").value("Check soil first"));
  }

  @Test void corsAllowsConfiguredFrontendOriginsForBearerAuth() throws Exception {
    for (String origin : List.of("http://localhost:5173", "https://frontend.example.test")) {
      mvc.perform(
        options("/api/auth/login")
          .header("Origin", origin)
          .header("Access-Control-Request-Method", "POST")
          .header("Access-Control-Request-Headers", "authorization,content-type")
      )
        .andExpect(status().isOk())
        .andExpect(header().string("Access-Control-Allow-Origin", origin));
    }
  }
  @Autowired DoctorBudget doctorBudget;

  @Test void automaticDoctorWithoutCloud() throws Exception {
    var token = user("doctorlocal", "GARDENER");
    var image = new java.awt.image.BufferedImage(150,150,1);
    var random = new Random(12);
    for (int y=0;y<150;y++)
      for (int x=0;x<150;x++) image.setRGB(x,y,random.nextInt());
    var out = new java.io.ByteArrayOutputStream();
    javax.imageio.ImageIO.write(image,"png",out);
    mvc.perform(multipart("/api/diagnose-plant").file("file",out.toByteArray())
      .file("leaf",out.toByteArray()).header("Authorization","Bearer "+token))
      .andExpect(status().isOk()).andExpect(jsonPath("$.cloud").value("not_requested"))
      .andExpect(jsonPath("$.candidates").isArray())
      .andExpect(jsonPath("$.candidates").isEmpty())
      .andExpect(jsonPath("$.health").value("inconclusive"));
  }

  @Test void atomicReservation() throws Exception {
    var pool = java.util.concurrent.Executors.newFixedThreadPool(2);
    try {
      var one = pool.submit(() -> doctorBudget.reserve(901, "same"));
      var two = pool.submit(() -> doctorBudget.reserve(901, "same"));
      var results = Arrays.asList(one.get(), two.get());
      assertTrue(results.contains(null));
      assertTrue(results.contains("pending"));
      doctorBudget.complete(901, "same", "{}");
      assertEquals("{}", doctorBudget.reserve(901, "same"));
      assertEquals("user_budget", doctorBudget.reserve(901, "another"));
      assertNull(doctorBudget.reserve(902, "same"));
      doctorBudget.complete(902, "same", "outage");
      assertEquals("budget", doctorBudget.reserve(902, "same"));
      assertEquals("budget", doctorBudget.reserve(903, "third"));
    } finally {
      pool.shutdownNow();
    }
  }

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

  String user(String name, String role) throws Exception {
    var r = send(
      "auth/register",
      null,
      json.writeValueAsString(
        Map.of(
          "firstName",
          "Demo",
          "lastName",
          "Garden",
          "username",
          name,
          "email",
          name + "@example.org",
          "password",
          "fixture-password",
          "role",
          role
        )
      ),
      200
    );
    return json.readTree(r).get("token").asText();
  }

  com.fasterxml.jackson.databind.JsonNode loginAs(
    String username
  ) throws Exception {
    return json.readTree(
      send(
        "auth/login",
        null,
        json.writeValueAsString(
          Map.of("username", username, "password", "fixture-password")
        ),
        200
      )
    );
  }

  void changeRole(
    String token,
    long id,
    String role,
    int status
  ) throws Exception {
    mvc
      .perform(
        put("/api/admin/users/" + id + "/role")
          .header("Authorization", "Bearer " + token)
          .contentType("application/json")
          .content(json.writeValueAsString(Map.of("role", role)))
      )
      .andExpect(status().is(status));
  }

  @Test
  void protectedAdminRoles() throws Exception {
    var admin = loginAs("admin").get("token").asText();
    long root = (long) db
      .one("select id from users where username='admin'")
      .get("id");
    changeRole(admin, root, "GARDENER", 400);
    for (String original : List.of("GARDENER", "FARMER")) {
      String name = "member" + original;
      var ordinary = user(name, original);
      long id = (long) db
        .one("select id from users where username=?", name)
        .get("id");
      changeRole(ordinary, id, "ADMIN", 403);
      changeRole(admin, id, "OWNER", 400);
      changeRole(admin, id, original, 400);
      send("admin/users/" + id, admin, "{}", 200);
      changeRole(admin, id, "ADMIN", 400);
      send("admin/users/" + id, admin, "{}", 200);
      var old = loginAs(name);
      changeRole(admin, id, "ADMIN", 400);
      var access = old.get("token").asText();
      String path = "me/admin-applications";
      send(path, access, "{\"reason\":\"  \"}", 400);
      send(path, access, "{\"reason\":\"I can help moderate listings\"}", 200);
      send(path, access, "{\"reason\":\"Duplicate\"}", 400);
      String review =
        "admin/applications/" +
        db
          .one(
            "select id from admin_applications where applicant_id=? and status='PENDING'",
            id
          )
          .get("id") +
        "/review";
      String approve = "{\"decision\":\"APPROVED\"}";
      send(review, access, approve, 403);
      send(
        review,
        admin,
        "{\"decision\":\"REJECTED\",\"feedback\":\"Please clarify\"}",
        200
      );
      send(review, admin, approve, 400);
      assertEquals(
        original,
        db.one("select role from users where id=?", id).get("role")
      );
      send(
        path,
        access,
        "{\"reason\":\"I can review product reports daily\"}",
        200
      );
      review =
        "admin/applications/" +
        db
          .one(
            "select id from admin_applications where applicant_id=? and status='PENDING'",
            id
          )
          .get("id") +
        "/review";
      send(review, admin, approve, 200);
      send(review, admin, approve, 400);
      changeRole(admin, id, "ADMIN", 400);
      mvc
        .perform(
          get("/api/me").header(
            "Authorization",
            "Bearer " + old.get("token").asText()
          )
        )
        .andExpect(status().isUnauthorized());
      send(
        "auth/refresh",
        null,
        json.writeValueAsString(
          Map.of("refreshToken", old.get("refreshToken").asText())
        ),
        404
      );
      var elevated = loginAs(name);
      assertEquals("ADMIN", elevated.get("role").asText());
      String token = elevated.get("token").asText();
      mvc
        .perform(get("/api/admin").header("Authorization", "Bearer " + token))
        .andExpect(status().isOk());
      changeRole(token, root, "FARMER", 400);
      changeRole(token, id, original, 400);
      changeRole(
        admin,
        id,
        original.equals("FARMER") ? "GARDENER" : "FARMER",
        400
      );
      changeRole(admin, id, original, 200);
      mvc
        .perform(get("/api/admin").header("Authorization", "Bearer " + token))
        .andExpect(status().isUnauthorized());
      send(
        "auth/refresh",
        null,
        json.writeValueAsString(
          Map.of("refreshToken", elevated.get("refreshToken").asText())
        ),
        404
      );
      assertEquals(original, loginAs(name).get("role").asText());
      assertEquals(
        2,
        db
          .rows(
            "select id from audit_logs where user_id=? and details like ?",
            root,
            "Changed role for " + name + " %"
          )
          .size()
      );
    }
  }

  @Test
  void androidRefreshPersistsAndLogoutRevokesIt() throws Exception {
    user("phoneuser", "GARDENER");
    var login=json.readTree(send("auth/login",null,
        "{\"username\":\"phoneuser\",\"password\":\"fixture-password\",\"android\":true}",200));
    var rotated=json.readTree(send("auth/refresh",null,json.writeValueAsString(
        Map.of("refreshToken",login.path("refreshToken").asText())),200));
    assertTrue(rotated.path("sessionExpiresAt").asLong() > System.currentTimeMillis()+360L*86400000);
    send("auth/logout",rotated.path("token").asText(),"{}",200);
    send("auth/refresh",null,json.writeValueAsString(Map.of("refreshToken",rotated.path("refreshToken").asText())),404);
  }

  @Test
  void loginRefreshAndRoles() throws Exception {
    user("rotate", "GARDENER");
    var r = json.readTree(
      send(
        "auth/login",
        null,
        "{\"username\":\"rotate\",\"password\":\"fixture-password\"}",
        200
      )
    );
    var body = json.writeValueAsString(
      Map.of("refreshToken", r.get("refreshToken").asText())
    );
    var renewed=json.readTree(send("auth/refresh", null, body, 200));
    assertTrue(renewed.path("sessionExpiresAt").asLong() <= System.currentTimeMillis()+86400000);
    assertTrue(renewed.path("sessionExpiresAt").asLong() <= r.path("sessionExpiresAt").asLong()+1000);
    send("auth/refresh", null, body, 404);
    mvc
      .perform(
        get("/api/admin").header(
          "Authorization",
          "Bearer " + r.get("token").asText()
        )
      )
      .andExpect(status().isForbidden());
  }

  @Test
  void privateGarden() throws Exception {
    mvc.perform(get("/api/plants")).andExpect(status().isUnauthorized());
    var a = user("garden", "GARDENER");
    var b = user("neighbour", "FARMER");
    send("auth/register", null, "{\"role\":\"ADMIN\"}", 400);
    String plant = send(
      "plants",
      a,
      "{\"name\":\"Rose\",\"plantingDate\":\"2025-01-01\",\"currentStage\":\"FLOWERING\",\"plantType\":\"FLOWERING\",\"wateringFrequency\":3}",
      200
    );
    long id = json.readTree(plant).get("id").asLong();
    send("plants/" + id + "/care", b, "{\"kind\":\"Water\"}", 404);
    send("plants/" + id + "/care", a, "{\"kind\":\"Water\"}", 200);
    assertEquals(
      LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(3),
      db.sql.queryForObject(
        "select due from reminders where plant_id=?",
        LocalDate.class,
        id
      )
    );
    send("auth/logout", a, "{}", 200);
    mvc
      .perform(get("/api/plants").header("Authorization", "Bearer " + a))
      .andExpect(status().isUnauthorized());
  }

  @Test
  void concurrentReservationAndReplay() throws Exception {
    String seller = user("seller", "FARMER");
    String m = "marketplace/";
    long pid = json
      .readTree(
        send(
          m + "products",
          seller,
          "{\"name\":\"Mint\",\"description\":\"Fresh\",\"price\":42,\"quantity\":1,\"category\":\"Seeds\"}",
          200
        )
      )
      .get("id")
      .asLong();
    var pool = java.util.concurrent.Executors.newFixedThreadPool(2);
    var jobs = new ArrayList<java.util.concurrent.Callable<Integer>>();
    for (String name : List.of("buyerA", "buyerB")) {
      var token = user(name, "GARDENER");
      send("addresses", token, "{\"details\":\"Demo address\"}", 200);
      long addr = db.sql.queryForObject(
        "select max(id) from addresses",
        Long.class
      );
      send(
        m + "cart",
        token,
        "{\"quantity\":1,\"productId\":" + pid + "}",
        200
      );
      jobs.add(() ->
        mvc
          .perform(
            post("/api/" + m + "orders/create")
              .header("Authorization", "Bearer " + token)
              .contentType("application/json")
              .content("{\"addressId\":" + addr + "}")
          )
          .andReturn()
          .getResponse()
          .getStatus()
      );
    }
    try {
      var results = pool.invokeAll(jobs);
      assertEquals(600, results.get(0).get() + results.get(1).get());
    } finally {
      pool.shutdown();
    }
    assertEquals(
      0,
      db.sql.queryForObject(
        "select quantity from products where id=?",
        Integer.class,
        pid
      )
    );
    assertEquals(
      1,
      db.sql.update("update orders set gateway_id='order_fixture'")
    );
    String body =
      "{\"event\":\"payment.captured\",\"payload\":{\"payment\":{\"entity\":{\"id\":\"payment_fixture\",\"order_id\":\"order_fixture\",\"amount\":4200,\"currency\":\"INR\",\"status\":\"captured\"}}}}";
    var mac = javax.crypto.Mac.getInstance("HmacSHA256");
    mac.init(
      new javax.crypto.spec.SecretKeySpec("fixture".getBytes(), "HmacSHA256")
    );
    var sig = HexFormat.of().formatHex(mac.doFinal(body.getBytes()));
    for (int i = 0; i < 2; i++) mvc
      .perform(
        post("/api/" + m + "payments/webhook")
          .contentType("application/json")
          .content(body)
          .header("X-Razorpay-Signature", sig)
      )
      .andExpect(status().isOk());
    assertEquals(
      1,
      db.sql.queryForObject(
        "select count(*) from orders where payment_status='PAID'",
        Integer.class
      )
    );
    long order = db.sql.queryForObject(
      "select id from orders where payment_status='PAID'",
      Long.class
    );
    mvc
      .perform(
        put("/api/marketplace/sales/" + order)
          .header("Authorization", "Bearer " + seller)
          .contentType("application/json")
          .content("{\"status\":\"PROCESSING\"}")
      )
      .andExpect(status().isOk());
    assertEquals(
      "PROCESSING",
      db.sql.queryForObject(
        "select status from orders where id=?",
        String.class,
        order
      )
    );
  }
}
