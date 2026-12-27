import { dayBefore, frenchDay, periodsOf } from "@plafond/domain";

import { cityCopy, lyon2026Dataset } from "../lib/city-copy";
import type { CommunePage } from "../lib/places";
import { Brand } from "./Brand";
import { RentGrid } from "./RentGrid";

export function shortName(name: string): string
{
    return name.replace(/ Arrondissement$/, "");
}

export function LyonPage({ commune }: { commune: CommunePage })
{
    const zones = commune.zones.map((zone) => zone.zone).join(", ");

    return (
        <main className="screen guide">
            <a className="back" href="../">{cityCopy.lyon.name}</a>
            <Brand />
            <h1 className="title">Loyer de référence à {shortName(commune.name)}</h1>
            <p className="lead">
                Pour un bail signé du {frenchDay(commune.decree.from)} au {frenchDay(dayBefore(commune.decree.until))}, le loyer de
                base ne peut pas dépasser ces montants par mètre carré, hors charges. {shortName(commune.name)} s'étend sur{" "}
                {commune.zones.length === 1 ? `la zone ${zones}` : `les zones ${zones}`} de l'arrêté du préfet du Rhône&nbsp;: la zone
                dépend de l'adresse exacte, que Plafond retrouve pour vous.
            </p>
            <a className="primary link-button" href="../../loyer/">Vérifier mon loyer</a>
            {commune.zones.map((zone) => (
                <section key={zone.zone} className="findings">
                    <h2>Zone {zone.zone}</h2>
                    <RentGrid caption="Logement loué vide" rents={zone.rents} periods={periodsOf.lyon} pick={(rent) => rent.empty} />
                    <RentGrid caption="Logement loué meublé" rents={zone.rents} periods={periodsOf.lyon} pick={(rent) => rent.furnished} />
                </section>
            ))}
            <section className="findings">
                <h2>Sources</h2>
                <ul className="references">
                    <li><a href={commune.decree.url}>{commune.decree.title}</a></li>
                    {commune.decree.extension !== undefined && <li><a href={commune.decree.extension.url}>{commune.decree.extension.title}</a>, qui le proroge</li>}
                    {commune.decree.from === "2026-11-01" && (
                        <li><a href={lyon2026Dataset}>Données de la Métropole de Lyon 2026-2027</a>, Licence Ouverte 2.0. Barèmes et secteurs IRIS vérifiés sur le CSV publié. Deux contours du 8e arrondissement de Lyon diffèrent de ceux de 2025, que Plafond utilise encore. Le simulateur de la Métropole reste à vérifier.</li>
                    )}
                </ul>
            </section>
            <p className="fine">Une information générale, pas un conseil juridique. <a href="../../mentions/">Mentions légales</a></p>
        </main>
    );
}
