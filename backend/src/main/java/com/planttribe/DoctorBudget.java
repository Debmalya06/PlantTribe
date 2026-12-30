package com.planttribe;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
class DoctorBudget {
  private final JdbcTemplate sql;
  @Value("${PLANT_ID_CREDIT_LIMIT:0}") int limit;
  @Value("${PLANT_ID_USER_LIMIT:10}") int perUser;

  DoctorBudget(JdbcTemplate sql) { this.sql = sql; }

  boolean enabled() { return limit >= 2 && perUser >= 2; }

  // Commit before network I/O. A timeout or outer rollback must never refund a
  // possibly billed request. A null result means pending or outcome unknown.
  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public String reserve(long user, String hash) {
    int used = sql.queryForObject("select reserved from doctor_budget where id=1 for update", Integer.class);
    var previous = sql.query("select result from doctor_requests where user_id=? and photo_hash=?",
      (r, i) -> r.getString(1), user, hash);
    if (!previous.isEmpty()) {
      String result = previous.get(0);
      if (result == null) return "pending";
      if (result.startsWith("{")) return result;
      // Only a new consented submission can retry. Preserve every prior reservation.
    }
    if (limit - used < 2) return "budget";
    if (perUser / 2 <= sql.queryForObject(
        "select coalesce(sum(attempts),0) from doctor_requests where user_id=?", Long.class, user)) return "user_budget";
    if (previous.isEmpty())
      sql.update("insert into doctor_requests(user_id, photo_hash) values(?,?)", user, hash);
    else
      sql.update("update doctor_requests set result=null, attempts=attempts+1 where user_id=? and photo_hash=?", user, hash);
    sql.update("update doctor_budget set reserved=reserved+2 where id=1");
    return null;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void cancelBeforeUpload(long user, String hash, String reason) {
    sql.queryForObject("select reserved from doctor_budget where id=1 for update", Integer.class);
    int changed = sql.update("update doctor_requests set result=?, attempts=attempts-1 where user_id=? and photo_hash=? and result is null and attempts>0",
        reason, user, hash);
    if (changed == 1)
      sql.update("update doctor_budget set reserved=reserved-2 where id=1");
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void complete(long user, String hash, String result) {
    sql.update("update doctor_requests set result=? where user_id=? and photo_hash=?", result, user, hash);
  }
}
