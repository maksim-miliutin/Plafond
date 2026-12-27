import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { answerForGeoplateforme } from "./geoplateforme";

function zoomOf(url: string): number
{
    return Number(new URL(url).searchParams.get("TILEMATRIX"));
}

async function plan(page: Page): Promise<string[]>
{
    const tiles: string[] = [];
    page.on("request", (request) =>
    {
        if (request.url().includes("TILEMATRIX="))
        {
            tiles.push(request.url());
        }
    });
    await answerForGeoplateforme(page, []);

    return tiles;
}

test("the Paris page draws all three territories on the IGN plan and zooms in toward the street", async ({ page }) =>
{
    const tiles = await plan(page);
    await page.goto("/paris/");

    await expect(page.locator(".leaflet-overlay-pane path.zone")).toHaveCount(3);
    await expect(page.locator("path.zone-paris")).toHaveCount(1);
    await expect(page.locator("path.zone-est-ensemble")).toHaveCount(1);
    await expect(page.locator("path.zone-plaine-commune")).toHaveCount(1);
    await expect(page.getByRole("list", { name: "Territoires de la carte" }).getByRole("link")).toHaveText(["Paris", "Est Ensemble", "Plaine Commune"]);
    await expect.poll(() => tiles.length).toBeGreaterThan(0);
    expect(tiles.every((url) => url.includes("LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2"))).toBe(true);

    const first = Math.max(...tiles.map(zoomOf));
    for (const step of [1, 2])
    {
        await page.getByRole("button", { name: "Zoom avant" }).click();
        await expect.poll(() => Math.max(...tiles.map(zoomOf))).toBeGreaterThanOrEqual(first + step);
        await expect(page.locator(".city-map .leaflet-map-pane")).not.toHaveClass(/leaflet-zoom-anim/);
    }
});

test("all three territories are in view when the Paris page opens, even on a 320 px phone", async ({ page }) =>
{
    await plan(page);

    for (const size of [{ width: 390, height: 844 }, { width: 320, height: 640 }])
    {
        await page.setViewportSize(size);
        await page.goto("/paris/");
        const zones = page.locator("path.zone");
        await expect(zones).toHaveCount(3);

        const map = (await page.locator(".city-map").boundingBox())!;
        for (const layer of await zones.all())
        {
            const zone = (await layer.boundingBox())!;
            expect(zone.x, `${size.width}`).toBeGreaterThanOrEqual(map.x - 2);
            expect(zone.y, `${size.width}`).toBeGreaterThanOrEqual(map.y - 2);
            expect(zone.x + zone.width, `${size.width}`).toBeLessThanOrEqual(map.x + map.width + 2);
            expect(zone.y + zone.height, `${size.width}`).toBeLessThanOrEqual(map.y + map.height + 2);
        }
    }
});

test("without the IGN plan the zone is still drawn, and the page says why the ground is blank", async ({ page }) =>
{
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("https://data.geopf.fr/**", (route) => route.abort());
    await page.goto("/paris/");

    await expect(page.locator("path.zone")).toHaveCount(3);
    await expect(page.locator(".city-block").getByRole("status")).toContainText("Le fond de plan IGN ne s'est pas chargé");
    await expect(page.getByText("Fond de carte")).toBeVisible();
    expect(errors).toEqual([]);
});

test("a wheel over the map scrolls the page until the map has focus", async ({ page, isMobile }) =>
{
    test.skip(isMobile, "a wheel is a desktop gesture");
    const tiles = await plan(page);
    await page.goto("/paris/");
    await expect(page.locator("path.zone")).toHaveCount(3);
    await expect.poll(() => tiles.length).toBeGreaterThan(0);
    const first = Math.max(...tiles.map(zoomOf));

    const map = (await page.locator(".city-map").boundingBox())!;
    await page.mouse.move(map.x + map.width / 2, map.y + map.height / 2);
    await page.mouse.wheel(0, 400);

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    expect(Math.max(...tiles.map(zoomOf))).toBe(first);
});

test("the map leaves room to scroll the page on a phone, held upright or sideways", async ({ page }) =>
{
    await plan(page);

    for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }])
    {
        await page.setViewportSize(size);
        await page.goto("/paris/");

        const map = (await page.locator(".city-map").boundingBox())!;
        expect(map.height, `${size.width}×${size.height}`).toBeLessThanOrEqual(size.height * 0.6 + 1);
    }
});

test("the Paris page fits a 320 px phone and its zoom buttons fit a thumb", async ({ page }) =>
{
    await plan(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/paris/");
    await expect(page.locator("path.zone")).toHaveCount(3);

    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const zoom = (await page.getByRole("button", { name: "Zoom avant" }).boundingBox())!;
    expect(zoom.width).toBeGreaterThanOrEqual(44);
    expect(zoom.height).toBeGreaterThanOrEqual(44);
});

test("the Paris page passes axe", async ({ page }) =>
{
    await plan(page);
    await page.goto("/paris/");
    await expect(page.locator("path.zone")).toHaveCount(3);

    const found = await new AxeBuilder({ page }).exclude("next-route-announcer").analyze();
    expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
});

test("the Lyon page draws Lyon and Villeurbanne apart and leads to each commune", async ({ page }) =>
{
    await plan(page);
    await page.goto("/lyon/");

    await expect(page.locator("path.zone")).toHaveCount(2);
    await expect(page.locator(".references.districts a")).toHaveCount(10);
    await page.getByRole("link", { name: "Villeurbanne", exact: true }).click();
    await expect(page).toHaveURL(/\/lyon\/villeurbanne\/$/);
});

test("the first screen links the two cities, the region and the rest of France, and fetches nothing from another site", async ({ page, baseURL }) =>
{
    const elsewhere: string[] = [];
    page.on("request", (request) =>
    {
        if (new URL(request.url()).origin !== new URL(baseURL ?? "").origin)
        {
            elsewhere.push(request.url());
        }
    });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/");

    await expect(page.getByRole("navigation", { name: "Villes" }).getByRole("link")).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    // The local plans are already in the page. Verify that hydration made them interactive instead of
    // waiting for WebKit to report global network idleness, which is not an application readiness signal.
    const panel = page.getByRole("tabpanel");
    const lyon = page.getByRole("tab", { name: "Lyon", exact: true });
    const paris = page.getByRole("tab", { name: "Grand Paris", exact: true });
    await expect(panel.locator("svg")).toHaveAttribute("aria-label", /^Plan du Grand Paris/);
    await lyon.click();
    await expect(lyon).toHaveAttribute("aria-selected", "true");
    await expect(panel.locator("svg")).toHaveAttribute("aria-label", /^Plan de Lyon/);
    await paris.click();
    await expect(paris).toHaveAttribute("aria-selected", "true");
    await expect(panel.locator("svg")).toHaveAttribute("aria-label", /^Plan du Grand Paris/);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(elsewhere).toEqual([]);
});

test("a tenant reaches the rent check through the city", async ({ page }) =>
{
    await plan(page);
    await page.goto("/");
    await page.getByRole("link", { name: /^Paris/ }).click();
    await page.getByRole("link", { name: "Mon loyer dépasse-t-il le plafond légal ?" }).click();

    await expect(page.getByLabel("Adresse du logement")).toBeVisible();
});

test("each check the first screen lists opens on its own page", async ({ page }) =>
{
    await page.goto("/");
    const links = page.getByRole("region", { name: "Les sept vérifications" }).getByRole("link");
    await expect(links).toHaveCount(7);

    for (const href of await links.evaluateAll((anchors) => anchors.map((anchor) => (anchor as HTMLAnchorElement).href)))
    {
        const reply = await page.goto(href);

        expect(reply?.status()).toBe(200);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
});

