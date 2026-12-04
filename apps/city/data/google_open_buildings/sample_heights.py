#!/usr/bin/env python3
"""Attach Google Temporal 2023 height estimates to Google Open Buildings V3 footprints.

Input vectors must be the GeoJSON export of
GOOGLE/Research/open-buildings/v3/polygons. V3 supplies footprint geometry,
area and confidence; it does not supply height. The raster supplies estimated
height relative to terrain, presence and fractional count.

Small footprints may be narrower than one effective ~4 m pixel. Sampling uses
all_touched=True and defaults to one intersecting valid pixel. Presence is an
uncalibrated model score, not a probability. No height is fabricated when
raster support is insufficient.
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


FOOTPRINT_SOURCE = "GOOGLE/Research/open-buildings/v3/polygons"
HEIGHT_SOURCE = "GOOGLE/Research/open-buildings-temporal/v1"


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
    if "confidence" not in buildings.columns:
        raise ValueError("Input must be Google Open Buildings V3 GeoJSON with a confidence field")

    output_features = []
    with rasterio.open(args.raster) as src:
        if src.count < 2:
            raise ValueError("Expected bands 1=height and 2=presence")
        projected = buildings.to_crs(src.crs)
        for feature, (_, row) in zip(buildings.iterfeatures(), projected.iterrows()):
            geometry = row.geometry
            props = dict(feature.get("properties") or {})
            props["building_footprint_source"] = FOOTPRINT_SOURCE
            props["google_footprint_confidence"] = props.get("confidence")
            props["google_height_source"] = HEIGHT_SOURCE
            props["google_height_epoch"] = 2023

            if geometry is None or geometry.is_empty:
                props.update({
                    "google_height_m_2023": None,
                    "google_presence_p50_2023": None,
                    "google_height_valid_pixels_2023": 0,
                    "google_height_evidence": "invalid_footprint_geometry",
                })
                output_features.append({**feature, "properties": props})
                continue
            try:
                pixels, _ = mask(
                    src, [mapping(geometry)], crop=True, all_touched=True,
                    filled=False,
                )
            except ValueError:
                pixels = None

            if pixels is None:
                selected_height = np.array([])
                selected_presence = np.array([])
            else:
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
    args.output.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    supported = sum(
        1 for item in output_features
        if item["properties"].get("google_height_m_2023") is not None
    )
    print(
        f"Google V3 footprints: {len(output_features)}; "
        f"with Google 2023 height support: {supported}"
    )


if __name__ == "__main__":
    main()
