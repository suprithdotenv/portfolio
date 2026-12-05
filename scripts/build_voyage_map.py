"""Build src/data/voyage-map.json from VoyageIQ's own repository data.

Usage:
  python3 -I scripts/build_voyage_map.py <maritime-route-engine dir> <VoyageIQ dir> <out.json>

Every point plotted comes from the repositories:
  - VoyageIQ/global_nodes.csv           ocean graph nodes (Java v1, 5° grid)
  - VoyageIQ/data/ports.csv             3,804-port database
  - maritime-route-engine/app/routing/chokepoints.py   verified corridor waypoints
  - maritime-route-engine/frontend/src/data/chokepoints.ts  marker positions / support flags

The only hand-placed coordinates are the open-water links of the illustrative
Shanghai -> Rotterdam route (labelled "schematic" on the site).
"""
import ast
import csv
import json
import re
import sys
from pathlib import Path

W, H = 1440, 640  # equirectangular, lon -180..180, lat 80..-62
LAT_TOP, LAT_BOT = 80.0, -62.0


def xy(lon, lat):
    x = (lon + 180.0) / 360.0 * W
    y = (LAT_TOP - lat) / (LAT_TOP - LAT_BOT) * H
    return round(x, 1), round(y, 1)


def dots_path(points):
    # one path, a zero-length segment per dot; drawn with round linecaps
    return "".join(f"M{x} {y}h0" for x, y in points)


def line_path(coords):
    pts = [xy(lon, lat) for lon, lat in coords]
    return "M" + "L".join(f"{x} {y}" for x, y in pts)


def load_corridors(py_file):
    tree = ast.parse(Path(py_file).read_text())
    for node in tree.body:
        if isinstance(node, (ast.Assign, ast.AnnAssign)):
            target = node.targets[0] if isinstance(node, ast.Assign) else node.target
            if getattr(target, "id", None) == "CHOKEPOINTS":
                return ast.literal_eval(node.value)
    raise SystemExit("CHOKEPOINTS not found")


def main(engine_dir, java_dir, out):
    engine, java = Path(engine_dir), Path(java_dir)

    nodes = []
    with open(java / "global_nodes.csv") as f:
        for r in csv.DictReader(f):
            lat, lon = float(r["latitude"]), float(r["longitude"])
            if LAT_BOT <= lat <= LAT_TOP:
                nodes.append(xy(lon, lat))

    ports = []
    with open(java / "data/ports.csv") as f:
        for r in csv.DictReader(f):
            try:
                lat, lon = float(r["latitude"]), float(r["longitude"])
            except ValueError:
                continue
            if LAT_BOT <= lat <= LAT_TOP:
                ports.append(xy(lon, lat))
    ports = sorted(set(ports))

    chk = load_corridors(engine / "app/routing/chokepoints.py")
    corridors = []
    for key, c in chk.items():
        if c.get("corridor"):
            corridors.append({"id": key, "name": c["name"], "d": line_path(c["corridor"])})

    ts = (engine / "frontend/src/data/chokepoints.ts").read_text()
    markers = []
    for m in re.finditer(r"name: '([^']+)',\s*lon: ([-\d.]+),\s*lat: ([-\d.]+).*?supported: (true|false)", ts, re.S):
        x, y = xy(float(m[2]), float(m[3]))
        markers.append({"name": m[1].replace(" (Limitation)", ""), "x": x, "y": y, "supported": m[4] == "true"})

    # Illustrative route: real corridor waypoints joined by open-water links.
    def cor(k, rev=False):
        seq = list(chk[k]["corridor"])
        return seq[::-1] if rev else seq

    route = (
        [(121.90, 30.60), (122.6, 29.5), (121.6, 27.2), (119.9, 25.4), (118.9, 23.2), (117.0, 20.5), (113.5, 13.0), (106.5, 4.5)]
        + cor("strait_of_malacca", rev=True)
        + [(92.0, 6.0), (80.6, 5.4), (70.0, 9.0), (55.0, 12.6), (48.0, 12.2)]
        + cor("bab_el_mandeb", rev=True)
        + cor("suez_canal", rev=True)
        + [(30.0, 32.6), (22.0, 34.4), (15.5, 36.1), (11.6, 37.2), (5.0, 37.6), (0.0, 36.6)]
        + cor("strait_of_gibraltar")
        + [(-9.6, 37.0), (-10.0, 43.5), (-6.0, 48.4)]
        + cor("english_channel")
        + [(4.0, 52.0)]
    )
    # dedupe consecutive duplicates
    clean = [route[0]] + [p for i, p in enumerate(route[1:], 1) if p != route[i - 1]]

    data = {
        "viewBox": f"0 0 {W} {H}",
        "counts": {"nodes": len(nodes), "ports": len(ports), "corridors": len(corridors)},
        "nodes": dots_path(nodes),
        "ports": dots_path(ports),
        "corridors": corridors,
        "markers": markers,
        "route": line_path(clean),
        "routeEnds": [dict(zip(("x", "y"), xy(121.90, 30.60))), dict(zip(("x", "y"), xy(4.30, 51.95)))],
    }
    Path(out).write_text(json.dumps(data, separators=(",", ":")))
    print(data["counts"], [c["id"] for c in corridors], len(markers), f"{Path(out).stat().st_size/1024:.0f} KB")


if __name__ == "__main__":
    main(*sys.argv[1:4])
