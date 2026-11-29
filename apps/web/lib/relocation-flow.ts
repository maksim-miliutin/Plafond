import { centsFrom, freezeFrom, isDay, relocation } from "@plafond/domain";
import type { Basis, IndexRow, Label, Relocation, RelocationCheck, RelocationPeriod, Vacancy } from "@plafond/domain";
import type { ZoneLists } from "@plafond/import";

import { tenseOn } from "./commune-zone";
import { searchKey } from "./metropole";
import { labelOf, type RegionCommune } from "./region";

export interface RelocationFields
{
    commune: string;
    signedOn: string;
    proposed: string;
    first: string;
    dpe: string;
    vacancy: string;
    lastRent: string;
    revised: string;
    basis: string;
}

export type RelocationErrors = Partial<Record<keyof RelocationFields, string>>;

interface Reckoned
{
    fields: RelocationFields;
    commune: RegionCommune;
    capped: boolean;
    lease: Relocation;
    firstAssumed: boolean;
    basisAssumed: boolean;
    check: RelocationCheck;
}

export type RelocationStep =
    | { at: "form"; fields: RelocationFields; errors: RelocationErrors }
    | ({ at: "result" } & Reckoned)
    | { at: "help"; from: Extract<RelocationStep, { at: "result" }> };

export type RelocationEvent =
    | { type: "answered"; fields: RelocationFields }
    | { type: "helped" }
    | { type: "back" };

export interface RelocationWorld
{
    communes: readonly RegionCommune[];
    lists: ZoneLists;
    capped: readonly string[];  // the codes of the communes whose rents a decree caps
    periods: readonly RelocationPeriod[];
    index: readonly IndexRow[];
}

export const relocationQuestions: Record<keyof RelocationFields, string> = {
    commune: "Choisissez la commune du logement dans la liste.",
    signedOn: "Indiquez la date de signature du bail.",
    proposed: "Indiquez le loyer hors charges de votre bail.",
    first: "Indiquez si c'est la première location du logement.",
    dpe: "Indiquez la classe énergie du logement, ou que vous ne la connaissez pas.",
    vacancy: "Indiquez combien de temps le logement est resté vide, ou que vous ne le savez pas.",
    lastRent: "Indiquez le dernier loyer hors charges en euros, ou laissez la case vide.",
    revised: "Indiquez si ce loyer a été révisé dans l'année, ou que vous ne le savez pas.",
    basis: "Indiquez ce qui justifie la hausse selon le bail, ou que vous ne le savez pas.",
};

const answers: Record<"first" | "dpe" | "vacancy" | "revised" | "basis", readonly string[]> = {
    first: ["no", "yes", "unknown"],
    dpe: ["A", "B", "C", "D", "E", "F", "G", "unknown"],
    vacancy: ["within", "beyond", "unknown"],
    revised: ["yes", "no", "unknown"],
    basis: ["none", "works", "undervalued", "unknown"],
};

export const relocationStart: Extract<RelocationStep, { at: "form" }> = {
    at: "form",
    fields: { commune: "", signedOn: "", proposed: "", first: "", dpe: "", vacancy: "", lastRent: "", revised: "", basis: "" },
    errors: {},
};

// Whether the decree reaches the lease, read as soon as the commune and the date are: in part 1 of the list that day and
// within a decree Plafond holds, outside the tense zone, or past what Plafond knows. Until both are read, unknown.
export type Reach = "applies" | "untense" | "no-rules" | "unknown";

export function reachOf(commune: RegionCommune | "several" | undefined, signedOn: string, world: Pick<RelocationWorld, "lists" | "periods">): Reach
{
    if (commune === undefined || commune === "several" || !isDay(signedOn))
    {
        return "unknown";
    }

    const period = world.periods.find((one) => one.from <= signedOn && signedOn < one.until);
    const tense = tenseOn(commune, signedOn, world.lists);

    return period === undefined || tense === null ? "no-rules" : tense ? "applies" : "untense";
}

// The questions a case needs, in the order the decree reads it, ending at the first answer that settles it: a first
// letting has no last rent; an F or G dwelling let since the freeze keeps its last rent wherever it is; outside the zone
// nothing else counts; inside, a long vacancy, a reason given in the lease or an unknown answer ends the case.
export function asked(fields: RelocationFields, reach: Reach): (keyof RelocationFields)[]
{
    const bail: (keyof RelocationFields)[] = ["commune", "signedOn"];
    if (reach === "unknown")
    {
        return bail;
    }

    const first: (keyof RelocationFields)[] = [...bail, "first"];
    if (fields.first === "yes")
    {
        return first;
    }

    const dpe: (keyof RelocationFields)[] = [...first, "dpe"];
    if ((fields.dpe === "F" || fields.dpe === "G") && fields.signedOn >= freezeFrom)
    {
        return [...dpe, "lastRent", "proposed"];
    }

    if (reach !== "applies" || fields.dpe === "unknown")
    {
        return dpe;
    }

    const vacancy: (keyof RelocationFields)[] = [...dpe, "vacancy"];
    if (fields.vacancy === "beyond" || fields.vacancy === "unknown")
    {
        return vacancy;
    }

    const basis: (keyof RelocationFields)[] = [...vacancy, "basis"];
    if (fields.basis === "works" || fields.basis === "undervalued")
    {
        return basis;
    }

    return fields.revised === "unknown" ? [...basis, "lastRent", "revised"] : [...basis, "lastRent", "revised", "proposed"];
}

export function nextRelocation(step: RelocationStep, event: RelocationEvent, world: RelocationWorld): RelocationStep
{
    switch (event.type)
    {
        case "answered":
            return step.at === "form" ? answered(event.fields, world) : step;

        case "helped":
            return step.at === "result" ? { at: "help", from: step } : step;

        case "back":
            if (step.at === "result")
            {
                return { at: "form", fields: step.fields, errors: {} };
            }

            return step.at === "help" ? step.from : step;
    }
}

// The commune as the tenant typed or picked it: its name with its department as the list shows it, its code, or a name
// only one commune bears, now or before a merger. Two communes of the same name need the department.
export function communeNamed(typed: string, communes: readonly RegionCommune[]): RegionCommune | "several" | undefined
{
    const text = typed.trim();
    const exact = communes.find((commune) => labelOf(commune) === text || commune.code === text);
    if (exact !== undefined || text === "")
    {
        return exact;
    }

    const key = searchKey(text);
    const named = communes.filter((commune) => [commune.name, ...commune.former].some((name) => searchKey(name) === key));

    return named.length > 1 ? "several" : named[0];
}

const several = "Plusieurs communes portent ce nom : choisissez celle de votre département dans la liste.";

function answered(fields: RelocationFields, world: RelocationWorld): RelocationStep
{
    const named = communeNamed(fields.commune, world.communes);
    const commune = named === "several" ? undefined : named;
    const needed = asked(fields, reachOf(named, fields.signedOn, world));
    const proposed = needed.includes("proposed") ? centsFrom(fields.proposed) : 0;
    const lastRent = !needed.includes("lastRent") || fields.lastRent.trim() === "" ? null : centsFrom(fields.lastRent);
    const unanswered = (["first", "dpe", "vacancy", "revised", "basis"] as const).filter((key) => needed.includes(key) && !answers[key].includes(fields[key]));
    const errors: RelocationErrors = {
        ...(named === "several" ? { commune: several } : commune === undefined ? { commune: relocationQuestions.commune } : {}),
        ...(isDay(fields.signedOn) ? {} : { signedOn: relocationQuestions.signedOn }),
        ...(needed.includes("proposed") && !(typeof proposed === "number" && proposed > 0) ? { proposed: relocationQuestions.proposed } : {}),
        ...(lastRent !== null && !(typeof lastRent === "number" && lastRent > 0) ? { lastRent: relocationQuestions.lastRent } : {}),
        ...Object.fromEntries(unanswered.map((key) => [key, relocationQuestions[key]])),
    };
    if (Object.keys(errors).length > 0 || commune === undefined || typeof proposed !== "number" || (lastRent !== null && typeof lastRent !== "number"))
    {
        return { at: "form", fields, errors };
    }

    const lease: Relocation = {
        signedOn: fields.signedOn,
        tense: tenseOn(commune, fields.signedOn, world.lists),
        firstLetting: fields.first === "yes",
        dpe: fields.dpe === "unknown" || fields.dpe === "" ? null : fields.dpe as Label,
        vacancy: needed.includes("vacancy") && (fields.vacancy === "within" || fields.vacancy === "beyond") ? fields.vacancy as Vacancy : null,
        lastRent,
        revised: !needed.includes("revised") ? null : fields.revised === "yes" ? true : fields.revised === "no" ? false : null,
        basis: needed.includes("basis") && (fields.basis === "works" || fields.basis === "undervalued") ? fields.basis as Basis : "none",
        proposed,
    };

    return {
        at: "result",
        fields,
        commune,
        capped: world.capped.includes(commune.code),
        lease,
        firstAssumed: fields.first === "unknown",
        basisAssumed: needed.includes("basis") && fields.basis === "unknown",
        check: relocation(lease, world.periods, world.index),
    };
}
