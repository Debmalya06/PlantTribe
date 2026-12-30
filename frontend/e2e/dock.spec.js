import {test,expect} from "@playwright/test";
test("chat dock keeps drafts and shows local plants",async({page})=>{
  const me={role:"GARDENER",username:"gardener",token:"fixture",timezone:"Asia/Kolkata"};
  await page.addInitScript(u=>sessionStorage.setItem("garden",JSON.stringify(u)),me);
  await page.route("**/api/**",r=>r.fulfill({json:({
    "/api/plants":[{id:1,name:"Tulsi"}],"/api/me":me,"/api/features":{},
    "/api/ai/conversations":{threads:[{id:8,title:"When should I water Tulsi?",name:"Tulsi",plant_id:1,created_at:"2026-12-30T12:00:00Z"}],enabled:true,provider:"OpenRouter"},
    "/api/ai/conversations/8/messages":[{id:7,question:"When should I water Tulsi?",answer:"Check the **top layer** of soil before watering."}]
  })[new URL(r.request().url()).pathname]||[]}));
  await page.goto("/calendar");
  const open=page.getByRole("button",{name:"Open garden assistant"});
  const panel=page.getByRole("dialog",{name:"Garden assistant"});
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:width===320?568:850});
    await open.click();
    await expect(panel).toBeVisible();
    await panel.getByLabel("New chat").click();
    await page.waitForTimeout(300);
    await panel.screenshot({path:"../docs/assistant-"+width+".jpg"});
    expect(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth && e.getBoundingClientRect().left>=0)).toBe(true);
    await panel.getByText("Yellow leaves").click();
    await page.keyboard.press("Escape");
    await open.click();
    await expect(panel.getByRole("textbox")).toHaveValue(/yellow/);
    await panel.getByLabel("Chat history").click();
    await panel.getByText("When should I water Tulsi?").click();
    await expect(panel.getByText("top layer")).toBeVisible();
    await panel.getByLabel("New chat").click();
    await expect(panel.getByRole("textbox")).toHaveValue(/yellow/);
    await panel.getByRole("textbox").fill("");
    await panel.getByText("Show my plants").click();
    await expect(panel.getByRole("listitem")).toHaveText("Tulsi");
    await page.waitForTimeout(250);
    await panel.screenshot({path:"../docs/chat-"+width+".jpg"});
    await panel.getByLabel("Close garden assistant").click();
    await expect(open).toBeVisible();
    if(width===1440) await page.getByLabel("Switch to dark mode").click();
  }
});
