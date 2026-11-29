import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { DpeFindStep, dpeProblems } from "../components/DpeFindStep";

const page = renderToStaticMarkup(<DpeFindStep />);

test("one labelled field takes either the diagnosis number or the address", () =>
{
    expect(page).toMatch(/<label for="dpe-search"[^>]*>Numéro du DPE ou adresse du logement<\/label>/);
    expect(page).toMatch(/<input[^>]*id="dpe-search"/);
    expect(page).toContain("13 caractères");
});

test("the screen says where the address goes, and that nothing is kept", () =>
{
    expect(page).toContain("ADEME");
    expect(page).toContain("Rien de ce que vous tapez ici n&#x27;est enregistré.");
    expect(page).toMatch(/<form[^>]*method="dialog"/);
});

test("every reason a search can fail is explained under the field and tied to it", () =>
{
    for (const [problem, explained] of Object.entries(dpeProblems))
    {
        const refused = renderToStaticMarkup(<DpeFindStep typed="7 place du Panthéon" problem={problem as keyof typeof dpeProblems} />);
        const field = refused.match(/<input[^>]*id="dpe-search"[^>]*>/)?.[0] ?? "";

        expect(refused, problem).toContain(explained.replaceAll("'", "&#x27;"));
        expect(field, problem).toMatch(/aria-describedby="[^"]*dpe-search-error"/);
        expect(field, problem).toContain('value="7 place du Panthéon"');
    }
});

test("the first screen of the energy check leads back home", () =>
{
    expect(page).toMatch(/<a[^>]*href="\.\.\/"[^>]*>Accueil<\/a>/);
});

test("an address without a diagnosis on file says where the number is and what a diagnosis without one is worth", () =>
{
    expect(dpeProblems["no-diagnosis"]).toContain("annexé à votre bail");
    expect(dpeProblems["no-diagnosis"]).toContain("sans numéro ADEME n'est pas valable");
});

test("the screen says which of the four steps it is", () =>
{
    expect(page).toContain("Étape 1 sur 4\u00A0: le diagnostic");
    expect(page.match(/class="segment done"/g)).toHaveLength(1);
});

// The page that crawlers and tenants land on showed a search field and little else: not what the check finds, nor that a search can come back empty.
test("under the search, the screen says where the diagnosis comes from, what the check tells and that an address may hold none", () =>
{
    const told = (page.match(/<section[^>]*aria-labelledby="dpe-check"[^>]*>.*?<\/section>/s)?.[0] ?? "").replaceAll("&#x27;", "'");

    expect(page.indexOf('id="dpe-check"')).toBeGreaterThan(page.indexOf("Trouver le DPE"));
    expect(told).toContain('<h2 id="dpe-check">Ce que vérifie Plafond</h2>');
    expect(told).toContain("la base publique de l'ADEME, qui recense les diagnostics établis depuis juillet 2021");
    expect(told).toContain("si le loyer pouvait augmenter");
    expect(told).toContain("non décent");
    expect(told).toContain("la date de signature du bail");
    expect(told).toContain("il arrive qu'aucun n'y figure");
});
