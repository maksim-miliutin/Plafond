# Lyon and Villeurbanne 2026-2027 source parity

The Métropole de Lyon published the [2026-2027 dataset](https://www.data.gouv.fr/datasets/encadrement-des-loyers-de-la-metropole-de-lyon-2026-2027) under Licence Ouverte 2.0. The CSV obtained on 25 December 2026 is preserved byte for byte in official.csv.gz; source.json identifies the publisher, resource and SHA-256 of the uncompressed CSV.

The comparison uses the current repository seeds, not copies of the old annexes:

    python3 db/audit/lyon-2026-2027/compare.py

No network or third-party Python packages are needed. The check fails on missing, extra or duplicate keys, inconsistent repeated values, changed sector assignments, changed rates or a damaged source snapshot. It compares all 233 IRIS, 9,320 observations, 600 distinct rents exactly and 100 furnished supplements within 1e-12 EUR/m². Fourteen values differ only by 2e-16 EUR/m² in their decimal representation.

The official CSV is a test fixture, not a second production seed. The decree annexes remain the calculation source; the existing date ranges and address geometry are unchanged. The audit is not a check of the polygons, geocoding, municipal simulator or legal validity of a lease.
