"use client";

import { useMemo, useState } from "react";

import type { FeeCaps } from "@plafond/domain";
import type { ZoneLists } from "@plafond/import";

import { CheckDrawing, homeQuestions, reletQuestion } from "./Checks";
import { HomeMap, zoneSentenceOf, type MapName } from "./HomeMap";
import { clearLogement, rememberLogement, useLogement } from "./useLogement";
import { feeZoneOn, tenseOn } from "../lib/commune-zone";
import { shortAnswers } from "../lib/home-answers";
import type { Drawing, Shape } from "../lib/home-map";
import { labelOf, regionMatching, unpackRegion, type RegionCommune } from "../lib/region";
import { todayInParis } from "../lib/today";

const shownAtMost = 6;

// The pages that read the commune from the link, so that a check opened from the home starts in the right zone.
const takesCommune = ["preavis/", "frais-agence/", "relocation/"];

const pageNames: Record<Exclude<Shape["group"], "plain">, (name: string) => string> = {
    paris: (name) => `Les loyers de référence de ${name}`,
    lyon: (name) => `Les loyers de référence de ${name}`,
    villeurbanne: () => "Les loyers de référence de Villeurbanne",
    "est-ensemble": () => "La page d'Est Ensemble",
    "plaine-commune": () => "La page de Plaine Commune",
};

export interface HomeSources
{
    maps: Record<MapName, Drawing>;
    communes: string;  // Île-de-France and the Métropole de Lyon, packed one per line
    capped: readonly string[];
    lists: ZoneLists;
    fees: readonly FeeCaps[];
}

// Variant C of the first screen: the questions come first, and the home, said once by search or on the map, stays on the
// device and fills in what each question can already answer. Before it is said, the map sits right under the search; after,
// it moves below the questions, the chosen commune marked.
export function HomeChoice({ maps, communes, capped, lists, fees }: HomeSources)
{
    const logement = useLogement();
    const region = useMemo(() => unpackRegion(communes), [communes]);
    const [changing, setChanging] = useState(false);
    const chosen = logement?.commune;
    const known = chosen === undefined ? undefined : region.find((commune) => commune.code === chosen.code);
    const answers = known === undefined ? {} : shortAnswers(known, { capped, lists, fees, day: todayInParis(new Date()) });
    const asking = chosen === undefined || changing;

    function choose(code: string, name: string)
    {
        rememberLogement(name === chosen?.name ? { ...logement, commune: { code, name } } : { commune: { code, name } });
        setChanging(false);
    }

    const questions = [...homeQuestions, ...(answers["relocation/"] === undefined ? [] : [reletQuestion])];
    const list = (
        <section key="questions" className="questions" id="verifications" aria-label="Les sept vérifications">
            <ul>
                {questions.map(({ href, question, drawing }) => (
                    <li key={href}>
                        <a href={chosen !== undefined && takesCommune.includes(href) ? `${href}?commune=${chosen.code}` : href}>
                            <span className="drawing"><CheckDrawing drawing={drawing} size={24} /></span>
                            <span className="words">
                                <strong>{question}</strong>
                                {answers[href] !== undefined && <span className="answer">{answers[href]}</span>}
                            </span>
                        </a>
                    </li>
                ))}
            </ul>
        </section>
    );
    const map = (
        <HomeMap
            key="map"
            maps={maps}
            chosen={chosen}
            onPick={(shape) =>
            {
                if (shape.code !== undefined)
                {
                    choose(shape.code, shape.name);
                }
            }}
        />
    );
    const home = asking
        ? <Ask key="home" region={region} cancel={chosen === undefined ? undefined : () => setChanging(false)} choose={choose} />
        : <Chosen key="home" name={chosen.name} commune={known} capped={capped.includes(chosen.code)} lists={lists} page={pageOf(maps, chosen)} change={() => setChanging(true)} />;

    return asking ? [home, map, list] : [home, list, map];
}

// The page of a place picked on one of the two city plans, where it has one.
function pageOf(maps: Record<MapName, Drawing>, place: { code: string; name: string }): { href: string; text: string } | undefined
{
    const shape = [...maps["grand-paris"].shapes, ...maps.lyon.shapes].find((one) => one.code === place.code && one.name === place.name);

    return shape === undefined || shape.group === "plain" ? undefined : { href: shape.page, text: pageNames[shape.group](shape.name) };
}

function Ask({ region, cancel, choose }: { region: readonly RegionCommune[]; cancel?: () => void; choose: (code: string, name: string) => void })
{
    const [typed, setTyped] = useState("");
    const found = regionMatching(region, typed).slice(0, shownAtMost);

    return (
        <section className="logement" aria-labelledby="logement-title">
            <h2 id="logement-title">Votre logement</h2>
            <p>Indiquez votre commune une fois&nbsp;: chaque vérification la reprend, et les réponses courtes s'affichent sous les questions.</p>
            <label htmlFor="logement-commune" className="label">Votre commune</label>
            <input
                id="logement-commune"
                type="search"
                className="field"
                autoComplete="address-level2"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
            />
            {found.length > 0 && (
                <ul className="logement-found" aria-label="Communes trouvées">
                    {found.map((commune) => (
                        <li key={commune.code}><button type="button" onClick={() => choose(commune.code, commune.name)}>{labelOf(commune)}</button></li>
                    ))}
                </ul>
            )}
            {typed.trim() !== "" && found.length === 0 && (
                <p className="hint" aria-live="polite">
                    Plafond connaît les zones de l'Île-de-France et de la Métropole de Lyon. Ailleurs, <a href="ailleurs/">les six vérifications</a> valent partout.
                </p>
            )}
            {/* Whoever came about a deposit or a notice needs no commune: these two go on without passing the map. */}
            <p className="logement-skip">
                <a href="#verifications">Voir les vérifications</a>
                <a href="ailleurs/">J'habite ailleurs en France</a>
            </p>
            <p className="hint">Ou touchez votre commune sur la carte.</p>
            {cancel !== undefined && <button type="button" className="secondary" onClick={cancel}>Garder mon logement</button>}
        </section>
    );
}

function Chosen({ name, commune, capped, lists, page, change }: {
    name: string;
    commune: RegionCommune | undefined;
    capped: boolean;
    lists: ZoneLists;
    page: { href: string; text: string } | undefined;
    change: () => void;
})
{
    const day = todayInParis(new Date());
    const zone = commune === undefined ? null : feeZoneOn(commune, day, lists);
    const tense = commune === undefined ? null : tenseOn(commune, day, lists);
    const tags = [
        ...(capped ? ["Loyer encadré"] : []),
        ...(zone === "very-tense" ? ["Zone très tendue"] : tense === true ? ["Zone tendue"] : tense === false ? ["Hors zone tendue"] : []),
    ];

    return (
        <section className="logement chosen" aria-labelledby="logement-title">
            <h2 id="logement-title">Votre logement</h2>
            <strong className="logement-name">{name}</strong>
            {tags.length > 0 && <ul className="logement-tags">{tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>}
            {zone !== null && <p>{zoneSentenceOf(zone, tense ?? false)}</p>}
            {page !== undefined && <p><a href={page.href}>{page.text}</a></p>}
            <div className="logement-actions">
                <button type="button" onClick={change}>Changer</button>
                <button type="button" onClick={clearLogement}>Oublier ce logement</button>
            </div>
            <p className="hint">Votre logement reste sur cet appareil jusqu'à ce que vous l'effaciez. Rien n'est envoyé à Plafond.</p>
        </section>
    );
}
