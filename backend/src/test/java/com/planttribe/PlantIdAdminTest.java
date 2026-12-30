package com.planttribe;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.nio.file.*;
import java.util.Map;
import com.fasterxml.jackson.databind.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class PlantIdAdminTest {
 @Test void lifecycle(@TempDir Path dir)throws Exception {
   var file=dir.resolve("application.properties");
   Files.writeString(file,"OTHER=unchanged\r\nPLANT_ID_API_KEY=\r\n# keep\r\n");
   var db=mock(Db.class);
   var provider=new PlantId();
   provider.key="";
   var json=new ObjectMapper();
   var usage=json.readTree("{\"active\":true,\"can_use_credits\":{\"value\":true},\"remaining\":{\"total\":94},\"used\":{\"total\":6},\"credit_limits\":{\"total\":100},\"private\":\"omit\"}");
   var admin=new PlantIdAdmin(db,provider,new DoctorBudget(null)){
     boolean local(){return true;}
     JsonNode fetch(String key){if(key.startsWith("bad"))throw new IllegalArgumentException();return usage;}
   };
   admin.file=file;
   assertEquals(200,admin.replace(Map.of("key","test-first-1234")).getStatusCode().value());
   var view=json.valueToTree(admin.read().getBody());
   assertEquals("1234",view.path("suffix").asText());
   assertEquals(94,view.path("remaining").asInt());
   assertFalse(view.toString().contains("first"));
   assertFalse(view.toString().contains("omit"));
   assertEquals(400,admin.replace(Map.of("key","inject123\nABC=1")).getStatusCode().value());
   assertEquals(502,admin.replace(Map.of("key","bad-code")).getStatusCode().value());
   assertEquals("test-first-1234",provider.key);
   assertEquals(200,admin.replace(Map.of("key","replacement-5678")).getStatusCode().value());
   assertEquals("replacement-5678",provider.key);
   assertFalse(Files.readString(file).contains("1234"));
   doThrow(new SecurityException()).when(db).role("ADMIN");
   assertThrows(SecurityException.class,admin::read);
   assertThrows(SecurityException.class,admin::remove);
   assertThrows(SecurityException.class,()->admin.replace(Map.of("key","forbidden")));
   reset(db);
   assertEquals(200,admin.remove().getStatusCode().value());
   assertFalse(provider.configured());
   assertEquals("OTHER=unchanged\r\nPLANT_ID_API_KEY=\r\n# keep\r\n",Files.readString(file));
 }
}
