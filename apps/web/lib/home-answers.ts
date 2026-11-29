import { euros, type Day, type FeeCaps } from "@plafond/domain";
import type { RegionalCommune, ZoneLists } from "@plafond/import";

import { feeZoneOn, tenseOn } from "./commune-zone";

export interface AnswerSources
{
    capped: readonly string[];  // the INSEE codes where a decree caps the rent with reference rents
    lists: ZoneLists;
    fees: readonly FeeCaps[];
    day: Day;
}

// What the first screen can say under each question once the tenant's commune is known, by the page each question opens.
// The reletting question exists only in part 1 of the list, where the decree on reletting rents applies.
export function shortAnswers(commune: RegionalCommune, { capped, lists, fees, day }: AnswerSources): Record<string, string>
{
    const answers: Record<string, string> = { "loyer/": capped.includes(commune.code) ? "Encadré ici" : "Pas encadré ici" };

    const zone = feeZoneOn(commune, day, lists);
    const caps = fees.find((table) => table.from <= day && (table.until === null || day < table.until));
    if (zone !== null && caps !== undefined)
    {
        answers["frais-agence/"] = `${euros(caps.letting[zone])} par m² au plus`;
    }

    // Article 15 of loi n° 89-462: one month in part 1 of the list, three elsewhere unless the tenant gives another reason.
    const tense = tenseOn(commune, day, lists);
    if (tense !== null)
    {
        answers["preavis/"] = tense ? "1 mois pour un logement vide" : "3 mois pour un logement vide, sauf exception";
    }

    if (tense === true)
    {
        answers["relocation/"] = "Limitée ici";
    }

    return answers;
}
