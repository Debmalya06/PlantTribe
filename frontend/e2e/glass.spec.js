import {test,expect} from "@playwright/test";
test("glass surfaces stay readable and functional", async({page})=>{
  const me={role:"GARDENER",username:"gardener",token:"fixture",timezone:"Asia/Kolkata"};
  await page.addInitScript(u=>sessionStorage.setItem("garden",JSON.stringify(u)),me);
  await page.route("**/api/**",r=>r.fulfill({json:({
    "/api/plants":[{id:1,name:"Tulsi"}],"/api/me":me,"/api/features":{},
    "/api/ai/conversations":{threads:[],enabled:true,provider:"OpenRouter"}
  })[new URL(r.request().url()).pathname]||[]}));
  await page.goto("/explore");
  await page.locator(".guide-tile").first().waitFor();
  await page.evaluate(()=>Promise.all([...document.querySelectorAll(".guide-tile img")].slice(0,6).map(i=>i.decode())));
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:850});
    await page.evaluate(()=>window.scrollTo(0,300));
    await page.getByRole("button",{name:"Open garden assistant"}).click();
    await page.waitForTimeout(350);
    await expect(page.locator(".chat-panel")).toHaveCSS("backdrop-filter",/blur/);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:"../docs/glass-"+width+".jpg",quality:88});
    await page.getByLabel("Close garden assistant").click();
    if(width===1440)await page.getByLabel("Switch to dark mode").click();
  }
});
