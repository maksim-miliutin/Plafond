// The tenant's home, kept on their own device so that each check starts from it: the commune they chose, by search or on
// the map, and the address they typed in a form. Nothing of it leaves the browser.
export interface Logement
{
    commune?: { code: string; name: string };  // the name as chosen, "Paris 11e" on the map, "Paris" in the search
    address?: string;
}

// The part of the browser's storage Plafond uses; a test hands in its own.
export type Shelf = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const logementKey = "plafond.logement";

const longestName = 80;
const longestAddress = 200;

const text = (value: unknown, longest: number) => (typeof value === "string" && value.trim() !== "" && value.length <= longest ? value.trim() : undefined);

// The shelf belongs to the browser, not to Plafond: what it holds is read as untrusted text. A commune needs a code of
// INSEE's shape and a name; an address that does not read as one is dropped; a value with neither is no home.
export function logementFrom(stored: string | null): Logement | undefined
{
    let value: unknown;
    try
    {
        value = stored === null ? null : JSON.parse(stored);
    }
    catch
    {
        return undefined;
    }

    if (typeof value !== "object" || value === null || Array.isArray(value))
    {
        return undefined;
    }

    const { commune, address } = value as { commune?: unknown; address?: unknown };
    let chosen: Logement["commune"];
    if (commune !== undefined)
    {
        const { code, name } = (typeof commune === "object" && commune !== null ? commune : {}) as { code?: unknown; name?: unknown };
        const named = text(name, longestName);
        if (typeof code !== "string" || !/^\d[\dAB]\d{3}$/.test(code) || named === undefined)
        {
            return undefined;
        }

        chosen = { code, name: named };
    }

    const typed = text(address, longestAddress);
    if (chosen === undefined && typed === undefined)
    {
        return undefined;
    }

    return { ...(chosen === undefined ? {} : { commune: chosen }), ...(typed === undefined ? {} : { address: typed }) };
}

// Private browsing and strict settings make the storage throw: the home is then simply not remembered.
export function readLogement(shelf: Shelf | null): Logement | undefined
{
    try
    {
        return shelf === null ? undefined : logementFrom(shelf.getItem(logementKey));
    }
    catch
    {
        return undefined;
    }
}

export function keepLogement(shelf: Shelf | null, logement: Logement): void
{
    try
    {
        shelf?.setItem(logementKey, JSON.stringify(logement));
    }
    catch
    {
        // Not remembered: every form still asks.
    }
}

export function forgetLogement(shelf: Shelf | null): void
{
    try
    {
        shelf?.removeItem(logementKey);
    }
    catch
    {
        // Nothing was kept that could be cleared.
    }
}

// A check's first screen starts from the address the tenant gave in an earlier one. Its fields keep what they are first
// given, so the address goes in before they are drawn, and a key tells the form to draw them again once it does; only the
// untouched start takes it, never a form the tenant has already sent, cleared or not.
export function withRemembered<Fields extends { address?: string }>(fields: Fields, fresh: boolean, logement: Logement | undefined): { fields: Fields; key: string }
{
    const address = fresh && (fields.address ?? "") === "" ? logement?.address : undefined;

    return address === undefined ? { fields, key: "asked" } : { fields: { ...fields, address }, key: "remembered" };
}
