#!/usr/bin/env python3
"""Prepare an Overture-only footprint overlay without duplicating OSM-sourced buildings."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def source_entries(value: Any) -> list[dict]:
    if isinstance(value, dict):
        return [value]
    if isinstance(value, list):
        return [item for item in value if isinstance(item, dict)]
    return []


def is_osm_sourced(properties: dict) -> bool:
    for source in source_entries(properties.get("sources")):
        dataset = str(source.get("dataset") or "").strip().lower().strip(" ,")
        provider = str(source.get("provider") or "").strip().lower()
        if dataset in {"openstreetmap", "osm"} or provider in {"openstreetmap", "osm"}:
            return True
    return False


def prepare_overlay(document: dict) -> tuple[dict, dict]:
    if document.get("type") != "FeatureCollection" or not isinstance(document.get("features"), list):
        raise ValueError("Input must be a GeoJSON FeatureCollection")

    overlay = []
    excluded_osm = 0
    missing_source = 0
    excluded_unknown_source = 0
    for index, feature in enumerate(document["features"]):
        if feature.get("type") != "Feature":
            raise ValueError(f"Feature {index} is not a GeoJSON Feature")
        properties = feature.get("properties") or {}
        if not isinstance(properties, dict):
            raise ValueError(f"Feature {index} has invalid properties")
        sources = source_entries(properties.get("sources"))
        if not sources:
            missing_source += 1
            excluded_unknown_source += 1
            continue
        if is_osm_sourced(properties):
            excluded_osm += 1
            continue
        overlay.append(feature)

    stats = {
        "feature_count": len(overlay),
        "excluded_openstreetmap_sourced": excluded_osm,
        "excluded_without_source_metadata": excluded_unknown_source,
        "features_without_source_metadata": missing_source,
        "deduplication_method": "exclude features with an OpenStreetMap source; Overture conflation prioritizes OSM",
        "residual_overlap_note": "Non-OSM footprints may still require local visual QA against the basemap; no geometric claim of zero overlap is made.",
    }
    return {"type": "FeatureCollection", "features": overlay}, stats


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--manifest", required=True, type=Path)
    args = parser.parse_args()

    document = json.loads(args.input.read_text(encoding="utf-8"))
    overlay, stats = prepare_overlay(document)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(overlay, ensure_ascii=False) + "\n", encoding="utf-8")

    manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
    manifest["features"]["building_overlay_non_osm"] = stats
    args.manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(stats, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
