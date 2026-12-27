import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { AddressStep } from "../components/AddressStep";
import { DpeFindStep } from "../components/DpeFindStep";
import { Home } from "../components/Home";
import { homeSources } from "./home-sources";
import { Mentions } from "../components/Mentions";
import { software } from "../lib/software";

const page = renderToStaticMarkup(<Mentions />);

test("the notice names the host with its address and telephone, as the LCEN asks", () =>
{
    expect(page).toContain("GitHub, Inc.");
    expect(page).toContain("88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis");
    expect(page).toContain("+1 415 735 4488");
});

test("a private publisher keeps its own details off the page and gives them to the host instead", () =>
{
    expect(page).toContain("à titre non professionnel");
    expect(page).toContain("communiquées à l&#x27;hébergeur");
    expect(page).toMatch(/href="https:\/\/github\.com\/maksim-miliutin\/Plafond\/issues"/);
});

test("the notice says what leaves the device and where it goes, and what stays on it until the tenant clears it", () =>
{
    expect(page).toContain("ni cookie ni mesure d&#x27;audience");
    expect(page).toContain("reste dans le stockage de votre navigateur, sur cet");
    expect(page).toContain("«\u00A0Oublier ce logement\u00A0» de la page d&#x27;accueil l&#x27;efface.");
    expect(page).toContain("IGN");
    expect(page).toContain("ADEME");
    expect(page).toContain("adresse IP des visiteurs");
});

test("the notice is one tap away from the first screen of the app and of each check", () =>
{
    expect(renderToStaticMarkup(<Home {...homeSources} />)).toMatch(/<a[^>]*href="mentions\/"[^>]*>Mentions légales<\/a>/);
    expect(renderToStaticMarkup(<AddressStep />)).toMatch(/<a[^>]*href="\.\.\/mentions\/"[^>]*>Mentions légales<\/a>/);
    expect(renderToStaticMarkup(<DpeFindStep />)).toMatch(/<a[^>]*href="\.\.\/mentions\/"[^>]*>Mentions légales<\/a>/);
    expect(page).toMatch(/<a[^>]*href="\.\.\/"[^>]*>Accueil<\/a>/);
});

test("the notice says the plan of each city comes from the Géoplateforme too, without the address", () =>
{
    expect(page).toContain("le plan de la ville vient aussi de la Géoplateforme");
    expect(page).toContain("sans l&#x27;adresse");
});

test("the notice lists the software and fonts the site ships, each with its licence, and links their full texts", () =>
{
    for (const item of software)
    {
        expect(page, item.name).toContain(`${item.name}, licence ${item.licence}`);
    }

    expect(page).toMatch(/<a[^>]*href="\.\.\/licences\.txt"[^>]*>/);
});

test("the notice attributes the Lyon 2026-2027 source and limits the audit claim", () =>
{
    expect(page).toContain('href="https://www.data.gouv.fr/datasets/encadrement-des-loyers-de-la-metropole-de-lyon-2026-2027"');
    expect(page).toContain("Licence Ouverte 2.0");
    expect(page).toContain("25 décembre 2026");
    expect(page).toContain("Deux contours du 8e arrondissement de Lyon");
    expect(page).toContain("Le simulateur de la Métropole reste à vérifier");
});
