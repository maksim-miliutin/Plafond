/// <reference types="vite/client" />
import { expect, test } from "vitest";

import og from "../public/og-v2.png?inline";
import * as home from "../app/page";
import * as rent from "../app/loyer/page";
import * as energy from "../app/dpe/page";
import * as deposit from "../app/depot/page";
import * as charges from "../app/charges/page";
import * as leaving from "../app/preavis/page";
import * as agency from "../app/frais-agence/page";
import * as raise from "../app/revision/page";
import * as relet from "../app/relocation/page";
import * as region from "../app/ile-de-france/page";
import * as notice from "../app/mentions/page";
import * as elsewhere from "../app/ailleurs/page";
import * as metropole from "../app/grand-paris/page";
import * as east from "../app/grand-paris/est-ensemble/page";
import * as north from "../app/grand-paris/plaine-commune/page";
import { SiteError, pageMetadata, pages, siteFrom, siteUrl } from "../lib/site";

test("every page has a title search engines show whole and a description they do not cut", () =>
{
    for (const page of pages)
    {
        expect(page.title.length, page.path).toBeLessThanOrEqual(60);
        expect(page.description.length, page.path).toBeGreaterThanOrEqual(70);
        expect(page.description.length, page.path).toBeLessThanOrEqual(160);
    }
});

test("a shared link shows the large card, with the page's own words and its canonical address", () =>
{
    const described = pageMetadata("depot/");

    expect(described.alternates?.canonical).toBe(`${siteUrl}/depot/`);
    expect(described.openGraph).toMatchObject({ url: `${siteUrl}/depot/`, locale: "fr_FR", siteName: "Plafond", images: [{ url: `${siteUrl}/og-v2.png`, width: 1200, height: 630 }] });
    expect(described.twitter).toMatchObject({ card: "summary_large_image" });
});

// LinkedIn's Post Inspector left Author and Publish date empty for the notice check.
test("the notice check names its author and the day it first went live, and the other pages stay plain websites", () =>
{
    expect(pageMetadata("preavis/")).toMatchObject({
        alternates: { canonical: `${siteUrl}/preavis/` },
        authors: [{ name: "Maksim Miliutin" }],
        openGraph: { type: "article", publishedTime: "2026-11-10T18:02:32Z", url: `${siteUrl}/preavis/`, images: [{ url: `${siteUrl}/og-v2.png` }] },
        twitter: { card: "summary_large_image" },
    });
    expect(pageMetadata("depot/").authors).toBeUndefined();
    expect(pageMetadata("depot/").openGraph).toMatchObject({ type: "website" });
});

test("each page declares the words the table holds for it", () =>
{
    const declared = { "": home, "loyer/": rent, "dpe/": energy, "depot/": deposit, "charges/": charges, "preavis/": leaving, "frais-agence/": agency, "revision/": raise, "relocation/": relet, "ile-de-france/": region, "mentions/": notice, "ailleurs/": elsewhere, "grand-paris/": metropole, "grand-paris/est-ensemble/": east, "grand-paris/plaine-commune/": north };

    for (const [path, page] of Object.entries(declared))
    {
        expect(page.metadata.title, path).toBe(pages.find((known) => known.path === path)!.title);
    }
});

test("a page the table does not know is a breakage", () =>
{
    expect(() => pageMetadata("nowhere/")).toThrow(SiteError);
});

// Link previews want 1200 by 630; a card of another shape is cropped or shown small.
test("the preview card is 1200 by 630", () =>
{
    const bytes = Buffer.from(og.split(",")[1]!, "base64");

    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
});

test("a build served at the old Pages address still names leplafond.org in its search metadata", () =>
{
    expect(siteFrom("http://maksim-miliutin.com/Plafond")).toBe("https://leplafond.org");
    expect(siteFrom("https://maksim-miliutin.com/Plafond/")).toBe("https://leplafond.org");
    expect(siteFrom("https://leplafond.org/")).toBe("https://leplafond.org");
});

test("other deployment addresses use https while local builds keep their own origin", () =>
{
    expect(siteFrom("http://preview.example.org/")).toBe("https://preview.example.org");
    expect(siteFrom("http://localhost:3000")).toBe("http://localhost:3000");
    expect(siteFrom(undefined)).toBe("http://localhost:3000");
});

test("the home page's description promises a letter only when the case calls for one", () =>
{
    expect(pages.find((page) => page.path === "")!.description).toMatch(/la lettre quand votre cas la justifie\.$/);
});
