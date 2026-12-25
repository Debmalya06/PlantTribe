package com.planttribe;

import static com.planttribe.Db.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.scheduling.annotation.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

class MoreTest {

  @Test
  void invalidUploads() throws Exception {
    var images = new Images();
    var f = mock(MultipartFile.class);
    when(f.getSize()).thenReturn(6000000L);
    assertThrows(IllegalArgumentException.class, () -> images.valid(f));
    assertThrows(IllegalArgumentException.class, () ->
      images.valid(
        new MockMultipartFile(
          "file",
          "fake.jpg",
          "image/jpeg",
          "invalid".getBytes()
        )
      )
    );
  }

  @Test
  void invalidSignature() {
    assertThrows(SecurityException.class, () ->
      Checkout.verify("order|payment", "fixture", "00")
    );
  }
}
