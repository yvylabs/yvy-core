#!/usr/bin/env python3
"""Attach Google Open Buildings 2.5D Temporal 2023 height estimates to footprints.

Small urban footprints can be narrower than one effective 4 m pixel. Sampling
uses all_touched=True and a one-pixel default minimum so intersecting evidence
is not discarded solely because the polygon contains no pixel center.

Input raster: the three-band GeoTIFF exported by
scripts/export-google-open-buildings-2023.js (bands: height, presence,
fractional_count). Input vectors: the validated non-OSM Overture GeoJSON.

Presence is an uncalibrated model-confidence score. The default threshold is
only a relative filter, never interpreted as a probability. Height is a
model estimate relative to terrain, not a surveyed building measurement.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio
from rasterio.mask import mask
from shapely.geometry import mapping


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--raster", required=True, type=Path)
    parser.add_argument("--buildings", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--presence-threshold", type=float, default=0.5)
    parser.add_argument("--minimum-valid-pixels", type=int, default=1)
    args = parser.parse_args()

    if not 0 <= args.presence_threshold <= 1:
        parser.error("--presence-threshold must be between 0 and 1")
    if args.minimum_valid_pixels < 1:
        parser.error("--minimum-valid-pixels must be >= 1")

    buildings = gpd.read_file(args.buildings)
    if buildings.crs is None:
        buildings = buildings.set_crs("EPSG:4326")
    output_features = []

    with rasterio.open(args.raster) as src:
        if src.count < 2:
            raise ValueError("Expected bands 1=height and 2=presence")
        projected = buildings.to_crs(src.crs)
        for feature, (_, row) in zip(buildings.iterfeatures(), projected.iterrows()):
            geometry = row.geometry
            props = dict(feature.get("properties") or {})
            if geometry is None or geometry.is_empty:
                output_features.append({**feature, "properties": props})
                continue
            try:
                pixels, _ = mask(
                    src, [mapping(geometry)], crop=True, all_touched=True,
                    filled=False,
                )
            except ValueError:
                output_features.append({**feature, "properties": props})
                continue

            height = np.ma.asarray(pixels[0]).compressed()
            presence = np.ma.asarray(pixels[1]).compressed()
            valid = (
                np.isfinite(height) & np.isfinite(presence)
                & (height > 0) & (presence >= args.presence_threshold)
            )
            selected_height = height[valid]
            selected_presence = presence[valid]

            if selected_height.size >= args.minimum_valid_pixels:
                props["google_height_m_2023"] = round(float(np.median(selected_height)), 2)
                props["google_presence_p50_2023"] = round(float(np.median(selected_presence)), 4)
                props["google_height_valid_pixels_2023"] = int(selected_height.size)
                props["google_height_evidence"] = "estimated_raster_median"
            else:
                props["google_height_m_2023"] = None
                props["google_presence_p50_2023"] = None
                props["google_height_valid_pixels_2023"] = int(selected_height.size)
                props["google_height_evidence"] = "no_sufficient_raster_support"

            output_features.append({**feature, "properties": props})

    args.output.parent.mkdir(parents=True, exist_ok=True)
    payload = {"type": "FeatureCollection", "features": output_features}
    args.output.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    supported = sum(
        1 for item in output_features
        if item["properties"].get("google_height_m_2023") is not None
    )
    print(f"Features: {len(output_features)}; with Google 2023 height support: {supported}")


if __name__ == "__main__":
    main()
