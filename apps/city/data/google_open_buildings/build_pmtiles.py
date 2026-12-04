#!/usr/bin/env python3
"""Validate enriched Google Open Buildings GeoJSON and package it as PMTiles.

Run after export-google-open-buildings-2023.js and sample_heights.py.
Requires tippecanoe on PATH. Heights remain nullable: no fallback is fabricated.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
from pathlib import Path

MAX_BYTES = 25 * 1024 * 1024
ATTRIBUTES = (
    "confidence",
    "area_in_meters",
    "full_plus_code",
    "google_footprint_confidence",
    "google_height_m_2023",
    "google_presence_p50_2023",
    "google_height_valid_pixels_2023",
    "google_height_evidence",
    "google_height_source",
    "google_height_epoch",
)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path, help="Enriched GeoJSON from sample_heights.py")
    parser.add_argument("--output", required=True, type=Path, help="Output .pmtiles file")
    parser.add_argument("--manifest", required=True, type=Path, help="Output provenance JSON")
    args = parser.parse_args()

    if not shutil.which("tippecanoe"):
        parser.error("tippecanoe is required and must be available on PATH")

    source = json.loads(args.input.read_text(encoding="utf-8"))
    if source.get("type") != "FeatureCollection" or not isinstance(source.get("features"), list):
        raise ValueError("Input must be a GeoJSON FeatureCollection")

    features = []
    with_height = 0
    without_height = 0
    for index, feature in enumerate(source["features"]):
        geometry = feature.get("geometry")
        props = dict(feature.get("properties") or {})
        if not geometry or geometry.get("type") not in {"Polygon", "MultiPolygon"}:
            continue
        if props.get("confidence") is None:
            raise ValueError(f"Feature {index} is missing original Google V3 confidence")
        height = props.get("google_height_m_2023")
        if height is None:
            without_height += 1
            props["google_height_evidence"] = props.get(
                "google_height_evidence", "no_sufficient_raster_support"
            )
        else:
            height = float(height)
            if not 0 < height <= 300:
                raise ValueError(f"Feature {index} has implausible height value: {height}")
            props["google_height_m_2023"] = round(height, 2)
            with_height += 1
        props["building_footprint_source"] = "GOOGLE/Research/open-buildings/v3/polygons"
        props["google_height_source"] = "GOOGLE/Research/open-buildings-temporal/v1"
        props["google_height_epoch"] = 2023
        features.append({
            "type": "Feature",
            "geometry": geometry,
            "properties": {key: props[key] for key in ATTRIBUTES if key in props},
        })

    if not features:
        raise ValueError("No valid Google building footprints remain after validation")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    clean_geojson = args.output.with_suffix(".validated.geojson")
    clean_geojson.write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":")),
        encoding="utf-8",
    )

    command = [
        "tippecanoe",
        "--force",
        "--output", str(args.output),
        "--layer", "building",
        "--name", "Cerrillos Google Open Buildings",
        "--description", "Google V3 footprints with optional Google Temporal 2023 height estimates",
        "--minimum-zoom", "12",
        "--maximum-zoom", "17",
        "--drop-densest-as-needed",
        "--extend-zooms-if-still-dropping",
        "--no-tile-compression",
    ]
    for field in ATTRIBUTES:
        command.extend(["--include", field])
    command.append(str(clean_geojson))
    subprocess.run(command, check=True)

    size = args.output.stat().st_size
    if size <= 0 or size > MAX_BYTES:
        raise ValueError(f"PMTiles output must be 1 byte–25 MiB; got {size}")
    with args.output.open("rb") as handle:
        if handle.read(7) != b"PMTiles":
            raise ValueError("Tippecanoe output does not have a PMTiles signature")

    digest = hashlib.sha256(args.output.read_bytes()).hexdigest()
    manifest = {
        "dataset_footprints": "GOOGLE/Research/open-buildings/v3/polygons",
        "dataset_heights": "GOOGLE/Research/open-buildings-temporal/v1",
        "height_epoch": 2023,
        "footprint_count": len(features),
        "footprints_with_height_estimate": with_height,
        "footprints_without_height_estimate": without_height,
        "height_method": "Median of intersecting raster pixels with building_presence >= 0.5; all_touched sampling",
        "height_semantics": "Estimated model output relative to terrain; not a field survey or cadastral measurement",
        "missing_height_policy": "Keep height null; do not fabricate extrusion height",
        "output_file": args.output.name,
        "output_bytes": size,
        "output_sha256": digest,
        "license": "Google Open Buildings dataset terms apply; verify redistribution rights before publication",
    }
    args.manifest.parent.mkdir(parents=True, exist_ok=True)
    args.manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
