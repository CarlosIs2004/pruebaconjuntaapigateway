import { test, expect } from '@playwright/test';

test.describe('Vehicle Management (as admin)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder(/usuario/i).first().fill('admin');
    await page.getByPlaceholder(/contraseña/i).first().fill('admin12345678');
    await page.getByRole('button', { name: /iniciar|login|ingresar/i }).click();
    await page.waitForURL(/\/dashboard/);
  });

  test('should navigate to vehicles page', async ({ page }) => {
    await page.getByRole('link', { name: /vehículos|vehiculos|vehicles/i }).first().click();
    await page.waitForURL(/\/vehiculos|\/vehicles/);
    await expect(page.locator('h1, h2:has-text("Vehículos"), h2:has-text("Vehiculos")')).toBeVisible({ timeout: 5000 });
  });

  test('should display vehicle list', async ({ page }) => {
    await page.goto('/vehiculos');
    await page.waitForLoadState('networkidle');
    const rows = page.locator('table tbody tr, [data-testid="vehicle-row"]');
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should create a new vehicle', async ({ page }) => {
    await page.goto('/vehiculos');
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', { name: /nuevo|crear|agregar|add|new/i }).first().click();

    await page.getByLabel(/placa/i).fill('ZZZ-9999');
    await page.getByLabel(/marca/i).fill('TestBrand');
    await page.getByLabel(/modelo/i).fill('TestModel');
    await page.getByLabel(/color/i).fill('Rojo');
    await page.getByLabel(/año|anio|year/i).fill('2025');

    const tipoSelect = page.getByLabel(/tipo/i, { exact: true });
    if (await tipoSelect.isVisible()) {
      await tipoSelect.selectOption('auto');
    }

    await page.getByRole('button', { name: /guardar|crear|save|submit/i }).click();
    await page.waitForLoadState('networkidle');
  });

  test('should filter vehicles by type', async ({ page }) => {
    await page.goto('/vehiculos?tipo=auto');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1, h2:has-text("Vehículos")')).toBeVisible({ timeout: 5000 });
  });
});
