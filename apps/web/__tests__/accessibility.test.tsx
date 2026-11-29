// @vitest-environment jsdom
import axe from "axe-core";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { agencyFees, charges, check, deposit, lastMonthOf, letter, notice, revision, type AgencyFees, type Check, type Claim, type Contest, type Deposit, type FeeCaps, type IndexRow, type Leaving, type Revision, type Letter, type Regularisation, type Quartier, type Rate } from "@plafond/domain";

import type { Listing } from "@plafond/ademe";

import { AddressStep } from "../components/AddressStep";
import { DpeChooseStep } from "../components/DpeChooseStep";
import { DpeFindStep } from "../components/DpeFindStep";
import { DpeLeaseStep } from "../components/DpeLeaseStep";
import { DpeResultStep } from "../components/DpeResultStep";
import { HelpStep } from "../components/HelpStep";
import { DepositFormStep } from "../components/DepositFormStep";
import { DepositResultStep } from "../components/DepositResultStep";
import { ChargesFormStep } from "../components/ChargesFormStep";
import { ChargesResultStep } from "../components/ChargesResultStep";
import { LetterAddressStep } from "../components/LetterAddressStep";
import { NoticeFormStep } from "../components/NoticeFormStep";
import { NoticeResultStep } from "../components/NoticeResultStep";
import { FeesFormStep } from "../components/FeesFormStep";
import { FeesResultStep } from "../components/FeesResultStep";
import { RevisionFormStep } from "../components/RevisionFormStep";
import { RevisionResultStep } from "../components/RevisionResultStep";
import { chargesStart } from "../lib/charges-flow";
import { depositQuestions, type DepositFields } from "../lib/deposit-flow";
import { noticeStart } from "../lib/notice-flow";
import { feesStart } from "../lib/fees-flow";
import { revisionStart } from "../lib/revision-flow";
import { Mentions } from "../components/Mentions";
import { Guide } from "../components/Guide";
import { QuartierPage } from "../components/QuartierPage";
import { DistrictPage } from "../components/DistrictPage";
import { LyonPage } from "../components/LyonPage";
import { guides } from "../lib/guides";
import { helpers, parisRent } from "../lib/help";
import { LeaseStep } from "../components/LeaseStep";
import { LetterStep } from "../components/LetterStep";
import { QuartierStep } from "../components/QuartierStep";
import { ResultStep } from "../components/ResultStep";
import { questions, type LeaseFields } from "../lib/lease";
import { claim as lease, law, rate as base } from "./fixtures";

const contest: Contest = { outcome: "pending", court: "Conseil d'État", decidedOn: "2024-11-18", claimsBy: null, source: "https://example.org" };
const rate: Rate = { ...base, decree: { ...base.decree, contest } };

const claim: Claim = { ...lease, complement: 20000, on: "2025-09-25" };

const checked = check(claim, [rate], law) as Check;
const written = letter({ check: checked, claim, address: "4 Place du Louvre 75001 Paris", quartier: "Saint-Germain-l'Auxerrois", stated: false }) as Letter;
const quartier: Quartier = { number: 1, name: "Saint-Germain-l'Auxerrois", rings: [[[2.34, 48.86], [2.345, 48.86], [2.345, 48.863], [2.34, 48.86]]] };
const blank = Object.fromEntries(Object.keys(questions).map((key) => [key, ""])) as unknown as LeaseFields;

const listing: Listing = {
    dpe: { number: "2375E0345814N", label: "G", establishedOn: "2023-02-02", validUntil: "2033-02-01" },
    address: "7 Place du Panthéon 75005 Paris",
    surface: 7320,
    floor: 4,
    detail: null,
    electric: true,
};

const held: Deposit = { paid: 120000, rent: 120000, furnished: false, keysOn: "2026-07-01", conforming: true, addressGiven: true, returned: 0, returnedOn: null, on: "2026-10-03" };

const leaving: Leaving = { furnished: false, reasons: [], receivedOn: "2027-03-15" };

const caps: FeeCaps[] = [{ from: "2026-01-01", until: "2027-01-01", letting: { "very-tense": 1210, tense: 1009, other: 807 }, inspection: 303, title: "Arrêté du 17 juillet 2025", url: "https://example.org/caps" }];
const fees: AgencyFees = { zone: null, surface: 4250, letting: 80000, inspection: 15000, signedOn: "2026-03-01" };

const index: IndexRow[] = [{ year: 2025, quarter: 2, value: 14668, publishedOn: "2025-07-11" }, { year: 2026, quarter: 2, value: 14837, publishedOn: "2026-07-10" }];
const raised: Revision = { clause: true, rent: 60000, asked: 62000, quarter: null, signedOn: "2025-07-20", revisedOn: "2026-07-20", askedOn: "2026-08-03" };

const statement: Regularisation = { year: 2024, lines: [{ kind: "water", billed: 30000 }, { kind: "insurance", billed: 15000 }], provisions: 30000, receivedOn: "2026-02-10" };

const screens: Record<string, ReactElement> = {
    "dpe search": <DpeFindStep />,
    "refused dpe search": <DpeFindStep typed="7 place du Panthéon" problem="no-diagnosis" />,
    "dpe lease": <DpeLeaseStep fields={{ signedOn: "", furnished: "", landlord: "", raised: "", raisedOn: "" }} errors={{ raised: "Indiquez si votre loyer a augmenté depuis la signature." }} />,
    "dpe result": <DpeResultStep listing={listing} raisedOn="2024-03-01" decency={{ kind: "not-decent", since: "2026-03-01" }} increase={{ kind: "forbidden", since: "2023-03-01" }} writable />,
    "help": <HelpStep helpers={[parisRent, ...helpers]} onBack={() => undefined} />,
    "legal notice": <Mentions />,
    "guide": <Guide guide={guides[0]!} />,
    "lyon page": <LyonPage commune={{ slug: "villeurbanne", name: "Villeurbanne", decree: rate.decree, zones: [{ zone: 4, rents: [{ rooms: 2, period: "after-2005", empty: 1500, furnished: 1700 }] }] }} />,
    "district page": <DistrictPage district={{ slug: "paris-5e", number: 5, quartiers: [], lowest: 2810, highest: 4860 }} />,
    "quartier page": <QuartierPage place={{ slug: "sorbonne", number: 20, name: "Sorbonne", arrondissement: 5, decree: rate.decree, rents: [{ rooms: 2, period: "before-1946", empty: 3730, furnished: 4210 }] }} />,
    "deposit form": <DepositFormStep fields={Object.fromEntries(Object.keys(depositQuestions).map((key) => [key, ""])) as unknown as DepositFields} errors={{ keysOn: "Indiquez la date de remise des clés." }} />,
    "deposit result": <DepositResultStep held={held} check={deposit(held)} writable onHelp={() => undefined} onBack={() => undefined} />,
    "charges form": <ChargesFormStep fields={chargesStart.at === "form" ? chargesStart.fields : {}} errors={{ lines: "Reportez au moins un poste de votre décompte." }} />,
    "charges result": <ChargesResultStep regularised={statement} check={charges(statement)} on="2026-03-01" writable onHelp={() => undefined} onBack={() => undefined} />,
    "notice form": <NoticeFormStep fields={{ ...noticeStart.fields, furnished: "no" }} errors={{ tense: "Indiquez si le logement est en zone tendue." }} />,
    "notice result": <NoticeResultStep check={notice(leaving)} receivedOn="2027-03-15" ifTense={notice({ ...leaving, reasons: ["tense"] })} rent="1 200" lastMonth={lastMonthOf("2027-06-15", 120000)} rentError="Indiquez le loyer mensuel, charges comprises." onHelp={() => undefined} onBack={() => undefined} />,
    "letter address": <LetterAddressStep title="La lettre de congé" lead="L'adresse du logement figure en tête de la lettre." address="" error="Indiquez l'adresse du logement." onBack={() => undefined} />,
    "fees form": <FeesFormStep fields={feesStart.fields} errors={{ zone: "Indiquez la zone du logement." }} />,
    "fees result": <FeesResultStep paid={fees} check={agencyFees(fees, caps)} writable onHelp={() => undefined} onBack={() => undefined} />,
    "revision form": <RevisionFormStep fields={revisionStart.fields} errors={{ quarter: "Indiquez le trimestre de référence du bail." }} />,
    "revision result": <RevisionResultStep lease={raised} clauseAssumed check={revision(raised, index)} writable onHelp={() => undefined} onBack={() => undefined} />,
    "dpe choice": <DpeChooseStep listings={[listing, { ...listing, dpe: { ...listing.dpe, number: "2375E1759742J", label: "E" } }]} />,
    "address": <AddressStep />,
    "refused address": <AddressStep typed="4 place du louvre" problem="street-only" />,
    "quartier": <QuartierStep quartier={quartier} around={[]} address="4 Place du Louvre 75001 Paris" point={{ lon: 2.342, lat: 48.861 }} />,
    "lease": <LeaseStep fields={blank} errors={{}} />,
    "refused lease": <LeaseStep fields={blank} errors={questions} unchecked={{ kind: "no-rate", side: "after", until: "2026-11-24", title: "Arrêté préfectoral n° IDF-2026-06-12-00003", url: "https://example.org/decree" }} />,
    "lapsed lease": <LeaseStep fields={blank} errors={{}} unchecked={{ kind: "lapsed", lastDay: "2026-11-24", title: law[0]!.title, url: law[0]!.url }} />,
    "result": <ResultStep check={checked} claim={claim} quartier="Saint-Germain-l'Auxerrois" writable />,
    "letter": <LetterStep letter={written} />,
};

// Colour contrast needs a real layout, which jsdom does not have; the browser tests look at it instead.
const withoutLayout = { rules: { "color-contrast": { enabled: false } } };

for (const [name, screen] of Object.entries(screens))
{
    test(`the ${name} screen has nothing a screen reader or a keyboard would trip on`, async () =>
    {
        document.documentElement.lang = "fr";
        document.title = "Plafond";
        document.body.innerHTML = renderToStaticMarkup(screen);

        const found = await axe.run(document, withoutLayout);

        expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
    });
}

// axe leaves these two to best practice and lets them pass here, yet a screen reader user leans on both.
test("every screen has exactly one main heading and names each group of choices", () =>
{
    for (const [name, screen] of Object.entries(screens))
    {
        const html = renderToStaticMarkup(screen);

        expect(html.match(/<h1[\s>]/g)?.length ?? 0, name).toBe(1);
        expect(html.match(/<legend[\s>]/g)?.length ?? 0, name).toBe(html.match(/<fieldset[\s>]/g)?.length ?? 0);
    }
});

// Seen on a phone: rows of a figures list without their class lost the line between them and the number on the right,
// on the deposit and charges results since the new design.
test("every row of a list of figures is a figure, so it gets its line and its number on the right", () =>
{
    for (const [name, screen] of Object.entries(screens))
    {
        for (const list of renderToStaticMarkup(screen).match(/<dl class="figures">.*?<\/dl>/gs) ?? [])
        {
            const rows = list.match(/<div[^>]*>/g) ?? [];

            expect(rows.length, name).toBeGreaterThan(0);
            expect(rows.filter((row) => !row.includes('class="figure"')), name).toEqual([]);
        }
    }
});
