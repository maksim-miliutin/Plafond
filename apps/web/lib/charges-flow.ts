import { centsFrom, chargeKinds, charges, chargesLetter, isDay } from "@plafond/domain";
import type { CaretakerCase, ChargeLine, ChargesCheck, Day, Letter, Regularisation } from "@plafond/domain";

export type ChargesFields = Record<string, string>;
export type ChargesErrors = Record<string, string>;

// The form asks what the statement says; the address comes once the tenant wants the letter.
interface Reckoned
{
    on: Day;
    fields: ChargesFields;
    regularised: Regularisation;
    check: ChargesCheck;
    writable: boolean;  // whether the statement leaves something to claim in a letter
}

export type ChargesStep =
    | { at: "form"; fields: ChargesFields; errors: ChargesErrors }
    | ({ at: "result" } & Reckoned)
    | ({ at: "address" } & Reckoned & { address: string; addressError?: string })
    | ({ at: "letter" } & Reckoned & { address: string; letter: Letter })
    | { at: "help"; from: Extract<ChargesStep, { at: "result" }> };

export type ChargesEvent =
    | { type: "answered"; fields: ChargesFields }
    | { type: "wrote"; address?: string }  // the address kept on the device, if any, to start from
    | { type: "addressed"; address: string }
    | { type: "helped" }
    | { type: "back" };

export const amountKey = (kind: string) => `amount-${kind}`;

export const chargesKeys: readonly string[] = ["year", "receivedOn", "provisions", "caretaker", ...chargeKinds.map((kind) => amountKey(kind.id))];

export const chargesQuestions = {
    year: "Indiquez l'année des charges régularisées, par exemple 2025.",
    receivedOn: "Indiquez la date à laquelle vous avez reçu la régularisation.",
    provisions: "Indiquez le total des provisions versées sur l'année, ou 0.",
    caretaker: "Indiquez ce que fait le gardien.",
    amount: "Indiquez un montant en euros, par exemple 150 ou 150,50.",
    lines: "Reportez au moins un poste de votre décompte.",
};

export const chargesLater = {
    address: "Indiquez l'adresse du logement : elle figure en tête de la lettre.",
};

const cases: readonly string[] = ["both", "one", "employee"];

export const chargesStart: ChargesStep = { at: "form", fields: Object.fromEntries(chargesKeys.map((key) => [key, ""])), errors: {} };

export function nextCharges(step: ChargesStep, event: ChargesEvent, world: { on: Day }): ChargesStep
{
    switch (event.type)
    {
        case "answered":
            return step.at === "form" ? answered(event.fields, world.on) : step;

        case "wrote":
            return step.at === "result" && step.writable ? { ...reckoned(step), at: "address", address: event.address ?? "" } : step;

        case "addressed":
            return step.at === "address" ? addressed(step, event.address) : step;

        case "helped":
            return step.at === "result" ? { at: "help", from: step } : step;

        case "back":
            return back(step);
    }
}

function answered(fields: ChargesFields, on: Day): ChargesStep
{
    const year = Number(fields.year);
    const provisions = centsFrom(fields.provisions ?? "");
    const errors: ChargesErrors = {
        ...(/^\d{4}$/.test(fields.year ?? "") && year >= 2000 && year <= Number(on.slice(0, 4)) ? {} : { year: chargesQuestions.year }),
        ...(isDay(fields.receivedOn ?? "") ? {} : { receivedOn: chargesQuestions.receivedOn }),
        ...(typeof provisions === "number" && provisions >= 0 ? {} : { provisions: chargesQuestions.provisions }),
    };

    const lines: ChargeLine[] = [];
    for (const kind of chargeKinds)
    {
        const typed = (fields[amountKey(kind.id)] ?? "").trim();
        if (typed === "")
        {
            continue;
        }

        const billed = centsFrom(typed);
        if (typeof billed !== "number" || billed <= 0)
        {
            errors[amountKey(kind.id)] = chargesQuestions.amount;
            continue;
        }

        if (kind.verdict === "caretaker" && !cases.includes(fields.caretaker ?? ""))
        {
            errors.caretaker = chargesQuestions.caretaker;
        }

        lines.push(kind.verdict === "caretaker" ? { kind: kind.id, billed, caretaker: fields.caretaker as CaretakerCase } : { kind: kind.id, billed });
    }

    if (lines.length === 0 && !Object.keys(errors).some((key) => key.startsWith("amount-")))
    {
        errors.lines = chargesQuestions.lines;
    }

    if (Object.keys(errors).length > 0 || typeof provisions !== "number")
    {
        return { at: "form", fields, errors };
    }

    const regularised: Regularisation = { year, lines, provisions, receivedOn: fields.receivedOn! };
    const check = charges(regularised);
    // Whether there is anything to claim is the letter's own rule, read with no address yet.
    const writable = chargesLetter({ regularised, check, address: "", on }).kind === "letter";

    return { at: "result", on, fields, regularised, check, writable };
}

function addressed(step: Extract<ChargesStep, { at: "address" }>, address: string): ChargesStep
{
    const typed = address.trim();
    const letter = typed === "" ? null : chargesLetter({ regularised: step.regularised, check: step.check, address: typed, on: step.on });

    return letter === null || letter.kind !== "letter"
        ? { ...reckoned(step), at: "address", address, addressError: chargesLater.address }
        : { ...reckoned(step), at: "letter", address: typed, letter };
}

function reckoned(step: Reckoned): Reckoned
{
    return { on: step.on, fields: step.fields, regularised: step.regularised, check: step.check, writable: step.writable };
}

function back(step: ChargesStep): ChargesStep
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
