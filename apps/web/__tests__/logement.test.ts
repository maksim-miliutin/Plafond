import { expect, test } from "vitest";

import { forgetLogement, keepLogement, logementFrom, logementKey, readLogement, withRemembered, type Shelf } from "../lib/logement";

// A shelf that keeps what it is given, as the browser's storage does, and one that refuses as it does in some private modes.
function shelf(start: Record<string, string> = {}): Shelf & { held: Record<string, string> }
{
    const held = { ...start };

    return {
        held,
        getItem: (key) => held[key] ?? null,
        setItem: (key, value) => { held[key] = value; },
        removeItem: (key) => { delete held[key]; },
    };
}

const refusing: Shelf = {
    getItem: () => { throw new Error("SecurityError"); },
    setItem: () => { throw new Error("QuotaExceededError"); },
    removeItem: () => { throw new Error("SecurityError"); },
};

test("the home a tenant chose comes back as they left it: the commune, its name on the map, and the address", () =>
{
    const kept = shelf();
    keepLogement(kept, { commune: { code: "75056", name: "Paris 11e" }, address: "18 Rue Saint-Maur 75011 Paris" });

    expect(readLogement(kept)).toEqual({ commune: { code: "75056", name: "Paris 11e" }, address: "18 Rue Saint-Maur 75011 Paris" });
    expect(Object.keys(kept.held)).toEqual([logementKey]);
});

test("an address alone is a home too, for a tenant outside the communes Plafond knows", () =>
{
    expect(logementFrom(JSON.stringify({ address: "3 Rue de la Paix 13001 Marseille" }))).toEqual({ address: "3 Rue de la Paix 13001 Marseille" });
});

// The shelf belongs to the browser: anything another script or an older version left there is read as untrusted text.
test("what the shelf holds is read with suspicion: a broken or foreign value is no home, a bad address is dropped", () =>
{
    expect(logementFrom(null)).toBeUndefined();
    expect(logementFrom("{")).toBeUndefined();
    expect(logementFrom("[]")).toBeUndefined();
    expect(logementFrom(JSON.stringify({}))).toBeUndefined();
    expect(logementFrom(JSON.stringify({ commune: { code: "75056<script>", name: "Paris" } }))).toBeUndefined();
    expect(logementFrom(JSON.stringify({ commune: { code: "75056", name: "" } }))).toBeUndefined();
    expect(logementFrom(JSON.stringify({ commune: { code: "75056", name: "x".repeat(81) } }))).toBeUndefined();
    expect(logementFrom(JSON.stringify({ commune: { code: "75056", name: "Paris" }, address: 12 }))).toEqual({ commune: { code: "75056", name: "Paris" } });
    expect(logementFrom(JSON.stringify({ commune: { code: "75056", name: "Paris" }, address: "x".repeat(201) }))).toEqual({ commune: { code: "75056", name: "Paris" } });
    expect(logementFrom(JSON.stringify({ address: "   " }))).toBeUndefined();
});

test("Corsica's codes are communes like any other", () =>
{
    expect(logementFrom(JSON.stringify({ commune: { code: "2A004", name: "Ajaccio" } }))?.commune?.code).toBe("2A004");
});

test("forgetting clears the shelf, and a shelf the browser refuses neither throws nor remembers", () =>
{
    const kept = shelf({ [logementKey]: JSON.stringify({ address: "1 Rue A" }) });
    forgetLogement(kept);
    expect(readLogement(kept)).toBeUndefined();

    expect(() => keepLogement(refusing, { address: "1 Rue A" })).not.toThrow();
    expect(() => forgetLogement(refusing)).not.toThrow();
    expect(readLogement(refusing)).toBeUndefined();
    expect(readLogement(null)).toBeUndefined();
});

// A check's form keeps what it is first given, so the address goes in before it is drawn, and only on the untouched start.
test("a check starts from the address kept on the device, but never over one the tenant typed or cleared", () =>
{
    const kept = { commune: { code: "75056", name: "Paris 11e" }, address: "18 Rue Saint-Maur 75011 Paris" };
    const blank = { address: "", surface: "" };

    expect(withRemembered(blank, true, kept)).toEqual({ fields: { address: "18 Rue Saint-Maur 75011 Paris", surface: "" }, key: "remembered" });
    expect(withRemembered(blank, false, kept)).toEqual({ fields: blank, key: "asked" });
    expect(withRemembered({ address: "1 Rue A", surface: "" }, true, kept)).toEqual({ fields: { address: "1 Rue A", surface: "" }, key: "asked" });
    expect(withRemembered(blank, true, { commune: kept.commune })).toEqual({ fields: blank, key: "asked" });
    expect(withRemembered(blank, true, undefined)).toEqual({ fields: blank, key: "asked" });
});
