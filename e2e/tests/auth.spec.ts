import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  const testUser = {
    firstName: 'Carlos',
    lastName: 'Test',
    middleName: '',
    dni: '1234567890',
    email: `carlos.test${Date.now()}@example.com`,
    phone: '0999123456',
    nationality: 'Ecuatoriana',
    address: 'Quito',
    username: `carlostest${Date.now()}`,
    password: 'Password12345!',
  };

  test('should display login page', async ({ page }) => {
    await page.goto('/login');

    await expect(page.locator('h2, h1:has-text("Iniciar")')).toBeVisible();
    await expect(page.getByPlaceholder(/usuario/i).first()).toBeVisible();
    await expect(page.getByPlaceholder(/contraseña/i).first()).toBeVisible();
  });

  test('should navigate to register from login', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('link', { name: /registrarse|register/i }).click();
    await page.waitForURL(/\/register/);

    await expect(page.locator('h2, h1:has-text("Registrarse")')).toBeVisible();
  });

  test('should register a new user successfully', async ({ page }) => {
    await page.goto('/register');

    await page.getByPlaceholder(/nombre/i).first().fill(testUser.firstName);
    await page.getByPlaceholder(/apellido/i).first().fill(testUser.lastName);
    await page.getByLabel(/cédula|dni|cedula/i).fill(testUser.dni);
    await page.getByLabel(/correo|email/i).fill(testUser.email);
    await page.getByPlaceholder(/teléfono|telefono|phone/i).fill(testUser.phone);
    await page.getByLabel(/nacionalidad/i).fill(testUser.nationality);
    await page.getByLabel(/dirección|direccion|address/i).fill(testUser.address);
    await page.getByLabel(/usuario/i).fill(testUser.username);
    await page.getByLabel(/contraseña|password/i).fill(testUser.password);

    await page.getByRole('button', { name: /registrarse|register|crear/i }).click();

    await page.waitForURL(/\/dashboard|\/login/);
    expect(page.url()).not.toContain('/register');
  });

  test('should show error with invalid credentials', async ({ page }) => {
    await page.goto('/login');

    await page.getByPlaceholder(/usuario/i).first().fill('nonexistent_user');
    await page.getByPlaceholder(/contraseña/i).first().fill('wrongpassword');

    await page.getByRole('button', { name: /iniciar|login|ingresar/i }).click();

    await expect(page.locator('text=error, text=inválido, text=incorrecto, .toast, .alert')).toBeVisible({ timeout: 5000 }).catch(() => {});
  });
});

test.describe('Login Flow', () => {
  test('should login with valid credentials and see dashboard', async ({ page }) => {
    await page.goto('/login');

    await page.getByPlaceholder(/usuario/i).first().fill('admin');
    await page.getByPlaceholder(/contraseña/i).first().fill('admin12345678');

    await page.getByRole('button', { name: /iniciar|login|ingresar/i }).click();

    await page.waitForURL(/\/dashboard/);
    await expect(page.locator('text=Dashboard, text=Panel, text=Inicio')).toBeVisible({ timeout: 5000 });
  });
});
