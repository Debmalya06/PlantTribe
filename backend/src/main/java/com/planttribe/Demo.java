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
import org.springframework.context.annotation.Profile;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@Component
@Profile("demo & !prod")
class Demo implements org.springframework.boot.ApplicationRunner {

  @Autowired
  Db db;

  @Autowired
  BCryptPasswordEncoder encoder;

  @Value("${DEMO_PASSWORD}")
  String password;

  @Transactional
  public void run(org.springframework.boot.ApplicationArguments args) {
    checkPassword(password);
    if (
      !db.rows("select id from users where username='demoGrower'").isEmpty()
    ) return;
    check(
      db.rows("select id from products").isEmpty(),
      "Use a separate empty demo database"
    );
    long seller = account("demoGrower", "FARMER"),
      other = account("demoNursery", "FARMER"),
      buyer = account("demoGarden", "GARDENER");
    account("demoPatio", "GARDENER");
    String[] names =
      "Tomato,Basil,Mint,Coriander,Chilli,Spinach,Radish,Peas,Okra,Cucumber,Carrot,Brinjal,Beans,Lettuce,Pumpkin,Marigold,Rose,Jasmine,Hibiscus,Sunflower,Petunia,Zinnia,Dahlia,Cosmos,Aster".split(
        ","
      );
    long first = 0;
    for (int i = 0; i < names.length; i++) {
      String name = names[i];
      long plant = db.add(
        "insert into plants(user_id,name,plant_type,current_stage,planting_date,watering_frequency) values(?,?,?,'VEGETATIVE',?,3)",
        buyer,
        name,
        i >= 15 ? "FLOWERING" : i >= 1 && i <= 3 ? "HERB" : "VEGETABLE",
        LocalDate.now().minusDays(20 + i)
      );
      db.sql.update(
        "insert into reminders(plant_id,kind,due) values(?,'Water',?)",
        plant,
        LocalDate.now().plusDays((i % 7) - 1)
      );
      long item = db.add(
        "insert into products(seller_id,name,description,price,quantity,category,unit) values(?,?,?,?,?,?,?)",
        i % 2 == 0 ? seller : other,
        "Demo · " + name + (i < 15 ? " seeds" : " starter"),
        i < 15
          ? "A packet of " +
              name.toLowerCase() +
              " seeds for a kitchen plot. See pack for sowing depth."
          : "Rooted " +
              name.toLowerCase() +
              " starter in a nursery pot. Acclimatise gradually before transplanting.",
        i < 15 ? 45 + i : 120 + i,
        3 + i,
        i < 15 ? "Seeds" : "Flowering plants",
        i < 15 ? "packet" : "pot"
      );
      if (i == 0) first = item;
    }
    for (String state : List.of("CONFIRMED", "DELIVERED")) {
      long id = db.add(
        "insert into orders(user_id,address,total,status,payment_status) values(?,'Demo garden',45,?,'PAID')",
        buyer,
        state
      );
      db.sql.update(
        "insert into order_items(order_id,product_id,quantity,price,name) values(?,?,1,45,'Demo tomato seeds')",
        id,
        first
      );
      db.sql.update(
        "insert into fulfilments(order_id,seller_id,status) values(?,?,?)",
        id,
        seller,
        state
      );
    }
  }

  long account(String name, String role) {
    return db.add(
      "insert into users(username,email,first_name,last_name,password,role) values(?,?,'Demo','Garden',?,?)",
      name,
      name + "@example.org",
      encoder.encode(password),
      role
    );
  }
}
