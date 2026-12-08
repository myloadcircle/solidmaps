#!/usr/bin/env python3
"""
SolidMaps 3D Terrain — DEFRA 1m DTM to Terrarium RGB Tile / Archive Encoder

Encodes elevation in metres into Mapzen/Terrarium RGB PNGs:
    height_m = (R * 256 + G + B / 256) - 32768
    encoded  = clamp(height_m + 32768, 0, 65535.99609375)
    R = floor(encoded / 256)
    G = floor(encoded) % 256
    B = floor((encoded - floor(encoded)) * 256)

Tiles are read by MapLibre as a `raster-dem` source with `encoding: 'terrarium'`.

Outputs:
  * z/x/y.png Terrarium tiles under <out-dir>/terrain (ready for R2 / object storage)
  * optionally a single-file archive: a spec-compliant MBTiles SQLite file, which is
    then converted to a real PMTiles v3 archive with the `pmtiles` CLI.

NOTE ON ARCHIVE FORMAT: PMTiles v3 is a bespoke single-file format (127-byte header +
Hilbert-ordered directory + tile data), NOT a SQLite database. The SQLite "tiles"
container is MBTiles. This script writes MBTiles and shells out to `pmtiles convert`
so `map.addProtocol('pmtiles', ...)` actually works.

Requires: GDAL CLI (gdalbuildvrt, gdalwarp), rasterio, numpy, pyproj.
For --archive-out: the `pmtiles` CLI on PATH (or pass --pmtiles-bin).
"""

import argparse
import math
import shutil
import sqlite3
import subprocess
import sys
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject

BNG_CRS = "EPSG:27700"
MERCATOR_CRS = "EPSG:3857"
WGS84_CRS = "EPSG:4326"
HALF_WORLD_M = 20037508.342789244


def lnglat_to_tile(lng: float, lat: float, z: int) -> tuple[int, int]:
    lat_clamped = max(-85.05112878, min(85.05112878, lat))
    lat_rad = math.radians(lat_clamped)
    n = 2 ** z
    x = int((lng + 180.0) / 360.0 * n)
    y = int((1.0 - math.asinh(math.tan(lat_rad)) / math.pi) / 2.0 * n)
    return max(0, min(n - 1, x)), max(0, min(n - 1, y))


def tile_bounds_3857(z: int, x: int, y: int) -> tuple[float, float, float, float]:
    n = 2 ** z
    tile_span = (2.0 * HALF_WORLD_M) / n
    minx = -HALF_WORLD_M + x * tile_span
    maxx = minx + tile_span
    maxy = HALF_WORLD_M - y * tile_span
    miny = maxy - tile_span
    return minx, miny, maxx, maxy


def encode_terrarium_rgb(elev_m: np.ndarray, nodata_mask: np.ndarray) -> np.ndarray:
    """Convert a float elevation array (metres) into uint8 [3, H, W] Terrarium channels."""
    safe_elev = np.where(nodata_mask | ~np.isfinite(elev_m), 0.0, elev_m)
    shifted = np.clip(safe_elev + 32768.0, 0.0, 65535.99609375)

    whole = np.floor(shifted)
    r = np.floor(shifted / 256.0).astype(np.uint8)
    g = (whole % 256.0).astype(np.uint8)
    b = np.floor((shifted - whole) * 256.0).astype(np.uint8)

    return np.stack([r, g, b], axis=0)


def build_mercator_dtm_vrt(dtm_dir: Path, work_dir: Path) -> Path:
    """Mosaic DEFRA 1m DTM tiles in EPSG:27700 and warp to an EPSG:3857 VRT."""
    bng_vrt = work_dir / "uk_dtm_27700.vrt"
    merc_vrt = work_dir / "uk_dtm_3857.vrt"

    dtm_files = sorted(str(p) for p in dtm_dir.rglob("*.tif"))
    if not dtm_files:
        raise FileNotFoundError(f"No .tif DTM files found under {dtm_dir}")

    subprocess.run(["gdalbuildvrt", "-overwrite", str(bng_vrt), *dtm_files], check=True)
    subprocess.run(
        [
            "gdalwarp",
            "-overwrite",
            "-of", "VRT",
            "-s_srs", BNG_CRS,
            "-t_srs", MERCATOR_CRS,
            "-r", "bilinear",
            "-multi",
            "-wo", "NUM_THREADS=ALL_CPUS",
            str(bng_vrt),
            str(merc_vrt),
        ],
        check=True,
    )
    return merc_vrt


def render_terrarium_tiles(
    merc_vrt: Path,
    bbox_wgs84: tuple[float, float, float, float],
    min_zoom: int,
    max_zoom: int,
    tile_size: int,
    out_dir: Path,
) -> list[tuple[int, int, int, bytes]]:
    """Render Terrarium RGB PNG tiles across zoom levels; return (z, x, y, png_bytes)."""
    min_lng, min_lat, max_lng, max_lat = bbox_wgs84
    to_3857 = Transformer.from_crs(WGS84_CRS, MERCATOR_CRS, always_xy=True)
    vx0, vy0 = to_3857.transform(min_lng, min_lat)
    vx1, vy1 = to_3857.transform(max_lng, max_lat)
    src_min_x, src_max_x = min(vx0, vx1), max(vx0, vx1)
    src_min_y, src_max_y = min(vy0, vy1), max(vy0, vy1)

    png_records: list[tuple[int, int, int, bytes]] = []

    with rasterio.open(merc_vrt) as src:
        src_nodata = src.nodata if src.nodata is not None else -9999.0

        for z in range(min_zoom, max_zoom + 1):
            x_min, y_max = lnglat_to_tile(min_lng, min_lat, z)
            x_max, y_min = lnglat_to_tile(max_lng, max_lat, z)

            for x in range(x_min, x_max + 1):
                for y in range(y_min, y_max + 1):
                    tmin_x, tmin_y, tmax_x, tmax_y = tile_bounds_3857(z, x, y)

                    # Skip tiles entirely outside the requested bounding box.
                    if tmax_x < src_min_x or tmin_x > src_max_x or tmax_y < src_min_y or tmin_y > src_max_y:
                        continue

                    dst_transform = from_bounds(tmin_x, tmin_y, tmax_x, tmax_y, tile_size, tile_size)
                    dst_elev = np.full((tile_size, tile_size), np.nan, dtype=np.float32)

                    reproject(
                        source=rasterio.band(src, 1),
                        destination=dst_elev,
                        src_transform=src.transform,
                        src_crs=src.crs,
                        src_nodata=src_nodata,
                        dst_transform=dst_transform,
                        dst_crs=MERCATOR_CRS,
                        dst_nodata=np.nan,
                        resampling=Resampling.bilinear,
                    )

                    nodata_mask = np.isnan(dst_elev) | (dst_elev <= -500.0) | (dst_elev >= 9000.0)
                    if np.all(nodata_mask):
                        continue

                    rgb = encode_terrarium_rgb(dst_elev, nodata_mask)
                    tile_path = out_dir / "terrain" / str(z) / str(x) / f"{y}.png"
                    tile_path.parent.mkdir(parents=True, exist_ok=True)

                    with rasterio.open(
                        tile_path,
                        "w",
                        driver="PNG",
                        height=tile_size,
                        width=tile_size,
                        count=3,
                        dtype=np.uint8,
                    ) as dst_png:
                        dst_png.write(rgb)

                    png_records.append((z, x, y, tile_path.read_bytes()))

    return png_records


def write_mbtiles(
    png_records: list[tuple[int, int, int, bytes]],
    bbox_wgs84: tuple[float, float, float, float],
    min_zoom: int,
    max_zoom: int,
    tile_size: int,
    out_mbtiles: Path,
) -> None:
    """Write an MBTiles (SQLite) container with TMS-flipped Y rows (spec-compliant)."""
    if out_mbtiles.exists():
        out_mbtiles.unlink()
    out_mbtiles.parent.mkdir(parents=True, exist_ok=True)

    min_lng, min_lat, max_lng, max_lat = bbox_wgs84
    center_lng = (min_lng + max_lng) / 2.0
    center_lat = (min_lat + max_lat) / 2.0

    conn = sqlite3.connect(str(out_mbtiles))
    cur = conn.cursor()
    cur.execute("CREATE TABLE metadata (name TEXT, value TEXT);")
    cur.execute(
        "CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB);"
    )
    cur.execute("CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row);")

    cur.executemany(
        "INSERT INTO metadata (name, value) VALUES (?, ?)",
        [
            ("name", "SolidMaps UK DTM Terrarium"),
            ("description", "DEFRA 1m DTM encoded as Terrarium RGB for MapLibre raster-dem"),
            ("format", "png"),
            ("type", "overlay"),
            ("version", "1"),
            ("encoding", "terrarium"),
            ("minzoom", str(min_zoom)),
            ("maxzoom", str(max_zoom)),
            ("bounds", f"{min_lng},{min_lat},{max_lng},{max_lat}"),
            ("center", f"{center_lng},{center_lat},{min_zoom}"),
        ],
    )

    # XYZ y is flipped to TMS y inside MBTiles/PMTiles tile containers.
    rows = [
        (z, x, (2 ** z) - 1 - y, sqlite3.Binary(data))
        for z, x, y, data in png_records
    ]
    cur.executemany(
        "INSERT INTO tiles (zoom_level, tile_column, tile_row, tile_data) VALUES (?, ?, ?, ?)",
        rows,
    )
    conn.commit()
    conn.close()
    _ = tile_size  # tile dimensions live in the PNGs; MBTiles records no per-tile size


def convert_mbtiles_to_pmtiles(mbtiles: Path, out_pmtiles: Path, pmtiles_bin: str) -> None:
    """Convert MBTiles to a real PMTiles v3 archive via the pmtiles CLI."""
    if shutil.which(pmtiles_bin) is None:
        raise RuntimeError(
            f"'{pmtiles_bin}' CLI not found on PATH. Install it (go install github.com/"
            "protomaps/go-pmtiles@latest) or pass --pmtiles-bin, then re-run."
        )
    if out_pmtiles.exists():
        out_pmtiles.unlink()
    subprocess.run([pmtiles_bin, "convert", str(mbtiles), str(out_pmtiles)], check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Encode DEFRA DTM into Terrarium RGB tiles / archives")
    parser.add_argument("--dtm-dir", type=Path, required=True, help="Directory of DEFRA DTM GeoTIFFs")
    parser.add_argument("--bbox", type=float, nargs=4, default=[-0.52, 51.28, 0.34, 51.70], help="minx miny maxx maxy (WGS84)")
    parser.add_argument("--min-zoom", type=int, default=8, help="Minimum zoom level")
    parser.add_argument("--max-zoom", type=int, default=14, help="Maximum zoom level")
    parser.add_argument("--tile-size", type=int, default=256, choices=[256, 512], help="Tile pixel dimension")
    parser.add_argument("--out-dir", type=Path, default=Path("./dist_terrain"), help="Output directory for z/x/y.png tiles")
    parser.add_argument("--archive-out", type=Path, default=None, help="Optional output .pmtiles (or .mbtiles) archive path")
    parser.add_argument("--pmtiles-bin", default="pmtiles", help="pmtiles CLI executable (default: pmtiles)")
    args = parser.parse_args()

    work_dir = args.out_dir / "_work"
    work_dir.mkdir(parents=True, exist_ok=True)

    print("[1/3] Mosaicking & warping DEFRA DTM to EPSG:3857...")
    merc_vrt = build_mercator_dtm_vrt(args.dtm_dir, work_dir)

    print(f"[2/3] Encoding Terrarium RGB tiles (z{args.min_zoom}..z{args.max_zoom})...")
    records = render_terrarium_tiles(
        merc_vrt=merc_vrt,
        bbox_wgs84=tuple(args.bbox),
        min_zoom=args.min_zoom,
        max_zoom=args.max_zoom,
        tile_size=args.tile_size,
        out_dir=args.out_dir,
    )
    print(f"Rendered {len(records)} Terrarium tiles into {args.out_dir / 'terrain'}.")

    if args.archive_out:
        suffix = args.archive_out.suffix.lower()
        if suffix == ".mbtiles":
            print(f"[3/3] Writing MBTiles container to {args.archive_out}...")
            write_mbtiles(records, tuple(args.bbox), args.min_zoom, args.max_zoom, args.tile_size, args.archive_out)
        else:
            mbtiles = args.archive_out.with_suffix(".mbtiles")
            print(f"[3/3] Writing MBTiles container to {mbtiles}...")
            write_mbtiles(records, tuple(args.bbox), args.min_zoom, args.max_zoom, args.tile_size, mbtiles)
            print(f"      Converting to PMTiles v3 -> {args.archive_out}...")
            convert_mbtiles_to_pmtiles(mbtiles, args.archive_out, args.pmtiles_bin)
    else:
        print("[3/3] Skipping archive bundle (--archive-out not specified).")

    print("Done.")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as exc:
        print(f"External tool failed (exit {exc.returncode}): {' '.join(map(str, exc.cmd))}", file=sys.stderr)
        sys.exit(1)
