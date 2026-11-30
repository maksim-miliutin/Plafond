import { expect, test } from "vitest";

import { letterText, type Letter } from "../src/letter.js";
import { relocation, type Relocation, type RelocationPeriod } from "../src/relocation.js";
import { relocationDoubts, relocationLetter, type RelocationDoubt } from "../src/relocation-letter.js";
import type { IndexRow } from "../src/revision.js";

const periods: RelocationPeriod[] = [
    {
        from: "2026-08-01",
        until: "2027-08-01",
        title: "Décret n° 2026-644 du 20 juillet 2026 relatif à l’évolution de certains loyers dans le cadre d’une nouvelle location ou d’un renouvellement de bail, pris en application de l’article 18 de la loi n° 89-462 du 6 juillet 1989",
        url: "https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000054451221",
    },
];
const index: IndexRow[] = [
    { year: 2025, quarter: 2, value: 14668, publishedOn: "2025-07-11" },
    { year: 2026, quarter: 2, value: 14837, publishedOn: "2026-07-10" },
];
// The acceptance case: a D dwelling in Vincennes relet after two months, its last rent of 1 000 € not revised in the year.
const lease: Relocation = {
    signedOn: "2026-09-01",
    tense: true,
    firstLetting: false,
    dpe: "D",
    vacancy: "within",
    lastRent: 100000,
    revised: false,
    basis: "none",
    proposed: 108000,
};
const address = "12 Rue de Fontenay 94300 Vincennes";

function written(change: Partial<Relocation> = {}, doubts: RelocationDoubt[] = []): ReturnType<typeof relocationLetter>
{
    const signed = { ...lease, ...change };

    return relocationLetter({ lease: signed, check: relocation(signed, periods, index), commune: "Vincennes", address, on: "2026-11-29", doubts });
}

const said = (change: Partial<Relocation> = {}, doubts: RelocationDoubt[] = []) => letterText(written(change, doubts) as Letter).replace(/[\u00A0\u202F]/g, " ");

test("a rent above the last one indexed is named, worked out and claimed back from the start of the lease", () =>
{
    const text = said();

    expect(text).toContain("Vous me louez le logement situé au 12 Rue de Fontenay, 94300 Vincennes. Le bail a été signé le 1er septembre 2026, pour un loyer hors charges de 1 080,00 € par mois.");
    expect(text).toContain("Le logement se trouve à Vincennes, dans la zone tendue que vise le décret n° 2026-644 du 20 juillet 2026.");
    expect(text).toContain("le loyer d'un nouveau bail ne peut pas dépasser le dernier loyer appliqué au précédent locataire");
    expect(text).toContain("1 000,00 € × 148,37 / 146,68, soit 1 011,52 €");
    expect(text).toContain("Le loyer prévu au bail, 1 080,00 € par mois, dépasse ce montant de 68,48 €.");
    expect(text).toContain("je vous mets en demeure de ramener le loyer hors charges à 1 011,52 € par mois à compter de la prochaine échéance et de me rembourser les sommes perçues au-delà de ce montant depuis le début du bail.");
    expect(text).toContain("je me réserve la possibilité de saisir la commission départementale de conciliation, puis le juge compétent.");
    expect(text).toContain("Vincennes, le 29 novembre 2026");
});

test("a last rent revised in the year before is the most the new lease may ask", () =>
{
    const text = said({ revised: true });

    expect(text).toContain("Le dernier loyer, 1 000,00 €, a été révisé dans les douze mois avant le bail : le loyer ne peut donc pas dépasser ce montant.");
    expect(text).toContain("dépasse ce montant de 80,00 €");
    expect(text).not.toContain("148,37");
});

test("an F or G dwelling keeps its last rent, under the law, wherever it is", () =>
{
    const text = said({ dpe: "G", tense: false, vacancy: null, revised: null });

    expect(text).toContain("Le logement est classé G au diagnostic de performance énergétique.");
    expect(text).toContain("Depuis le 24 août 2022, le loyer d'un nouveau bail pour un logement classé F ou G ne peut pas dépasser le dernier loyer appliqué au précédent locataire (article 17 de la loi n° 89-462 du 6 juillet 1989), soit 1 000,00 €.");
    expect(text).not.toContain("zone tendue");
});

test("nothing over the limit, or a case the check cannot settle, gives no letter", () =>
{
    for (const change of [
        { proposed: 100000 },
        { firstLetting: true },
        { tense: false },
        { vacancy: "beyond" as const },
        { basis: "works" as const },
        { lastRent: null },
        { signedOn: "2027-08-01" },
    ])
    {
        expect(written(change), JSON.stringify(change)).toEqual({ kind: "nothing-to-claim" });
    }
});

// The bug this guards: a tenant who answered "je ne sais pas" about works or an undervalued rent got a formal demand, when
// either could make the higher rent lawful. Unsure, the letter asks for the grounds instead.
test("a ground the tenant could not tell turns the demand into a request for the grounds of the rise", () =>
{
    const text = said({ revised: true }, ["basis"]);

    expect(text).toContain("Objet : demande de précisions sur le loyer de mon nouveau bail");
    expect(text).toContain("Mon bail, signé le 1er septembre 2026, prévoit un loyer hors charges de 1 080,00 € par mois. Le dernier loyer hors charges indiqué était de 1 000,00 € par mois.");
    expect(text).toContain("Pourriez-vous me préciser le motif de cette hausse et me transmettre les éléments qui justifient le montant retenu ?");
    expect(text).toContain("Je vous remercie par avance de votre réponse.");
    expect(text).not.toContain("mets en demeure");
    expect(text).not.toContain("commission départementale");
});

test("a first letting the tenant could not tell is asked about too", () =>
{
    expect(said({ revised: true }, ["first"])).toContain("Pourriez-vous m'indiquer si le logement était déjà loué avant mon bail, et me transmettre les éléments qui justifient le montant retenu ?");
    expect(said({ revised: true }, ["first", "basis"])).toContain("Pourriez-vous m'indiquer si le logement était déjà loué avant mon bail, me préciser le motif de cette hausse et me transmettre");
});

test("only the doubts that could change the case count: no exception saves an F or G rent, and a first letting has no limit at all", () =>
{
    const doubtsOf = (change: Partial<Relocation>, assumed: { first: boolean; basis: boolean }) =>
    {
        const signed = { ...lease, ...change };
        return relocationDoubts(relocation(signed, periods, index), assumed);
    };

    expect(doubtsOf({ revised: true }, { first: false, basis: true })).toEqual(["basis"]);
    expect(doubtsOf({}, { first: true, basis: true })).toEqual(["first", "basis"]);
    expect(doubtsOf({ dpe: "G" }, { first: true, basis: true })).toEqual(["first"]);
    expect(doubtsOf({ proposed: 100000, revised: true }, { first: true, basis: true })).toEqual([]);
    expect(doubtsOf({ tense: false }, { first: true, basis: true })).toEqual([]);
});
