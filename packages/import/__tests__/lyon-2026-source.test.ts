/// <reference types="node" />
/// <reference types="vite/client" />
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";

import annex from "../../../db/seed/lyon-annex-2026.csv?raw";
import sectors from "../../../db/seed/lyon-sectors-2026.csv?raw";
import { lyonAnnexRates, lyonSectors } from "../src/annex.js";
import { lyonRates, lyonTable } from "../src/lyon.js";

const decree = { title: "Arrêté préfectoral n° DDT 69-2026-10-23-00004", url: "https://example.org/decree", from: "2026-11-01", until: "2027-11-01", contest: null };

test("the 2026 annex importer produces the same cents per square metre as the published CSV for every IRIS and category", () =>
{
    const source = gunzipSync(readFileSync(new URL("../../../db/audit/lyon-2026-2027/official.csv.gz", import.meta.url))).toString("utf8");
    const published = lyonTable(source);
    const zones = lyonSectors(sectors);
    const expected = lyonRates(published, decree);
    const actual = lyonAnnexRates(annex, zones, decree);
    const keyOf = (rate: (typeof actual)[number]) => JSON.stringify(rate.flat);
    const indexed = new Map(expected.map((rate) => [keyOf(rate), rate]));

    expect(zones.size).toBe(233);
    expect(zones).toEqual(published.zones);
    expect(actual).toHaveLength(9320);
    expect(indexed.size).toBe(9320);
    expect(new Set(actual.map(keyOf)).size).toBe(9320);
    for (const rate of actual)
    {
        expect(rate).toEqual(indexed.get(keyOf(rate)));
    }
});
