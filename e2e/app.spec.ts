import { expect, test } from '@playwright/test';

// Sans session enregistrée, l'application affiche l'écran de connexion
test("affiche l'écran de connexion de Vigie", async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Vigie').first()).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});
