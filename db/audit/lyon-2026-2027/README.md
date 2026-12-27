# Lyon and Villeurbanne 2026-2027 source parity

The Métropole de Lyon published the [2026-2027 dataset](https://www.data.gouv.fr/datasets/encadrement-des-loyers-de-la-metropole-de-lyon-2026-2027) under Licence Ouverte 2.0. The CSV obtained on 25 December 2026 is preserved byte for byte in official.csv.gz; source.json identifies the publisher, resource and SHA-256 of the uncompressed CSV.

The comparison uses the current repository seeds, not copies of the old annexes:

    python3 db/audit/lyon-2026-2027/compare.py

No network or third-party Python packages are needed. The check fails on missing, extra or duplicate keys, inconsistent repeated values, changed sector assignments, changed rates or a damaged source snapshot. It compares all 233 IRIS, 9,320 observations, 600 distinct rents exactly and 100 furnished supplements within 1e-12 EUR/m². Fourteen values differ only by 2e-16 EUR/m² in their decimal representation.

The official CSV is a test fixture, not a second production seed. The decree annexes remain the calculation source; the existing date ranges and address geometry are unchanged. The rates audit does not check the polygons, geocoding, municipal simulator or legal validity of a lease.

## Boundary comparison

    python3 db/audit/lyon-2026-2027/geometry.py

Compare the existing 2025-2026 seed polygons (the outlines the application currently uses) to the pinned 2026-2027 CSV. Treat the edges as undirected, independent of ring direction and starting vertex, with endpoints rounded to eight decimal places. This is a coordinate comparison, not a topology or address validation.

231 of 233 IRIS have the same edge multiset at that precision. Two in Lyon 8e Arrondissement differ: 693880402 (zone 5) and 693880403 (zone 4). The former has 12 old-only and 8 new-only edges; the latter has 3 old-only and 3 new-only edges. The synthetic coordinate 4.8873, 45.73025 is classified in 693880402 using the old outlines and outside using the new ones, by the application's own point classifier. It is not a verified dwelling address.

CI records the known differences and fails if the comparison changes unexpectedly. Do not silently substitute the latest boundaries for earlier leases: the date-aware geometry and the Métropole's simulator still need verification. No rates, date ranges or existing geometry are changed by this audit.
