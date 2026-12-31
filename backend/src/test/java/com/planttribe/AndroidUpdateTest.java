package com.planttribe;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;

class AndroidUpdateTest {
  @Test void unsetOrInvalidMetadataDisablesNotification() {
    for (String code : new String[]{"", "0", "-1", "999999999999", "1.2"})
      assertEquals(204,new AndroidUpdate(code,"abcdefghijk").latest().getStatusCode().value());
    assertEquals(204,new AndroidUpdate("3","https://example.org").latest().getStatusCode().value());
  }

  @Test void returnsOnlyCurrentRelease() {
    var response = new AndroidUpdate("3"," file_ID-012345 ").latest();
    assertEquals(new AndroidUpdate.Release(3,"file_ID-012345"),response.getBody());
    assertEquals("no-store",response.getHeaders().getCacheControl());
  }
}
