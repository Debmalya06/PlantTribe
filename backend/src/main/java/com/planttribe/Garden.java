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
class Garden {

  @Autowired
  Db db;

  @Autowired
  Images images;

  @Autowired
  PlantConfirmation confirmations;

  @Autowired
  Doctor doctor;

  record Plant(
    @NotBlank @Size(max = 120) String name,
    String description,
    @NotNull
    @Pattern(regexp = "FLOWERING|VEGETABLE|HERB|FRUIT|SUCCULENT|OTHER")
    String plantType,
    @NotNull LocalDate plantingDate,
    LocalDate expectedHarvestDate,
    @NotNull
    @Pattern(regexp = "SEEDLING|VEGETATIVE|FLOWERING|FRUITING|DORMANT")
    String currentStage,
    String location,
    @Positive Integer wateringFrequency,
    String careInstructions,
    String fertilizerSchedule,
    @Positive Integer fertilizerDays
  ) {}

  @GetMapping({ "/plants", "/plants/search" })
  Object plants(
    @RequestParam(defaultValue = "") String query,
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "100") int size
  ) {
    check(page >= 0 && size > 0 && size <= 500, "Invalid page");
    return db.rows(
      "select * from plants where user_id=? and lower(name) like ? order by id desc limit ? offset ?",
      uid(),
      "%" + query.toLowerCase() + "%",
      size,
      (long) page * size
    );
  }

  @GetMapping("/plants/{id}")
  Map<String, Object> plant(@PathVariable long id) {
    return db.one("select * from plants where id=? and user_id=?", id, uid());
  }

  @DeleteMapping("/plants/{id}")
  void delete(@PathVariable long id) {
    plant(id);
    db.sql.update("delete from plants where id=? and user_id=?", id, uid());
  }

  @PostMapping("/plants")
  Object create(@Valid @RequestBody Plant p) {
    return update(db.add("insert into plants(user_id) values(?)", uid()), p);
  }

  @PutMapping("/plants/{id}")
  Object update(@PathVariable long id, @Valid @RequestBody Plant p) {
    var old = plant(id);
    check(
      p.expectedHarvestDate == null ||
        !p.expectedHarvestDate.isBefore(p.plantingDate),
      "Harvest cannot precede planting"
    );
    db.sql.update(
      "update plants set name=?,description=?,plant_type=?,planting_date=?,expected_harvest_date=?,current_stage=?,location=?,watering_frequency=?,care_instructions=?,fertilizer_schedule=?,fertilizer_days=? where id=?",
      p.name,
      p.description,
      p.plantType,
      p.plantingDate,
      p.expectedHarvestDate,
      p.currentStage,
      p.location,
      p.wateringFrequency,
      p.careInstructions,
      p.fertilizerSchedule,
      p.fertilizerDays,
      id
    );
    if (!p.currentStage.equals(old.get("currentStage"))) log(
      id,
      "Growth",
      p.currentStage,
      null
    );
    if (
      !Objects.equals(p.wateringFrequency, old.get("wateringFrequency")) ||
      !p.plantingDate.toString().equals(String.valueOf(old.get("plantingDate")))
    ) schedule(id, "Water", p.wateringFrequency, p.plantingDate);
    if (
      !Objects.equals(p.fertilizerDays, old.get("fertilizerDays")) ||
      !p.plantingDate.toString().equals(String.valueOf(old.get("plantingDate")))
    ) schedule(id, "Fertilise", p.fertilizerDays, p.plantingDate);
    if (
      !String.valueOf(p.expectedHarvestDate).equals(
        String.valueOf(old.get("expectedHarvestDate"))
      )
    ) remind(id, "Harvest", p.expectedHarvestDate);
    return plant(id);
  }

  ZoneId zone() {
    return ZoneId.of(
      (String) db
        .one("select timezone from users where id=?", uid())
        .get("timezone")
    );
  }

  void schedule(long id, String kind, Integer days, LocalDate start) {
    var last = db.sql.queryForObject(
      "select max(created_at) from activity where plant_id=? and kind=?",
      java.sql.Timestamp.class,
      id,
      kind
    );
    if (last != null) start = last.toInstant().atZone(zone()).toLocalDate();
    remind(id, kind, days == null ? null : start.plusDays(days));
  }

  void remind(long id, String kind, LocalDate due) {
    db.sql.update(
      "delete from reminders where plant_id=? and kind=?",
      id,
      kind
    );
    if (due != null) db.sql.update(
      "insert into reminders(plant_id,kind,due) values(?,?,?)",
      id,
      kind,
      due
    );
  }

  void log(Long id, String kind, String details, String image) {
    db.sql.update(
      "insert into activity(user_id,plant_id,kind,details,image_url) values(?,?,?,?,?)",
      uid(),
      id,
      kind,
      details,
      image
    );
  }

  @GetMapping("/activity")
  Object history() {
    return db.rows(
      "select a.*,p.name from activity a left join plants p on p.id=a.plant_id where a.user_id=? order by a.id desc",
      uid()
    );
  }

  @GetMapping("/reminders")
  Object reminders() {
    return db.rows(
      "select r.*,p.name from reminders r join plants p on p.id=r.plant_id where p.user_id=? order by due",
      uid()
    );
  }

  record Task(
    @NotBlank @Size(max = 100) String kind,
    LocalDate due,
    String details
  ) {}

  @PostMapping("/plants/{id}/care")
  void care(@PathVariable long id, @Valid @RequestBody Task t) {
    var p = plant(id);
    if (t.due != null) {
      remind(id, t.kind, t.due);
      return;
    }
    log(id, t.kind, t.details, null);
    Integer days = switch (t.kind) {
      case "Water" -> (Integer) p.get("wateringFrequency");
      case "Fertilise" -> (Integer) p.get("fertilizerDays");
      default -> null;
    };
    remind(
      id,
      t.kind,
      days == null ? null : LocalDate.now(zone()).plusDays(days)
    );
  }

  @Scheduled(fixedDelay = 900000)
  void notifyDue() {
    if (db.sender.isBlank()) return;
    for (var r : db.rows(
      "select r.*,u.email,u.timezone,p.name from reminders r join plants p on p.id=r.plant_id join users u on u.id=p.user_id where u.active=true and u.email_alerts=true and u.verified=true and r.notified=false"
    )) {
      if (
        LocalDate.parse(r.get("due").toString()).isAfter(
          LocalDate.now(ZoneId.of((String) r.get("timezone")))
        )
      ) continue;
      if (
        db.sql.update(
          "update reminders set notified=true where id=? and notified=false",
          r.get("id")
        ) == 1
      ) db.send((String) r.get("email"), r.get("kind") + " · " + r.get("name"));
    }
  }

  @PostMapping("/plants/{id}/image")
  Object image(
    @PathVariable long id,
    @RequestParam MultipartFile file
  ) throws Exception {
    plant(id);
    var url = images.upload(file);
    db.sql.update("update plants set image_url=? where id=?", url, id);
    log(id, "Photo", null, url);
    return plant(id);
  }

  @PostMapping("/me/image")
  void photo(@RequestParam MultipartFile file) throws Exception {
    db.sql.update(
      "update users set image_url=? where id=?",
      images.upload(file),
      uid()
    );
  }

  @PostMapping({ "/plants/{id}/diagnose", "/diagnose" })
  Object diagnose(
    @PathVariable(required = false) Long id,
    @RequestBody Map<String, String> r
  ) {
    if (id != null) plant(id);
    var s = r.getOrDefault("symptoms", "").trim();
    check(!s.isBlank(), "Describe your symptoms");
    var lower = s.toLowerCase(Locale.ROOT);
    String cause = lower.matches("(?s).*(spot|patch|mould|mold).*")
      ? "Leaf spotting may reflect infection or damage. Inspect both sides and keep foliage dry."
      : lower.matches("(?s).*(yellow|wilt|droop).*")
        ? "Moisture stress is possible. Check drainage and root-zone moisture before watering."
        : "No specific match. Check roots, light and leaf undersides.";
    String result =
      "Possible causes · symptom rules · " +
      s +
      " — " +
      cause +
      " Compare new growth in a week. Seek local advice if symptoms spread.";
    log(id, "Diagnosis", result, null);
    return Map.of("details", result);
  }

  @PostMapping({ "/plants/{id}/diagnose-plant", "/diagnose-plant" })
  Object identify(
    @PathVariable(required = false) Long id,
    @RequestParam(defaultValue = "false") boolean consent,
    @RequestParam(required = false) MultipartFile leaf,
    @RequestParam MultipartFile file
  ) throws Exception {
    if (id != null) plant(id);
    var photos = new ArrayList<byte[]>();
    photos.add(doctor.photo(file));
    if (leaf != null) photos.add(doctor.photo(leaf));
    var result = doctor.analyse(uid(), photos, consent);
    return confirmations.preview(uid(), id, result);
  }

  record Selection(String token, @NotNull Integer index) {}

  @PostMapping({ "/plants/{id}/diagnose-plant/confirm", "/diagnose-plant/confirm" })
  Object confirmPlant(@PathVariable(required=false) Long id, @Valid @RequestBody Selection choice) {
    if (id != null) plant(id);
    var result = confirmations.confirm(uid(),id,choice.token(),choice.index());
    log(id,"Diagnosis",result.get("details"),null);
    return result;
  }

  @PostMapping({ "/plants/{id}/diagnose-image", "/diagnose-image" })
  Object analyze(
    @PathVariable(required = false) Long id,
    @RequestParam(defaultValue = "") String crop,
    @RequestParam MultipartFile file
  ) throws Exception {
    if (id != null) plant(id);
    var result = images.predict(file, crop);
    String url = images.cloud.isBlank() ? null : images.upload(file);
    log(id, "Diagnosis", result, url);
    return Map.of("details", result);
  }
}
