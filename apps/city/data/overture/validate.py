#!/usr/bin/env python3
"""Validate a regional Overture Buildings extract and write a provenance manifest."""

from __future__ import annotations

import argparse
import collections
import datetime as dt
import json
from pathlib import Path


def inspect(path: Path, feature_type: str, *, allow_empty: bool = False) -> dict:
    with path.open(encoding="utf-8") as stream:
        document = json.load(stream)

    if document.get("type") != "FeatureCollection":
        raise ValueError(f"{path}: expected a GeoJSON FeatureCollection")

    features = document.get("features")
    if not isinstance(features, list):
        raise ValueError(f"{path}: missing GeoJSON features array")
    if not features and not allow_empty:
        raise ValueError(f"{path}: no features returned for required type {feature_type}")

    identifiers: set[str] = set()
    duplicates = 0
    geometry_types: collections.Counter[str] = collections.Counter()
    with_height = 0
    with_floors = 0
    with_sources = 0
    with_parent = 0

    for index, feature in enumerate(features):
        if feature.get("type") != "Feature":
            raise ValueError(f"{path}: feature {index} is not a GeoJSON Feature")
        geometry = feature.get("geometry") or {}
        geometry_type = geometry.get("type")
        if geometry_type not in {"Polygon", "MultiPolygon"}:
            raise ValueError(f"{path}: unsupported geometry at feature {index}: {geometry_type}")
        geometry_types[geometry_type] += 1

        properties = feature.get("properties") or {}
        identifier = feature.get("id") or properties.get("id")
        if identifier is not None:
            identifier = str(identifier)
            if identifier in identifiers:
                duplicates += 1
            identifiers.add(identifier)

        height = properties.get("height")
        floors = properties.get("num_floors")
        with_height += isinstance(height, (int, float)) and height > 0
        with_floors += isinstance(floors, (int, float)) and floors > 0
        with_sources += bool(properties.get("sources"))
        with_parent += bool(properties.get("building_id"))

    if duplicates:
        raise ValueError(f"{path}: {duplicates} duplicate feature identifiers")

    if feature_type == "building_part" and with_parent != len(features):
        raise ValueError(
            f"{path}: {len(features) - with_parent} building parts have no parent building_id"
        )

    return {
        "file": path.name,
        "feature_count": len(features),
        "unique_ids": len(identifiers),
        "geometry_types": dict(geometry_types),
        "features_with_height_m": with_height,
        "features_with_num_floors": with_floors,
        "features_with_sources": with_sources,
        "features_with_parent_building": with_parent if feature_type == "building_part" else None,
        "empty_is_valid": bool(allow_empty and not features),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--buildings", required=True, type=Path)
    parser.add_argument("--parts", required=True, type=Path)
    parser.add_argument("--release-file", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()

    release = args.release_file.read_text(encoding="utf-8").strip()
    if not release:
        raise ValueError("Overture release could not be resolved")

    buildings = inspect(args.buildings, "building")
    parts = inspect(args.parts, "building_part", allow_empty=True)

    limitations = [
        "Global South footprint precision can be lower for ML-derived sources.",
        "Missing height and floor attributes are not measured heights.",
        "This is a regional extract for validation; it is not yet a production deployment.",
    ]
    if parts["feature_count"] == 0:
        limitations.append(
            "No building_part features were returned for this area and release; "
            "only parent building footprints can be represented."
        )

    manifest = {
        "dataset": "Overture Maps Buildings",
        "release": release,
        "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "area_of_interest_bbox_wgs84": [-65.54, -24.95, -65.43, -24.86],
        "license": "ODbL-1.0",
        "attribution": "© Overture Maps Foundation; includes OpenStreetMap contributors",
        "source_documentation": "https://docs.overturemaps.org/guides/buildings/",
        "features": {
            "building": buildings,
            "building_part": parts,
        },
        "limitations": limitations,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
