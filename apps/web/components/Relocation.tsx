"use client";

import { useEffect, useMemo, useState } from "react";

import { communeOf } from "../lib/commune-zone";
import { helpers } from "../lib/help";
import { labelOf, unpackRegion } from "../lib/region";
import { nextRelocation, relocationStart, type RelocationEvent, type RelocationStep, type RelocationWorld } from "../lib/relocation-flow";
import { todayInParis } from "../lib/today";
import { HelpStep } from "./HelpStep";
import { LetterAddressStep } from "./LetterAddressStep";
import { LetterStep } from "./LetterStep";
import { RelocationFormStep } from "./RelocationFormStep";
import { RelocationResultStep } from "./RelocationResultStep";
import { currentLogement, rememberAddress, useLogement } from "./useLogement";

export interface RelocationNeeds
{
    now: () => Date;
}

const live: RelocationNeeds = { now: () => new Date() };

export function Relocation({ rules, needs = live }: { rules: Omit<RelocationWorld, "communes" | "on"> & { communes: string }; needs?: RelocationNeeds })
{
    const communes = useMemo(() => unpackRegion(rules.communes), [rules.communes]);
    const [initialized, setStep] = useState<RelocationStep | null>(null);
    const step = initialized ?? relocationStart;
    const logement = useLogement();
    const world = { ...rules, communes, on: todayInParis(needs.now()) };

    // Resolve the initial commune before enabling the form. Otherwise its key can change after the tenant has entered a date.
    useEffect(() =>
    {
        const commune = communeOf(window.location.search, communes, currentLogement()?.commune?.code);
        setStep((current) => current ?? (commune === undefined
            ? relocationStart
            : { ...relocationStart, fields: { ...relocationStart.fields, commune: labelOf(commune) } }));
    }, [communes]);

    useEffect(() =>
    {
        document.documentElement.scrollTop = 0;
    }, [step.at]);

    function go(event: RelocationEvent)
    {
        if (event.type === "addressed")
        {
            rememberAddress(event.address);
        }

        setStep((current) => current === null ? null : nextRelocation(current, event, world));
    }

    const back = () => go({ type: "back" });

    switch (step.at)
    {
        case "form":
            return <RelocationFormStep key={step.fields.commune} fields={step.fields} errors={step.errors} world={world} ready={initialized !== null} onAnswer={(fields) => go({ type: "answered", fields })} />;

        case "result":
            return (
                <RelocationResultStep
                    communeName={step.commune.name}
                    capped={step.capped}
                    lease={step.lease}
                    firstAssumed={step.firstAssumed}
                    basisAssumed={step.basisAssumed}
                    check={step.check}
                    writable={step.writable}
                    doubts={step.doubts}
                    onWrite={() => go({ type: "wrote", address: logement?.address })}
                    onHelp={() => go({ type: "helped" })}
                    onBack={back}
                />
            );

        case "address":
            return (
                <LetterAddressStep
                    title={step.doubts.length > 0 ? "La demande de précisions" : "La lettre au propriétaire"}
                    lead={step.doubts.length > 0
                        ? "L'adresse du logement figure en tête de la lettre, avec le loyer de votre bail et le dernier loyer."
                        : "L'adresse du logement figure en tête de la lettre, avec le loyer que le bail peut demander."}
                    address={step.address}
                    error={step.addressError}
                    onAddress={(address) => go({ type: "addressed", address })}
                    onBack={back}
                />
            );

        case "letter":
            return <LetterStep letter={step.letter} back="Modifier l'adresse" onBack={back} />;

        case "help":
            return <HelpStep helpers={helpers} onBack={back} />;
    }
}
