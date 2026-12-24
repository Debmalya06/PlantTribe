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

@org.springframework.stereotype.Component
class RateLimit extends org.springframework.web.filter.OncePerRequestFilter {

  private final Map<String, Integer> attempts =
    new java.util.concurrent.ConcurrentHashMap<>();

  @Scheduled(fixedRate = 60000)
  void clear() {
    attempts.clear();
  }

  protected void doFilterInternal(
    jakarta.servlet.http.HttpServletRequest r,
    jakarta.servlet.http.HttpServletResponse response,
    jakarta.servlet.FilterChain chain
  ) throws java.io.IOException, jakarta.servlet.ServletException {
    if (
      (r.getServletPath().startsWith("/api/auth/") ||
        r.getServletPath().contains("diagnose")) &&
      attempts.merge(r.getRemoteAddr(), 1, Integer::sum) > 30
    ) {
      response.sendError(429);
      return;
    }
    chain.doFilter(r, response);
  }
}
