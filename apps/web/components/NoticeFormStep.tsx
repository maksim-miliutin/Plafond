"use client";

import { useState, type FormEvent } from "react";

import { isDay } from "@plafond/domain";

import { tenseNote, tenseOn, type KnownCommune } from "../lib/commune-zone";
import { noticeQuestions, otherReasons, type NoticeErrors, type NoticeFields } from "../lib/notice-flow";
import { readForm } from "../lib/forms";
import { guideFor } from "../lib/guides";
import { Brand } from "./Brand";
import { Choice, Typed } from "./Fields";
import { LocalForm } from "./LocalForm";

export interface NoticeFormProps
{
    fields: NoticeFields;
    errors: NoticeErrors;
    onAnswer?: (fields: NoticeFields) => void;
    commune?: KnownCommune;  // named by the link that opened the form
}

const lettings: [string, string][] = [["no", "vide"], ["yes", "meublé"]];
const zones: [string, string][] = [["yes", "oui"], ["no", "non"], ["unknown", "je ne sais pas"]];
const reasons: [string, string][] = [["none", "Aucun de ces motifs"], ...otherReasons.map((reason): [string, string] => [reason.id, reason.label])];

export function NoticeFormStep({ fields, errors, onAnswer, commune }: NoticeFormProps)
{
    // A furnished flat always takes one month: the zone and the reasons are asked only once the tenant says it is let empty.
    const [letting, setLetting] = useState(fields.furnished);
    // The zone is read on the day the lease was signed or last renewed, which only helps fill the answer in.
    const [leaseOn, setLeaseOn] = useState("");
    // Once the tenant picks an answer the choice stays theirs: the key that would redraw it with the filled-in one is frozen.
    const [kept, setKept] = useState<string | null>(fields.tense !== "" ? "answered" : null);
    const chosen = kept !== null;
    const filled = commune === undefined || !isDay(leaseOn) ? null : tenseOn(commune.commune, leaseOn, commune.lists);
    const tense = commune === undefined || chosen ? fields.tense : filled === null ? "" : filled ? "yes" : "no";

    function answer(event: FormEvent<HTMLFormElement>)
    {
        event.preventDefault();
        onAnswer?.(readForm(new FormData(event.currentTarget), Object.keys(noticeQuestions) as (keyof NoticeFields)[]));
    }

    return (
        <main className="screen">
            <a className="back" href="../">Accueil</a>
            <Brand />
            <h1 className="title">Combien de temps dure mon préavis ?</h1>
            <p className="lead">
                Trois mois pour un logement vide, un mois pour un meublé, en zone tendue ou pour certains motifs. Le préavis court à
                partir du jour où le propriétaire reçoit votre lettre.
            </p>
            <a className="rule" href={`../guides/${guideFor("preavis/").slug}/`}>Comprendre la règle</a>
            <LocalForm className="stack form" noValidate onSubmit={answer}>
                <h2 className="section">Votre départ</h2>
                <div className="stack" onChange={(event) => (event.target as HTMLInputElement).name === "furnished" && setLetting((event.target as HTMLInputElement).value)}>
                    <Choice name="furnished" legend="Location" options={lettings} value={fields.furnished} error={errors.furnished} />
                </div>
                <Typed
                    id="receivedOn"
                    label="Date de réception de la lettre par le propriétaire"
                    hint="Celle de l'accusé de réception ou de la remise en main propre. Si la lettre n'est pas encore partie, indiquez la date prévue."
                    type="date"
                    value={fields.receivedOn}
                    error={errors.receivedOn}
                />
                {letting === "no" && (
                    <>
                        <h2 className="section">Pour un logement vide</h2>
                        <p className="hint">
                            Paris, Lyon, Marseille, Lille, Bordeaux, Toulouse et la plupart des grandes agglomérations sont en zone tendue.
                        </p>
                        {commune !== undefined && (
                            <>
                                <Typed
                                    id="leaseOn"
                                    label="Date de signature ou du dernier renouvellement du bail"
                                    hint="Un bail de logement vide se renouvelle de lui-même à son terme, en général tous les trois ans."
                                    type="date"
                                    value=""
                                    error={undefined}
                                    onValue={setLeaseOn}
                                />
                                <p className="hint" aria-live="polite">{tenseNote(commune.commune, filled, commune.lists, isDay(leaseOn))}</p>
                            </>
                        )}
                        <div className="stack" onChange={(event) => (event.target as HTMLInputElement).name === "tense" && kept === null && setKept(`filled-${tense}`)}>
                            <Choice
                                key={kept ?? `filled-${tense}`}
                                name="tense"
                                legend={"Le logement est-il en zone tendue ?"}
                                options={zones}
                                value={tense}
                                error={errors.tense}
                            />
                        </div>
                        <Choice
                            name="reason"
                            legend={"Un autre motif réduit-il votre préavis à un mois ?"}
                            options={reasons}
                            value={fields.reason}
                            error={errors.reason}
                        />
                    </>
                )}
                <button type="submit" className="primary">Calculer mon préavis</button>
            </LocalForm>
            <aside className="note">
                <p>Le calcul se fait sur votre appareil. Votre logement reste sur cet appareil jusqu'à ce que vous l'effaciez. Rien n'est envoyé à Plafond.</p>
            </aside>
            <p className="fine">Une estimation, pas un conseil juridique. <a href="../mentions/">Mentions légales</a></p>
        </main>
    );
}
