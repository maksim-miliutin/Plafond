"use client";

import { useEffect, useMemo, useState } from "react";

import { communeOf } from "../lib/commune-zone";
import { helpers } from "../lib/help";
import { labelOf, unpackRegion } from "../lib/region";
import { nextRelocation, relocationStart, type RelocationEvent, type RelocationStep, type RelocationWorld } from "../lib/relocation-flow";
import { HelpStep } from "./HelpStep";
import { RelocationFormStep } from "./RelocationFormStep";
import { RelocationResultStep } from "./RelocationResultStep";
import { useLogement } from "./useLogement";

export function Relocation({ rules }: { rules: Omit<RelocationWorld, "communes"> & { communes: string } })
{
    const world = useMemo(() => ({ ...rules, communes: unpackRegion(rules.communes) }), [rules]);
    const [step, setStep] = useState<RelocationStep>(relocationStart);
    const remembered = useLogement()?.commune?.code;

    // The link's code, or the home kept on the device, is read in the browser: the page is built once for every commune. An
    // unknown code leaves the choice open.
    useEffect(() =>
    {
        const commune = communeOf(window.location.search, world.communes, remembered);
        if (commune !== undefined)
        {
            setStep((current) => current.at === "form" && current.fields.commune === "" ? { ...current, fields: { ...current.fields, commune: labelOf(commune) } } : current);
        }
    }, [world.communes, remembered]);

    useEffect(() =>
    {
        document.documentElement.scrollTop = 0;
    }, [step.at]);

    function go(event: RelocationEvent)
    {
        setStep((current) => nextRelocation(current, event, world));
    }

    const back = () => go({ type: "back" });

    switch (step.at)
    {
        case "form":
            // The commune filled in from the link or the home arrives after the first paint: the form starts again from it.
            return <RelocationFormStep key={step.fields.commune} fields={step.fields} errors={step.errors} world={world} onAnswer={(fields) => go({ type: "answered", fields })} />;

        case "result":
            return (
                <RelocationResultStep
                    communeName={step.commune.name}
                    capped={step.capped}
                    lease={step.lease}
                    firstAssumed={step.firstAssumed}
                    basisAssumed={step.basisAssumed}
                    check={step.check}
                    onHelp={() => go({ type: "helped" })}
                    onBack={back}
                />
            );

        case "help":
            return <HelpStep helpers={helpers} onBack={back} />;
    }
}
