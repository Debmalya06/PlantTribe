package com.planttribe;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.*;
import org.springframework.stereotype.Service;

@Service
class PlantConfirmation {
  record Candidate(String common, String scientific, Double score) {
    Candidate {
      if (scientific == null || scientific.equalsIgnoreCase("unknown")) scientific="";
      if (common == null) common="";
      if (common.isBlank()) common=switch(scientific) {
        case "Portulacaria afra" -> "Dwarf jade (Elephant bush)";
        case "Crassula ovata" -> "Jade plant";
        case "Zamioculcas zamiifolia" -> "ZZ plant";
        default -> "";
      };
    }
    String label() {
      return common.isBlank() ? scientific : scientific.isBlank() ? common : common+" ("+scientific+")";
    }
  }

  // Short-lived, single-use selections. No photos or credentials are retained.
  private record Pending(long user, Long plant, Instant expires, List<Candidate> choices,
                         Map<String,String> assessment) {}
  private final Map<String,Pending> pending = new LinkedHashMap<>();
  private final ObjectMapper json;
  PlantConfirmation(ObjectMapper json) { this.json=json; }

  synchronized Object preview(long user, Long plant, Map<String,String> report) throws java.io.IOException {
    List<Candidate> choices=json.readValue(report.getOrDefault("candidates","[]"),new TypeReference<>() {});
    boolean reliable="possible".equals(report.get("identification"));
    if (choices.isEmpty() && reliable)
      choices=List.of(new Candidate(report.get("common"),report.get("scientific"),null));
    if (choices.isEmpty()) {
      var response = new HashMap<String,Object>(report);
      response.put("candidates", List.of());
      return response;
    }
    var now=Instant.now();
    pending.values().removeIf(p -> !p.expires.isAfter(now));
    if (pending.size()>=1000) pending.remove(pending.keySet().iterator().next());
    String token=UUID.randomUUID().toString();
    pending.put(token,new Pending(user,plant,now.plusSeconds(900),choices,report));
    return Map.of("token",token,"candidates",choices,"reliable",reliable,
        "source",report.get("candidateSource"),"cloud",report.get("cloud"),
        "limitations",report.get("limitations"));
  }

  synchronized Map<String,String> confirm(long user, Long plant, String token, int index) {
    Pending p=pending.get(token);
    Db.check(p!=null && p.user==user && Objects.equals(p.plant,plant) && p.expires.isAfter(Instant.now()),
        "This selection expired. Analyse the photo again.");
    Db.check(index>=0 && index<p.choices.size(),"Select a listed plant.");
    pending.remove(token);
    Candidate chosen=p.choices.get(index);
    var r=p.assessment;
    boolean matched=index==0 && "possible".equals(r.get("identification"))
        && (chosen.scientific.isBlank() ? chosen.common.equals(r.get("common"))
            : chosen.scientific.equals(r.get("scientific")));
    String condition=matched ? r.get("condition") : "";
    String care=careFor(chosen,condition);
    String summary=condition.isBlank()
        ? "Health is uncertain for this selection. A close-up of the damaged area may help."
        : ("local".equals(r.get("healthSource")) ? "Experimental assessment · " : "Photo assessment · ")
          +condition.replaceFirst("[.]$","")+".";
    String details="Confirmed plant · "+chosen.label()+". "+summary+" "+care;
    return Map.of("details",details,"summary",summary,"care",care,"species",chosen.label(),"condition",condition,
        "idSource","user confirmation","healthSource",condition.isBlank()?"none":r.get("healthSource"));
  }

  private static String careFor(Candidate plant,String condition) {
    if (condition.equalsIgnoreCase("healthy") || condition.startsWith("No obvious"))
      return "Monitor new growth. A single photo can miss damage on other leaves.";
    String issue=condition.toLowerCase(Locale.ROOT);
    String start;
    if (issue.matches(".*(mite|aphid|thrip|mealybug|pest|insect).*"))
      start="Separate the plant and check leaf undersides and stems for insects or webbing.";
    else if (issue.matches(".*(spot|fung|mildew|blight|bacter).*"))
      start="Keep foliage dry, improve airflow and track whether spots spread to new leaves.";
    else if (issue.matches(".*(scorch|sunburn).*"))
      start="Check whether damage faces strong sun and shelter affected leaves from harsh midday light.";
    else
      start="Check soil moisture and drainage before changing watering. Inspect leaf undersides for pests.";
    if (plant.label().toLowerCase(Locale.ROOT).matches(".*(spathiphyllum|peace lily).*"))
      start+=" Give peace lilies indirect light. Water when the surface starts to dry and let excess drain. If soil is wet, wait.";
    return start+" Trim fully dead leaves with clean scissors. Hold fertilizer while the plant is stressed.";
  }
}
