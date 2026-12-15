import { expect, test } from '@playwright/test';

test('register, create an application, and see it on the board', async ({ page }) => {
  const uniqueEmail = `test-${Date.now()}@example.com`;

  // 1. Go to Register
  await page.goto('/#/register');

  // 2. Fill and submit the registration form
  await page.locator('#display-name').fill('Taylor Morgan');
  await page.locator('#email').fill(uniqueEmail);
  await page.locator('#password').fill('Password123!');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();

  // 3. Should automatically redirect to the Dashboard (no email verification needed)
  await expect(page).toHaveURL(/#\/dashboard$/);
  await expect(
    page.getByRole('heading', { name: /^A clear path forward\.$/, exact: true }),
  ).toBeVisible();

  // 4. Open the Add Application dialog
  await page.getByRole('button', { name: '+ Add application', exact: true }).click();
  const applicationDialog = page.getByRole('dialog', {
    name: 'Add application',
    exact: true,
  });
  await expect(applicationDialog).toBeVisible();

  // 5. Fill the application form
  await applicationDialog.getByLabel('Company *', { exact: true }).fill('Tech Corp');
  await applicationDialog.getByLabel('Job title *', { exact: true }).fill('Frontend Developer');
  await applicationDialog.getByRole('button', { name: 'Add application', exact: true }).click();

  // 6. Verify the new application appears on the board
  await expect(page.getByRole('link', { name: /Tech Corp, Frontend Developer/ })).toBeVisible();
});