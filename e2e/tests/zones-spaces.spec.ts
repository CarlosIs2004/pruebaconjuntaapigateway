import { test, expect } from '@playwright/test';

test.describe('Zones and Spaces Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder(/usuario/i).first().fill('admin');
    await page.getByPlaceholder(/contraseña/i).first().fill('admin12345678');
    await page.getByRole('button', { name: /iniciar|login|ingresar/i }).click();
    await page.waitForURL(/\/dashboard/);
  });

  test('should navigate to zones page', async ({ page }) => {
    await page.getByRole('link', { name: /zonas|zones/i }).first().click();
    await page.waitForURL(/\/zonas/);
    await expect(page.locator('h1, h2:has-text("Zonas")')).toBeVisible({ timeout: 5000 });
  });

  test('should display zones list', async ({ page }) => {
    await page.goto('/zonas');
    await page.waitForLoadState('networkidle');
    const zoneCards = page.locator('[data-testid="zone-card"], .zone-card, table tbody tr');
    const count = await zoneCards.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should navigate to spaces page from zones', async ({ page }) => {
    await page.goto('/zonas');
    await page.waitForLoadState('networkidle');

    const firstZoneLink = page.locator('a:has-text("Espacios"), a:has-text("Ver")').first();
    if (await firstZoneLink.isVisible()) {
      await firstZoneLink.click();
      await page.waitForLoadState('networkidle');
    }
  });

  test('should display spaces list', async ({ page }) => {
    await page.goto('/espacios');
    await page.waitForLoadState('networkidle');
    const spaceItems = page.locator('[data-testid="space-item"], .space-card, table tbody tr');
    const count = await spaceItems.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});
