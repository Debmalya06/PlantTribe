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
import org.springframework.scheduling.annotation.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
@Transactional
class Admin {

  @Autowired
  Db db;

  void audit(String action) {
    db.sql.update(
      "insert into audit_logs(user_id,details) values(?,?)",
      uid(),
      action
    );
  }

  @Autowired
  Images images;

  @GetMapping("/doctor/status")
  Map<String, Object> doctor() {
    if (images.token.isBlank()) return Map.of("available", false);
    var f =
      new org.springframework.http.client.SimpleClientHttpRequestFactory();
    f.setConnectTimeout(2000);
    f.setReadTimeout(3000);
    try {
      return Map.of(
        "available",
        Boolean.TRUE.equals(
          org.springframework.web.client.RestClient.builder()
            .requestFactory(f)
            .build()
            .get()
            .uri(images.ai + "/health")
            .retrieve()
            .body(Map.class)
            .get("available")
        )
      );
    } catch (Exception e) {
      return Map.of("available", false);
    }
  }

  @PostMapping("/reports/{id}")
  void report(@PathVariable long id, @RequestBody Map<String, String> r) {
    db.role("GARDENER");
    check(!r.getOrDefault("reason", "").isBlank(), "Describe the issue");
    db.sql.update(
      "insert into reports(user_id,product_id,reason) values(?,?,?)",
      uid(),
      id,
      r.get("reason")
    );
  }

  @PostMapping("/admin/reports/{id}")
  void resolve(@PathVariable long id) {
    db.role("ADMIN");
    db.sql.update("update reports set resolved=true where id=?", id);
    audit("Reviewed report " + id);
  }

  @PutMapping("/admin/guides/{id}")
  void edit(@PathVariable long id, @RequestBody Map<String, String> r) {
    db.role("ADMIN");
    db.sql.update(
      "update guides set title=?,details=? where id=?",
      r.get("title"),
      r.get("details"),
      id
    );
    audit("Edited guide " + id);
  }

  @GetMapping("/health")
  Object health() {
    return Map.of("status", "ok");
  }

  @GetMapping("/guides")
  Object guides() {
    return db.rows("select * from guides order by id desc");
  }

  @GetMapping("/categories")
  Object categories() {
    return db.rows("select name from categories order by name");
  }

  @GetMapping("/admin")
  Object overview() {
    db.role("ADMIN");
    return Map.of(
      "currentUserId",
      uid(),
      "users",
      db.rows(
        "select id,role,previous_role,username,active from users order by username"
      ),
      "products",
      db.rows("select * from products"),
      "orders",
      db.rows(
        "select id,total,status,payment_status,payment_id,gateway_id from orders"
      ),
      "reports",
      db.rows("select * from reports where resolved=false"),
      "logs",
      db.rows("select * from audit_logs order by id desc limit 100")
    );
  }

  record RoleChange(
    @NotNull @Pattern(regexp = "ADMIN|GARDENER|FARMER") String role
  ) {}

  @PutMapping("/admin/users/{id}/role")
  void changeRole(
    @PathVariable long id,
    @Valid @RequestBody RoleChange request
  ) {
    long actor = uid();
    db.role("ADMIN");
    check(actor != id, "You cannot change your own role");

    // Lock in a consistent order and recheck the actor after waiting for other admins.
    for (long account : List.of(Math.min(actor, id), Math.max(actor, id))) {
      var locked = db.one(
        "select role,active from users where id=? for update",
        account
      );
      if (
        account == actor &&
        (!"ADMIN".equals(locked.get("role")) ||
          !Boolean.TRUE.equals(locked.get("active")))
      ) throw new SecurityException();
    }
    var target = db.one(
      "select username,role,previous_role,active from users where id=? for update",
      id
    );
    check(
      Boolean.TRUE.equals(target.get("active")),
      "Reactivate the account before changing its role"
    );
    String before = (String) target.get("role");
    String after = request.role();
    String previous = null;
    if ("ADMIN".equals(before)) {
      check(
        target.get("previousRole") != null,
        "The original administrator is protected"
      );
      check(
        after.equals(target.get("previousRole")),
        "Restore the user's previous role"
      );
    } else {
      check(
        "ADMIN".equals(after) && Set.of("FARMER", "GARDENER").contains(before),
        "Only promotion to admin is allowed"
      );
      previous = before;
    }
    db.sql.update(
      "update users set role=?,previous_role=?,revision=revision+1 where id=?",
      after,
      previous,
      id
    );
    db.sql.update("delete from tokens where user_id=?", id);
    audit(
      "Changed role for " +
        target.get("username") +
        " (#" +
        id +
        ") from " +
        before +
        " to " +
        after
    );
  }

  @PostMapping("/admin/users/{id}")
  void suspend(@PathVariable long id) {
    db.role("ADMIN");
    check(
      db.sql.update(
        "update users set active=not active,revision=revision+1 where id=? and role<>'ADMIN'",
        id
      ) == 1,
      "Protected account"
    );
    db.sql.update("delete from tokens where user_id=?", id);
    audit("Changed account status " + id);
  }

  @PostMapping("/admin/products/{id}")
  void moderate(@PathVariable long id) {
    db.role("ADMIN");
    db.sql.update(
      "update products set status=case when status='BLOCKED' then 'ARCHIVED' else 'BLOCKED' end where id=?",
      id
    );
    audit("Moderated listing " + id);
  }

  @PostMapping("/admin/categories")
  void category(@RequestBody Map<String, String> r) {
    db.role("ADMIN");
    db.sql.update("insert into categories values(?)", r.get("name"));
    audit("Added category " + r.get("name"));
  }

  @DeleteMapping("/admin/categories/{name}")
  void remove(@PathVariable String name) {
    db.role("ADMIN");
    db.sql.update("delete from categories where name=?", name);
    audit("Removed category " + name);
  }

  @PostMapping("/admin/guides")
  void publish(@RequestBody Map<String, String> r) {
    db.role("ADMIN");
    db.sql.update(
      "insert into guides(title,details) values(?,?)",
      r.get("title"),
      r.get("details")
    );
    audit("Published " + r.get("title"));
  }

  @DeleteMapping("/admin/guides/{id}")
  void delete(@PathVariable long id) {
    db.role("ADMIN");
    db.sql.update("delete from guides where id=?", id);
    audit("Removed guide " + id);
  }
}
