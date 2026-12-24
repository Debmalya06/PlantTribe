package com.planttribe;

import static com.planttribe.Db.*;

import com.fasterxml.jackson.databind.ObjectMapper;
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
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/marketplace")
@Transactional
class Checkout {

  @Autowired
  Db db;

  @Autowired
  Market market;

  @Autowired
  ObjectMapper mapper;

  @Value("${RAZORPAY_KEY_ID:}")
  String key;

  @Value("${RAZORPAY_SECRET:}")
  String secret;

  @Value("${RAZORPAY_WEBHOOK_SECRET:}")
  String webhookSecret;

  @Value("${DELIVERY:0}")
  BigDecimal delivery;

  boolean enabled() {
    return key.startsWith("rzp_test_") && !secret.isBlank();
  }

  @GetMapping("/checkout")
  Object options() {
    return Map.of("enabled", enabled(), "delivery", delivery);
  }

  @PostMapping("/orders/create")
  Object create(@RequestBody Map<String, Long> r) {
    db.role("GARDENER");
    check(enabled(), "Razorpay test checkout is not configured");
    var address = db.one(
      "select details from addresses where user_id=? and id=? for update",
      uid(),
      r.get("addressId")
    );
    var rows = db.rows(
      "select c.*,p.price,p.name,p.seller_id from cart_items c join products p on p.id=c.product_id where c.user_id=? order by p.id for update",
      uid()
    );
    check(!rows.isEmpty(), "Cart is empty");
    var amount = Market.sum(rows).add(delivery);
    long id = db.add(
      "insert into orders(user_id,address,total) values(?,?,?)",
      uid(),
      address.get("details"),
      amount
    );
    Set<Object> sellers = new HashSet<>();
    for (var l : rows) {
      var q = l.get("quantity");
      var pid = l.get("productId");
      check(
        db.sql.update(
          "update products set quantity=quantity-? where id=? and quantity>=? and status='ACTIVE' and seller_id in(select id from users where active=true)",
          q,
          pid,
          q
        ) == 1,
        "Stock changed. Review your cart."
      );
      db.sql.update(
        "insert into order_items(order_id,product_id,quantity,price,name) values(?,?,?,?,?)",
        id,
        pid,
        q,
        l.get("price"),
        l.get("name")
      );
      if (sellers.add(l.get("sellerId"))) db.sql.update(
        "insert into fulfilments(order_id,seller_id,status) values(?,?,'PENDING_PAYMENT')",
        id,
        l.get("sellerId")
      );
      market.remove((long) l.get("id"));
    }
    return order(id);
  }

  @GetMapping("/orders/my-orders")
  Object orders() {
    return db.rows(
      "select * from orders where user_id=? order by id desc",
      uid()
    );
  }

  @GetMapping({ "/orders/{id}", "/payments/{id}" })
  Map<String, Object> order(@PathVariable long id) {
    var o = db.one("select * from orders where id=? and user_id=?", id, uid());
    o.put(
      "items",
      db.rows(
        "select i.*,f.status,f.tracking from order_items i join products p on i.product_id=p.id join fulfilments f on f.order_id=i.order_id and f.seller_id=p.seller_id where i.order_id=?",
        id
      )
    );
    return o;
  }

  @GetMapping("/sales")
  Object sales() {
    db.role("FARMER");
    return db.rows(
      "select i.*,f.status,f.tracking,o.address,o.created_at from fulfilments f join orders o on f.order_id=o.id join order_items i on i.order_id=o.id join products p on p.id=i.product_id and p.seller_id=f.seller_id where f.seller_id=? and o.payment_status='PAID' order by o.id desc",
      uid()
    );
  }

  @PutMapping("/sales/{id}")
  void ship(@PathVariable long id, @RequestBody Map<String, String> r) {
    db.role("FARMER");
    db.one(
      "select id from orders where id=? and payment_status='PAID' for update",
      id
    );
    var states = List.of("CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED");
    int i = states.indexOf(r.get("status"));
    check(
      i > 0 &&
        db.sql.update(
          "update fulfilments set status=?,tracking=? where seller_id=? and order_id=? and status=?",
          states.get(i),
          r.get("tracking"),
          uid(),
          id,
          states.get(i - 1)
        ) == 1,
      "Invalid transition"
    );
    int first = db
      .rows("select status from fulfilments where order_id=?", id)
      .stream()
      .mapToInt(f -> states.indexOf(f.get("status")))
      .min()
      .orElseThrow();
    db.sql.update(
      "update orders set status=? where id=?",
      states.get(first),
      id
    );
  }

  RestClient gateway() {
    check(enabled(), "Payments unavailable");
    var factory =
      new org.springframework.http.client.SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(5000);
    factory.setReadTimeout(10000);
    return RestClient.builder()
      .requestFactory(factory)
      .baseUrl("https://api.razorpay.com/v1")
      .defaultHeaders(h -> h.setBasicAuth(key, secret))
      .build();
  }

  long paise(Map<String, Object> o) {
    return ((BigDecimal) o.get("total")).movePointRight(2).longValueExact();
  }

  @PostMapping("/payments/create-order")
  Object start(@RequestBody Map<String, Long> r) {
    var o = db.one(
      "select * from orders where id=? and user_id=? and status='PENDING_PAYMENT' for update",
      r.get("orderId"),
      uid()
    );
    var gid = o.get("gatewayId");
    if (gid == null) {
      gid = gateway()
        .post()
        .uri("/orders")
        .body(
          Map.of(
            "amount",
            paise(o),
            "currency",
            "INR",
            "receipt",
            "order-" + o.get("id")
          )
        )
        .retrieve()
        .body(Map.class)
        .get("id");
      db.sql.update(
        "update orders set gateway_id=? where id=?",
        gid,
        o.get("id")
      );
    }
    return Map.of(
      "key",
      key,
      "order_id",
      gid,
      "currency",
      "INR",
      "amount",
      paise(o)
    );
  }

  static void verify(
    String data,
    String secret,
    String signature
  ) throws Exception {
    if (secret.isBlank() || signature == null) throw new SecurityException();
    var mac = javax.crypto.Mac.getInstance("HmacSHA256");
    mac.init(
      new javax.crypto.spec.SecretKeySpec(
        secret.getBytes(StandardCharsets.UTF_8),
        "HmacSHA256"
      )
    );
    if (
      !MessageDigest.isEqual(
        mac.doFinal(data.getBytes(StandardCharsets.UTF_8)),
        HexFormat.of().parseHex(signature)
      )
    ) throw new SecurityException();
  }

  @PostMapping("/payments/verify")
  void confirm(@RequestBody Map<String, String> r) throws Exception {
    var o = db.one(
      "select * from orders where gateway_id=? and user_id=? for update",
      r.get("razorpay_order_id"),
      uid()
    );
    String pid = r.get("razorpay_payment_id");
    verify(o.get("gatewayId") + "|" + pid, secret, r.get("razorpay_signature"));
    var payment = gateway()
      .get()
      .uri("/payments/{id}", pid)
      .retrieve()
      .body(Map.class);
    check(
      o.get("gatewayId").equals(payment.get("order_id")) &&
        "captured".equals(payment.get("status")),
      "Awaiting payment capture"
    );
    paid(
      o,
      pid,
      ((Number) payment.get("amount")).longValue(),
      (String) payment.get("currency")
    );
  }

  @PostMapping("/payments/webhook")
  void webhook(
    @RequestBody String body,
    @RequestHeader("X-Razorpay-Signature") String sig
  ) throws Exception {
    verify(body, webhookSecret, sig);
    var event = mapper.readTree(body);
    var p = event.path("payload").path("payment").path("entity");
    if (
      !Set.of("payment.failed", "payment.captured").contains(
        event.path("event").asText()
      )
    ) return;
    var o = db.one(
      "select * from orders where gateway_id=? for update",
      p.path("order_id").asText()
    );
    if ("captured".equals(p.path("status").asText())) paid(
      o,
      p.path("id").asText(),
      p.path("amount").asLong(),
      p.path("currency").asText()
    );
    else db.sql.update(
      "update orders set payment_status='FAILED' where id=? and status='PENDING_PAYMENT'",
      o.get("id")
    );
  }

  void paid(Map<String, Object> o, String pid, long amount, String currency) {
    check(
      amount == paise(o) && "INR".equals(currency) && !pid.isBlank(),
      "Incorrect payment"
    );
    if (pid.equals(o.get("paymentId"))) return;
    check(
      "PENDING_PAYMENT".equals(o.get("status")),
      "Payment needs manual reconciliation"
    );
    db.sql.update(
      "update orders set payment_id=?,payment_status='PAID',status='CONFIRMED' where id=?",
      pid,
      o.get("id")
    );
    db.sql.update(
      "update fulfilments set status='CONFIRMED' where order_id=?",
      o.get("id")
    );
  }

  @PostMapping("/orders/{id}/cancel")
  void cancel(@PathVariable long id) {
    db.one(
      "select id from orders where id=? and user_id=? for update",
      id,
      uid()
    );
    release(id);
  }

  void release(long id) {
    if (
      db.sql.update(
        "update orders set status='CANCELLED',payment_status='FAILED' where id=? and status='PENDING_PAYMENT'",
        id
      ) == 1
    ) {
      for (var i : db.rows("select * from order_items where order_id=?", id))
        db.sql.update(
          "update products set quantity=quantity+? where id=?",
          i.get("quantity"),
          i.get("productId")
        );
      db.sql.update(
        "update fulfilments set status='CANCELLED' where order_id=?",
        id
      );
    }
  }

  @Scheduled(fixedDelay = 60000)
  void expire() {
    for (var o : db.rows(
      "select id from orders where status='PENDING_PAYMENT' and created_at<?",
      java.sql.Timestamp.from(Instant.now().minusSeconds(1800))
    ))
      release((long) o.get("id"));
    db.sql.update("delete from tokens where expires<current_timestamp");
  }
}
