import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { lastMonthOf, notice, type Leaving } from "@plafond/domain";

import { NoticeResultStep } from "../components/NoticeResultStep";

const leaving: Leaving = { furnished: false, reasons: [], receivedOn: "2027-03-15" };

function page(change: Partial<Leaving> = {}, unsure = false, rent: number | null = null): string
{
    const left = { ...leaving, ...change };
    const ifTense = unsure ? notice({ ...left, reasons: ["tense"] }) : null;
    const check = notice(left);

    return renderToStaticMarkup(
        <NoticeResultStep
            check={check}
            receivedOn={left.receivedOn}
            ifTense={ifTense}
            rent={rent === null ? "" : String(rent / 100)}
            lastMonth={rent === null ? null : lastMonthOf(check.endsOn, rent)}
            onWrite={() => undefined}
        />,
    );
}

test("the headline gives the length, and the lead the day it ends counted from the landlord's receipt", () =>
{
    expect(page()).toMatch(/<h1[^>]*>.*Trois mois.*de préavis<\/h1>/);
    expect(page()).toContain("Votre préavis prend fin le 15 juin 2027 à minuit, si le propriétaire reçoit votre lettre le 15 mars 2027.");
    expect(page({ reasons: ["tense"] })).toMatch(/<h1[^>]*>.*Un mois.*de préavis<\/h1>/);
});

// The tenant came for a date: the rent is asked under it, for the last month's share, and only then shown.
test("the rent is asked under the date, and the last month's share is shown with its days once it is given", () =>
{
    expect(page()).toMatch(/<label for="rent"[^>]*>Loyer mensuel charges comprises<\/label>/);
    expect(page()).toContain("Calculer le dernier loyer");
    expect(page()).not.toContain("Loyer et charges du dernier mois");
    expect(page().indexOf("Fin du préavis")).toBeLessThan(page().indexOf('id="rent"'));

    expect(page({}, false, 120000)).toContain("600,00\u00A0€");
    expect(page({}, false, 120000)).toContain("Du 1er juin 2027 au 15 juin 2027, soit 15 jours sur 30.");
    expect(page({}, false, 120000)).toContain('value="1200"');
});


test("a reason with a proof says what to join, and that without it the notice stays three months", () =>
{
    const text = page({ reasons: ["health"] });

    expect(text).toContain("Joignez à votre lettre le certificat médical\u00A0:");
    expect(text).toContain("le préavis reste de trois mois");
});

test("a reason that holds only under a condition says so next to its proof", () =>
{
    expect(page({ reasons: ["transfer"] })).toContain("La mutation doit être proche de l&#x27;envoi du congé");
    expect(page({ reasons: ["tense"] })).not.toContain("doit être proche");
});

test("the tense zone and a furnished flat need nothing joined", () =>
{
    expect(page({ reasons: ["tense"] })).toContain("zone tendue");
    expect(page({ reasons: ["tense"] })).not.toContain("Joignez");
    expect(page({ furnished: true })).toContain("Un logement meublé se quitte avec un mois de préavis.");
    expect(page({ furnished: true })).not.toContain("Joignez");
});

test("a tenant unsure of the zone sees when one month would end", () =>
{
    expect(page({}, true)).toContain("Si le logement est en zone tendue, le préavis n&#x27;est que d&#x27;un mois et prendrait fin le 15 avril 2027.");
    expect(page()).not.toContain("prendrait fin");
});

test("the rent stays due until the end, and the deposit check is the next step", () =>
{
    expect(page()).toContain("Le loyer et les charges restent dus jusqu&#x27;à la fin du préavis");
    expect(page()).toMatch(/<a[^>]*href="\.\.\/depot\/"[^>]*>Vérifier mon dépôt de garantie<\/a>/);
    expect(page()).toMatch(/<button[^>]*>Préparer la lettre de congé<\/button>/);
});

// Service-public, fiche F1168: two mistakes tenants make once the letter is sent.
test("the tenant is warned that the deposit cannot pay the last rents and that a notice cannot be taken back alone", () =>
{
    expect(page()).toContain("Le dépôt de garantie ne peut pas être déduit des derniers loyers.");
    expect(page()).toContain("Une fois le congé donné, vous ne pouvez revenir dessus qu&#x27;avec l&#x27;accord du propriétaire.");
});
