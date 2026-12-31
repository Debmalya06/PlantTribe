package com.planttribe;

import static org.junit.jupiter.api.Assertions.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class PlantIdTest {
  @Test void sendsFixedLengthPhotoRequest() throws Exception {
    var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1",0),0);
    var json = new ObjectMapper();
    server.createContext("/api/v3/identification", exchange -> {
      try (exchange) {
        var data = exchange.getRequestBody().readAllBytes();
        var headers = exchange.getRequestHeaders();
        var body = json.readTree(data);
        boolean valid = "POST".equals(exchange.getRequestMethod())
            && "details=common_names".equals(exchange.getRequestURI().getQuery())
            && "application/json".equals(headers.getFirst("Accept"))
            && body.size()==2
            && "application/json".equals(headers.getFirst("Content-Type"))
            && Integer.toString(data.length).equals(headers.getFirst("Content-Length"))
            && headers.getFirst("Transfer-Encoding") == null
            && "all".equals(body.path("health").asText())
            && body.path("images").size()==2
            && body.path("images").path(0).asText().startsWith("/9j/")
            && javax.imageio.ImageIO.read(new java.io.ByteArrayInputStream(body.path("images").path(0).binaryValue())).getWidth()==1500;
        exchange.getResponseHeaders().set("Content-Type","application/json");
        exchange.sendResponseHeaders(valid ? 200 : 400, 2);
        exchange.getResponseBody().write(new byte[]{123,125});
      }
    });
    server.start();
    try {
      var client = org.springframework.web.client.RestClient.builder()
          .baseUrl("http://127.0.0.1:"+server.getAddress().getPort()+"/api")
          .requestFactory(new org.springframework.http.client.SimpleClientHttpRequestFactory()).build();
      var input = new java.io.ByteArrayOutputStream();
      javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2000,900,2),"png",input);
      assertNotNull(PlantId.submit(client, java.util.List.of(input.toByteArray(),input.toByteArray())));
    } finally {
      server.stop(0);
    }
  }

  @Test void neverEchoPhotoOrKey() {
    assertEquals("images — too large",PlantId.validation("{\"images\":[\"too large SECRET\"]}"));
    assertEquals("health — not valid choice",PlantId.validation("{\"health\":[\"SECRET not a valid choice\"]}"));
    assertEquals("error — api key not enabled for plant id",PlantId.validation("{\"error\":\"API key XYZ123 not enabled for plant.id\"}"));
    assertEquals("images could not be decoded",PlantId.validation("[\"Images could not be decoded: /9j/ABCD==\"]"));
    assertEquals("unspecified validation error",PlantId.validation("SECRET"));
    assertThrows(PlantId.Blocked.class,()->PlantId.encode(new byte[]{1,2}));
  }
  static final String JADE = """
    {"result":{"is_plant":{"binary":true},"is_healthy":{"binary":false},
      "classification":{"suggestions":[{"name":"Crassula ovata","probability":0.91,
        "details":{"common_names":["Jade plant"]}}]},
      "disease":{"suggestions":[{"name":"Water stress","probability":0.82}]}}}
    """;

  String describe(String json) throws Exception {
    var result = PlantId.parse(new ObjectMapper().readTree(json));
    if (!result.containsKey("species")) throw new IllegalArgumentException();
    return result.get("common")+" ("+result.get("species")+") "+result.get("condition");
  }

  @Test void identifiesAndSeparatesHealthUncertainty() throws Exception {
    assertTrue(describe(JADE).contains("Jade plant (Crassula ovata)"));
    assertTrue(describe(JADE).contains("Water stress"));
    assertFalse(describe(JADE.replace("0.82", "0.34")).contains("Water stress"));
    assertTrue(describe(JADE.replace("false", "true")).contains("No obvious problem"));
  }

  @Test void rejectsNonPlantsAndWeakMatches() {
    assertThrows(IllegalArgumentException.class, () -> describe(JADE.replace("true", "false")));
    assertThrows(IllegalArgumentException.class, () -> describe(JADE.replace("0.91", "0.41")));
  }

  @Test void uncertainCauseStillGivesCareAfterConfirmation() throws Exception {
    var mapper = new ObjectMapper();
    var gate = new PlantConfirmation(mapper);
    for (boolean missing : new boolean[]{false,true}) {
      String fixture = JADE.replace("Crassula ovata","Spathiphyllum wallisii")
          .replace("Jade plant","Peace Lily").replace("0.82","0.34");
      if (missing) fixture=fixture.replace("is_healthy","missing");
      var remote=PlantId.parse(mapper.readTree(fixture));
      var report=Doctor.report(java.util.Map.of("status","unavailable"),remote,"partial");
      var preview=mapper.valueToTree(gate.preview(1,null,report));
      var result=gate.confirm(1,null,preview.path("token").asText(),0);
      assertEquals(!missing,result.get("condition").contains("stress"));
      assertFalse(result.get("details").contains("Water stress"));
      assertTrue(result.get("care").contains("If soil is wet, wait"));
      assertTrue(result.get("details").contains(result.get("care")));
    }
  }

  @Test void requiresConsentAndConfiguration() {
    var client = new PlantId();
    client.key = "";
    assertThrows(IllegalArgumentException.class, () -> client.assess(java.util.List.of(), true));
    client.key = "fixture";
    assertThrows(IllegalArgumentException.class, () -> client.assess(java.util.List.of(), false));
  }
}
