package com.planttribe;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;

class AndroidUpdateTest {
  private final DriveReleases disabled = new DriveReleases("", "", org.springframework.web.client.RestClient.builder());
  @Test void unsetOrInvalidMetadataDisablesNotification() {
    for (String code : new String[]{"", "0", "-1", "999999999999", "1.2"})
      assertEquals(204,new AndroidUpdate(code,"abcdefghijk",disabled).latest().getStatusCode().value());
    assertEquals(204,new AndroidUpdate("3","https://example.org",disabled).latest().getStatusCode().value());
  }

  @Test void returnsOnlyCurrentRelease() {
    var response = new AndroidUpdate("3"," file_ID-012345 ",disabled).latest();
    assertEquals(new AndroidUpdate.Release(3,"file_ID-012345"),response.getBody());
    assertEquals("no-store",response.getHeaders().getCacheControl());
    assertEquals("fallback",response.getHeaders().getFirst("X-Release-Source"));
  }

  @Test void selectsHighestCodeFromMultiplePagesAndCachesIt() {
    var calls = new java.util.concurrent.atomic.AtomicInteger();
    var builder = org.springframework.web.client.RestClient.builder().requestInterceptor((req, body, chain) -> {
      assertEquals("www.googleapis.com",req.getURI().getHost());
      assertEquals("/drive/v3/files",req.getURI().getPath());
      assertTrue(req.getURI().getQuery().contains("'folder_12345' in parents"));
      assertEquals("fixture",req.getHeaders().getFirst("X-Goog-Api-Key"));
      String data = calls.incrementAndGet() == 1 ? """
        {"nextPageToken":"more","files":[{"id":"olderfile_01","name":"PlantTribe-v1.8-code9.apk"}]}
        """ : """
        {"files":[{"id":"newerfile_02","name":"PlantTribe-v1.9-code10.apk"},
                  {"id":"invalidfile_01","name":"PlantTribe-v1.9-code9999999999.apk"},
                  {"id":"otherfile_01","name":"Other-v1.0-code99.apk"}]}
        """;
      var response = new org.springframework.mock.http.client.MockClientHttpResponse(data.getBytes(),200);
      response.getHeaders().setContentType(org.springframework.http.MediaType.APPLICATION_JSON);
      return response;
    });
    var drive = new DriveReleases("folder_12345","fixture",builder);
    var endpoint = new AndroidUpdate("3","oldfile_12345",drive);
    for (int i=0;i<2;i++)
      assertEquals(new AndroidUpdate.Release(10,"newerfile_02"), endpoint.latest().getBody());
    assertEquals(2,calls.get());
    assertEquals("drive",endpoint.latest().getHeaders().getFirst("X-Release-Source"));
  }
}
