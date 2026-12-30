package com.planttribe;

import static org.junit.jupiter.api.Assertions.*;
import java.util.Map;
import org.junit.jupiter.api.Test;

class PhotoCropTest {
  private final Map<String, Object> tomato = Map.of(
    "species", "Tomato", "condition", "Late blight", "confidence", 0.997
  );

  @Test
  void rejectsUnsupportedCropsBeforeReadingOrSendingThePhoto() {
    var images = new Images();
    for (String crop : new String[]{"", "Jade", "other"}) {
      assertThrows(IllegalArgumentException.class, () -> images.predict(null, crop));
    }
  }

  @Test
  void rejectsHighScoringMismatchesAndUncertainResults() {
    assertThrows(IllegalArgumentException.class, () -> Images.checkedPrediction("Potato", tomato));
    assertThrows(IllegalArgumentException.class, () -> Images.checkedPrediction("Tomato", Map.of()));
    String match = Images.checkedPrediction("Tomato", tomato);
    assertTrue(match.contains("Late blight"));
    assertFalse(match.contains("99.7"));
  }
}
