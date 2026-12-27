"""Detect changes between the current Lyon outlines and the pinned new export."""
import csv
import gzip
import hashlib
import io
import json
import re
from collections import Counter
from decimal import Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
EXPECTED = {
    "693880402": (12, 8),
    "693880403": (3, 3),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def edges(wkt):
    match = re.fullmatch(r"POLYGON\s*\(\((.*)\)\)", wkt.strip())
    require(match is not None, "Expected a WKT polygon")
    result = Counter()
    for ring in re.split(r"\)\s*,\s*\(", match.group(1)):
        points = []
        for pair in ring.split(","):
            xy = tuple(Decimal(value) for value in pair.split())
            require(len(xy) == 2 and all(value.is_finite() for value in xy),
                    "Expected a finite two-dimensional coordinate")
            require(-180 <= xy[0] <= 180 and -90 <= xy[1] <= 90, "Invalid geographic coordinate")
            points.append(tuple(round(value, 8) for value in xy))
        require(len(points) >= 4 and points[0] == points[-1], "Open or short polygon ring")
        for a, b in zip(points, points[1:]):
            result[tuple(sorted((a, b)))] += 1
    return result


def outlines(stream):
    result = {}
    for row in csv.DictReader(stream):
        iris = row["codeiris"]
        require(iris not in result, f"Duplicate IRIS {iris}")
        result[iris] = edges(row["the_geom"])
    return result


def compare():
    source = json.loads((HERE / "source.json").read_text(encoding="utf-8"))
    official = gzip.decompress((HERE / "official.csv.gz").read_bytes())
    require(hashlib.sha256(official).hexdigest() == source["csv_sha256"],
            "Official CSV checksum mismatch")
    with (HERE.parents[1] / "seed" / "lyon-2025-2026.csv").open(
        encoding="utf-8-sig", newline=""
    ) as stream:
        current = outlines(stream)
    published = outlines(io.StringIO(official.decode("utf-8-sig"), newline=""))
    require(len(current) == len(published) == 233, "Expected 233 IRIS")
    require(current.keys() == published.keys(), "IRIS coverage mismatch")
    changed = {}
    for iris in sorted(current):
        before, after = current[iris], published[iris]
        if before != after:
            changed[iris] = (sum((before - after).values()), sum((after - before).values()))
    print(json.dumps({"unchanged": len(current) - len(changed), "changed": changed}, indent=2))
    require(changed == EXPECTED, "Geometry differences changed; review the outlines")
    print("PASS: known differences reproduced; geometry is not identical")


if __name__ == "__main__":
    compare()
