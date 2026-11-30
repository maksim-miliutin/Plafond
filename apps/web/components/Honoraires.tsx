"use client";

import { useEffect, useState } from "react";

import type { RegionalCommune, ZoneLists } from "@plafond/import";

import type { FeeCaps } from "@plafond/domain";

import { feesStart, nextFees, type FeesEvent, type FeesStep } from "../lib/fees-flow";
import { communeOf } from "../lib/commune-zone";
import { unpackRegion } from "../lib/region";
import { helpers } from "../lib/help";
import { todayInParis } from "../lib/today";
import { FeesFormStep } from "./FeesFormStep";
import { FeesResultStep } from "./FeesResultStep";
import { HelpStep } from "./HelpStep";
import { LetterAddressStep } from "./LetterAddressStep";
import { LetterStep } from "./LetterStep";
import { rememberAddress, useLogement } from "./useLogement";

export interface FeesNeeds
{
    now: () => Date;
}

const live: FeesNeeds = { now: () => new Date() };

export interface ZoneNeeds
{
    communes: string;  // the communes of the region, packed one per line
    lists: ZoneLists;
}

export function Honoraires({ caps, zones, needs = live }: { caps: readonly FeeCaps[]; zones?: ZoneNeeds; needs?: FeesNeeds })
{
    const [step, setStep] = useState<FeesStep>(feesStart);
    const [commune, setCommune] = useState<RegionalCommune | undefined>(undefined);
    const logement = useLogement();
    const remembered = logement?.commune?.code;

    // The link's code, or the home kept on the device, is read in the browser: the page is built once for every commune.
    useEffect(() =>
    {
        setCommune(zones === undefined ? undefined : communeOf(window.location.search, unpackRegion(zones.communes), remembered));
    }, [zones, remembered]);

    useEffect(() =>
    {
        document.documentElement.scrollTop = 0;
    }, [step.at]);

    function go(event: FeesEvent)
    {
        if (event.type === "addressed")
        {
            rememberAddress(event.address);
        }

        setStep((current) => nextFees(current, event, { on: todayInParis(needs.now()), caps }));
    }

    const back = () => go({ type: "back" });

    switch (step.at)
    {
        case "form":
            return (
                <FeesFormStep
                    fields={step.fields}
                    errors={step.errors}
                    onAnswer={(fields) => go({ type: "answered", fields })}
                    commune={commune === undefined || zones === undefined ? undefined : { commune, lists: zones.lists }}
                    today={todayInParis(needs.now())}
                />
            );

        case "result":
            return (
                <FeesResultStep
                    paid={step.paid}
                    check={step.check}
                    writable={step.writable}
                    onWrite={() => go({ type: "wrote", address: logement?.address })}
                    onHelp={() => go({ type: "helped" })}
                    onBack={back}
                />
            );

        case "address":
            return (
                <LetterAddressStep
                    title="La lettre à l'agence"
                    lead="L'adresse du logement figure dans la lettre, avec les honoraires facturés."
                    address={step.address}
                    error={step.addressError}
                    onAddress={(address) => go({ type: "addressed", address })}
                    onBack={back}
                />
            );

        case "letter":
            return <LetterStep letter={step.letter} to="à l'agence" back="Modifier l'adresse" onBack={back} />;

        case "help":
            return <HelpStep helpers={helpers} onBack={back} />;
    }
}
