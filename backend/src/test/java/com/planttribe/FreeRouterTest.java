package com.planttribe;

import java.nio.file.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.ai.chat.messages.*;
import static org.junit.jupiter.api.Assertions.*;

class FreeRouterTest {
  @Test
  @EnabledIfSystemProperty(named="test.freeRouter", matches="true")
  void liveGenericTreeQuestion() throws Exception {
    var settings = new Properties();
    try(var input=Files.newInputStream(Path.of("../config/application.properties"))) {
      settings.load(input);
    }
    var advisor=new GardenAdvisor(settings.getProperty("LLM_API_KEY",""),"openrouter/free","openrouter");
    assertTrue(advisor.enabled());
    var reply=advisor.reply(List.of(new SystemMessage("Give concise gardening advice in plain text."),
      new UserMessage("How do I plant a new tree?")));
    assertTrue(reply!=null && !reply.isBlank());
  }
}
