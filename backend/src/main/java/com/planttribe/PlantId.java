package com.planttribe;

import static com.planttribe.Db.check;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.awt.image.BufferedImage;
import java.io.*;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Service
class PlantId {
  private static final com.fasterxml.jackson.databind.ObjectMapper JSON =
      new com.fasterxml.jackson.databind.ObjectMapper();
  @Value("${PLANT_ID_API_KEY:}")
  volatile String key;

  boolean configured() {
    return !key.isBlank();
  }

  JsonNode assess(List<byte[]> photos, boolean consent) {
    check(consent, "Confirm that you want to send this photo to Plant.id.");
    String current=key;
    check(!current.isBlank(), "Plant.id is unavailable. Try Check symptoms.");
    var factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(5000);
    factory.setReadTimeout(12000);
    var client = RestClient.builder().baseUrl("https://plant.id/api").requestFactory(factory)
      .defaultHeader("Api-Key", current.trim()).build();
    String stage = "credit check";
    try {
      var usage = client.get().uri(java.net.URI.create("https://api.plant.id/v3/usage_info"))
        .retrieve().body(JsonNode.class);
      if (usage == null || !usage.has("can_use_credits"))
        throw new RestClientException("Unknown usage");
      if (!usage.path("active").asBoolean(true)) throw new Blocked("authentication");
      if (!usage.path("can_use_credits").path("value").asBoolean()) throw new Blocked("credits");
      for (var balance : usage.path("remaining"))
        if (balance.isNumber() && balance.asDouble() < 2) throw new Blocked("credits");
      stage = "photo analysis";
      return submit(client, photos);
    } catch (RestClientException e) {
      String reason = e instanceof org.springframework.web.client.RestClientResponseException response
          ? "HTTP " + response.getStatusCode().value()
          : org.springframework.core.NestedExceptionUtils.getMostSpecificCause(e).getClass().getSimpleName();
      if (e instanceof org.springframework.web.client.RestClientResponseException response) {
        reason += " " + validation(response.getResponseBodyAsString());
      }
      org.slf4j.LoggerFactory.getLogger(PlantId.class).warn("Plant.id {} failed ({})", stage, reason);
      if ("credit check".equals(stage)) {
        if (org.springframework.core.NestedExceptionUtils.getMostSpecificCause(e) instanceof java.net.UnknownHostException)
          throw new Blocked("dns");
        throw new Blocked(Doctor.error(e));
      }
      if (e instanceof org.springframework.web.client.RestClientResponseException response
          && "rejected".equals(Doctor.error(e)))
        throw new Rejected(reason);
      throw e;
    }
  }

  static JsonNode submit(RestClient client, List<byte[]> photos) {
    // Send a fixed-length JSON body even with SimpleClientHttpRequestFactory.
    byte[] payload;
    try {
      payload = JSON.writeValueAsBytes(Map.of(
          "images", photos.stream().map(PlantId::encode).toList(),
          "health", "all"));
    } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
      throw new RestClientException("Cannot encode Plant.id request", e);
    }
    return client.post().uri("/v3/identification?details=common_names")
        .accept(org.springframework.http.MediaType.APPLICATION_JSON)
        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
        .contentLength(payload.length).body(payload)
        .retrieve().body(JsonNode.class);
  }

  static String encode(byte[] photo) {
    try {
      BufferedImage source = ImageIO.read(new ByteArrayInputStream(photo));
      if (source == null) throw new Blocked("invalid_image");
      int w = source.getWidth(), h = source.getHeight();
      double scale = Math.min(1.0, 1500.0 / Math.max(w, h));
      var image = new BufferedImage(Math.max(1,(int)(w*scale)), Math.max(1,(int)(h*scale)), BufferedImage.TYPE_INT_RGB);
      var g = image.createGraphics();
      try {
        g.setRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION, java.awt.RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(source,0,0,image.getWidth(),image.getHeight(),java.awt.Color.WHITE,null);
      } finally { g.dispose(); }
      var bytes = new ByteArrayOutputStream();
      if (!ImageIO.write(image,"jpeg",bytes)) throw new Blocked("invalid_image");
      return Base64.getEncoder().encodeToString(bytes.toByteArray());
    } catch (IOException ex) { throw new Blocked("invalid_image"); }
  }

  // Reconstruct diagnostics from a fixed vocabulary. Never return raw vendor data.
  private static final java.util.Set<String> SAFE_WORDS = java.util.Set.copyOf(List.of((
      "api key product plant id kindwise crop insect mushroom health assessment identification " +
      "access disabled enabled active inactive authorized unauthorized forbidden allowed permission " +
      "request body content type json invalid malformed expected received missing required only " +
      "image images photo photos base64 format file jpeg png corrupted decode encoded data valid " +
      "could cannot not be decoded read processed identified supported unsupported provided " +
      "field fields parameter parameters arguments unknown unexpected extra unrecognized " +
      "value values choice list array object string boolean all similar_images common_names details " +
      "must should contain contains at least one two three more than less multiple same different " +
      "maximum minimum size resolution width height pixels limit exceeded large small too many " +
      "this is are for with in of on to from and or no empty error errors failed failure " +
      "credits balance insufficient account subscription endpoint version model unavailable " +
      "does match exist incorrect wrong please use valid validation").split(" ")));

  static String validation(String body) {
    if (body.isBlank()) return "empty response from provider";
    if (body.stripLeading().startsWith("<")) return "non-JSON gateway response";
    var notes = new java.util.LinkedHashSet<String>();
    try {
      var data = JSON.readTree(body);
      for (String field : List.of("images","health","similar_images","details","non_field_errors","detail","error","errors","message","reason","code")) {
        if (data != null && data.has(field)) notes.add(field + " — " + category(data.get(field).toString()));
      }
    } catch (IOException ignored) { }
    return notes.isEmpty() ? category(body) : String.join(", ", notes);
  }

  private static String category(String message) {
    String text = message.toLowerCase(java.util.Locale.ROOT);
    var words = java.util.regex.Pattern.compile("[a-z0-9_]+").matcher(text);
    var output = new java.util.StringJoiner(" ");
    while (words.find() && output.length()<180) {
      if (SAFE_WORDS.contains(words.group())) output.add(words.group());
    }
    return output.length()==0 ? "unspecified validation error" : output.toString();
  }

  static class Rejected extends RestClientException {
    Rejected(String hint) { super(hint); }
  }

  static class Blocked extends RuntimeException {
    Blocked(String reason) { super(reason); }
  }

  // Conservative display filters, not calibrated probabilities.
  private static boolean clearMatch(JsonNode suggestions) {
    double first = suggestions.path(0).path("probability").asDouble(0);
    double second = suggestions.path(1).path("probability").asDouble(0);
    return first >= 0.70 && first - second >= 0.20 &&
      !suggestions.path(0).path("name").asText("").isBlank();
  }

  static Map<String,String> parse(JsonNode response) {
    if (response == null || !response.path("result").isObject())
      throw new RestClientException("Plant.id returned no result");
    var result = response.path("result");
    if (!result.path("is_plant").path("binary").asBoolean(false)) return Map.of("status","unknown");
    var species = result.path("classification").path("suggestions");
    var ranked = JSON.createArrayNode();
    var seen = new java.util.HashSet<String>();
    for (var suggestion : species) {
      String scientific = suggestion.path("name").asText("").trim();
      double score = suggestion.path("probability").asDouble(-1);
      if (scientific.isBlank() || !(score >= 0 && score <= 1) || !seen.add(scientific)) continue;
      ranked.addObject().put("scientific",scientific).put("score",score)
          .put("common",suggestion.path("details").path("common_names").path(0).asText(""));
      if (ranked.size()==3) break;
    }
    if (!clearMatch(species)) return Map.of("status","unknown","candidates",ranked.toString());
    var best = species.path(0);
    String common = best.path("details").path("common_names").path(0).asText("");
    String name = best.path("name").asText();
    var healthy = result.path("is_healthy").path("binary");
    var issues = result.path("disease").path("suggestions");
    String assessment = "";
    if (healthy.isBoolean() && healthy.asBoolean())
      assessment = "No obvious problem detected in this photo.";
    else if (healthy.isBoolean() && clearMatch(issues))
      assessment = "Possible issue · " + issues.path(0).path("name").asText()
        + ". Verify the symptoms before acting.";
    else if (healthy.isBoolean())
      assessment = "Possible signs of stress. The photo does not establish a specific cause.";
    return Map.of("species",name, "common",common, "condition",assessment,"candidates",ranked.toString(),
      "status", assessment.isBlank() ? "partial" : "matched");
  }
}
