/// <reference types="vite/client" />
import { feeCapsOf } from "@plafond/import";

import type { HomeSources } from "../components/HomeChoice";
import { packRegion } from "../lib/region";
import { homeMaps } from "./fixtures";
import { lyonCommunes, metropole, regionCommunes, seededLists } from "./zone-seeds";

import fees from "../../../db/seed/agency-fees.json?raw";

// What the first screen is built with, from the seeds: the two small plans of the fixtures, every commune whose zones
// Plafond knows, the codes whose rent a decree caps, the lists and the agency fee caps.
export const homeSources: HomeSources = {
    maps: homeMaps,
    communes: packRegion([...regionCommunes, ...lyonCommunes], metropole),
    capped: ["75056", "93048", "69123", "69266"],
    lists: seededLists,
    fees: feeCapsOf(JSON.parse(fees)),
};
