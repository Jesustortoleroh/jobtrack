import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('register, verify email, create an application, and see it on the board', async ({
  page,
  request,
}) => {
  const uniqueEmail = `test-${Date.now()}-${randomUUID()}@example.com`;

  await page.goto('/#/register');

  await page.locator('#display-name').fill('Taylor Morgan');
  await page.locator('#email').fill(uniqueEmail);
  await page.locator('#password').fill('Password123!');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();

  await expect(page).toHaveURL(/#\/login$/);
  await expect(page.getByRole('heading', { name: 'Return to your workspace.' })).toBeVisible();

  let verificationUrl: string | null = null;
  await expect
    .poll(async () => {
      const response = await request.get(
        `http://127.0.0.1:4318/latest?to=${encodeURIComponent(uniqueEmail)}`,
      );
      if (!response.ok()) return null;

      const message = (await response.json()) as { html?: string };
      verificationUrl = message.html?.match(/href="([^"]+)"/)?.[1]?.replace(/&amp;/g, '&') ?? null;
      return verificationUrl;
    })
    .toBeTruthy();

  if (!verificationUrl) {
    throw new Error('Verification email was not captured by the local mail test server');
  }

  await page.goto(verificationUrl);
  await expect(page).toHaveURL(/#\/login\?verified=true$/);
  await expect(
    page.getByText('Email verified. You can now sign in.', { exact: true }),
  ).toBeVisible();

  await page.getByLabel('Email address').fill(uniqueEmail);
  await page.getByLabel('Password').fill('Password123!');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();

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
  await applicationDialog.getByRole('button', { name: 'Add application', exact: true }).click();

  await expect(page.getByRole('link', { name: /Tech Corp, Frontend Developer/ })).toBeVisible();
});
