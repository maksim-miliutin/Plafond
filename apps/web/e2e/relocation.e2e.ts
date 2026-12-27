import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the initial form cannot accept a date before the linked commune is ready", async ({ page }) =>
{
    let release!: () => void;
    const scripts = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/_next/static/**/*.js", async (route) =>
    {
        await scripts;
        await route.continue();
    });

    try
    {
        await page.goto("/relocation/?commune=94080", { waitUntil: "commit" });
        await expect(page.getByLabel("Commune du logement")).toBeDisabled();
        await expect(page.getByLabel("Date de signature du bail")).toBeDisabled();
        await expect(page.getByRole("button", { name: "Vérifier la hausse" })).toBeDisabled();
    }
    finally
    {
        release();
    }

    const date = page.getByLabel("Date de signature du bail");
    await expect(date).toBeEnabled();
    await expect(page.getByLabel("Commune du logement")).toHaveValue("Vincennes (94)");
    await date.fill("2026-09-01");
    await expect(date).toHaveValue("2026-09-01");
    await expect(page.locator('input[name="first"][value="no"]')).toBeVisible();
});

// The acceptance case: a D dwelling in Vincennes relet after two months, its last rent of 1 000 € revised in the year before;
// 1 080 € asked is 80 € too much each month.
test("a tenant opened from Vincennes finds 80 € too much each month and writes to the landlord, and nothing typed leaves the phone", async ({ page, baseURL }) =>
{
    const elsewhere: string[] = [];
    page.on("request", (request) =>
    {
        if (new URL(request.url()).origin !== new URL(baseURL ?? "").origin)
        {
            elsewhere.push(request.url());
        }
    });

    await page.goto("/relocation/?commune=94080");
    await expect(page.getByLabel("Commune du logement")).toHaveValue("Vincennes (94)");
    await expect(page.locator('input[name="first"]')).toHaveCount(0);
    await page.getByLabel("Date de signature du bail").fill("2026-09-01");
    await expect(page.getByText("À cette date, Vincennes est dans la zone tendue que vise le décret")).toBeVisible();
    await page.locator('input[name="first"][value="no"]').check();
    await page.locator('input[name="dpe"][value="D"]').check();
    await page.locator('input[name="vacancy"][value="within"]').check();
    await page.locator('input[name="basis"][value="none"]').check();
    await page.getByLabel("Dernier loyer hors charges du locataire précédent").fill("1000");
    await page.locator('input[name="revised"][value="yes"]').check();
    await page.getByLabel("Loyer hors charges de votre bail").fill("1080");
    const scan = await new AxeBuilder({ page }).exclude("next-route-announcer").analyze();
    expect(scan.violations.map((v) => v.id)).toEqual([]);
    await page.getByRole("button", { name: "Vérifier la hausse" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("80,00");
    await expect(page.locator(".figures")).toContainText("1 000,00");
    await page.getByRole("button", { name: "Préparer la lettre au propriétaire" }).click();
    await page.getByLabel("Adresse du logement").fill("12 Rue de Fontenay 94300 Vincennes");
    await page.getByRole("button", { name: "Voir la lettre" }).click();
    await expect(page.locator("article")).toContainText("je vous mets en demeure de ramener le loyer hors charges à 1 000,00");
    await page.getByRole("button", { name: "Modifier l'adresse" }).click();
    await expect(page.getByLabel("Adresse du logement")).toHaveValue("12 Rue de Fontenay 94300 Vincennes");
    await page.getByRole("button", { name: "Retour au résultat" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("80,00");
    expect(elsewhere).toEqual([]);
});

// The bug this guards: "je ne sais pas" on what justifies the rise still led to a formal demand.
test("unsure what justifies the rise, the gap is a condition and the letter asks the landlord for the grounds", async ({ page }) =>
{
    await page.goto("relocation/?commune=94080");
    await page.getByLabel("Date de signature du bail").fill("2026-09-01");
    await page.locator('input[name="first"][value="no"]').check();
    await page.locator('input[name="dpe"][value="D"]').check();
    await page.locator('input[name="vacancy"][value="within"]').check();
    await page.locator('input[name="basis"][value="unknown"]').check();
    await page.getByLabel("Dernier loyer hors charges du locataire précédent").fill("1000");
    await page.locator('input[name="revised"][value="yes"]').check();
    await page.getByLabel("Loyer hors charges de votre bail").fill("1080");
    await page.getByRole("button", { name: "Vérifier la hausse" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("80,00");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("d'écart par mois si aucune exception ne s'applique");
    await expect(page.getByRole("button", { name: "Préparer la lettre au propriétaire" })).toHaveCount(0);
    await page.getByRole("button", { name: "Demander des précisions au propriétaire" }).click();
    await page.getByLabel("Adresse du logement").fill("12 Rue de Fontenay 94300 Vincennes");
    await page.getByRole("button", { name: "Voir la lettre" }).click();
    const letter = page.locator("article");
    await expect(letter).toContainText("demande de précisions sur le loyer de mon nouveau bail");
    await expect(letter).toContainText("Mon bail, signé le 1er septembre 2026, prévoit un loyer hors charges de 1 080,00");
    await expect(letter).toContainText("Le dernier loyer hors charges indiqué était de 1 000,00");
    await expect(letter).toContainText("Pourriez-vous me préciser le motif de cette hausse et me transmettre les éléments qui justifient le montant retenu");
    await expect(letter).not.toContainText("mets en demeure");
});

test("opened bare, the form asks for the commune; a first letting in Montreuil leads to the rent cap", async ({ page }) =>
{
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/relocation/?commune=nowhere");
    await expect(page.getByLabel("Commune du logement")).toHaveValue("");

    await page.getByLabel("Commune du logement").fill("Montreuil (93)");
    await page.getByLabel("Date de signature du bail").fill("2026-09-01");
    await page.locator('input[name="first"][value="yes"]').check();
    await expect(page.locator('input[name="dpe"]')).toHaveCount(0);
    await expect(page.getByLabel("Loyer hors charges de votre bail")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Vérifier la hausse" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Première location");
    await page.getByRole("link", { name: "Vérifier le plafond du loyer" }).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/loyer/");
});

test("a lease signed on 1 August 2027 is past the rules Plafond holds", async ({ page }) =>
{
    await page.goto("/relocation/?commune=94080");
    await expect(page.getByLabel("Commune du logement")).toHaveValue("Vincennes (94)");
    await page.getByLabel("Date de signature du bail").fill("2027-08-01");
    await expect(page.getByText("Plafond ne connaît pas la règle de la relocation pour un bail signé à cette date.")).toBeVisible();
    await page.locator('input[name="first"][value="no"]').check();
    await page.locator('input[name="dpe"][value="D"]').check();
    await expect(page.locator('input[name="vacancy"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Vérifier la hausse" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Règles non disponibles pour cette date de bail");
});

test("Barbizon is outside the zone the decree reads: four answers, no rent asked, and the result leads to the DPE check", async ({ page }) =>
{
    await page.goto("/relocation/?commune=77022");
    await expect(page.getByLabel("Commune du logement")).toHaveValue("Barbizon (77)");
    await page.getByLabel("Date de signature du bail").fill("2026-11-25");
    await page.locator('input[name="first"][value="no"]').check();
    await page.locator('input[name="dpe"][value="D"]').check();
    await expect(page.locator('input[name="vacancy"]')).toHaveCount(0);
    await expect(page.getByLabel("Loyer hors charges de votre bail")).toHaveCount(0);
    await page.getByRole("button", { name: "Vérifier la hausse" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hors champ de cette vérification");
    await expect(page.getByRole("link", { name: "Vérifier le DPE du logement" })).toHaveAttribute("href", "../dpe/");
});
