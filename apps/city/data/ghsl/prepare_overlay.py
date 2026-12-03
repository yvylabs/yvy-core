#!/usr/bin/env python3
"""Build a compact, transparent GHSL built-up surface image for Cerrillos."""
from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
from pathlib import Path

CONFIG_PATH = Path(__file__).with_name("config.json")
CONFIG = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
BBOX = CONFIG["bbox_wgs84"]  # technical study extent; not a legal boundary
PRODUCT = CONFIG["product"]
SOURCE_TILE = CONFIG["source_tile"]
SOURCE_URL = CONFIG["source_directory"] + SOURCE_TILE


def run(args: list[str], *, capture: bool = False) -> str:
    result = subprocess.run(args, check=True, text=True, capture_output=capture)
    return result.stdout if capture else ""


def raster_stats(path: Path) -> tuple[int, int, int]:
    process = subprocess.Popen(
        ["gdal_translate", "-q", "-of", "XYZ", str(path), "/vsistdout/"],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
    )
    assert process.stdout is not None
    valid = 0
    minimum = 255
    maximum = 0
    for line in process.stdout:
        fields = line.split()
        if len(fields) < 3:
            continue
        value = float(fields[-1])
        if value == 255:
            continue
        if not 0 <= value <= 100:
            process.kill()
            raise ValueError(f"GHSL value outside expected BUFRAC range: {value}")
        valid += 1
        minimum = min(minimum, int(value))
        maximum = max(maximum, int(value))
    stderr = process.stderr.read() if process.stderr else ""
    code = process.wait()
    if code:
        raise RuntimeError(f"Could not inspect clipped raster: {stderr}")
    if valid == 0 or maximum == 0:
        raise ValueError("Clipped extent has no valid built-up observations")
    return valid, minimum, maximum


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--manifest", required=True, type=Path)
    args = parser.parse_args()

    source_info = json.loads(run(["gdalinfo", "-json", str(args.input)], capture=True))
    wkt = source_info.get("coordinateSystem", {}).get("wkt", "")
    if "54009" not in wkt and "World_Mollweide" not in wkt:
        raise ValueError("Source tile is not the expected World Mollweide (ESRI:54009)")
    if not source_info.get("size") or source_info["size"][0] <= 0 or source_info["size"][1] <= 0:
        raise ValueError("Source tile has invalid raster dimensions")
    band = source_info.get("bands", [{}])[0]
    if band.get("type") != "Byte" or band.get("noDataValue") != 255:
        raise ValueError("Expected Byte BUFRAC band with NoData=255")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    work = args.output.parent / ".ghsl-build"
    work.mkdir(parents=True, exist_ok=True)
    clipped = work / "cerrillos-ghsl-clipped.tif"
    palette = work / "ghsl-palette.txt"
    colorized = work / "cerrillos-ghsl-colorized.vrt"

    west, south, east, north = BBOX
    run([
        "gdalwarp", "-overwrite", "-of", "GTiff",
        "-t_srs", "EPSG:4326", "-te", str(west), str(south), str(east), str(north),
        "-tr", "0.0001", "0.00009", "-r", "bilinear",
        "-srcnodata", "255", "-dstnodata", "255",
        "-co", "COMPRESS=DEFLATE", "-co", "TILED=YES",
        str(args.input), str(clipped),
    ])
    clipped_info = json.loads(run(["gdalinfo", "-json", str(clipped)], capture=True))
    width, height = clipped_info["size"]
    if width < 100 or height < 100:
        raise ValueError(f"Clipped raster unexpectedly small: {width}x{height}")
    valid_pixels, minimum, maximum = raster_stats(clipped)

    palette.write_text(
        "nv 0 0 0 0\n"
        "0 0 0 0 0\n"
        "1 65 105 88 45\n"
        "10 82 132 105 95\n"
        "25 126 160 119 145\n"
        "50 190 178 117 185\n"
        "75 224 204 151 215\n"
        "100 245 226 185 235\n",
        encoding="utf-8",
    )
    run([
        "gdaldem", "color-relief", str(clipped), str(palette), str(colorized),
        "-alpha", "-of", "VRT",
    ])
    run(["gdal_translate", "-of", "PNG", "-co", "ZLEVEL=9", str(colorized), str(args.output)])
    output_info = json.loads(run(["gdalinfo", "-json", str(args.output)], capture=True))
    if len(output_info.get("bands", [])) != 4:
        raise ValueError("Rendered GHSL image must contain RGBA bands")
    if args.output.stat().st_size > 25 * 1024 * 1024:
        raise ValueError("Rendered GHSL image exceeds the 25 MiB static-asset budget")

    digest = hashlib.sha256(args.output.read_bytes()).hexdigest()
    manifest = {
        "dataset": PRODUCT,
        "release": CONFIG["release"],
        "epoch": CONFIG["epoch"],
        "resolution_m": CONFIG["resolution_m"],
        "variable": CONFIG["variable"],
        "value_range": [0, 100],
        "nodata": CONFIG["nodata"],
        "source_crs": CONFIG["source_crs"],
        "display_crs": "EPSG:4326 image overlay",
        "source_tile": SOURCE_TILE,
        "source_url": SOURCE_URL,
        "license": "CC BY 4.0",
        "attribution": "European Commission, Joint Research Centre (JRC) · GHSL",
        "citation": "Pesaresi, M.; Politis, P. (2023), GHS-BUILT-S R2023A, JRC. DOI: 10.2905/9F06F36F-4B11-47EC-ABB0-4F8B7B1D72EA",
        "study_bbox_wgs84": BBOX,
        "study_bbox_note": "Technical rendering extent only; not an official municipal or ejido boundary.",
        "valid_pixels": valid_pixels,
        "observed_value_min": minimum,
        "observed_value_max": maximum,
        "output_dimensions": output_info["size"],
        "output_bytes": args.output.stat().st_size,
        "output_sha256": digest,
        "processing": "JRC tile clipped to technical study bbox, bilinear reprojection to EPSG:4326, transparent color relief",
    }
    args.manifest.parent.mkdir(parents=True, exist_ok=True)
    args.manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
