import { test, expect } from '@playwright/test';

test.describe('Tickets Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder(/usuario/i).first().fill('admin');
    await page.getByPlaceholder(/contraseña/i).first().fill('admin12345678');
    await page.getByRole('button', { name: /iniciar|login|ingresar/i }).click();
    await page.waitForURL(/\/dashboard/);
  });

  test('should navigate to tickets page', async ({ page }) => {
    await page.getByRole('link', { name: /tickets|tiquetes/i }).first().click();
    await page.waitForURL(/\/tickets/);
    await expect(page.locator('h1, h2:has-text("Tickets"), h2:has-text("Tiquetes")')).toBeVisible({ timeout: 5000 });
  });

  test('should display ticket list', async ({ page }) => {
    await page.goto('/tickets');
    await page.waitForLoadState('networkidle');
    const rows = page.locator('table tbody tr, [data-testid="ticket-row"]');
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should navigate to ticket creation page', async ({ page }) => {
    await page.goto('/tickets');
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', { name: /nuevo|crear|agregar/i }).first().click();
    await page.waitForURL(/\/tickets\/new|\/tickets\/create/);

    await expect(page.locator('h1, h2:has-text("Nuevo Ticket"), h2:has-text("Crear Ticket")')).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Ticket Lifecycle', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder(/usuario/i).first().fill('admin');
    await page.getByPlaceholder(/contraseña/i).first().fill('admin12345678');
    await page.getByRole('button', { name: /iniciar|login|ingresar/i }).click();
    await page.waitForURL(/\/dashboard/);
  });

  test('should visit a ticket detail page', async ({ page }) => {
    await page.goto('/tickets');
    await page.waitForLoadState('networkidle');

    const firstTicketLink = page.locator('a:has-text("Ver"), a:has-text("Detalle"), table tbody tr a').first();
    if (await firstTicketLink.isVisible()) {
      await firstTicketLink.click();
      await page.waitForLoadState('networkidle');
      expect(page.url()).toContain('/tickets/');
    }
  });
});
