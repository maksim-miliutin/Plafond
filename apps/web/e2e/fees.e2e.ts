import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { answerForGeoplateforme } from "./geoplateforme";

// Hand-counted on the caps of 1 January 2026: 12,10 € × 42,5 m² = 514,25 € and 3,03 € × 42,5 m² = 128,78 €, so 800 € and
// 150 € charged are 306,97 € over.
test("a tenant checks the agency fees, gives the address only for the letter to the agency, and nothing typed leaves the phone", async ({ page, baseURL }) =>
{
    const elsewhere: string[] = [];
    page.on("request", (request) =>
    {
        const url = new URL(request.url());
        if (url.origin !== new URL(baseURL ?? "").origin)
        {
            elsewhere.push(url.href);
        }
    });

    await page.clock.setFixedTime(new Date("2026-10-11T10:00:00+02:00"));
    await answerForGeoplateforme(page, []);
    await page.goto("/");
    await page.getByRole("link", { name: /^Paris/ }).click();
    await page.getByRole("link", { name: /^Mes frais d'agence/ }).click();

    await expect(page.getByLabel("Adresse du logement")).toHaveCount(0);
    await page.getByLabel("Surface habitable").fill("42,5");
    await page.getByLabel("Date de signature du bail").fill("2026-03-01");
    await page.locator('input[name="zone"][value="very-tense"]').check();
    await page.getByLabel("Honoraires de visite, de dossier et de bail").fill("800");
    await page.getByLabel("Honoraires de l'état des lieux d'entrée").fill("150");
    const scan = await new AxeBuilder({ page }).exclude("next-route-announcer").analyze();
    expect(scan.violations.map((v) => v.id)).toEqual([]);
    await page.getByRole("button", { name: "Vérifier les honoraires" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("306,97");
    await page.getByRole("button", { name: "Préparer la lettre à l'agence" }).click();
    await page.getByLabel("Adresse du logement").fill("4 Place du Louvre 75001 Paris");
    await page.getByRole("button", { name: "Voir la lettre" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Votre lettre à l'agence");
    await expect(page.locator("article")).toContainText("[Nom de l'agence]");
    await expect(page.locator("article")).toContainText("je vous mets en demeure de me rembourser la somme de 306,97");

    expect(elsewhere.filter((href) => !href.startsWith("https://data.geopf.fr/wmts?"))).toEqual([]);
});

// Vincennes is in zone A bis; the version of the list Plafond holds took effect on 26 June 2026.
test("opened from a commune, the fees form ticks its zone, asks for an older lease, and keeps the tenant's own pick", async ({ page }) =>
{
    await page.goto("/frais-agence/?commune=94080");
    const zone = (value: string) => page.locator(`input[name="zone"][value="${value}"]`);

    await expect(zone("very-tense")).toBeChecked();
    await expect(page.getByText("Vincennes : zone très tendue")).toBeVisible();

    await page.getByLabel("Date de signature du bail").fill("2014-06-01");
    await expect(page.locator('input[name="zone"]:checked')).toHaveCount(0);
    await expect(page.getByText("Choisissez la zone vous-même.")).toBeVisible();

    await zone("tense").check();
    await page.getByLabel("Date de signature du bail").fill("2026-08-01");
    await expect(zone("tense")).toBeChecked();
});

test("a code the list does not hold leaves the fees form as it always was", async ({ page }) =>
{
    await page.goto("/frais-agence/?commune=00000");

    await expect(page.locator('input[name="zone"]:checked')).toHaveCount(0);
    await expect(page.getByText("Vous pouvez corriger ce choix")).toHaveCount(0);
});

// The acceptance cases: Alfortville came back to zone A bis on 26 June 2026, Massy and Barbizon are tense for the fees,
// Bailly very tense though in neither part of the list, Fontainebleau in no zone.
test("the zone filled in follows the commune and the lease's date across Île-de-France", async ({ page }) =>
{
    const ticked = () => page.locator('input[name="zone"]:checked');

    await page.goto("/frais-agence/?commune=94002");
    await page.getByLabel("Date de signature du bail").fill("2026-06-25");
    await expect(ticked()).toHaveValue("tense");
    await page.getByLabel("Date de signature du bail").fill("2026-06-26");
    await expect(ticked()).toHaveValue("very-tense");

    for (const [code, zone] of [["91377", "tense"], ["77022", "tense"], ["78043", "very-tense"], ["77186", "other"]])
    {
        await page.goto(`/frais-agence/?commune=${code}`);
        await page.getByLabel("Date de signature du bail").fill("2026-11-25");
        await expect(ticked()).toHaveValue(zone!);
    }
});
