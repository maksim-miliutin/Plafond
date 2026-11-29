"use client";

import { useState } from "react";

import type { MetropoleCommune } from "@plafond/import";

import { CommuneChecks } from "./CommuneChecks";
import { checkedTerritories, isNumber, matching, reachOf, simulators, territoryNames, type Outer, type Reach } from "../lib/metropole";

export interface CommuneSearchProps
{
    communes: readonly MetropoleCommune[];
    checked?: readonly Outer[];
    tense?: Readonly<Record<string, boolean>>;  // by INSEE code, in part 1 of the list or not: a known commune offers its checks
}

// Past a handful of communes the list gives the names only: with every link, the whole Metropole ran to 27 000 px on a phone.
const detailedAtMost = 6;

export function CommuneSearch({ communes, checked = checkedTerritories, tense = {} }: CommuneSearchProps)
{
    const [typed, setTyped] = useState("");
    const shown = matching(communes, typed);

    return (
        <div className="stack">
            <label htmlFor="commune" className="label">Votre commune</label>
            <input
                id="commune"
                type="search"
                className="field"
                autoComplete="address-level2"
                aria-describedby="commune-count"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
            />
            <p id="commune-count" className="hint" aria-live="polite">{isNumber(typed) ? "Saisissez le nom de la commune plutôt qu'un code." : countOf(shown.length)}</p>
            {shown.length > detailedAtMost
                ? (
                    <ul className="commune-index" aria-label="Communes de la Métropole">
                        {[...shown].sort((a, b) => a.name.localeCompare(b.name, "fr")).map((commune) => (
                            <li key={commune.code}><button type="button" onClick={() => setTyped(commune.name)}>{commune.name}</button></li>
                        ))}
                    </ul>
                )
                : (
                    <ul className="references">
                        {shown.map((commune) => (
                            <li key={commune.code}>
                                <strong>{commune.name}</strong>
                                {commune.former.length > 0 && <> (avec {commune.former.join(", ")})</>}
                                <span className="reach"><ReachText reach={reachOf(commune, checked)} /></span>
                                {tense[commune.code] !== undefined && (
                                    <div className="commune-actions">
                                        <CommuneChecks code={commune.code} reach={{ capped: false, tense: tense[commune.code]! }} base="../" className="commune-links" />
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
        </div>
    );
}

function countOf(count: number): string
{
    if (count === 0)
    {
        return "Aucune commune de la Métropole du Grand Paris ne porte ce nom.";
    }

    return count === 1 ? "1 commune" : `${count} communes`;
}

function ReachText({ reach }: { reach: Reach })
{
    switch (reach.kind)
    {
        case "checked":
            return <>Loyer encadré&nbsp;: <a href="../loyer/">vérifier mon loyer</a></>;

        case "capped":
            return (
                <>
                    Loyer encadré par l'arrêté pour {territoryNames[reach.territory]}, que Plafond ne vérifie pas encore&nbsp;:{" "}
                    <a href={simulators[reach.territory]}>simulateur officiel</a>
                </>
            );

        case "uncapped":
            return <>Pas de loyer de référence&nbsp;: <a href="../ailleurs/">les six autres vérifications</a></>;
    }
}
