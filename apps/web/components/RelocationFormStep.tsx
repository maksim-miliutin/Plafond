"use client";

import { useState, type FormEvent } from "react";

import { readForm } from "../lib/forms";
import { labelOf } from "../lib/region";
import { asked, communeNamed, reachOf, relocationStart, type Reach, type RelocationErrors, type RelocationFields, type RelocationWorld } from "../lib/relocation-flow";
import { Brand } from "./Brand";
import { Choice, Listed, Typed } from "./Fields";
import { LocalForm } from "./LocalForm";

export interface RelocationFormProps
{
    fields: RelocationFields;
    errors: RelocationErrors;
    world: Pick<RelocationWorld, "communes" | "lists" | "periods">;
    onAnswer?: (fields: RelocationFields) => void;
    ready?: boolean;
}

const firsts: [string, string][] = [["no", "non, il a déjà été loué"], ["yes", "oui, c'est sa première location"], ["unknown", "je ne sais pas"]];
const labels: [string, string][] = [..."ABCDEFG"].map((label): [string, string] => [label, label]).concat([["unknown", "je ne sais pas"]]);
const vacancies: [string, string][] = [["within", "non, 18 mois au plus"], ["beyond", "oui, plus de 18 mois"], ["unknown", "je ne sais pas"]];
const revisions: [string, string][] = [["yes", "oui"], ["no", "non"], ["unknown", "je ne sais pas"]];
const bases: [string, string][] = [
    ["none", "non"],
    ["works", "oui, par des travaux d'amélioration"],
    ["undervalued", "oui, par un ancien loyer trop bas"],
    ["unknown", "je ne sais pas"],
];

// The answers that decide which other questions the case needs, followed as the tenant gives them.
const deciders = ["commune", "signedOn", "first", "dpe", "vacancy", "basis", "revised"] as const;
type Deciding = Pick<RelocationFields, (typeof deciders)[number]>;

function reachSaid(reach: Reach, name: string): string
{
    switch (reach)
    {
        case "applies":
            return `À cette date, ${name} est dans la zone tendue que vise le décret : la hausse du loyer à la relocation y est limitée.`;

        case "untense":
            return `À cette date, ${name} n'est pas dans la zone tendue que vise le décret : il n'y limite pas le loyer à la relocation. `
                + "Un logement classé F ou G garde toutefois son dernier loyer.";

        case "no-rules":
            return "Plafond ne connaît pas la règle de la relocation pour un bail signé à cette date. Un logement classé F ou G garde toutefois son dernier loyer.";

        case "unknown":
            return "Les autres questions dépendent de la commune et de la date du bail.";
    }
}

export function RelocationFormStep({ fields, errors, world, onAnswer, ready = true }: RelocationFormProps)
{
    const [deciding, setDeciding] = useState<Deciding>(() => Object.fromEntries(deciders.map((key) => [key, fields[key]])) as Deciding);
    const named = communeNamed(deciding.commune, world.communes);
    const reach = reachOf(named, deciding.signedOn, world);
    const needed = asked({ ...fields, ...deciding }, reach);
    const listed = [...world.communes].sort((a, b) => a.name.localeCompare(b.name, "fr")).map(labelOf);

    function answer(event: FormEvent<HTMLFormElement>)
    {
        event.preventDefault();
        if (!ready)
        {
            return;
        }
        onAnswer?.(readForm(new FormData(event.currentTarget), Object.keys(relocationStart.fields) as (keyof RelocationFields)[]));
    }

    function follow(target: EventTarget | null)
    {
        const { name, value } = target as HTMLInputElement;
        if ((deciders as readonly string[]).includes(name))
        {
            setDeciding((current) => ({ ...current, [name]: value }));
        }
    }

    const choice = (name: "first" | "dpe" | "vacancy" | "revised" | "basis", legend: string, options: [string, string][], hint?: string) =>
        needed.includes(name) && <Choice name={name} legend={legend} hint={hint} options={options} value={fields[name]} error={errors[name]} />;

    return (
        <main className="screen">
            <a className="back" href="../">Accueil</a>
            <Brand />
            <h1 className="title">La hausse de loyer à la relocation est-elle permise&nbsp;?</h1>
            <p className="lead">
                En zone tendue, le loyer d'un nouveau bail ne peut en principe pas dépasser celui du locataire précédent, révisé selon l'indice
                de référence des loyers.
            </p>
            <a className="rule" href="https://www.service-public.gouv.fr/particuliers/vosdroits/F1314" rel="noopener">Comprendre la règle</a>
            <LocalForm className="stack form" noValidate onSubmit={answer} onChange={(event: { target: EventTarget | null }) => follow(event.target)}>
                <h2 className="section">Votre bail</h2>
                <Listed
                    key={fields.commune}
                    id="commune"
                    label="Commune du logement"
                    hint="Une commune d'Île-de-France ou de la Métropole de Lyon, avec son département."
                    listed={listed}
                    value={fields.commune}
                    error={errors.commune}
                    disabled={!ready}
                />
                <Typed id="signedOn" label="Date de signature du bail" type="date" value={fields.signedOn} error={errors.signedOn} disabled={!ready} />
                <p className="hint" aria-live="polite">{reachSaid(reach, named === undefined || named === "several" ? "" : named.name)}</p>
                {needed.includes("first") && (
                    <>
                        <h2 className="section">Le logement</h2>
                        {choice("first", "Est-ce la première location du logement ?", firsts)}
                        {choice("dpe", "Classe énergie du logement (DPE)", labels, "Elle figure sur le diagnostic de performance énergétique joint au bail.")}
                        {choice(
                            "vacancy",
                            "Avant votre bail, le logement est-il resté vide plus de 18 mois ?",
                            vacancies,
                            "Du départ du locataire précédent à la signature de votre bail. 18 mois tout juste, c'est non.",
                        )}
                        {choice(
                            "basis",
                            "Le bail justifie-t-il un loyer plus élevé ?",
                            bases,
                            "Par des travaux faits depuis le départ du locataire précédent, ou par un ancien loyer très inférieur à ceux du quartier.",
                        )}
                    </>
                )}
                {needed.includes("lastRent") && (
                    <>
                        <h2 className="section">Les loyers</h2>
                        <Typed
                            id="lastRent"
                            label="Dernier loyer hors charges du locataire précédent"
                            hint="Le bail doit l'indiquer si ce locataire est parti moins de 18 mois avant la signature. Laissez vide si vous ne le connaissez pas."
                            value={fields.lastRent}
                            error={errors.lastRent}
                        />
                        {choice("revised", "Ce loyer a-t-il été révisé dans les 12 mois avant votre bail ?", revisions)}
                        {needed.includes("proposed") && (
                            <Typed id="proposed" label="Loyer hors charges de votre bail" value={fields.proposed} error={errors.proposed} />
                        )}
                    </>
                )}
                <button type="submit" className="primary" disabled={!ready}>Vérifier la hausse</button>
            </LocalForm>
            <aside className="note">
                <p>Le calcul se fait sur votre appareil. Votre logement reste sur cet appareil jusqu'à ce que vous l'effaciez. Rien n'est envoyé à Plafond.</p>
            </aside>
            <p className="fine">Une estimation, pas un conseil juridique. <a href="../mentions/">Mentions légales</a></p>
        </main>
    );
}
