package com.planttribe;

import com.fasterxml.jackson.databind.JsonNode;
import com.planttribe.AndroidUpdate.Release;
import java.time.Instant;
import java.util.regex.Pattern;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
class DriveReleases {
  private static final Pattern APK = Pattern.compile("PlantTribe-v[0-9]+(?:[.][0-9]+)*-code([1-9][0-9]{0,9})[.]apk");
  private final String folder;
  private final RestClient client;
  private Instant refresh = Instant.EPOCH;
  private Release cached;

  DriveReleases(@Value("${ANDROID_APK_FOLDER_ID:}") String folder,
                @Value("${GOOGLE_DRIVE_API_KEY:}") String key, RestClient.Builder builder) {
    this.folder = folder.trim();
    var factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(3000);
    factory.setReadTimeout(5000);
    client = key.isBlank() || !this.folder.matches("[A-Za-z0-9_-]{10,128}") ? null :
        builder.baseUrl("https://www.googleapis.com/drive/v3").requestFactory(factory)
            .defaultHeader("X-Goog-Api-Key", key.trim()).build();
  }

  synchronized Release latest(Release fallback) {
    if (client == null) return fallback;
    if (Instant.now().isAfter(refresh)) {
      try {
        cached = fetch();
        refresh = Instant.now().plusSeconds(60);
      } catch (RuntimeException ex) {
        refresh = Instant.now().plusSeconds(30);
        LoggerFactory.getLogger(DriveReleases.class).warn("Drive release lookup failed ({})", ex.getClass().getSimpleName());
      }
    }
    return cached != null && (fallback == null || cached.versionCode() >= fallback.versionCode())
        ? cached : fallback;
  }

  private Release fetch() {
    Release best = null;
    String token = "";
    for (int page = 0; page < 10; page++) {
      String cursor = token;
      JsonNode result = client.get().uri(uri -> {
        uri.path("/files").queryParam("q", "'"+folder+"' in parents and trashed = false and name contains 'PlantTribe-'")
            .queryParam("fields","nextPageToken,incompleteSearch,files(id,name,sha256Checksum)")
            .queryParam("pageSize",100);
        if (!cursor.isEmpty()) uri.queryParam("pageToken","{token}");
        return uri.build(cursor);
      }).retrieve().body(JsonNode.class);
      if (result == null || !result.path("files").isArray() || result.path("incompleteSearch").asBoolean())
        throw new IllegalStateException();
      for (var file : result.path("files")) {
        int code = version(file);
        String id = file.path("id").asText("");
        if (code > 0 && id.matches("[A-Za-z0-9_-]{10,128}") && (best == null || code > best.versionCode()))
          best = new Release(code,id);
      }
      token = result.path("nextPageToken").asText("");
      if (token.isEmpty()) return best;
    }
    throw new IllegalStateException("Incomplete Drive folder listing");
  }

  static int version(JsonNode file) {
    // The already distributed 1.3 build predates version-coded filenames.
    if ("2f4b4b84d4dd0b44deccb934b98d67a805f4beef9cdf4d09fc666334a0c44173"
        .equalsIgnoreCase(file.path("sha256Checksum").asText())) return 4;
    var match = APK.matcher(file.path("name").asText(""));
    if (!match.matches()) return 0;
    long code = Long.parseLong(match.group(1));
    return code <= 2100000000L ? (int) code : 0;
  }
}
