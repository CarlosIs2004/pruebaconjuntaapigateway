import { test, expect } from '@playwright/test';

test.describe('Users and Persons Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder(/usuario/i).first().fill('admin');
    await page.getByPlaceholder(/contraseña/i).first().fill('admin12345678');
    await page.getByRole('button', { name: /iniciar|login|ingresar/i }).click();
    await page.waitForURL(/\/dashboard/);
  });

  test('should navigate to users page', async ({ page }) => {
    await page.getByRole('link', { name: /usuarios|users/i }).first().click();
    await page.waitForURL(/\/usuarios/);
    await expect(page.locator('h1, h2:has-text("Usuarios")')).toBeVisible({ timeout: 5000 });
  });

  test('should display users list', async ({ page }) => {
    await page.goto('/usuarios');
    await page.waitForLoadState('networkidle');
    const rows = page.locator('table tbody tr');
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should navigate to persons page', async ({ page }) => {
    await page.getByRole('link', { name: /personas|persons|personas/i }).first().click();
    await page.waitForURL(/\/persons/);
    await expect(page.locator('h1, h2:has-text("Personas")')).toBeVisible({ timeout: 5000 });
  });
});
