"use client";

import { useEffect, useState } from "react";

import type { RegionalCommune } from "@plafond/import";

import { communeOf } from "../lib/commune-zone";
import { unpackRegion } from "../lib/region";
import { helpers } from "../lib/help";
import { withRemembered } from "../lib/logement";
import { nextNotice, noticeStart, type NoticeEvent, type NoticeStep } from "../lib/notice-flow";
import { todayInParis } from "../lib/today";
import type { ZoneNeeds } from "./Honoraires";
import { HelpStep } from "./HelpStep";
import { LetterStep } from "./LetterStep";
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
        if (event.type === "answered")
        {
            rememberAddress(event.fields.address);
        }

        setStep((current) => nextNotice(current, event, { on: todayInParis(needs.now()) }));
    }

    const back = () => go({ type: "back" });

    switch (step.at)
    {
        case "form":
        {
            const start = withRemembered(step.fields, step === noticeStart, logement);
            return (
                <NoticeFormStep
                    key={start.key}
                    fields={start.fields}
                    errors={step.errors}
                    onAnswer={(fields) => go({ type: "answered", fields })}
                    commune={commune === undefined || zones === undefined ? undefined : { commune, lists: zones.lists }}
                />
            );
        }

        case "result":
            return (
                <NoticeResultStep
                    check={step.check}
                    receivedOn={step.fields.receivedOn}
                    ifTense={step.ifTense}
                    onWrite={() => go({ type: "wrote" })}
                    onHelp={() => go({ type: "helped" })}
                    onBack={back}
                />
            );

        case "letter":
            return <LetterStep letter={step.letter} onBack={back} />;

        case "help":
            return <HelpStep helpers={helpers} onBack={back} />;
    }
}
