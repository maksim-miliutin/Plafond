"use client";

import type { FormEvent } from "react";

import { Typed } from "./Fields";
import { LocalForm } from "./LocalForm";

export interface NoticeAddressProps
{
    address: string;  // the one kept on the device, or the one typed before
    error?: string;
    onAddress?: (address: string) => void;
    onBack?: () => void;
}

// The letter needs the address the notice did not: it is asked only now, when the tenant wants the letter.
export function NoticeAddressStep({ address, error, onAddress, onBack }: NoticeAddressProps)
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
            <h1 className="title">La lettre de congé</h1>
            <p className="lead">L'adresse du logement figure en tête de la lettre, avec la date de fin du préavis.</p>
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
