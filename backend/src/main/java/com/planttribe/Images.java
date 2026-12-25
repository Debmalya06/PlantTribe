package com.planttribe;

import static com.planttribe.Db.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.*;
import java.math.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.annotation.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

@org.springframework.stereotype.Service
class Images {

  @Value("${CLOUDINARY_URL:}")
  String cloud;

  @Value("${AI_URL:http://localhost:8000}")
  String ai;

  @Value("${AI_TOKEN:}")
  String token;

  byte[] valid(MultipartFile f) throws IOException {
    check(
      f.getSize() <= 5242880 && !f.isEmpty(),
      "Use a JPEG or PNG up to 5 MB"
    );
    try (var in = ImageIO.createImageInputStream(f.getInputStream())) {
      var readers = ImageIO.getImageReaders(in);
      check(readers.hasNext(), "Invalid image");
      var reader = readers.next();
      try {
        reader.setInput(in);
        check(
          Set.of("png", "jpeg").contains(
            reader.getFormatName().toLowerCase()
          ) &&
            (long) reader.getWidth(0) * reader.getHeight(0) <= 20000000,
          "Use a JPEG or PNG up to 20 MP"
        );
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(reader.read(0), reader.getFormatName(), bytes);
        return bytes.toByteArray();
      } finally {
        reader.dispose();
      }
    }
  }

  String upload(MultipartFile f) throws IOException {
    var bytes = valid(f);
    check(!cloud.isBlank(), "Cloudinary image storage is not configured");
    return (String) new com.cloudinary.Cloudinary(cloud)
      .uploader()
      .upload(bytes, Map.of("resource_type", "image"))
      .get("secure_url");
  }

  String predict(MultipartFile f) throws IOException {
    var bytes = valid(f);
    check(
      !token.isBlank(),
      "Image diagnosis unavailable. Try describing symptoms."
    );
    var factory =
      new org.springframework.http.client.SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(3000);
    factory.setReadTimeout(30000);
    var form = new org.springframework.util.LinkedMultiValueMap<
      String,
      Object
    >();
    form.add(
      "file",
      new org.springframework.core.io.ByteArrayResource(bytes) {
        public String getFilename() {
          return "leaf.jpg";
        }
      }
    );
    var res = RestClient.builder()
      .requestFactory(factory)
      .build()
      .post()
      .uri(ai + "/predict")
      .header("Authorization", "Bearer " + token)
      .contentType(MediaType.MULTIPART_FORM_DATA)
      .body(form)
      .retrieve()
      .body(Map.class);
    return Objects.requireNonNull(res.get("details")).toString();
  }
}
