import type { Day } from "./day.js";
import { euros, frenchDay, indexPoints, ordinal } from "./format.js";
import { framed, postal, type Letter, type NothingToClaim } from "./letter.js";
import type { Relocation, RelocationCheck } from "./relocation.js";

// What the tenant could not say and the check had to assume, each of which could make the higher rent lawful: a first
// letting, which no limit reaches, or works and an undervalued last rent, the decree's own exceptions.
export type RelocationDoubt = "first" | "basis";

export interface RelocationLetterInput
{
    lease: Relocation;
    check: RelocationCheck;
    commune: string;
    address: string;
    on: Day;
    doubts?: readonly RelocationDoubt[];  // any, and the letter asks for the grounds instead of claiming the gap
}

const law = "article 17 de la loi n° 89-462 du 6 juillet 1989";

function over(check: RelocationCheck): check is Extract<RelocationCheck, { kind: "frozen" | "kept" | "indexed" }>
{
    return (check.kind === "frozen" || check.kind === "kept" || check.kind === "indexed") && check.excess > 0;
}

// Only the doubts that could change this case: a first letting undoes any limit, an exception only the decree's. The rent
// of an F or G dwelling has none (article 17).
export function relocationDoubts(check: RelocationCheck, assumed: { first: boolean; basis: boolean }): RelocationDoubt[]
{
    if (!over(check))
    {
        return [];
    }

    return [...(assumed.first ? ["first" as const] : []), ...(assumed.basis && check.kind !== "frozen" ? ["basis" as const] : [])];
}

// A letter only where the check found a rent above a limit it could work out: the last rent kept, indexed, or frozen.
export function relocationLetter({ lease, check, commune, address, on, doubts = [] }: RelocationLetterInput): Letter | NothingToClaim
{
    if (!over(check))
    {
        return { kind: "nothing-to-claim" };
    }

    const at = /^\d/.test(address) ? "au " : "";
    if (doubts.length > 0)
    {
        return request(lease, doubts, `${at}${postal(address)}`, address, on);
    }

    return framed({
        address,
        on,
        subject: "loyer de mon nouveau bail au-delà du loyer précédent",
        opening: [
            `Vous me louez le logement situé ${at}${postal(address)}. Le bail a été signé le ${frenchDay(lease.signedOn)}, pour un `
                + `loyer hors charges de ${euros(lease.proposed)} par mois.`,
        ],
        demands: [{ ground: "relocation", paragraphs: [...grounds(lease, check, commune), claim(lease, check.allowed, check.excess)] }],
        reminders: [],
        // Under the decree the commission comes before any judge; for an F or G dwelling it is the free first step too.
        answer: "Je vous remercie de me répondre dans un délai d'un mois à compter de la réception de cette lettre. À défaut de "
            + "réponse ou d'accord, je me réserve la possibilité de saisir la commission départementale de conciliation, puis le juge "
            + "compétent.",
        caution: null,
    });
}

function grounds(lease: Relocation, check: Extract<RelocationCheck, { kind: "frozen" | "kept" | "indexed" }>, commune: string): string[]
{
    const last = euros(lease.lastRent ?? 0);
    if (check.kind === "frozen")
    {
        return [
            `Le logement est classé ${check.dpe} au diagnostic de performance énergétique. Depuis le 24 août 2022, le loyer d'un nouveau `
                + "bail pour un logement classé F ou G ne peut pas dépasser le dernier loyer appliqué au précédent locataire "
                + `(${law}), soit ${last}.`,
        ];
    }

    // The decree's title runs on with what it is about; the letter names it by its number and date.
    const decree = check.period.title.replace(/ relatif .*$/, "").replace(/^Décret/, "décret");
    const zone = `Le logement se trouve à ${commune}, dans la zone tendue que vise le ${decree}. Pour un bail signé à cette date, `
        + "le loyer d'un nouveau bail ne peut pas dépasser le dernier loyer appliqué au précédent locataire, révisé selon l'indice "
        + "de référence des loyers s'il ne l'a pas été dans les douze mois précédents (article 3 du décret).";
    if (check.kind === "kept")
    {
        return [zone, `Le dernier loyer, ${last}, a été révisé dans les douze mois avant le bail : le loyer ne peut donc pas dépasser ce montant.`];
    }

    const named = (row: { quarter: number; year: number }) => `du ${ordinal(row.quarter)} trimestre ${row.year}`;

    return [
        zone,
        `Le dernier loyer, ${last}, n'a pas été révisé dans les douze mois avant le bail. L'indice de référence des loyers `
            + `${named(check.to)} est de ${indexPoints(check.to.value)}, celui ${named(check.from)} de ${indexPoints(check.from.value)} : `
            + `le loyer ne peut donc pas dépasser ${last} × ${indexPoints(check.to.value)} / ${indexPoints(check.from.value)}, soit `
            + `${euros(check.allowed)}.`,
    ];
}

function claim(lease: Relocation, allowed: number, excess: number): string
{
    return `Le loyer prévu au bail, ${euros(lease.proposed)} par mois, dépasse ce montant de ${euros(excess)}. Par la présente, je vous `
        + `mets en demeure de ramener le loyer hors charges à ${euros(allowed)} par mois à compter de la prochaine échéance et de me `
        + "rembourser les sommes perçues au-delà de ce montant depuis le début du bail.";
}

// Unsure of a fact that could make the rise lawful, the tenant asks for its grounds rather than claims the gap.
function request(lease: Relocation, doubts: readonly RelocationDoubt[], situated: string, address: string, on: Day): Letter
{
    const asks = [
        ...(doubts.includes("first") ? ["m'indiquer si le logement était déjà loué avant mon bail"] : []),
        ...(doubts.includes("basis") ? ["me préciser le motif de cette hausse"] : []),
    ];
    // After the question on the first letting alone, a comma closes its clause before the last request.
    const joined = doubts.includes("basis") ? `${asks.join(", ")} et` : `${asks[0]}, et`;

    return framed({
        address,
        on,
        subject: "demande de précisions sur le loyer de mon nouveau bail",
        opening: [
            `Vous me louez le logement situé ${situated}. Mon bail, signé le ${frenchDay(lease.signedOn)}, prévoit un loyer hors charges `
                + `de ${euros(lease.proposed)} par mois. Le dernier loyer hors charges indiqué était de ${euros(lease.lastRent ?? 0)} par mois.`,
        ],
        demands: [{ ground: "relocation", paragraphs: [`Pourriez-vous ${joined} me transmettre les éléments qui justifient le montant retenu\u00A0?`] }],
        reminders: [],
        answer: "Je vous remercie par avance de votre réponse.",
        caution: null,
    });
}
