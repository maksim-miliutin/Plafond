"use client";

import { useEffect, useState } from "react";

import { chargesStart, nextCharges, type ChargesEvent, type ChargesStep } from "../lib/charges-flow";
import { helpers } from "../lib/help";
import { todayInParis } from "../lib/today";
import { ChargesFormStep } from "./ChargesFormStep";
import { ChargesResultStep } from "./ChargesResultStep";
import { HelpStep } from "./HelpStep";
import { LetterAddressStep } from "./LetterAddressStep";
import { LetterStep } from "./LetterStep";
import { rememberAddress, useLogement } from "./useLogement";

export interface ChargesNeeds
{
    now: () => Date;
}

const live: ChargesNeeds = { now: () => new Date() };

export function Decompte({ needs = live }: { needs?: ChargesNeeds })
{
    const [step, setStep] = useState<ChargesStep>(chargesStart);
    const logement = useLogement();

    useEffect(() =>
    {
        document.documentElement.scrollTop = 0;
    }, [step.at]);

    function go(event: ChargesEvent)
    {
        if (event.type === "addressed")
        {
            rememberAddress(event.address);
        }

        setStep((current) => nextCharges(current, event, { on: todayInParis(needs.now()) }));
    }

    const back = () => go({ type: "back" });

    switch (step.at)
    {
        case "form":
            return <ChargesFormStep fields={step.fields} errors={step.errors} onAnswer={(fields) => go({ type: "answered", fields })} />;

        case "result":
            return (
                <ChargesResultStep
                    regularised={step.regularised}
                    check={step.check}
                    on={step.on}
                    writable={step.writable}
                    onWrite={() => go({ type: "wrote", address: logement?.address })}
                    onHelp={() => go({ type: "helped" })}
                    onBack={back}
                />
            );

        case "address":
            return (
                <LetterAddressStep
                    title="La lettre au propriétaire"
                    lead="L'adresse du logement figure en tête de la lettre, avec les sommes que vous contestez."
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
