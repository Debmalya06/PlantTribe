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
@RequestMapping("/api/marketplace")
@Transactional
class Market {

  @Autowired
  Db db;

  @Autowired
  Images images;

  static final String PUBLIC =
    "select p.*,u.username seller,u.bio,(select avg(rating) from reviews where product_id=p.id) rating from products p join users u on u.id=p.seller_id where u.active=true and p.status='ACTIVE'";

  @GetMapping({ "/products", "/products/search" })
  Object products(
    @RequestParam(defaultValue = "") String query,
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "100") int size
  ) {
    check(page >= 0 && size > 0 && size <= 500, "Invalid page");
    return db.rows(
      PUBLIC + " and lower(p.name) like ? order by p.id desc limit ? offset ?",
      "%" + query.toLowerCase() + "%",
      size,
      (long) page * size
    );
  }

  @GetMapping("/products/{id}")
  Object product(@PathVariable long id) {
    var p = db.one(PUBLIC + " and p.id=?", id);
    p.put(
      "images",
      db.rows("select image_url from product_images where product_id=?", id)
    );
    p.put(
      "reviews",
      db.rows("select rating,details from reviews where product_id=?", id)
    );
    return p;
  }

  @GetMapping("/inventory")
  Object mine() {
    db.role("FARMER");
    return db.rows(
      "select * from products where seller_id=? order by id desc",
      uid()
    );
  }

  record Product(
    @NotBlank String name,
    @NotBlank String description,
    @NotNull
    @DecimalMin("0.01")
    @Digits(integer = 10, fraction = 2)
    BigDecimal price,
    @NotNull @PositiveOrZero Integer quantity,
    @NotBlank String category,
    @Pattern(regexp = "https://.+|") String imageUrl,
    String unit
  ) {}

  @PostMapping("/products")
  Object create(@Valid @RequestBody Product p) {
    db.role("FARMER");
    long id = db.add(
      "insert into products(seller_id,name,description,price,quantity,category,image_url,unit) values(?,?,?,?,?,?,?,?)",
      uid(),
      p.name,
      p.description,
      p.price,
      p.quantity,
      p.category,
      p.imageUrl,
      p.unit
    );
    return product(id);
  }

  void own(long id) {
    db.role("FARMER");
    db.one(
      "select id from products where seller_id=? and id=? and status<>'BLOCKED' for update",
      uid(),
      id
    );
  }

  @PutMapping("/products/update/{id}")
  Object update(@PathVariable long id, @Valid @RequestBody Product p) {
    own(id);
    db.sql.update(
      "update products set name=?,description=?,price=?,quantity=?,category=?,unit=?,image_url=?,updated_at=current_timestamp where id=?",
      p.name,
      p.description,
      p.price,
      p.quantity,
      p.category,
      p.unit,
      p.imageUrl,
      id
    );
    return db.one("select * from products where id=?", id);
  }

  @PostMapping("/products/{id}/archive")
  void archive(@PathVariable long id) {
    own(id);
    db.sql.update(
      "update products set status=case when status='ACTIVE' then 'ARCHIVED' else 'ACTIVE' end where id=?",
      id
    );
  }

  @PostMapping("/products/{id}/image")
  void image(
    @PathVariable long id,
    @RequestParam MultipartFile file
  ) throws Exception {
    own(id);
    String url = images.upload(file);
    db.sql.update(
      "insert into product_images(product_id,image_url) values(?,?)",
      id,
      url
    );
    db.sql.update("update products set image_url=? where id=?", url, id);
  }

  record Review(@Min(1) @Max(5) int rating, @NotBlank String details) {}

  @PostMapping("/products/{id}/reviews")
  void review(@PathVariable long id, @Valid @RequestBody Review r) {
    db.role("GARDENER");
    db.one(
      "select i.id from order_items i join orders o on o.id=i.order_id where o.user_id=? and i.product_id=? and o.payment_status='PAID'",
      uid(),
      id
    );
    db.sql.update(
      "insert into reviews(user_id,product_id,rating,details) values(?,?,?,?)",
      uid(),
      id,
      r.rating,
      r.details
    );
  }

  @GetMapping("/wishlist")
  Object wish() {
    return db.rows(
      PUBLIC + " and p.id in(select product_id from wishlist where user_id=?)",
      uid()
    );
  }

  @PostMapping("/wishlist/{id}")
  void toggle(@PathVariable long id) {
    db.role("GARDENER");
    product(id);
    if (
      db.sql.update(
        "delete from wishlist where user_id=? and product_id=?",
        uid(),
        id
      ) == 0
    ) db.sql.update(
      "insert into wishlist(user_id,product_id) values(?,?)",
      uid(),
      id
    );
  }

  record Item(long productId, @Positive int quantity) {}

  @PostMapping("/cart")
  Object add(@Valid @RequestBody Item item) {
    db.role("GARDENER");
    var p = db.one(PUBLIC + " and p.id=? for update", item.productId);
    var rows = db.rows(
      "select * from cart_items where user_id=? and product_id=? for update",
      uid(),
      item.productId
    );
    int q = Math.addExact(
      item.quantity,
      rows.isEmpty() ? 0 : (int) rows.get(0).get("quantity")
    );
    check(q <= (int) p.get("quantity"), "Not enough stock");
    if (rows.isEmpty()) db.sql.update(
      "insert into cart_items(user_id,product_id,quantity) values(?,?,?)",
      uid(),
      item.productId,
      q
    );
    else db.sql.update(
      "update cart_items set quantity=? where id=?",
      q,
      rows.get(0).get("id")
    );
    return cart();
  }

  @GetMapping("/cart")
  List<Map<String, Object>> cart() {
    return db.rows(
      "select c.*,p.name,p.price,p.image_url,p.quantity available,p.status,p.seller_id from cart_items c join products p on p.id=c.product_id where c.user_id=? order by p.id",
      uid()
    );
  }

  @PutMapping("/cart/{id}")
  void quantity(@PathVariable long id, @RequestParam int quantity) {
    var line = db.one(
      "select p.quantity from cart_items c join products p on p.id=c.product_id where c.id=? and c.user_id=? for update",
      id,
      uid()
    );
    check(
      quantity > 0 && quantity <= (int) line.get("quantity"),
      "Invalid quantity"
    );
    db.sql.update("update cart_items set quantity=? where id=?", quantity, id);
  }

  @DeleteMapping("/cart/{id}")
  void remove(@PathVariable long id) {
    db.sql.update("delete from cart_items where user_id=? and id=?", uid(), id);
  }

  @DeleteMapping("/cart")
  void clear() {
    db.sql.update("delete from cart_items where user_id=?", uid());
  }

  static BigDecimal sum(List<Map<String, Object>> lines) {
    return lines
      .stream()
      .map(l ->
        ((BigDecimal) l.get("price")).multiply(
          BigDecimal.valueOf((int) l.get("quantity"))
        )
      )
      .reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  @GetMapping("/cart/total")
  BigDecimal total() {
    return sum(cart());
  }
}
