import { centsFrom, isDay, lastMonthOf, notice, noticeLetter, noticeReasons } from "@plafond/domain";
import type { Day, LastMonth, Leaving, Letter, NoticeCheck, Reason } from "@plafond/domain";

// The form asks only what the end of the notice needs. The rent comes on the result, for the last month's share, and the
// address once the tenant wants the letter: a tenant who came for a date gets it without either.
export interface NoticeFields
{
    furnished: string;
    tense: string;
    reason: string;
    receivedOn: string;
}

export type NoticeErrors = Partial<Record<keyof NoticeFields, string>>;

interface Reckoned
{
    fields: NoticeFields;
    check: NoticeCheck;
    ifTense: NoticeCheck | null;
    rent: string;
    lastMonth: LastMonth | null;
    rentError?: string;
}

export type NoticeStep =
    | { at: "form"; fields: NoticeFields; errors: NoticeErrors }
    | ({ at: "result" } & Reckoned)
    | ({ at: "address" } & Reckoned & { address: string; addressError?: string })
    | ({ at: "letter" } & Reckoned & { address: string; letter: Letter })
    | { at: "help"; from: Extract<NoticeStep, { at: "result" }> };

export type NoticeEvent =
    | { type: "answered"; fields: NoticeFields }
    | { type: "priced"; rent: string }
    | { type: "wrote"; address?: string }  // the address kept on the device, if any, to start from
    | { type: "addressed"; address: string }
    | { type: "helped" }
    | { type: "back" };

export const noticeQuestions: Record<keyof NoticeFields, string> = {
    furnished: "Indiquez si le logement est loué vide ou meublé.",
    tense: "Indiquez si le logement est en zone tendue.",
    reason: "Choisissez un motif dans la liste, ou aucun.",
    receivedOn: "Indiquez la date à laquelle le propriétaire reçoit la lettre.",
};

export const noticeLater = {
    rent: "Indiquez le loyer mensuel, charges comprises.",
    address: "Indiquez l'adresse du logement : elle figure en tête de la lettre.",
};

export const otherReasons = noticeReasons.filter((reason) => reason.id !== "tense");

export const noticeStart: Extract<NoticeStep, { at: "form" }> = {
    at: "form",
    fields: { furnished: "", tense: "", reason: "none", receivedOn: "" },
    errors: {},
};

export function nextNotice(step: NoticeStep, event: NoticeEvent, world: { on: Day }): NoticeStep
{
    switch (event.type)
    {
        case "answered":
            return step.at === "form" ? answered(event.fields) : step;

        case "priced":
            return step.at === "result" ? priced(step, event.rent) : step;

        case "wrote":
            return step.at === "result" ? { ...reckoned(step), at: "address", address: event.address ?? "" } : step;

        case "addressed":
            return step.at === "address" ? addressed(step, event.address, world.on) : step;

        case "helped":
            return step.at === "result" ? { at: "help", from: step } : step;

        case "back":
            return back(step);
    }
}

function answered(fields: NoticeFields): NoticeStep
{
    const empty = fields.furnished === "no";
    const reason = otherReasons.find((known) => known.id === fields.reason)?.id;
    const errors: NoticeErrors = {
        ...(fields.furnished === "yes" || empty ? {} : { furnished: noticeQuestions.furnished }),
        ...(!empty || ["yes", "no", "unknown"].includes(fields.tense) ? {} : { tense: noticeQuestions.tense }),
        ...(!empty || fields.reason === "none" || reason !== undefined ? {} : { reason: noticeQuestions.reason }),
        ...(isDay(fields.receivedOn) ? {} : { receivedOn: noticeQuestions.receivedOn }),
    };
    if (Object.keys(errors).length > 0)
    {
        return { at: "form", fields, errors };
    }

    const reasons = [fields.tense === "yes" ? "tense" : undefined, reason].filter((known): known is Reason => known !== undefined);
    const leaving: Leaving = { furnished: !empty, reasons, receivedOn: fields.receivedOn };
    const check = notice(leaving);
    const unsure = empty && fields.tense === "unknown" && check.reason === null;

    return { at: "result", fields, check, ifTense: unsure ? notice({ ...leaving, reasons: ["tense"] }) : null, rent: "", lastMonth: null };
}

function priced(step: Extract<NoticeStep, { at: "result" }>, rent: string): NoticeStep
{
    const cents = centsFrom(rent);

    return typeof cents === "number" && cents > 0
        ? { ...reckoned(step), at: "result", rent, lastMonth: lastMonthOf(step.check.endsOn, cents) }
        : { ...reckoned(step), at: "result", rent, lastMonth: null, rentError: noticeLater.rent };
}

function addressed(step: Extract<NoticeStep, { at: "address" }>, address: string, on: Day): NoticeStep
{
    const typed = address.trim();

    return typed === ""
        ? { ...reckoned(step), at: "address", address, addressError: noticeLater.address }
        : { ...reckoned(step), at: "letter", address: typed, letter: noticeLetter({ check: step.check, address: typed, on }) };
}

// What a result knows, without what the later steps added to it.
function reckoned(step: Reckoned): Reckoned
{
    const { fields, check, ifTense, rent, lastMonth, rentError } = step;

    return { fields, check, ifTense, rent, lastMonth, ...(rentError === undefined ? {} : { rentError }) };
}

function back(step: NoticeStep): NoticeStep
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
