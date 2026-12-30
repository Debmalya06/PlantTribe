import { test } from "@playwright/test";
import assert from "node:assert/strict";
test("save a guide and review a soil check with isolated Spring Boot",async ({page})=>{
  test.skip(process.env.LIBRARY_H2 !== "1" || process.env.API_PROXY!=="http://127.0.0.1:8083" || !process.env.ISOLATED_E2E);
  const username="guide"+Date.now();
  await page.goto("/register");
  for(const [key,value] of Object.entries({username,firstName:"Test",lastName:"Garden",
      email:username+"@example.org",password:"test-garden-only"}))
    await page.locator('[name="'+key+'"]').fill(value);
  await page.locator("form > button").click();
  await page.getByText("Add your first plant").waitFor();
  await page.goto("/explore?guide=tulsi");
  await page.getByText("Add to My Garden").click();
  await page.locator('[name="plantingDate"]').fill("2026-01-01");
  await page.getByRole("button",{name:"Save",exact:true}).click();
  await page.getByText("Review reminder").click();
  await page.getByText("Save reminder").waitFor();
  const tasks=()=>page.evaluate(async()=>{
    const token=JSON.parse(sessionStorage.getItem("garden")).token;
    const response=await fetch("/api/reminders",{headers:{Authorization:"Bearer "+token}});
    if(!response.ok) throw Error("Reminders unavailable");
    return response.json();
  });
  assert.equal((await tasks()).length,0);
  await page.getByText("Save reminder").click();
  await page.getByText(/Reminder saved for/).waitFor();
  await page.reload();
  const saved=await tasks();
  assert.equal(saved.length,1);
  assert.equal(saved[0].name,"Tulsi");
  assert.equal(saved[0].kind,"Check soil moisture");
});
test("library galleries, garden prefill and opt-in reminders",async ({page:p})=>{
 p.setDefaultTimeout(5500);
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 const user={role:"GARDENER",username:"tester",token:"local-fixture",timezone:"Asia/Kolkata"};
 await p.addInitScript(u=>sessionStorage.setItem("garden",JSON.stringify(u)),user);
 let plant, reminders=[];
 await p.route("**/api/**",r=>{
  const path=new URL(r.request().url()).pathname.slice(4);
  if(path==="/plants"&&r.request().method()==="POST"){
   plant={...r.request().postDataJSON(),id:77};return r.fulfill({json:plant});
  }
  if(path==="/plants/77/care")reminders.push(r.request().postDataJSON());
  return r.fulfill({json:({"/me":user,"/features":{},"/plants/77":plant,"/plants":plant?[{id:9,name:"Rose"},plant]:[]})[path]||[]});
 });
 const base="/";
 await p.goto(base+"explore");
 const cards=p.locator(".guide-tile");
 await cards.first().waitFor();
 assert.equal(await cards.count(),50);
 for(let i=0;i<50;i++){
  await cards.nth(i).click();
  const img=p.locator("dialog img");
  await img.evaluate(el=>el.decode());
  await p.getByLabel("Next photo").click();
  await img.evaluate(el=>el.decode());
  await p.keyboard.press("Escape");
  await p.waitForSelector("dialog",{state:"detached"});
 }
 console.log("100 photos OK");
 for(const width of [1440,1024,768,390,320]){
  await p.setViewportSize({width,height:830});
  await p.goto(base+"explore?q=rose");
  await p.locator(".guide-tile").first().waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"overflow "+width);
 }
 await p.goto(base+"explore?guide=tulsi");
 await p.getByText("Add to My Garden").click();
 const field=n=>p.locator('[name="'+n+'"]');
 assert.equal(await field("name").inputValue(),"Tulsi");
 assert.equal(await field("plantType").inputValue(),"HERB");
 assert.ok(await field("careInstructions").inputValue());
 assert.equal(await field("plantingDate").inputValue(),"");
 await field("plantingDate").fill("2026-01-01");
 await p.getByRole("button",{name:"Save",exact:true}).click();
 await p.getByText("Review reminder").click();
 await field("plant").waitFor();
 assert.equal(await field("plant").inputValue(),"77");
 assert.equal(reminders.length,0);
 await p.getByText("Save reminder").click();
 await p.getByText(/Reminder saved for/).waitFor();
 assert.equal(reminders.length,1);
 assert.equal(reminders[0].kind,"Check soil moisture");
 assert.deepEqual(errors,[]);
 console.log("Widths, prefill, save, consent and correct reminder target passed");
});
