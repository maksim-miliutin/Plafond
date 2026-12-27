import { expect, test } from "vitest";

import { LyonError, lyonPeriods, lyonRates, lyonRooms, lyonTable } from "../src/lyon.js";

const decree = { title: "Test", url: "https://example.org", from: "2026-11-01", until: "2027-11-01", contest: null };
const polygon = [[[4, 45], [5, 45], [5, 46], [4, 45]]];

function rents(minored = 7, reference = 10, majored = 12)
{
    return Object.fromEntries(Object.keys(lyonRooms).map((rooms) => [
        rooms, Object.fromEntries(Object.keys(lyonPeriods).map((period) => [
            period, Object.fromEntries(["non meuble", "meuble"].map((letting) => [
                letting, { loyer_reference_minore: minored, loyer_reference: reference, loyer_reference_majore: majored },
            ])),
        ])),
    ]));
}

function feature(properties: Record<string, unknown> = {}, coordinates: unknown = polygon)
{
    return {
        type: "Feature",
        properties: { codeiris: 692660101, zonage: 1, commune: "Villeurbanne", valeurs: rents(), ...properties },
        geometry: { type: "Polygon", coordinates },
    };
}

function collection(...features: ReturnType<typeof feature>[]): string
{
    return JSON.stringify({ type: "FeatureCollection", features });
}

test("a valid polygon with a complete rate table still imports", () =>
{
    const table = lyonTable(collection(feature()));
    expect(table.zones.get(692660101)).toBe(1);
    expect(lyonRates(table, decree)).toHaveLength(40);
});

test("an empty table or a repeated IRIS cannot silently overwrite the import", () =>
{
    expect(() => lyonTable(collection())).toThrow(LyonError);
    expect(() => lyonTable(collection(feature(), feature()))).toThrow(/occurs more than once/);
});

test.each([
    { codeiris: "" }, { codeiris: null }, { codeiris: 0 }, { zonage: 1.5 },
    { zonage: "" }, { zonage: "0x1" }, { commune: " " },
])("rejects malformed IRIS identity or zone: %j", (properties) =>
{
    expect(() => lyonTable(collection(feature(properties)))).toThrow(LyonError);
});

test.each([
    { coordinates: [] },
    { coordinates: [[[4, 45], [5, 45], [5, 46], [4, 46]]] },
    { coordinates: [[[4, 45], ["5", 45], [5, 46], [4, 45]]] },
    { coordinates: [[[4, 45], [181, 45], [5, 46], [4, 45]]] },
])("rejects malformed polygon coordinates: %j", ({ coordinates }) =>
{
    expect(() => lyonTable(collection(feature({}, coordinates)))).toThrow(/invalid polygon ring/);
});

test.each([[-1, 10, 12], [11, 10, 12], [7, 10, 9], [7, 10, 1e20]])("rejects invalid rents %s / %s / %s", (minored, reference, majored) =>
{
    const table = lyonTable(collection(feature({ valeurs: rents(minored, reference, majored) })));
    expect(() => lyonRates(table, decree)).toThrow(/invalid rents/);
});

test("the CSV path rejects duplicate IRIS and malformed WKT too", () =>
{
    const json = JSON.stringify(rents()).replace(/"/g, '""');
    const header = "codeiris,zonage,valeurs,commune,the_geom";
    const row = `692660101,1,"${json}",Villeurbanne,"POLYGON ((4 45, 5 45, 5 46, 4 45))"`;
    expect(lyonRates(lyonTable([header, row].join("\n")), decree)).toHaveLength(40);
    expect(() => lyonTable([header, row, row].join("\n"))).toThrow(/occurs more than once/);
    expect(() => lyonTable([header, row.replace("5 46", "NaN 46")].join("\n"))).toThrow(/invalid polygon ring/);
});
