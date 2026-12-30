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
    byte[] bytes;
    try {
      bytes = valid(f);
    } catch (javax.imageio.IIOException e) {
      throw new IllegalArgumentException("Cannot read this image. Try exporting it as JPEG or PNG.");
    }
    check(!cloud.isBlank(), "Cloudinary image storage is not configured");
    try {
      var result = new com.cloudinary.Cloudinary(cloud)
        .uploader()
        .upload(bytes, Map.of("resource_type", "image"));
      if (result.get("secure_url") instanceof String url && !url.isBlank()) return url;
      throw new IOException("Missing upload URL");
    } catch (IOException | RuntimeException e) {
      throw new StorageFailure(e);
    }
  }

  static class StorageFailure extends RuntimeException {
    StorageFailure(Exception cause) {
      super(safeMessage(cause), cause);
    }

    // Cloudinary errors can contain credentials or request signatures.
    private static String safeMessage(Exception cause) {
      var reason = String.valueOf(cause.getMessage()).toLowerCase(Locale.ROOT);
      if (reason.contains("cloud_name mismatch") || reason.contains("api key") ||
          reason.contains("api_key") || reason.contains("invalid signature")) {
        return "Cloudinary rejected the backend credentials. Check CLOUDINARY_URL and restart the backend.";
      }
      if (reason.contains("stale request")) return "Cloudinary rejected the timestamp. Check the backend clock.";
      if (cause instanceof IOException) return "Cloudinary upload failed. Check the backend connection and retry.";
      return "Cloudinary could not store this photo. Check the backend upload log.";
    }
  }

  static final List<String> CROPS = List.of(
    "Apple", "Blueberry", "Cherry (including sour)", "Corn (maize)", "Grape",
    "Orange", "Peach", "Pepper, bell", "Potato", "Raspberry", "Soybean",
    "Squash", "Strawberry", "Tomato"
  );

  String predict(MultipartFile f, String crop) throws IOException {
    check(CROPS.contains(crop), "Choose a supported crop or use Check symptoms.");
    var bytes = valid(f);
    return checkedPrediction(crop, requestPrediction(List.of(bytes), "/predict"));
  }

  Map<String,String> requestPrediction(List<byte[]> photos, String endpoint) {
    check(
      !token.isBlank(),
      "Image diagnosis unavailable. Try describing symptoms."
    );
    var factory =
      new org.springframework.http.client.SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(3000);
    factory.setReadTimeout(10000);
    var form = new org.springframework.util.LinkedMultiValueMap<
      String,
      Object
    >();
    for (int i=0; i<photos.size(); i++) form.add(
      i == 0 ? "file" : "leaf",
      new org.springframework.core.io.ByteArrayResource(photos.get(i)) {
        public String getFilename() {
          return "leaf.jpg";
        }
      }
    );
    var res = RestClient.builder()
      .requestFactory(factory)
      .build()
      .post()
      .uri(ai + endpoint)
      .header("Authorization", "Bearer " + token)
      .contentType(MediaType.MULTIPART_FORM_DATA)
      .body(form)
      .retrieve()
      .body(new org.springframework.core.ParameterizedTypeReference<Map<String,String>>() {});
    return Objects.requireNonNull(res);
  }

  static String checkedPrediction(String crop, Map<?, ?> result) {
    check(result.get("species") != null,
      "Inconclusive photo. Try a clear close-up of one leaf or use Check symptoms.");
    check(crop.equals(result.get("species")),
      "The photo result does not match the selected crop. No diagnosis saved. Try Check symptoms.");
    check(result.get("condition") instanceof String, "No condition returned. Try Check symptoms.");
    return "Selected crop · " + crop + " · Possible match · " + result.get("condition")
      + ". Verify the symptoms before taking action.";
  }
}
