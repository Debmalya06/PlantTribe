import { test, expect } from "@playwright/test";

test("calendar separates overdue work, filters the agenda and navigates dates", async ({page})=>{
  const me={role:"GARDENER",username:"calendar",token:"fixture",timezone:"Asia/Kolkata"};
  await page.addInitScript(u=>sessionStorage.setItem("garden",JSON.stringify(u)),me);
  await page.clock.setFixedTime(new Date("2026-12-31T10:00:00Z"));
  const plants=[{id:1,name:"Tulsi"},{id:2,name:"Jade"}];
  const reminders=[
    {id:1,plantId:1,name:"Tulsi",due:"2026-11-01",kind:"Water"},
    {id:2,plantId:2,name:"Jade",due:"2026-12-31",kind:"Repot"},
    {id:3,plantId:1,name:"Tulsi",due:"2027-01-07",kind:"Water"},
    {id:4,plantId:2,name:"Jade",due:"2027-01-08",kind:"Water"},
  ];
  await page.route("**/api/**",route=>route.fulfill({json:({
    "/api/plants":plants,"/api/me":me,"/api/features":{},"/api/reminders":reminders
  })[new URL(route.request().url()).pathname] || []}));
  await page.goto("/calendar");
  const tasks=page.locator(".todo");
  await expect(tasks).toHaveCount(1);
  await expect(tasks).toContainText("Repot");
  await page.getByRole("button",{name:"Week",exact:true}).click();
  await expect(tasks).toHaveCount(1);
  await page.getByRole("button",{name:/Overdue/}).click();
  await expect(tasks).toContainText("Tulsi");
  await page.getByRole("button",{name:/Next 7 days/}).click();
  await expect(tasks).toHaveCount(1);
  await expect(tasks).toContainText("2027-01-07");
  await page.getByRole("button",{name:"Agenda"}).click();
  await expect(tasks).toHaveCount(4);
  await page.getByLabel("Filter by plant").selectOption("2");
  await page.getByLabel("Filter by task").selectOption("Water");
  await expect(tasks).toHaveCount(1);
  await expect(tasks).toContainText("2027-01-08");
  await page.getByText("Clear filters").click();
  await page.locator('[aria-current="date"]').press("ArrowRight");
  await expect(page.locator(".month h3")).toHaveText("January 2027");
  await expect(page.locator(".dates [tabindex='0']")).toBeFocused();
  await page.getByRole("button",{name:"Agenda"}).click();
  for(const width of [1440,1024,768,390,320]){
    await page.setViewportSize({width,height:860});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if(width===1440 || width===390) await page.screenshot({path:"../docs/calendar-"+width+".jpg",fullPage:true});
  }
});
