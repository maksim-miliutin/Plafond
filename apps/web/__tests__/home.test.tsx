import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { CheckList } from "../components/Checks";
import { Home } from "../components/Home";
import { homeSources } from "./home-sources";

// The page is built once for everyone: what the server writes is the first screen of a tenant who has said nothing yet.
const page = renderToStaticMarkup(<Home {...homeSources} />);
const questions = page.match(/<section class="questions"[^>]*>.*?<\/section>/s)?.[0] ?? "";

test("beside the map, one plain line reaches both city pages, the communes of the region and the rest of France", () =>
{
    const line = /<nav class="elsewhere" aria-label="Villes">.*?<\/nav>/s.exec(page)?.[0] ?? "";
    const links = [...line.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(([, href, name]) => [href, name!.replaceAll("&#x27;", "'")]);

    expect(line).toContain("Sans passer par la carte");
    expect(links).toEqual([["paris/", "Paris"], ["lyon/", "Lyon et Villeurbanne"], ["ile-de-france/", "les communes d'Île-de-France"], ["ailleurs/", "une autre ville en\u00A0France"]]);
    expect(page).not.toContain('class="check"');
    expect(page).not.toContain('href="grand-paris/"');
});

test("the first screen asks what is happening, and leaves the guides to the city pages", () =>
{
    expect(page.match(/<h1[^>]*>.*?<\/h1>/g)).toEqual(["<h1 class=\"title\">Qu&#x27;est-ce qui vous arrive ?</h1>"]);
    expect(page).not.toMatch(/href="guides\//);
});

// A crawler and a tenant in a hurry both reach every check from the first screen, by its question, the rent first.
test("the seven questions come right under the search for the home, each a plain link to its check", () =>
{
    const links = [...questions.matchAll(/<a href="([^"]+)">.*?<strong>([^<]+)<\/strong><\/span><\/a>/g)].map(([, href, question]) => [href, question!.replaceAll("&#x27;", "'")]);

    expect(questions).toContain('aria-label="Les sept vérifications"');
    expect(links).toEqual([
        ["loyer/", "Mon loyer dépasse-t-il le plafond légal ?"],
        ["frais-agence/", "Mes frais d'agence dépassent-ils le plafond ?"],
        ["preavis/", "Combien de temps dure mon préavis ?"],
        ["depot/", "Mon dépôt de garantie m'a-t-il été rendu à temps ?"],
        ["charges/", "Ma régularisation de charges est-elle juste ?"],
        ["revision/", "Ma hausse de loyer respecte-t-elle l'indice ?"],
        ["dpe/", "Mon logement est-il une passoire thermique ?"],
    ]);
    expect(questions).not.toContain('class="answer"');
});

test("the home names the very checks a city page offers", () =>
{
    const city = renderToStaticMarkup(<CheckList base="" rentReach="Partout." />);
    const hrefs = (markup: string) => [...markup.matchAll(/<a href="([^"]+)"/g)].map(([, href]) => href).sort();

    expect(hrefs(questions)).toEqual(hrefs(city));
});

// Before the home is said, the search comes first and the map right under it, then the questions.
test("before a home is chosen, the search for the commune comes first, the map under it, the questions after", () =>
{
    expect(page).toMatch(/<section class="logement" aria-labelledby="logement-title"><h2 id="logement-title">Votre logement<\/h2>/);
    expect(page).toMatch(/<label for="logement-commune" class="label">Votre commune<\/label><input id="logement-commune" type="search"/);
    expect(page.indexOf('class="logement"')).toBeLessThan(page.indexOf('class="home-map"'));
    expect(page.indexOf('class="home-map"')).toBeLessThan(page.indexOf('class="questions"'));
});

// Whoever came about a deposit or a notice should not have to pass the map: two links under the search go straight on.
test("right under the search, one link jumps over the map to the questions and one leads to the rest of France", () =>
{
    const home = page.match(/<section class="logement"[^>]*>.*?<\/section>/s)?.[0] ?? "";
    const links = [...home.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(([, href, name]) => [href, name!.replaceAll("&#x27;", "'")]);

    expect(links).toEqual([["#verifications", "Voir les vérifications"], ["ailleurs/", "J'habite ailleurs en France"]]);
    expect(questions).toMatch(/^<section class="questions" id="verifications"/);
    expect(home.indexOf('id="logement-commune"')).toBeLessThan(home.indexOf('href="#verifications"'));
});

// The agency fees letter goes to the agency, and a check that finds nothing to claim offers no letter at all.
test("the welcome promises a letter only when the case calls for one, to the landlord or to the agency", () =>
{
    const text = page.replaceAll("&#x27;", "'");

    expect(text).toContain("Quand votre cas le justifie, Plafond prépare la lettre au propriétaire ou à l'agence.");
    expect(text).not.toContain("Chacune se termine par une lettre");
});

// On a phone the list of checks broke two questions before their question mark, which then stood alone on a line.
test("no question of a check can break before its question mark, in the list or in the cards", () =>
{
    const city = renderToStaticMarkup(<CheckList base="" rentReach="Partout." />);
    const asked = [...`${questions}${city}`.matchAll(/<strong>([^<]*\?)<\/strong>/g)].map(([, question]) => question);

    expect(asked.length).toBe(14);
    expect(asked.filter((question) => !question!.endsWith(" ?"))).toEqual([]);
});
