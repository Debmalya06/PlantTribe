package com.planttribe;

import static com.planttribe.Db.*;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
@Transactional
class Auth {

  @Autowired
  Db db;

  @Autowired
  Accounts users;

  @Autowired
  BCryptPasswordEncoder encoder;

  @Autowired
  SecretKeySpec key;

  @Value("${planttribe.frontend-url}")
  String web;

  @Value("${JWT_SECONDS:900}")
  long ttl;

  @GetMapping("/features")
  Map<String, Boolean> features() {
    return Map.of("farmerEnabled", db.farmerEnabled);
  }

  record Registration(
    @Pattern(regexp = "[a-zA-Z0-9_]{3,50}") @NotNull String username,
    @NotBlank @Email String email,
    @NotBlank String firstName,
    @NotBlank String lastName,
    @Pattern(regexp = "[+0-9 -]{0,24}") String phoneNumber,
    String password,
    @Pattern(regexp = "FARMER|GARDENER") String role,
    boolean android
  ) {}

  @PostMapping("/auth/register")
  Object register(@Valid @RequestBody Registration r) {
    checkPassword(r.password);
    check(!"admin".equalsIgnoreCase(r.username), "Reserved username");
    var u = new Account();
    u.username = r.username;
    u.email = r.email.toLowerCase();
    u.firstName = r.firstName;
    u.lastName = r.lastName;
    u.phoneNumber = r.phoneNumber;
    boolean farmer = "FARMER".equals(r.role);
    check(!farmer || db.farmerEnabled, "Farmer registration is disabled");
    u.role = farmer ? "FARMER" : "GARDENER";
    u.password = encoder.encode(r.password);
    users.saveAndFlush(u);
    return session(u,r.android,null);
  }

  record Login(@NotBlank String username, @NotBlank String password, boolean android) {}

  @PostMapping("/auth/login")
  Object login(@Valid @RequestBody Login r) {
    var u = users
      .findByUsername(r.username)
      .orElseThrow(SecurityException::new);
    if (
      !u.active || !encoder.matches(r.password, u.password)
    ) throw new SecurityException();
    return session(u,r.android,null);
  }

  String digest(String s) {
    try {
      return HexFormat.of().formatHex(
        MessageDigest.getInstance("SHA-256").digest(
          s.getBytes(StandardCharsets.UTF_8)
        )
      );
    } catch (Exception e) {
      throw new SecurityException();
    }
  }

  String issue(long id, String kind, long seconds) {
    return issue(id,kind,Instant.now().plusSeconds(seconds));
  }

  String issue(long id, String kind, Instant expires) {
    String t = UUID.randomUUID().toString() + UUID.randomUUID();
    db.sql.update(
      "insert into tokens values (?,?,?,?)",
      digest(t),
      id,
      kind,
      java.sql.Timestamp.from(expires)
    );
    return t;
  }

  long consume(String token, String kind) {
    var hash = digest(token);
    var r = db.one(
      "select user_id from tokens where digest=? and kind=? and expires>current_timestamp for update",
      hash,
      kind
    );
    db.sql.update("delete from tokens where digest=?", hash);
    return (long) r.get("userId");
  }

  Object session(Account u, boolean android, Instant previousExpiry) {
    if (!u.active) throw new SecurityException();
    boolean persistent = android && !"ADMIN".equals(u.role);
    Instant now = Instant.now();
    Instant expiry = persistent ? now.plus(Duration.ofDays(365)) : now.plus(Duration.ofDays(1));
    if (!persistent && previousExpiry != null && previousExpiry.isBefore(expiry)) expiry = previousExpiry;
    Instant accessExpiry = now.plusSeconds(ttl);
    var claims = JwtClaimsSet.builder()
      .subject(u.id.toString())
      .issuedAt(Instant.now())
      .expiresAt(accessExpiry.isAfter(expiry) ? expiry : accessExpiry)
      .claim("rev", String.valueOf(u.revision))
      .build();
    var token = new NimbusJwtEncoder(new ImmutableSecret<>(key))
      .encode(
        JwtEncoderParameters.from(
          JwsHeader.with(
            org.springframework.security.oauth2.jose.jws.MacAlgorithm.HS256
          ).build(),
          claims
        )
      )
      .getTokenValue();
    return Map.of(
      "token",
      token,
      "refreshToken",
      issue(u.id, persistent ? "mobileRefresh" : "refresh", expiry),
      "sessionExpiresAt",expiry.toEpochMilli(),
      "role",
      u.role,
      "username",
      u.username
    );
  }

  @PostMapping("/auth/refresh")
  Object refresh(@RequestBody Map<String, String> r) {
    String hash = digest(r.get("refreshToken"));
    record Grant(long user, boolean mobile, Instant expires) {}
    var grant = db.sql.query(
        "select user_id,kind,expires from tokens where digest=? and kind in ('refresh','mobileRefresh') and expires>current_timestamp for update",
        (rs,n) -> new Grant(rs.getLong(1),"mobileRefresh".equals(rs.getString(2)),rs.getTimestamp(3).toInstant()),
        hash).stream().findFirst().orElseThrow();
    db.sql.update("delete from tokens where digest=?", hash);
    return session(users.findById(grant.user()).orElseThrow(), grant.mobile(), grant.expires());
  }

  void revoke(long id) {
    db.sql.update("delete from tokens where user_id=?", id);
    db.sql.update("update users set revision=revision+1 where id=?", id);
  }

  @PostMapping("/auth/logout")
  void logout() {
    revoke(uid());
  }

  @PostMapping("/auth/forgot")
  void forgot(@RequestBody Map<String, String> r) {
    check(!db.sender.isBlank(), "Email delivery is not configured");
    for (var u : db.rows(
      "select id,email from users where email=?",
      r.get("email")
    ))
      db.send(
        (String) u.get("email"),
        web + "/reset#" + issue((long) u.get("id"), "reset", 1800)
      );
  }

  @PostMapping("/auth/request-verification")
  void request() {
    db.send(
      users.findById(uid()).orElseThrow().email,
      web + "/verify#" + issue(uid(), "verify", 3600)
    );
  }

  @PostMapping("/auth/verify")
  void verify(@RequestBody Map<String, String> r) {
    db.sql.update(
      "update users set verified=true where id=?",
      consume(r.get("token"), "verify")
    );
  }

  @PostMapping("/auth/reset")
  void reset(@RequestBody Map<String, String> r) {
    change(consume(r.get("token"), "reset"), r.get("password"));
  }

  void change(long id, String p) {
    checkPassword(p);
    db.sql.update(
      "update users set password=? where id=?",
      encoder.encode(p),
      id
    );
    revoke(id);
  }

  @PostMapping("/auth/password")
  void password(@RequestBody Map<String, String> r) {
    if (
      !encoder.matches(
        r.get("current"),
        users.findById(uid()).orElseThrow().password
      )
    ) throw new SecurityException();
    change(uid(), r.get("password"));
  }

  @GetMapping("/me")
  Object me() {
    return db.one(
      "select id,username,first_name,last_name,email,phone_number,role,bio,image_url,verified,timezone,email_alerts from users where id=?",
      uid()
    );
  }

  @PutMapping("/me")
  void profile(@RequestBody Map<String, String> r) {
    check(
      ZoneId.getAvailableZoneIds().contains(r.get("timezone")),
      "Invalid timezone"
    );
    db.sql.update(
      "update users set first_name=?,last_name=?,phone_number=?,bio=?,timezone=?,email_alerts=? where id=?",
      r.get("firstName"),
      r.get("lastName"),
      r.get("phoneNumber"),
      r.get("bio"),
      r.get("timezone"),
      Boolean.parseBoolean(r.get("emailAlerts")),
      uid()
    );
  }

  @GetMapping("/addresses")
  Object addresses() {
    return db.rows("select * from addresses where user_id=?", uid());
  }

  @PostMapping("/addresses")
  void address(@RequestBody Map<String, String> r) {
    check(!r.get("details").isBlank(), "Enter an address");
    db.sql.update(
      "insert into addresses(user_id,details) values (?,?)",
      uid(),
      r.get("details")
    );
  }

  @DeleteMapping("/addresses/{id}")
  void remove(@PathVariable long id) {
    db.sql.update("delete from addresses where user_id=? and id=?", uid(), id);
  }
}
