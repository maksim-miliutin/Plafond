import type { Day } from "./day.js";
import { euros, frenchDay, indexPoints, ordinal } from "./format.js";
import { framed, postal, type Letter, type NothingToClaim } from "./letter.js";
import type { Relocation, RelocationCheck } from "./relocation.js";

export interface RelocationLetterInput
{
    lease: Relocation;
    check: RelocationCheck;
    commune: string;
    address: string;
    on: Day;
}

const law = "article 17 de la loi n° 89-462 du 6 juillet 1989";

// A letter only where the check found a rent above a limit it could work out: the last rent kept, indexed, or frozen.
export function relocationLetter({ lease, check, commune, address, on }: RelocationLetterInput): Letter | NothingToClaim
{
    if ((check.kind !== "frozen" && check.kind !== "kept" && check.kind !== "indexed") || check.excess === 0)
    {
        return { kind: "nothing-to-claim" };
    }

    const at = /^\d/.test(address) ? "au " : "";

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
