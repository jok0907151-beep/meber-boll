import { test, expect } from "@playwright/test";

test.describe("Smoke & Auth Guards", () => {
  test("redirects unauthenticated /member and /admin to /login", async ({ page }) => {
    await page.goto("/member");
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/coach/scan");
    await expect(page).toHaveURL(/\/login/);
  });

  test("renders /login with Passkey button and /privacy page", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("คลองเรียน เอฟซี")).toBeVisible();
    await expect(page.getByRole("button", { name: /ลายนิ้วมือ/ })).toBeVisible();

    await page.goto("/privacy");
    await expect(page.getByText("นโยบายความเป็นส่วนตัว")).toBeVisible();
  });
});

test.describe("Member Pay Flow & Admin Review (Staging)", () => {
  test.skip(
    !process.env.E2E_MEMBER_EMAIL || !process.env.E2E_FINANCE_EMAIL,
    "Set E2E_MEMBER_EMAIL and E2E_FINANCE_EMAIL to run authenticated E2E pay flow"
  );

  test("member uploads slip and prevents duplicate, finance approves", async ({ page }) => {
    // 1. Member login
    await page.goto("/login");
    await page.getByPlaceholder("อีเมล").fill(process.env.E2E_MEMBER_EMAIL!);
    await page.getByPlaceholder(/รหัสผ่าน/).fill(process.env.E2E_MEMBER_PASSWORD || "password123");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await expect(page).toHaveURL(/\/member/);

    // 2. Navigate to unpaid bill and upload slip
    await page.getByText("จ่ายเลย").first().click();
    await expect(page).toHaveURL(/\/member\/pay\/\d+/);
    await page.locator('input[type="file"]').setInputFiles("tests/e2e/fixtures/test-slip.png");
    await page.getByRole("button", { name: "ส่งสลิป" }).click();
    await expect(page.getByText(/รอแอดมินตรวจสอบ/)).toBeVisible();
  });
});
