package com.planttribe;

import static com.planttribe.Db.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@Component
class Db {

  @Autowired
  JdbcTemplate sql;

  @Value("${FARMER_ENABLED:false}")
  boolean farmerEnabled;

  @Autowired
  JavaMailSender mail;

  @Value("${SMTP_USER:}")
  String sender;

  static long uid() {
    return Long.parseLong(
      SecurityContextHolder.getContext().getAuthentication().getName()
    );
  }

  static void check(boolean ok, String reason) {
    if (!ok) throw new IllegalArgumentException(reason);
  }

  static void checkPassword(String p) {
    check(
      p != null &&
        p.length() >= 10 &&
        p.getBytes(StandardCharsets.UTF_8).length <= 72,
      "Password must be at least 10 characters and at most 72 bytes"
    );
  }

  void role(String role) {
    if ("FARMER".equals(role) && !farmerEnabled) throw new SecurityException();
    if (
      !role.equals(one("select role from users where id=?", uid()).get("role"))
    ) throw new SecurityException();
  }

  List<Map<String, Object>> rows(String q, Object... args) {
    return sql.query(
      q,
      (rs, n) -> {
        Map<String, Object> out = new LinkedHashMap<>();
        for (int i = 1; i <= rs.getMetaData().getColumnCount(); i++) {
          String k = rs
            .getMetaData()
            .getColumnLabel(i)
            .toLowerCase(Locale.ROOT);
          Object v = rs.getObject(i);
          if (v instanceof java.sql.Date date) v = date
            .toLocalDate()
            .toString();
          if (v instanceof java.sql.Clob c) v = c.getSubString(
            1,
            (int) c.length()
          );
          out.put(
            java.util.regex.Pattern.compile("_([a-z])")
              .matcher(k)
              .replaceAll(m -> m.group(1).toUpperCase()),
            v
          );
        }
        return out;
      },
      args
    );
  }

  Map<String, Object> one(String q, Object... args) {
    var list = rows(q, args);
    if (list.isEmpty()) throw new NoSuchElementException();
    return list.get(0);
  }

  long add(String q, Object... args) {
    var h = new org.springframework.jdbc.support.GeneratedKeyHolder();
    sql.update(c -> {
      var s = c.prepareStatement(q, new String[] { "id" });
      for (int i = 0; i < args.length; i++) s.setObject(i + 1, args[i]);
      return s;
    }, h);
    return h.getKey().longValue();
  }

  void send(String to, String body) {
    check(!sender.isBlank(), "Email delivery is not configured");
    var m = new SimpleMailMessage();
    m.setFrom(sender);
    m.setTo(to);
    m.setSubject("PlantTribe");
    m.setText(body);
    mail.send(m);
  }
}

@RestControllerAdvice
class Errors {

  @ExceptionHandler(Images.StorageFailure.class)
  ResponseEntity<?> storageFailure(Images.StorageFailure e) {
    org.slf4j.LoggerFactory.getLogger(Images.class).warn(
      "Photo upload failed ({}): {}", e.getCause().getClass().getSimpleName(), e.getMessage()
    );
    return ResponseEntity.status(502).body(Map.of("message", e.getMessage()));
  }

  @ExceptionHandler(IllegalArgumentException.class)
  ResponseEntity<?> invalid(Exception e) {
    return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
  }

  @ExceptionHandler(
    org.springframework.web.bind.MethodArgumentNotValidException.class
  )
  ResponseEntity<?> fields(
    org.springframework.web.bind.MethodArgumentNotValidException e
  ) {
    var f = e.getFieldError();
    return invalid(
      new IllegalArgumentException(f.getField() + " " + f.getDefaultMessage())
    );
  }

  @ExceptionHandler(SecurityException.class)
  ResponseEntity<?> denied() {
    return ResponseEntity.status(403).body(Map.of("message", "Access denied"));
  }

  @ExceptionHandler(NoSuchElementException.class)
  ResponseEntity<?> missing() {
    return ResponseEntity.status(404).body(
      Map.of("message", "Record not found")
    );
  }

  @ExceptionHandler(
    org.springframework.dao.DataIntegrityViolationException.class
  )
  ResponseEntity<?> conflict() {
    return ResponseEntity.status(409).body(
      Map.of("message", "Duplicate or invalid record")
    );
  }

  @ExceptionHandler({
    MailException.class,
    java.io.IOException.class,
    org.springframework.web.client.RestClientException.class,
  })
  ResponseEntity<?> unavailable() {
    return ResponseEntity.status(503).body(
      Map.of(
        "message",
        "External service unavailable. Check configuration and try again."
      )
    );
  }
}
