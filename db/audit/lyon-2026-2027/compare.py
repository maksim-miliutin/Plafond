"""Check the live repository seeds against the pinned official export."""
import argparse
import csv
import gzip
import hashlib
import io
import json
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
RENT_FIELDS = {
    "loyer_reference_minore": "minoré",
    "loyer_reference": "référence",
    "loyer_reference_majore": "majoré",
}
TOLERANCE = Decimal("1e-12")


def check(condition, message):
    if not condition:
        raise ValueError(message)


def read_csv(path, separator=";"):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream, delimiter=separator))


def decimal(value):
    result = Decimal(str(value).replace(",", "."))
    check(result.is_finite(), f"Non-finite value: {value}")
    return result


def unique_pairs(items):
    result = {}
    for key, value in items:
        check(key not in result, f"Duplicate key: {key}")
        result[key] = value
    return result


def compare(seed_dir):
    source = json.loads((HERE / "source.json").read_text(encoding="utf-8"))
    raw_csv = gzip.decompress((HERE / "official.csv.gz").read_bytes())
    check(hashlib.sha256(raw_csv).hexdigest() == source["csv_sha256"],
          "Official CSV checksum mismatch")
    official = list(csv.DictReader(io.StringIO(raw_csv.decode("utf-8-sig"), newline="")))
    sectors = unique_pairs(
        (row["IRIS"], (row["Commune"], row["Secteur"]))
        for row in read_csv(seed_dir / "lyon-sectors-2026.csv")
    )
    published_sectors = unique_pairs(
        (row["codeiris"], (row["commune"], row["zonage"])) for row in official
    )
    check(len(sectors) == len(published_sectors) == 233, "Expected 233 IRIS")
    check(sectors.keys() == published_sectors.keys(), "IRIS coverage mismatch")
    for iris, assignment in sectors.items():
        check(assignment == published_sectors[iris], f"IRIS {iris}: commune/sector mismatch")

    expected = {}
    for row in read_csv(seed_dir / "lyon-annex-2026.csv"):
        for letting, prefix in (("non meuble", "Vide "), ("meuble", "Meublé ")):
            key = (row["Secteur"], row["Pièces"], row["Époque"], letting)
            check(key not in expected, f"Duplicate annex category: {key}")
            rates = {field: decimal(row[prefix + label]) for field, label in RENT_FIELDS.items()}
            if letting == "meuble":
                rates["majoration_unitaire"] = decimal(row["Majoration meublé"])
            expected[key] = rates

    actual = defaultdict(list)
    for row in official:
        observations = json.loads(row["valeurs"], parse_float=Decimal, parse_int=Decimal)
        count = 0
        for rooms, eras in observations.items():
            for era, lettings in eras.items():
                for letting, rates in lettings.items():
                    key = (row["zonage"], rooms, era, letting)
                    actual[key].append((row["codeiris"], rates))
                    count += 1
        check(count == 40, f"IRIS {row['codeiris']}: expected 40 categories")
    check(len(expected) == len(actual) == 200, "Expected 200 distinct categories")
    check(expected.keys() == actual.keys(), "Rate category coverage mismatch")
    check(sum(map(len, actual.values())) == 9320, "Expected 9,320 IRIS observations")

    rate_count = supplement_count = serialization_count = 0
    for key, expected_rates in expected.items():
        observations = actual[key]
        first = observations[0][1]
        for iris, rates in observations:
            check(rates == first, f"IRIS {iris}: inconsistent published rates for {key}")
            check(rates.keys() == expected_rates.keys(), f"IRIS {iris}: unexpected fields for {key}")
        for field, value in expected_rates.items():
            difference = abs(value - decimal(first[field]))
            if field == "majoration_unitaire":
                check(difference <= TOLERANCE, f"{key}: {field}: {value} != {first[field]}")
                supplement_count += 1
                serialization_count += difference != 0
            else:
                check(difference == 0, f"{key}: {field}: {value} != {first[field]}")
                rate_count += 1
    check((rate_count, supplement_count) == (600, 100), "Unexpected comparison counts")
    print(f"PASS: 233 IRIS assignments, {rate_count} exact rates, {supplement_count} supplements "
          f"within {TOLERANCE}; {serialization_count} serialization differences; 9,320 observations")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed-dir", type=Path, default=HERE.parents[1] / "seed")
    compare(parser.parse_args().seed_dir)
