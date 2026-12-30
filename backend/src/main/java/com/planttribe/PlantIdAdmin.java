package com.planttribe;

import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.nio.file.*;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;

@RestController
@RequestMapping("/api/admin/plant-id")
class PlantIdAdmin {
  private final Db db;
  private final PlantId provider;
  private final DoctorBudget budget;
  private static final Pattern LINE = Pattern.compile("(?m)^[ \t]*PLANT_ID_API_KEY[ \t]*=[^\r\n]*");
  Path file=Path.of("../config/application.properties").toAbsolutePath().normalize();

  PlantIdAdmin(Db db, PlantId provider, DoctorBudget budget){
    this.db=db;
    this.provider=provider;
    this.budget=budget;
  }

  JsonNode fetch(String key){
    var factory=new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(5000);
    factory.setReadTimeout(10000);
    return RestClient.builder().requestFactory(factory).build().get()
      .uri("https://api.plant.id/v3/usage_info").header("Api-Key",key)
      .retrieve().body(JsonNode.class);
  }

  static Map<String,Object> summary(String key, JsonNode usage){
    Map<String,Object> out=new LinkedHashMap<>();
    out.put("configured",!key.isEmpty());
    out.put("suffix",key.length()>4?key.substring(key.length()-4):"");
    if(usage!=null && usage.path("active").isBoolean()){
      out.put("active",usage.path("active").asBoolean());
      if(usage.path("can_use_credits").path("value").isBoolean())
        out.put("allowed",usage.path("can_use_credits").path("value").asBoolean());
      for(String metric:List.of("credit_limits","used","remaining")){
        var total=usage.path(metric).path("total");
        if(total.isNumber())out.put(metric,total.decimalValue());
      }
    }
    return out;
  }

  boolean local(){
    return Files.isRegularFile(file,LinkOption.NOFOLLOW_LINKS) &&
      System.getenv("PLANT_ID_API_KEY")==null && System.getProperty("PLANT_ID_API_KEY")==null;
  }

  ResponseEntity<?> status(String key,JsonNode usage){
    var data=summary(key,usage);
    data.put("editable",local());
    data.put("limit",budget.limit);
    data.put("perUser",budget.perUser);
    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(data);
  }

  @GetMapping
  ResponseEntity<?> read(){
    db.role("ADMIN");
    var current=provider.key.trim();
    JsonNode usage=null;
    if(!current.isEmpty()){
      try{usage=fetch(current);}catch(RuntimeException unavailable){ /* Never forward provider errors. */ }
    }
    return status(current,usage);
  }

  static void store(Path target,String expected,String value)throws IOException{
    var original=Files.readString(target);
    var properties=new Properties();
    properties.load(new java.io.StringReader(original));
    if(!properties.getProperty("PLANT_ID_API_KEY","").trim().equals(expected))throw new IOException();
    var matcher=LINE.matcher(original);
    String line="PLANT_ID_API_KEY="+value;
    if(matcher.results().count()>1)throw new IOException();
    String updated=matcher.reset().find()?matcher.replaceFirst(line):original+"\n"+line+"\n";
    var check=new Properties();
    check.load(new java.io.StringReader(updated));
    properties.setProperty("PLANT_ID_API_KEY",value);
    if(!check.equals(properties))throw new IOException();
    var temp=Files.createTempFile(target.getParent(),".plant-id-",".tmp");
    try{
      Files.writeString(temp,updated);
      if(!Files.readString(target).equals(original))throw new IOException();
      Files.move(temp,target,StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
    }finally{Files.deleteIfExists(temp);}
  }

  @PutMapping
  ResponseEntity<?> replace(@RequestBody Map<String,String> input){
    db.role("ADMIN");
    String next=Objects.toString(input.get("key"),"").trim();
    if(!next.matches("[a-zA-Z0-9._~-]{8,512}"))return ResponseEntity.badRequest().build();
    return change(next);
  }

  @DeleteMapping
  ResponseEntity<?> remove(){
    db.role("ADMIN");
    return change("");
  }

  private synchronized ResponseEntity<?> change(String next){
    if(!local())return ResponseEntity.status(409).build();
    JsonNode usage=null;
    if(!next.isEmpty()){
      try{usage=fetch(next);}catch(RuntimeException unavailable){return ResponseEntity.status(502).build();}
      if(usage==null||!usage.path("active").asBoolean(false)||!usage.has("can_use_credits"))
        return ResponseEntity.unprocessableEntity().build();
    }
    try{store(file,provider.key.trim(),next);}
    catch(IOException|RuntimeException e){return ResponseEntity.status(409).build();}
    provider.key=next;
    return status(next,usage);
  }
}
