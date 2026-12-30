package com.planttribe;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.*;
import java.net.SocketTimeoutException;
import java.security.*;
import java.util.*;
import javax.imageio.ImageIO;
import org.springframework.stereotype.Service;
import org.springframework.web.client.*;
import org.springframework.web.multipart.MultipartFile;

@Service
class Doctor {
  private final Images images;
  private final PlantId provider;
  private final DoctorBudget budget;
  private final ObjectMapper json;

  Doctor(Images images, PlantId provider, DoctorBudget budget, ObjectMapper json) {
    this.images=images;
    this.provider=provider;
    this.budget=budget;
    this.json=json;
  }

  byte[] photo(MultipartFile file) {
    try {
      var data=images.valid(file);
      var img=ImageIO.read(new ByteArrayInputStream(data));
      Db.check(img!=null && Math.min(img.getWidth(),img.getHeight())>=64, "Try a larger photo.");
      // Reject blank or severely blurred inputs before either provider.
      long energy=0, samples=0;
      int step=Math.max(1, Math.max(img.getWidth(),img.getHeight())/400);
      for(int y=1;y<img.getHeight()-1;y+=step)
        for(int x=1;x<img.getWidth()-1;x+=step) {
          int d=4*(img.getRGB(x,y)&255)-(img.getRGB(x-1,y)&255)-(img.getRGB(x+1,y)&255)
              -(img.getRGB(x,y-1)&255)-(img.getRGB(x,y+1)&255);
          energy+=d*d;
          samples++;
        }
      Db.check(energy>4*samples, "Try a sharper, well-lit photo showing leaves and stems.");
      return data;
    } catch(IOException e) {
      throw new IllegalArgumentException("Cannot read this photo. Try another JPEG or PNG.");
    }
  }

  Map<String,String> analyse(long user, List<byte[]> photos, boolean consent) throws Exception {
    Map<String,String> local=Map.of("status","unavailable");
    if (!images.token.isBlank()) {
      try {
        local=images.requestPrediction(photos,"/analyse");
      } catch(RestClientResponseException e) {
        if (e.getStatusCode().value()==422 || e.getStatusCode().value()==413)
          throw new IllegalArgumentException("Check the image size and quality.");
        local=Map.of("status",error(e));
      } catch(RestClientException e) {
        local=Map.of("status",error(e));
      }
    }
    String status=local.get("status");
    if ("conflict".equals(status) || "matched".equals(status))
      return report(local,null,"none");
    if (!consent) return report(local,null,"not_requested");
    if (!provider.configured()) return report(local,null,"missing_key");

    var digest=MessageDigest.getInstance("SHA-256");
    for(var bytes:photos) digest.update(bytes);
    String hash=HexFormat.of().formatHex(digest.digest());
    String previous=budget.reserve(user,hash);
    if (previous!=null) {
      if (!previous.startsWith("{")) return report(local,null,previous);
      return report(local,json.readValue(previous,new TypeReference<Map<String,String>>(){}),"cached");
    }
    try {
      var remote=PlantId.parse(provider.assess(photos,true));
      budget.complete(user,hash,json.writeValueAsString(remote));
      return report(local,remote,"completed");
    } catch (PlantId.Blocked | RestClientException e) {
      String failure=e instanceof PlantId.Blocked ? e.getMessage() : e instanceof PlantId.Rejected ? "rejected" : error(e);
      if (e instanceof PlantId.Blocked) budget.cancelBeforeUpload(user,hash,failure);
      else budget.complete(user,hash,failure);
      var result=report(local,null,failure);
      if (e instanceof PlantId.Rejected) {
        var detailed=new HashMap<>(result);
        detailed.put("limitations","Plant.id rejected the photo request. "+e.getMessage());
        return detailed;
      }
      return result;
    }
  }

  static String error(Exception e) {
    if (e instanceof RestClientResponseException r) return switch (r.getStatusCode().value()) {
      case 401,403 -> "authentication";
      case 400,413,415,422 -> "rejected";
      case 402 -> "credits";
      case 429 -> "rate_limit";
      case 408,504 -> "timeout";
      default -> "outage";
    };
    return e.getCause() instanceof SocketTimeoutException ? "timeout" : "outage";
  }

  static Map<String,String> report(Map<String,String> local, Map<String,String> remote, String cloud) {
    String species=local.getOrDefault("species","");
    String condition=local.getOrDefault("condition","");
    String idSource=species.isBlank() ? "none" : "local";
    String healthSource=condition.isBlank() ? "none" : "local";
    boolean conflict="conflict".equals(local.get("status"));
    if (remote!=null && remote.containsKey("species")) {
      String name=remote.get("species");
      String common=remote.getOrDefault("common","");
      if (!species.isBlank() && !species.equalsIgnoreCase(name) &&
          !local.getOrDefault("scientific","").equalsIgnoreCase(name)) {
        conflict=true;
      } else {
        if (species.isBlank()) {
          species=common.isBlank()? name : common+" ("+name+")";
          idSource="Plant.id";
        }
        condition=remote.getOrDefault("condition","");
        if (!condition.isBlank()) healthSource="Plant.id";
      }
    }
    String note=switch(cloud) {
      case "authentication" -> "Cloud authentication failed.";
      case "budget" -> "PlantTribe reached its local cloud budget. No request was sent to Plant.id.";
      case "user_budget" -> "Your PlantTribe account reached its local analysis limit. No request was sent to Plant.id.";
      case "credits" -> "Plant.id reports insufficient available credits.";
      case "dns" -> "The server could not resolve api.plant.id. Check your network and DNS. No photo was sent.";
      case "invalid_image" -> "Cannot prepare the photo for Plant.id. Choose a JPEG or PNG.";
      case "timeout" -> "Cloud request timed out.";
      case "pending" -> "Earlier request pending or unresolved.";
      case "rate_limit" -> "Cloud request limit reached.";
      case "outage" -> "Plant.id request failed. Check the backend log before retrying with consent.";
      case "rejected" -> "Plant.id rejected the request. Check the backend HTTP status and image format.";
      case "missing_key" -> "Cloud service is not configured.";
      default -> "";
    };
    if ("not_requested".equals(cloud) && Set.of("unavailable","authentication","timeout","outage").contains(local.get("status")))
      note="Local identification unavailable. Cloud analysis is optional.";
    String next=species.isBlank() && !note.isBlank() ? "Local identification was inconclusive."
      : conflict ? "Conflicting evidence. Retry with photos of the same plant."
      : species.isBlank() ? "No reliable match found. Try a clearer photo of the whole plant and its leaves."
      : condition.isBlank() ? "No reliable health assessment found. Try a close-up of the affected area."
      : "Verify visible symptoms before acting.";
    if (conflict) condition="";
    String details=("experimental".equals(local.get("version")) ? "Experimental · " : "")+
      (species.isBlank() ? "" : "Possible plant · "+species+". ")+
      (condition.isBlank() ? "" : "Photo assessment · "+condition+". ")+next;
    var source = remote!=null && (remote.containsKey("species") || species.isBlank()) ? remote : local;
    return Map.ofEntries(Map.entry("species",species), Map.entry("condition",condition),
      Map.entry("candidates",conflict ? "[]" : source.getOrDefault("candidates","[]")),
      Map.entry("candidateSource",source==local ? "local":"Plant.id"),
      Map.entry("scientific",source==local ? local.getOrDefault("scientific","") : source.getOrDefault("species","")),
      Map.entry("common",source==local ? local.getOrDefault("species","") : source.getOrDefault("common","")),
      Map.entry("identification",conflict?"conflict":species.isBlank()?"unknown":"possible"),
      Map.entry("health",condition.isBlank()?"inconclusive":"possible"),
      Map.entry("idSource",idSource),Map.entry("healthSource",healthSource),
      Map.entry("modelVersion",local.getOrDefault("version",idSource.equals("Plant.id")?"Plant.id v3":"none")),
      Map.entry("healthVersion",local.getOrDefault("healthVersion",healthSource)),
      Map.entry("local",local.get("status")),Map.entry("cloud",cloud),
      Map.entry("limitations",note),Map.entry("next",next),Map.entry("details",details));
  }
}
