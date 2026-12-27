import { useMemo, useSyncExternalStore } from "react";

import { forgetLogement, keepLogement, logementFrom, logementKey, readLogement, type Logement, type Shelf } from "../lib/logement";

// Every part of the page that shows the home hears when it changes: in this tab through the listeners, in another tab
// through the browser's storage event.
const listeners = new Set<() => void>();

function shelf(): Shelf | null
{
    try
    {
        return window.localStorage;
    }
    catch
    {
        return null;
    }
}

function subscribe(listener: () => void): () => void
{
    const elsewhere = (event: StorageEvent) =>
    {
        if (event.key === null || event.key === logementKey)
        {
            listener();
        }
    };
    listeners.add(listener);
    window.addEventListener("storage", elsewhere);

    return () =>
    {
        listeners.delete(listener);
        window.removeEventListener("storage", elsewhere);
    };
}

function stored(): string | null
{
    try
    {
        return shelf()?.getItem(logementKey) ?? null;
    }
    catch
    {
        return null;
    }
}

// Read the browser's current home when a form initializes, even before its subscription has updated.
export function currentLogement(): Logement | undefined
{
    return logementFrom(stored());
}

// The page is built once for everyone, so the first render knows no home; the browser's own comes right after.
export function useLogement(): Logement | undefined
{
    const text = useSyncExternalStore(subscribe, stored, () => null);

    return useMemo(() => logementFrom(text), [text]);
}

export function rememberLogement(logement: Logement): void
{
    keepLogement(shelf(), logement);
    listeners.forEach((listener) => listener());
}

export function clearLogement(): void
{
    forgetLogement(shelf());
    listeners.forEach((listener) => listener());
}

// An address typed in a check joins the home, beside the commune chosen on the first screen.
export function rememberAddress(address: string): void
{
    const typed = address.trim();
    if (typed !== "")
    {
        rememberLogement({ ...readLogement(shelf()), address: typed });
    }
}
