"use client";

import type { FormEvent } from "react";

import { euros, frenchDay } from "@plafond/domain";
import type { Day, LastMonth, NoticeCheck } from "@plafond/domain";

import { Typed } from "./Fields";
import { LocalForm } from "./LocalForm";
import { ResultFrame } from "./ResultFrame";

export interface NoticeResultProps
{
    check: NoticeCheck;
    receivedOn: Day;
    ifTense: NoticeCheck | null;
    rent?: string;
    lastMonth?: LastMonth | null;
    rentError?: string;
    onPrice?: (rent: string) => void;
    onWrite?: () => void;
    onHelp?: () => void;
    onBack?: () => void;
}

export function NoticeResultStep({ check, receivedOn, ifTense, rent = "", lastMonth = null, rentError, onPrice, onWrite, onHelp, onBack }: NoticeResultProps)
{
    function price(event: FormEvent<HTMLFormElement>)
    {
        event.preventDefault();
        const typed = new FormData(event.currentTarget).get("rent");
        onPrice?.(typeof typed === "string" ? typed : "");
    }

    return (
        <ResultFrame
            back={onBack !== undefined && <button type="button" className="back" onClick={onBack}>Modifier les réponses</button>}
            head={(
                <>
                    <h1 className="headline"><span className="amount">{check.months === 1 ? "Un mois" : "Trois mois"}</span> de préavis</h1>
                    <p className="lead">
                        Votre préavis prend fin le {frenchDay(check.endsOn)} à minuit, si le propriétaire reçoit votre lettre le {frenchDay(receivedOn)}.
                    </p>
                </>
            )}
            figures={(
                <dl className="figures">
                    <div className="figure">
                        <dt>Fin du préavis</dt>
                        <dd>{frenchDay(check.endsOn)}</dd>
                    </div>
                    {lastMonth !== null && (
                        <div className="figure">
                            <dt>Loyer et charges du dernier mois</dt>
                            <dd>{euros(lastMonth.owed)}</dd>
                        </div>
                    )}
                </dl>
            )}
            body={(
                <>
                    <section className="findings">
                        <Why check={check} />
                        {ifTense !== null && (
                            <p>
                                Si le logement est en zone tendue, le préavis n'est que d'un mois et prendrait fin le {frenchDay(ifTense.endsOn)}.
                                L'ADIL de votre département peut vous le confirmer.
                            </p>
                        )}
                    </section>
                    {/* The rent is asked here, not before the date: it only serves the last month's share. */}
                    <section className="findings" aria-labelledby="last-month">
                        <h2 id="last-month">Le dernier mois</h2>
                        {lastMonth === null
                            ? <p>Indiquez votre loyer pour savoir combien payer le dernier mois.</p>
                            : <p>Du {frenchDay(`${check.endsOn.slice(0, 8)}01`)} au {frenchDay(check.endsOn)}, soit {lastMonth.days} jours sur {lastMonth.of}.</p>}
                        <LocalForm className="stack" noValidate onSubmit={price}>
                            <Typed id="rent" label="Loyer mensuel charges comprises" value={rent} error={rentError} />
                            <button type="submit" className="secondary">{lastMonth === null ? "Calculer le dernier loyer" : "Recalculer"}</button>
                        </LocalForm>
                    </section>
                    <section className="findings">
                        <p>
                            Le loyer et les charges restent dus jusqu'à la fin du préavis, même si vous partez avant, sauf si un nouveau locataire
                            entre plus tôt avec l'accord du propriétaire. Si la lettre arrive plus tard, le préavis se termine d'autant plus tard.
                        </p>
                        <p>
                            Le dépôt de garantie ne peut pas être déduit des derniers loyers. Une fois le congé donné, vous ne pouvez revenir dessus
                            qu'avec l'accord du propriétaire.
                        </p>
                        <p>
                            Après la remise des clés, le dépôt de garantie doit vous être rendu dans un délai d'un ou deux mois.{" "}
                            <a href="../depot/">Vérifier mon dépôt de garantie</a>
                        </p>
                    </section>
                </>
            )}
            actions={(
                <>
                    <button type="button" className="primary" onClick={onWrite}>Préparer la lettre de congé</button>
                    {onHelp !== undefined && <button type="button" className="secondary" onClick={onHelp}>Trouver une aide gratuite</button>}
                </>
            )}
            fine="Une estimation, pas un conseil juridique."
        />
    );
}

function Why({ check }: { check: NoticeCheck })
{
    if (check.furnished)
    {
        return <p>Un logement meublé se quitte avec un mois de préavis.</p>;
    }

    if (check.reason === null)
    {
        return <p>Pour un logement vide, le préavis est de trois mois, sauf en zone tendue ou pour un motif prévu par la loi.</p>;
    }

    if (check.reason.proof === null)
    {
        return <p>Le logement est en zone tendue&nbsp;: la lettre l'indique, sans justificatif à joindre.</p>;
    }

    return (
        <p>
            Motif retenu&nbsp;: {check.reason.label}. Joignez à votre lettre {check.reason.proof}&nbsp;: sans justificatif envoyé
            avec la lettre, le préavis reste de trois mois. {check.reason.condition}
        </p>
    );
}
