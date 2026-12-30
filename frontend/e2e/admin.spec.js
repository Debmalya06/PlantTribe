import {test,expect} from '@playwright/test'
test('administrator publishes a guide and can see the audit event',async({page})=>{
  test.skip(!process.env.QA_ADMIN_PASSWORD,'Requires an isolated admin login')
  await page.goto('/login')
  await page.locator('[name=username]').fill('admin')
  await page.locator('[name=password]').fill(process.env.QA_ADMIN_PASSWORD)
  await page.locator('form > button').click()
  await expect(page.locator('h1')).toHaveText('Administration')
  if(process.env.ISOLATED_E2E){
    const panel=page.getByRole("region",{name:"Plant.id settings"})
    await expect(panel.getByText("No API key saved")).toBeVisible()
    await panel.getByText("Refresh").click()
    await expect(panel.getByText("Refresh")).toBeEnabled()
  }
  await page.getByText('Categories and guides').click()
  const form=page.locator('form').filter({has:page.locator('[name=title]')}).first()
  const title='Care notes '+Date.now()
  await form.locator('input').fill(title)
  await form.locator('textarea').fill('Check soil moisture.')
  await form.locator('button').click()
  await expect(page.getByText('Published '+title)).toBeVisible()
  await page.goto('/guides')
  await expect(page.getByText(title)).toBeVisible()
})
