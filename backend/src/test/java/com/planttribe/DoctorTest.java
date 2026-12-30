package com.planttribe;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import java.net.SocketTimeoutException;
import org.junit.jupiter.api.*;
import org.springframework.web.client.ResourceAccessException;

class DoctorTest {
  @Test void failedPhotoCanBeResubmittedWithinBothLimits() {
    var db = new org.springframework.jdbc.core.JdbcTemplate(
        new org.springframework.jdbc.datasource.DriverManagerDataSource("jdbc:h2:mem:retry;DB_CLOSE_DELAY=-1"));
    db.execute("create table doctor_budget(id int, reserved int)");
    db.execute("insert into doctor_budget values(1,0)");
    db.execute("create table doctor_requests(user_id bigint, photo_hash varchar, result varchar, attempts int default 1)");
    var ledger = new DoctorBudget(db);
    ledger.limit = 6;
    ledger.perUser = 4;
    assertNull(ledger.reserve(1,"photo"));
    ledger.cancelBeforeUpload(1,"photo","dns");
    ledger.cancelBeforeUpload(1,"photo","dns");
    assertEquals(0, db.queryForObject("select reserved from doctor_budget", Integer.class));
    assertNull(ledger.reserve(1,"photo"));
    ledger.complete(1,"photo","outage");
    assertNull(ledger.reserve(1,"photo"));
    assertEquals("pending",ledger.reserve(1,"photo"));
    ledger.complete(1,"photo","timeout");
    assertEquals("user_budget",ledger.reserve(1,"photo"));
    assertNull(ledger.reserve(2,"photo"));
    assertEquals("budget",ledger.reserve(3,"photo"));
  }
  ObjectMapper json=new ObjectMapper();
  Images images=mock(Images.class);
  DoctorBudget budget=mock(DoctorBudget.class);
  PlantId provider=mock(PlantId.class);
  Doctor doctor=new Doctor(images,provider,budget,json);
  List<byte[]> files=List.of(new byte[]{1});

  @BeforeEach void setup(){
    images.token="fixture";
    when(provider.configured()).thenReturn(true);
    when(images.requestPrediction(files,"/analyse")).thenReturn(Map.of("status","unknown"));
  }

  @Test void localOnly() throws Exception {
    when(images.requestPrediction(files,"/analyse")).thenReturn(Map.of("status","matched","species","Rose","condition","spot"));
    assertEquals("spot",doctor.analyse(1,files,true).get("condition"));
    verify(provider,never()).assess(any(),anyBoolean());
    verifyNoInteractions(budget);
  }

  @Test void confirmationIsBoundToThePhotoOwnerAndChosenSpecies() throws Exception {
    var fixture=json.readTree(PlantIdTest.JADE);
    var list=(com.fasterxml.jackson.databind.node.ArrayNode)fixture.at("/result/classification/suggestions");
    for (String name : List.of("Portulacaria afra","Third plant","Fourth plant"))
      list.addObject().put("name",name).put("probability",0.01);
    when(provider.assess(files,true)).thenReturn(fixture);
    var assessment=doctor.analyse(1,files,true);
    var gate=new PlantConfirmation(json);
    var preview=json.valueToTree(gate.preview(1,5L,assessment));
    assertFalse(preview.toString().contains("Water stress"));
    assertEquals(3,preview.path("candidates").size());
    assertEquals(0.91,preview.at("/candidates/0/score").asDouble());
    String token=preview.path("token").asText();
    assertThrows(IllegalArgumentException.class,()->gate.confirm(2,5L,token,0));
    assertThrows(IllegalArgumentException.class,()->gate.confirm(1,6L,token,0));
    var alternative=gate.confirm(1,5L,token,1);
    assertEquals("",alternative.get("condition"));
    assertTrue(alternative.get("species").contains("Dwarf jade"));
    assertThrows(IllegalArgumentException.class,()->gate.confirm(1,5L,token,0));
    var again=json.valueToTree(gate.preview(1,5L,assessment));
    assertTrue(gate.confirm(1,5L,again.path("token").asText(),0).get("condition").contains("Water stress"));
    verify(provider,times(1)).assess(files,true);
  }

  @Test void consentAndLimits() throws Exception {
    assertEquals("not_requested",doctor.analyse(1,files,false).get("cloud"));
    when(provider.configured()).thenReturn(false,true);
    assertEquals("missing_key",doctor.analyse(1,files,true).get("cloud"));
    when(budget.reserve(anyLong(),anyString())).thenReturn("budget","pending");
    assertEquals("budget",doctor.analyse(1,files,true).get("cloud"));
    assertEquals("pending",doctor.analyse(1,files,true).get("cloud"));
    verify(provider,never()).assess(any(),anyBoolean());
  }

  @Test void remoteAndConflict() throws Exception {
    when(provider.assess(files,true)).thenReturn(json.readTree(PlantIdTest.JADE));
    assertEquals("Plant.id",doctor.analyse(1,files,true).get("healthSource"));
    when(images.requestPrediction(files,"/analyse")).thenReturn(Map.of("status","partial","species","Tomato"));
    var result=doctor.analyse(2,files,true);
    assertEquals("conflict",result.get("identification"));
    assertTrue(result.get("condition").isEmpty());
  }

  @Test void timeoutRetainsLocal() throws Exception {
    when(images.requestPrediction(files,"/analyse")).thenReturn(Map.of("status","partial","species","Jade"));
    when(provider.assess(files,true)).thenThrow(new ResourceAccessException("timeout",new SocketTimeoutException()));
    var result=doctor.analyse(1,files,true);
    assertEquals("timeout",result.get("cloud"));
    assertEquals("Jade",result.get("species"));
  }

  @Test void cachedResultIsScopedAndNoMatchIsNotAnOutage() throws Exception {
    when(budget.reserve(eq(1L),anyString())).thenReturn("{\"status\":\"unknown\"}");
    var cached=doctor.analyse(1,files,true);
    assertEquals("cached",cached.get("cloud"));
    assertEquals("unknown",cached.get("identification"));
    verify(provider,never()).assess(any(),anyBoolean());
    when(provider.assess(files,true)).thenThrow(new PlantId.Blocked("credits"));
    assertEquals("credits",doctor.analyse(2,files,true).get("cloud"));
  }

  @Test void conflictingPhotosNeverGoToProvider() throws Exception {
    when(images.requestPrediction(files,"/analyse")).thenReturn(Map.of("status","conflict","species","Jade"));
    var result=doctor.analyse(1,files,true);
    assertEquals("conflict",result.get("identification"));
    assertEquals("",result.get("condition"));
    verifyNoInteractions(budget);
  }

  @Test void blankImage() throws Exception {
    var out=new java.io.ByteArrayOutputStream();
    javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(120,120,1),"jpg",out);
    var file=new org.springframework.mock.web.MockMultipartFile("file",out.toByteArray());
    assertThrows(IllegalArgumentException.class,()->new Doctor(new Images(),provider,budget,json).photo(file));
    verifyNoInteractions(budget);
  }
}
