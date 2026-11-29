import { expect, test } from "vitest";

import { feeCapsOf } from "@plafond/import";

import { shortAnswers } from "../lib/home-answers";
import { regionNamed as named, seededLists as lists } from "./zone-seeds";

import fees from "../../../db/seed/agency-fees.json?raw";

const table = feeCapsOf(JSON.parse(fees));
const day = "2026-11-28";
const capped = ["75056", "93048", "69123"];
const answers = (code: string) => shortAnswers(named(code), { capped, lists, fees: table, day });

// Paris: rents capped by decree, zone A bis since 2014 and part 1 of the list, so one month of notice for an empty home and
// the highest cap on agency fees, 12,10 € per m² since 1 January 2026.
test("in Paris the home answers four questions at once: capped rent, the fee cap, one month, a limited reletting rent", () =>
{
    expect(answers("75056")).toEqual({
        "loyer/": "Encadré ici",
        "frais-agence/": "12,10 € par m² au plus",
        "preavis/": "1 mois pour un logement vide",
        "relocation/": "Limitée ici",
    });
});

test("Vincennes is very tense with no reference rents; Massy is tense, its fees capped at 10,09 € per m²", () =>
{
    expect(answers("94080")["loyer/"]).toBe("Pas encadré ici");
    expect(answers("94080")["frais-agence/"]).toBe("12,10 € par m² au plus");
    expect(answers("91377")["frais-agence/"]).toBe("10,09 € par m² au plus");
});

// Provins is in neither part of the list: three months for an empty home, the lowest fee cap, and no reletting check.
test("outside the tense zone the notice is three months, the fees the lowest cap, and the reletting question goes away", () =>
{
    expect(answers("77379")).toEqual({
        "loyer/": "Pas encadré ici",
        "frais-agence/": "8,07 € par m² au plus",
        "preavis/": "3 mois pour un logement vide, sauf exception",
    });
});

test("a day no fee table covers leaves the fee question without a short answer", () =>
{
    expect(shortAnswers(named("75056"), { capped, lists, fees: table, day: "2014-01-01" })["frais-agence/"]).toBeUndefined();
});
