"use client";

import type { FormEvent } from "react";

import { Typed } from "./Fields";
import { LocalForm } from "./LocalForm";

export interface LetterAddressProps
{
    title: string;  // the letter's own name, as the result's button named it
    lead: string;  // what the letter puts beside the address
    address: string;  // the one kept on the device, or the one typed before
    error?: string;
    onAddress?: (address: string) => void;
    onBack?: () => void;
}

// The letter needs the address the check did not: it is asked only now, when the tenant wants the letter.
export function LetterAddressStep({ title, lead, address, error, onAddress, onBack }: LetterAddressProps)
{
    function send(event: FormEvent<HTMLFormElement>)
    {
        event.preventDefault();
        const typed = new FormData(event.currentTarget).get("address");
        onAddress?.(typeof typed === "string" ? typed : "");
    }

    return (
        <main className="screen">
            {onBack !== undefined && <button type="button" className="back" onClick={onBack}>Retour au résultat</button>}
            <h1 className="title">{title}</h1>
            <p className="lead">{lead}</p>
            <LocalForm className="stack form" noValidate onSubmit={send}>
                <Typed id="address" label="Adresse du logement" type="address" value={address} error={error} />
                <button type="submit" className="primary">Voir la lettre</button>
            </LocalForm>
            <aside className="note">
                <p>Votre logement reste sur cet appareil jusqu'à ce que vous l'effaciez. Rien n'est envoyé à Plafond.</p>
            </aside>
        </main>
    );
}
