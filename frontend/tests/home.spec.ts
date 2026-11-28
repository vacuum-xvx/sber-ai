import { expect, test } from "@playwright/test";

test("renders the starter and displays the mocked backend status", async ({ page }) => {
  await page.route("**/api/health", (route) =>
    route.fulfill({
      json: { status: "ok", service: "aporia-backend" },
      headers: { "access-control-allow-origin": "*" },
    }),
  );

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Aporia AI" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Backend connected");
});
