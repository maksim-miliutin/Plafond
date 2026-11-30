import type { ReactNode } from "react";

import { dayBefore, euros, frenchDay, indexPoints, ordinal, undecentFrom } from "@plafond/domain";
import type { IndexRow, Relocation, RelocationCheck, RelocationDoubt, RelocationField, RelocationPeriod } from "@plafond/domain";

import { ResultFrame, type ResultParts } from "./ResultFrame";

export interface RelocationResultProps
{
    communeName: string;
    capped: boolean;
    lease: Relocation;
    firstAssumed: boolean;
    basisAssumed: boolean;
    check: RelocationCheck;
    writable: boolean;
    doubts: readonly RelocationDoubt[];  // facts left unknown that could make the rise lawful: the gap is a condition, the letter a request
    onWrite?: () => void;
    onHelp?: () => void;
    onBack?: () => void;
}

const sources = {
    law: "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000043977087/2026-01-15",
    vacancy: "https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000035318982/2026-08-06",
    index: "https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000035318984/2026-10-03",
    exceptions: "https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000035318986/2026-10-03",
};

const fieldNames: Record<RelocationField, string> = {
    lastRent: "le dernier loyer hors charges du locataire précédent",
    dpe: "la classe énergie (DPE) du logement",
    vacancy: "la durée pendant laquelle le logement est resté vide",
    revised: "si ce dernier loyer a été révisé dans les 12 mois avant votre bail",
    index: "l'indice de référence des loyers publié à la signature du bail",
};

export function RelocationResultStep({ communeName, capped, lease, firstAssumed, basisAssumed, check, writable, doubts, onWrite, onHelp, onBack }: RelocationResultProps)
{
    const parts = finding(lease, check, communeName, doubts);

    return (
        <ResultFrame
            back={onBack !== undefined && <button type="button" className="back" onClick={onBack}>Modifier les réponses</button>}
            head={parts.head}
            figures={parts.figures}
            body={(
                <>
                    {parts.body}
                    <section className="findings">
                        {firstAssumed && check.kind !== "first-letting" && <p>Si c'est la première location du logement, cette règle ne s'applique pas.</p>}
                        {basisAssumed && (check.kind === "kept" || check.kind === "indexed") && (
                            <p>Si le bail justifie la hausse par des travaux ou par un ancien loyer trop bas, le décret peut permettre davantage.</p>
                        )}
                        {capped && (
                            <p>
                                À {communeName}, le loyer est aussi plafonné par un loyer de référence&nbsp;: le loyer du bail doit respecter les deux limites.{" "}
                                <a href="../loyer/">Vérifier le plafond du loyer</a>
                            </p>
                        )}
                        {writable && doubts.length === 0 && (check.kind === "kept" || check.kind === "indexed") && (
                            <p>
                                Si le propriétaire refuse, saisissez d'abord la commission départementale de conciliation&nbsp;: c'est gratuit, et
                                pour ce décret elle passe avant le juge.
                            </p>
                        )}
                        <Source check={check} />
                    </section>
                </>
            )}
            actions={(
                <>
                    {writable && (
                        <button type="button" className="primary" onClick={onWrite}>
                            {doubts.length > 0 ? "Demander des précisions au propriétaire" : "Préparer la lettre au propriétaire"}
                        </button>
                    )}
                    {onHelp !== undefined && <button type="button" className="secondary" onClick={onHelp}>Trouver une aide gratuite</button>}
                </>
            )}
            fine="Une estimation, pas un conseil juridique."
        />
    );
}

function finding(lease: Relocation, check: RelocationCheck, communeName: string, doubts: readonly RelocationDoubt[]): ResultParts
{
    switch (check.kind)
    {
        case "first-letting":
            return {
                head: (
                    <>
                        <h1 className="title">Première location&nbsp;: pas de loyer précédent à comparer</h1>
                        <p className="lead">La règle de la relocation compare le loyer du bail à celui du locataire précédent&nbsp;; elle ne s'applique pas ici.</p>
                    </>
                ),
            };

        case "no-rules":
            return {
                head: (
                    <>
                        <h1 className="title">Règles non disponibles pour cette date de bail</h1>
                        <p className="lead">Plafond connaît les règles des baux signés {spansOf(check.periods).join(", ")}.</p>
                    </>
                ),
            };

        case "untense":
            return {
                head: (
                    <>
                        <h1 className="title">Hors champ de cette vérification</h1>
                        <p className="lead">
                            {communeName} n'est pas dans la zone tendue que vise le décret&nbsp;: il ne limite pas le loyer à la relocation.
                        </p>
                        <p>Un logement classé F ou G garde en revanche son dernier loyer partout en France. <a href="../dpe/">Vérifier le DPE du logement</a></p>
                    </>
                ),
            };

        case "missing":
            return {
                head: (
                    <>
                        <h1 className="title">Données insuffisantes</h1>
                        <p className="lead">Pour conclure, il manque {fieldNames[check.field]}.</p>
                        {check.field === "dpe" && <p><a href="../dpe/">Retrouver le DPE du logement</a></p>}
                    </>
                ),
            };

        case "vacant":
            return {
                head: (
                    <>
                        <h1 className="title">Hors champ de cette vérification</h1>
                        <p className="lead">
                            Le logement est resté vide plus de 18 mois&nbsp;: le décret ne limite pas le loyer du nouveau bail (
                            <a href={sources.vacancy} rel="noopener">article 2</a>).
                        </p>
                    </>
                ),
            };

        case "special":
            return {
                head: (
                    <>
                        <h1 className="title">Cas particulier à vérifier</h1>
                        <p className="lead">
                            {check.basis === "works"
                                ? "Le bail justifie la hausse par des travaux d'amélioration. Le décret la permet dans une limite qui dépend de leur nature et de leur coût, que Plafond ne demande pas."
                                : "Le bail justifie la hausse par un ancien loyer manifestement sous-évalué. Le décret la permet dans une limite fixée d'après des loyers comparables du voisinage, que Plafond ne connaît pas."}
                        </p>
                        <p><a href={sources.exceptions} rel="noopener">Lire l'article 4 du décret</a></p>
                    </>
                ),
            };

        case "frozen":
            return capped(lease, check.allowed, check.excess, doubts, (
                <>
                    <p>
                        Logement classé {check.dpe}&nbsp;: depuis le 24 août 2022, le loyer d'un nouveau bail ne peut pas dépasser le dernier loyer du
                        locataire précédent, sans révision ni hausse pour travaux (<a href={sources.law} rel="noopener">article 17 de la loi du 6 juillet 1989</a>).
                    </p>
                    {check.dpe === "G" && <p>Depuis le {frenchDay(undecentFrom("G")!)}, un logement classé G n'est plus décent pour un nouveau bail.</p>}
                    <p><a href="../dpe/">Vérifier le DPE du logement</a></p>
                </>
            ));

        case "kept":
            return capped(lease, check.allowed, check.excess, doubts, (
                <>
                    <p>
                        Le dernier loyer a été révisé dans les 12 mois avant votre bail&nbsp;: le nouveau loyer ne peut pas le dépasser (
                        <a href={sources.index} rel="noopener">article 3 du décret</a>).
                    </p>
                </>
            ));

        case "indexed":
            return capped(lease, check.allowed, check.excess, doubts, (
                <>
                    <p>
                        Le dernier loyer n'a pas été révisé dans les 12 mois avant votre bail&nbsp;: il peut suivre l'indice de référence des loyers (
                        <a href={sources.index} rel="noopener">article 3 du décret</a>).
                    </p>
                    <p>{named(check.to)}, publié le {frenchDay(check.to.publishedOn)}. {named(check.from)}.</p>
                    <p>{euros(lease.lastRent ?? 0)} × {indexPoints(check.to.value)} / {indexPoints(check.from.value)} = {euros(check.allowed)}.</p>
                </>
            ));
    }
}

// The conditions under which the gap would be too much, for each fact the tenant could not tell.
const unless: Record<RelocationDoubt, string> = { first: "si le logement a déjà été loué", basis: "si aucune exception ne s'applique" };

function capped(lease: Relocation, allowed: number, excess: number, doubts: readonly RelocationDoubt[], children: ReactNode): ResultParts
{
    const headline = excess === 0
        ? <h1 className="title">Aucun dépassement détecté pour cette vérification</h1>
        : doubts.length > 0
            ? <h1 className="headline"><span className="amount">{euros(excess)}</span> {`d'écart par mois ${doubts.map((doubt) => unless[doubt]).join(" et ")}`}</h1>
            : <h1 className="headline"><span className="amount">{euros(excess)}</span> de trop chaque mois</h1>;

    return {
        head: headline,
        figures: (
            <dl className="figures">
                <div className="figure">
                    <dt>Loyer du bail</dt>
                    <dd>{euros(lease.proposed)}</dd>
                </div>
                <div className="figure">
                    <dt>Loyer maximum</dt>
                    <dd className="cap">{euros(allowed)}</dd>
                </div>
            </dl>
        ),
        body: <section className="findings">{children}</section>,
    };
}

function Source({ check }: { check: RelocationCheck })
{
    const period: RelocationPeriod | null = "period" in check ? check.period : null;

    return period === null ? null : <p className="fine">Source&nbsp;: <a href={period.url} rel="noopener">{period.title}</a></p>;
}

// Years that follow each other read as one span: the decrees carry the same rule on from 1 August to 31 July.
function spansOf(periods: readonly RelocationPeriod[]): string[]
{
    const joined: { from: string; until: string }[] = [];
    for (const period of periods)
    {
        const last = joined.at(-1);
        if (last !== undefined && last.until === period.from)
        {
            last.until = period.until;
        }
        else
        {
            joined.push({ from: period.from, until: period.until });
        }
    }

    return joined.map((span) => `du ${frenchDay(span.from)} au ${frenchDay(dayBefore(span.until))}`);
}
const named = (row: IndexRow) => `Indice du ${ordinal(row.quarter)} trimestre ${row.year} : ${indexPoints(row.value)}`;
