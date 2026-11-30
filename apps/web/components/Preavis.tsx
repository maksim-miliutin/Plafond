"use client";

import { useEffect, useState } from "react";

import type { RegionalCommune } from "@plafond/import";

import { communeOf } from "../lib/commune-zone";
import { unpackRegion } from "../lib/region";
import { helpers } from "../lib/help";
import { nextNotice, noticeStart, type NoticeEvent, type NoticeStep } from "../lib/notice-flow";
import { todayInParis } from "../lib/today";
import type { ZoneNeeds } from "./Honoraires";
import { HelpStep } from "./HelpStep";
import { LetterStep } from "./LetterStep";
import { LetterAddressStep } from "./LetterAddressStep";
import { NoticeFormStep } from "./NoticeFormStep";
import { NoticeResultStep } from "./NoticeResultStep";
import { rememberAddress, useLogement } from "./useLogement";

export interface NoticeNeeds
{
    now: () => Date;
}

const live: NoticeNeeds = { now: () => new Date() };

export function Preavis({ zones, needs = live }: { zones?: ZoneNeeds; needs?: NoticeNeeds })
{
    const [step, setStep] = useState<NoticeStep>(noticeStart);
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

    function go(event: NoticeEvent)
    {
        if (event.type === "addressed")
        {
            rememberAddress(event.address);
        }

        setStep((current) => nextNotice(current, event, { on: todayInParis(needs.now()) }));
    }

    const back = () => go({ type: "back" });

    switch (step.at)
    {
        case "form":
            return (
                <NoticeFormStep
                    fields={step.fields}
                    errors={step.errors}
                    onAnswer={(fields) => go({ type: "answered", fields })}
                    commune={commune === undefined || zones === undefined ? undefined : { commune, lists: zones.lists }}
                />
            );

        case "result":
            return (
                <NoticeResultStep
                    check={step.check}
                    receivedOn={step.fields.receivedOn}
                    ifTense={step.ifTense}
                    rent={step.rent}
                    lastMonth={step.lastMonth}
                    rentError={step.rentError}
                    onPrice={(rent) => go({ type: "priced", rent })}
                    onWrite={() => go({ type: "wrote", address: logement?.address })}
                    onHelp={() => go({ type: "helped" })}
                    onBack={back}
                />
            );

        case "address":
            return (
                <LetterAddressStep
                    title="La lettre de congé"
                    lead="L'adresse du logement figure en tête de la lettre, avec la date de fin du préavis."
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
