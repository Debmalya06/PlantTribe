import {test,expect} from "@playwright/test";
test("overview shows live totals and upcoming tasks on desktop and phones",async({page})=>{
  const me={role:"GARDENER",username:"gardener",firstName:"Riya",token:"fixture",timezone:"Asia/Kolkata"};
  await page.clock.setFixedTime(new Date("2026-12-30T10:00:00Z"));
  await page.addInitScript(u=>sessionStorage.setItem("garden",JSON.stringify(u)),me);
  const plants=["Jade","Rose","Tulsi","Snake plant"].map((name,id)=>({id:id+1,name,currentStage:"Vegetative"}));
  const reminders=["2026-12-29","2026-12-30","2026-12-31","2027-01-02"].map((due,i)=>({due,id:i+1,name:plants[i].name,plantId:i+1,kind:i%2?"Fertilise":"Water"}));
  await page.route("**/api/**",r=>r.fulfill({json:({
    "/api/plants":plants,"/api/me":me,"/api/features":{},"/api/reminders":reminders
  })[new URL(r.request().url()).pathname]||[]}));
  await page.goto("/overview");
  await expect(page.locator(".ov-summary strong")).toHaveText(["4","2","1"]);
  await expect(page.locator(".ov-event")).toHaveCount(2);
  const first=page.locator(".ov-days button").first();
  await first.click();
  await expect(page.locator(".ov-event")).toHaveCount(1);
  await first.click();
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:960});
    await page.waitForTimeout(400);
    await page.screenshot({path:"../docs/overview-"+width+".jpg",quality:88,fullPage:true});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(width===1440)await page.getByLabel("Switch to dark mode").click();
  }
  await page.getByLabel("Search your garden").fill("Jade");
  await page.getByLabel("Search your garden").press("Enter");
  await expect(page).toHaveURL(/plants\?q=Jade/);
  plants.length=0;reminders.length=0;
  await page.goto("/overview");
  await expect(page.getByText("Add your first plant")).toBeVisible();
});
