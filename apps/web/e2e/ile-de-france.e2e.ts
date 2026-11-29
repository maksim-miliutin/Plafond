import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("on the home, a tenant of Versailles says the commune once and the notice question opens with it", async ({ page }) =>
{
    await page.goto("/");
    await page.getByLabel("Votre commune", { exact: true }).fill("versailles");
    await page.getByRole("button", { name: "Versailles (78)" }).click();
    const home = page.getByRole("region", { name: "Votre logement" });
    await expect(home.locator(".logement-name")).toHaveText("Versailles");
    await expect(home.locator(".logement-tags li")).toHaveText(["Zone très tendue"]);
    await page.getByRole("region", { name: "Les sept vérifications" }).getByRole("link", { name: /^Combien de temps dure mon préavis/ }).click();
    await expect.poll(() => new URL(page.url()).search).toBe("?commune=78646");
});

test("the page of the region finds Versailles with its department and opens the notice form for it", async ({ page }) =>
{
    await page.goto("/");
    await page.getByRole("link", { name: "les communes d'Île-de-France" }).click();
    await page.getByLabel("Votre commune", { exact: true }).fill("versailles");
    const card = page.locator(".region-results > li").filter({ hasText: "Versailles" });
    await expect(card).toHaveCount(1);
    await expect(card).toContainText("Yvelines (78)");
    await expect(card).toContainText("Zone tendue, frais d'agence de zone très tendue.");
    await card.getByRole("link", { name: "Vérifier mon préavis" }).click();
    await expect.poll(() => new URL(page.url()).search).toBe("?commune=78646");
});

test("Pierrefitte leads to Saint-Denis, Barbizon offers no reletting check, and a code finds Massy", async ({ page }) =>
{
    await page.goto("/ile-de-france/");
    const field = page.getByLabel("Votre commune", { exact: true });

    await field.fill("Pierrefitte");
    await expect(page.locator(".region-results > li")).toHaveCount(1);
    await expect(page.locator(".region-results > li")).toContainText("Saint-Denis");

    await field.fill("Barbizon");
    await expect(page.getByRole("link", { name: "Vérifier la hausse du loyer à la relocation" })).toHaveCount(0);

    await field.fill("91377");
    await expect(page.locator(".region-results > li")).toContainText("Massy");
});

test("at 320 pixels the page fits, reads well for a screen reader and works from the keyboard", async ({ page }) =>
{
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/ile-de-france/");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.getByLabel("Votre commune", { exact: true }).focus();
    await page.keyboard.type("Argenteuil");
    await expect(page.locator(".region-results > li")).toHaveCount(1);

    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const scan = await new AxeBuilder({ page }).exclude("next-route-announcer").analyze();
    expect(scan.violations.map((violation) => violation.id)).toEqual([]);
});

test("a department chosen on the page of the region lists its communes, and the tenant picks theirs", async ({ page }) =>
{
    await page.goto("/ile-de-france/");
    await page.getByLabel("Département").selectOption("91");
    await expect(page.locator(".commune-index li")).toHaveCount(194);

    await page.locator(".commune-index").getByRole("button", { name: "Massy", exact: true }).click();
    await expect(page.locator(".region-results > li").first()).toContainText("Massy");
    await expect(page.locator(".region-results > li").first()).toContainText("Essonne (91)");
});
