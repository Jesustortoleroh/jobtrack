import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('register, create an application, and verify it on the board', async ({ page }) => {
  const uniqueEmail = `test-${Date.now()}-${randomUUID()}@example.com`;

  page.on('response', (response) => {
    if (response.url().includes('/api/') && response.status() >= 400) {
      console.error(
        `[E2E API error] ${response.status()} ${response.request().method()} ${response.url()}`,
      );
    }
  });

  await page.goto('/#/register');

  await page.locator('#display-name').fill('Taylor Morgan');
  await page.locator('#email').fill(uniqueEmail);
  await page.locator('#password').fill('Password123!');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();

  await expect(page).toHaveURL(/#\/dashboard$/);
  await expect(
    page.getByRole('heading', { name: /^A clear path forward\.$/, exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: '+ Add application', exact: true }).click();
  const applicationDialog = page.getByRole('dialog', {
    name: 'Add application',
    exact: true,
  });
  await expect(applicationDialog).toBeVisible();
  await applicationDialog.getByLabel('Company *', { exact: true }).fill('Tech Corp');
  await applicationDialog.getByLabel('Job title *', { exact: true }).fill('Frontend Developer');
  await applicationDialog
    .getByRole('button', { name: 'Add application', exact: true })
    .click();

  await expect(
    page.getByRole('link', { name: /Tech Corp, Frontend Developer/ }),
  ).toBeVisible();
});
