/// <reference types="node" />
/// <reference types="vite/client" />
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";

import recent from "../../../db/seed/lyon-2025-2026.csv?raw";
import { quartierAt } from "@plafond/domain";
import { lyonOutlines, lyonTable } from "../src/lyon.js";

test("the published 2026 geometry is not interchangeable with the current 2025 outlines", () =>
{
    const source = gunzipSync(readFileSync(new URL("../../../db/audit/lyon-2026-2027/official.csv.gz", import.meta.url))).toString("utf8");
    const before = lyonOutlines(lyonTable(recent));
    const after = lyonOutlines(lyonTable(source));

    // Synthetic point, not a verified dwelling address. The known boundary change must remain visible.
    const point = { lon: 4.8873, lat: 45.73025 };
    expect(before).toHaveLength(233);
    expect(after).toHaveLength(233);
    expect(quartierAt(point, before)).toEqual({ kind: "found", quartier: 693880402 });
    expect(quartierAt(point, after)).toEqual({ kind: "outside" });
});
