import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// A touch on the plan is a click on one of its paths; the path is found by the name its title gives it.
async function touch(page: Page, name: string): Promise<void>
{
    const shapes = page.getByRole("tabpanel").locator("path.shape");
    const index = await shapes.evaluateAll((paths, wanted) => paths.findIndex((path) => path.querySelector("title")?.textContent === wanted), name);
    expect(index, name).toBeGreaterThanOrEqual(0);
    await shapes.nth(index).dispatchEvent("click");
}

test("a touch on the Grand Paris makes the commune the home: the questions answer, and the home is there on return", async ({ page }) =>
{
    await page.goto("/");
    const panel = page.getByRole("tabpanel");
    const home = page.getByRole("region", { name: "Votre logement" });
    const questions = page.getByRole("region", { name: "Les sept vérifications" });

    await expect(panel.locator("path.shape")).toHaveCount(149);
    await touch(page, "Vincennes");
    await expect(home.locator(".logement-name")).toHaveText("Vincennes");
    await expect(home.locator(".logement-tags li")).toHaveText(["Zone très tendue"]);
    await expect(questions.getByRole("link", { name: /^Mon loyer dépasse-t-il/ })).toContainText("Pas encadré ici");
    await questions.getByRole("link", { name: /^Mes frais d'agence/ }).click();
    await expect.poll(() => new URL(page.url()).search).toBe("?commune=94080");
    await expect(page.locator('input[name="zone"][value="very-tense"]')).toBeChecked();

    await page.goto("/");
    await expect(home.locator(".logement-name")).toHaveText("Vincennes");
    await questions.getByRole("link", { name: /^La hausse de loyer à la relocation/ }).click();
    await expect(page.getByLabel("Commune du logement")).toHaveValue("Vincennes (94)");

    await page.goto("/");
    await page.getByRole("button", { name: "Changer", exact: true }).click();
    await touch(page, "Montreuil");
    await expect(home.locator(".logement-tags li")).toHaveText(["Loyer encadré", "Zone très tendue"]);
    await questions.getByRole("link", { name: /^Mon loyer dépasse-t-il/ }).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/loyer/");

    await page.goto("/");
    await page.getByRole("button", { name: "Oublier ce logement" }).click();
    await expect(page.getByLabel("Votre commune", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => window.localStorage.getItem("plafond.logement"))).toBeNull();
});

test("the Lyon tab draws Lyon by arrondissement, and the one touched becomes the home with its page", async ({ page }) =>
{
    await page.goto("/");
    const tab = page.getByRole("tab", { name: "Lyon", exact: true });
    await tab.click();

    await expect(tab).toHaveAttribute("aria-selected", "true");
    await touch(page, "Lyon 3e");
    const home = page.getByRole("region", { name: "Votre logement" });
    const questions = page.getByRole("region", { name: "Les sept vérifications" });
    await expect(home.getByRole("link", { name: "Les loyers de référence de Lyon 3e" })).toHaveAttribute("href", "lyon/lyon-3e-arrondissement/");
    await expect(questions.getByRole("link", { name: /^Combien de temps dure mon préavis/ })).toHaveAttribute("href", "preavis/?commune=69123");
    await expect(questions.getByRole("link", { name: /^La hausse de loyer à la relocation/ })).toHaveAttribute("href", "relocation/?commune=69123");
});

test("the plan fits a 320 px phone and a wide screen, and passes the accessibility checks", async ({ page }) =>
{
    for (const size of [{ width: 320, height: 640 }, { width: 1280, height: 900 }])
    {
        await page.setViewportSize(size);
        await page.goto("/");
        await expect(page.getByRole("tabpanel").locator("svg")).toBeVisible();

        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${size.width}`).toBeLessThanOrEqual(0);
    }

    const found = await new AxeBuilder({ page }).exclude("next-route-announcer").analyze();
    expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
});

test("the Île-de-France tab loads the plan of the region, and a touch on Massy makes it the home", async ({ page }) =>
{
    await page.goto("/");
    await page.getByRole("tab", { name: "Île-de-France" }).click();
    const panel = page.getByRole("tabpanel");

    await expect(panel.locator("path.shape")).toHaveCount(1266);
    await panel.getByRole("button", { name: "Grand Paris" }).click();
    await expect(panel.locator("svg")).toHaveClass("zoomed");
    await panel.getByRole("button", { name: "Toute la région" }).click();
    await touch(page, "Massy");
    await expect(page.getByRole("region", { name: "Votre logement" }).locator(".logement-name")).toHaveText("Massy");
    await expect(page.getByRole("region", { name: "Les sept vérifications" }).getByRole("link", { name: /^Combien de temps dure mon préavis/ })).toHaveAttribute("href", "preavis/?commune=91377");

    await page.setViewportSize({ width: 320, height: 640 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
