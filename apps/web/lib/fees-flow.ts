import { agencyFees, agencyLetter, centsFrom, hundredthsFrom, isDay } from "@plafond/domain";
import type { AgencyFees, Day, FeeCaps, FeesCheck, FeeZone, Letter, NoCaps } from "@plafond/domain";

// The form asks only what the check needs, in the order the tenant answers it: the zone follows the lease's date, and the
// address comes once the tenant wants the letter.
export interface FeesFields
{
    surface: string;
    signedOn: string;
    zone: string;
    letting: string;
    inspection: string;
}

export type FeesErrors = Partial<Record<keyof FeesFields, string>>;

interface Reckoned
{
    fields: FeesFields;
    paid: AgencyFees;
    check: FeesCheck | NoCaps;
    writable: boolean;  // whether the fees above the caps leave something to claim in a letter
}

export type FeesStep =
    | { at: "form"; fields: FeesFields; errors: FeesErrors }
    | ({ at: "result" } & Reckoned)
    | ({ at: "address" } & Reckoned & { address: string; addressError?: string })
    | ({ at: "letter" } & Reckoned & { address: string; letter: Letter })
    | { at: "help"; from: Extract<FeesStep, { at: "result" }> };

export type FeesEvent =
    | { type: "answered"; fields: FeesFields }
    | { type: "wrote"; address?: string }  // the address kept on the device, if any, to start from
    | { type: "addressed"; address: string }
    | { type: "helped" }
    | { type: "back" };

export interface FeesWorld
{
    on: Day;
    caps: readonly FeeCaps[];
}

export const feesQuestions: Record<keyof FeesFields, string> = {
    surface: "Indiquez la surface habitable inscrite au bail.",
    signedOn: "Indiquez la date de signature du bail.",
    zone: "Indiquez la zone du logement, ou que vous ne la connaissez pas.",
    letting: "Indiquez les honoraires facturés pour la visite, le dossier et le bail, 0 s'il n'y en a pas.",
    inspection: "Indiquez les honoraires de l'état des lieux, ou laissez vide.",
};

export const feesLater = {
    address: "Indiquez l'adresse du logement : elle figure dans la lettre.",
};

const zones: Record<string, FeeZone | null> = { "very-tense": "very-tense", tense: "tense", other: "other", unknown: null };

export const feesStart: Extract<FeesStep, { at: "form" }> = {
    at: "form",
    fields: { surface: "", signedOn: "", zone: "", letting: "", inspection: "" },
    errors: {},
};

export function nextFees(step: FeesStep, event: FeesEvent, world: FeesWorld): FeesStep
{
    switch (event.type)
    {
        case "answered":
            return step.at === "form" ? answered(event.fields, world) : step;

        case "wrote":
            return step.at === "result" && step.writable ? { ...reckoned(step), at: "address", address: event.address ?? "" } : step;

        case "addressed":
            return step.at === "address" ? addressed(step, event.address, world.on) : step;

        case "helped":
            return step.at === "result" ? { at: "help", from: step } : step;

        case "back":
            return back(step);
    }
}

function answered(fields: FeesFields, world: FeesWorld): FeesStep
{
    const surface = hundredthsFrom(fields.surface);
    const letting = centsFrom(fields.letting);
    const inspection = fields.inspection.trim() === "" ? 0 : centsFrom(fields.inspection);
    const errors: FeesErrors = {
        ...(typeof surface === "number" && surface > 0 ? {} : { surface: feesQuestions.surface }),
        ...(isDay(fields.signedOn) ? {} : { signedOn: feesQuestions.signedOn }),
        ...(Object.hasOwn(zones, fields.zone) ? {} : { zone: feesQuestions.zone }),
        ...(typeof letting === "number" ? {} : { letting: feesQuestions.letting }),
        ...(typeof inspection === "number" ? {} : { inspection: feesQuestions.inspection }),
    };
    if (Object.keys(errors).length > 0 || typeof surface !== "number" || typeof letting !== "number" || typeof inspection !== "number")
    {
        return { at: "form", fields, errors };
    }

    const paid: AgencyFees = { zone: zones[fields.zone]!, surface, letting, inspection, signedOn: fields.signedOn };
    const check = agencyFees(paid, world.caps);
    // Whether there is anything to claim is the letter's own rule, read with no address yet.
    const writable = agencyLetter({ paid, check, address: "", on: world.on }).kind === "letter";

    return { at: "result", fields, paid, check, writable };
}

function addressed(step: Extract<FeesStep, { at: "address" }>, address: string, on: Day): FeesStep
{
    const typed = address.trim();
    const letter = typed === "" ? null : agencyLetter({ paid: step.paid, check: step.check, address: typed, on });

    return letter === null || letter.kind !== "letter"
        ? { ...reckoned(step), at: "address", address, addressError: feesLater.address }
        : { ...reckoned(step), at: "letter", address: typed, letter };
}

function reckoned(step: Reckoned): Reckoned
{
    return { fields: step.fields, paid: step.paid, check: step.check, writable: step.writable };
}

function back(step: FeesStep): FeesStep
{
    switch (step.at)
    {
        case "form":
            return step;

        case "result":
            return { at: "form", fields: step.fields, errors: {} };

        case "address":
            return { ...reckoned(step), at: "result" };

        case "letter":
            return { ...reckoned(step), at: "address", address: step.address };

        case "help":
            return step.from;
    }
}
