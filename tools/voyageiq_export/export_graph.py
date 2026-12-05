#!/usr/bin/env python3
"""
Export VoyageIQ's real routing data for the portfolio's exploded-architecture view.

Run this INSIDE your maritime-route-engine checkout (it imports the project's own
modules; it does not modify the repository and writes only the --out file):

    cd ~/path/to/maritime-route-engine
    source .venv/bin/activate          # the environment you already use for the engine
    python /home/suprithshetty/builds/portfolio/tools/voyageiq_export/export_graph.py \
        --out voyageiq-export.json

What it needs (same as running the engine): the OSM water-polygons shapefile in
data/water-polygons-split-4326/ . If data/cache/global_graph.pickle exists it is
loaded; otherwise the engine builds it first (slow, once).

What it exports (all computed by the engine's own code, nothing invented):
  meta         engine settings, counts, timings, generation time
  chokepoints  the verified corridors (name, bbox, waypoint chain)
  global       every graph node and edge of the global ocean graph, typed
  routes[]     per port pair: snapped ports, port connectors, the A* coarse route,
               an A* search replay (expansion order), the 200 km corridor polygon,
               the regional graph captured from the real refiner for each level,
               the refined route, and the per-segment validation report
  checks       self-checks (e.g. the replay's path length equals the engine's)
"""
from __future__ import annotations

import argparse
import heapq
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path.cwd()))  # run from the engine root

try:
    import networkx as nx
    from app.core.config import settings
    from app.geo.geometry import create_corridor_polygon, geodesic_distance_km
    from app.geo.spatial_index import spatial_index
    from app.routing import regional_refinement as rr_mod
    from app.routing.chokepoints import get_supported_chokepoints
    from app.routing.global_graph import global_graph
    from app.routing.local_routing import connect_point_to_graph, disconnect_point_from_graph
    from app.routing.regional_refinement import regional_refiner
    from app.routing.route_validation import route_validator
    from app.routing.shortest_path import find_shortest_path
    from app.services.routing_service import RoutingService
except ImportError as exc:  # pragma: no cover
    sys.exit(
        f"Could not import the engine ({exc}).\n"
        "Run this script from the maritime-route-engine folder with its virtualenv active."
    )

# (lon, lat). Docks can be inland; the engine snaps them to water exactly as for a user request.
PORTS = {
    "Shanghai": (121.8, 31.0),
    "Rotterdam": (4.05, 51.95),
    "New York": (-74.0, 40.6),
    "Piraeus": (23.6, 37.9),
    "Dubai (Jebel Ali)": (55.03, 25.0),
    "Tokyo": (139.8, 35.6),
    "Singapore": (103.8, 1.25),
    "Mumbai": (72.85, 18.9),
}
DEFAULT_PAIRS = [("Shanghai", "Rotterdam"), ("New York", "Piraeus"), ("Dubai (Jebel Ali)", "Tokyo")]

NODE_TYPES = ["ocean_grid", "chokepoint", "other"]
EDGE_TYPES = ["ocean_edge", "chokepoint_corridor", "portal_connection", "other"]


def r4(x):
    return round(float(x), 4)


def pt(p):
    return [r4(p[0]), r4(p[1])]


def astar_replay(G, source, target):
    """A* with the engine's heuristic (geodesic km) and weights. Records expansion order.
    This is a replay for visualisation; `checks` proves it matches the engine's path length."""
    openq = [(geodesic_distance_km(source, target), 0.0, source)]
    came, g = {}, {source: 0.0}
    closed, order = set(), []
    while openq:
        _, gc, cur = heapq.heappop(openq)
        if cur in closed:
            continue
        closed.add(cur)
        order.append(cur)
        if cur == target:
            path = [cur]
            while cur in came:
                cur = came[cur]
                path.append(cur)
            return path[::-1], g[target], order
        for nb, data in G[cur].items():
            ng = gc + data["weight"]
            if ng < g.get(nb, float("inf")):
                g[nb] = ng
                came[nb] = cur
                heapq.heappush(openq, (ng + geodesic_distance_km(nb, target), ng, nb))
    return None, 0.0, order


def export_global(G):
    nodes = list(G.nodes)
    idx = {n: i for i, n in enumerate(nodes)}
    out_nodes = []
    for n in nodes:
        t = G.nodes[n].get("node_type", "other")
        out_nodes.append([r4(n[0]), r4(n[1]), NODE_TYPES.index(t) if t in NODE_TYPES else 2])
    out_edges = []
    for a, b, d in G.edges(data=True):
        t = d.get("edge_type", "other")
        out_edges.append([idx[a], idx[b], EDGE_TYPES.index(t) if t in EDGE_TYPES else 3])
    return nodes, idx, {"node_types": NODE_TYPES, "edge_types": EDGE_TYPES, "nodes": out_nodes, "edges": out_edges}


def export_route(name_a, name_b, levels, G, idx, checks):
    origin, dest = PORTS[name_a], PORTS[name_b]
    rec = {"from": name_a, "to": name_b, "requested": [pt(origin), pt(dest)]}
    snapped_o, ok_o = spatial_index.snap_to_water(*origin)
    snapped_d, ok_d = spatial_index.snap_to_water(*dest)
    if not (ok_o and ok_d):
        rec["error"] = "origin or destination could not be snapped to water"
        return rec
    rec["snapped"] = [pt(snapped_o), pt(snapped_d)]

    # --- global step: connect temporary query nodes, A*, then disconnect (as the service does)
    p_o, conns_o = connect_point_to_graph(G, snapped_o)
    p_d, conns_d = connect_point_to_graph(G, snapped_d)
    rec["connectors"] = {"origin": [pt(c) for c in conns_o], "destination": [pt(c) for c in conns_d]}
    coarse, coarse_km = find_shortest_path(G, p_o, p_d)
    replay_path, replay_km, order = astar_replay(G, p_o, p_d)
    disconnect_point_from_graph(G, p_o)
    disconnect_point_from_graph(G, p_d)
    if not coarse:
        rec["error"] = "no coarse path"
        return rec
    checks.append({
        "pair": f"{name_a}->{name_b}",
        "replay_matches_engine_distance_km": abs(replay_km - coarse_km) < 0.01,
        "engine_km": round(coarse_km, 2),
        "replay_km": round(replay_km, 2),
    })
    rec["coarse"] = {"route": [pt(p) for p in coarse], "distance_km": round(coarse_km, 2)}
    # Expansion order of the replay. Query nodes are not in the exported graph, so keep coordinates.
    rec["search"] = {"expanded": [pt(n) for n in order], "expanded_count": len(order)}

    # --- regional step: capture the real corridor graph the refiner builds at each level
    captured = []
    original = rr_mod.find_shortest_path

    def spy(graph, source, target):
        result = original(graph, source, target)
        captured.append((graph.copy(), result))
        return result

    rr_mod.find_shortest_path = spy
    try:
        refinement = regional_refiner.refine_route(coarse, refinement_level=levels)
    finally:
        rr_mod.find_shortest_path = original

    level_steps = {1: [1.2], 2: [1.2, 0.7], 3: [1.2, 0.7, 0.4]}[min(levels, 3)]
    regional = []
    current = list(coarse)
    for i, (Gl, (path, dist)) in enumerate(captured):
        poly = create_corridor_polygon(current, buffer_km=regional_refiner.buffer_km)
        nodes = list(Gl.nodes)
        li = {n: k for k, n in enumerate(nodes)}
        regional.append({
            "level": i + 1,
            "grid_step_deg": level_steps[i] if i < len(level_steps) else None,
            "corridor_polygon": [pt(c) for c in poly.exterior.coords],
            "nodes": [[r4(n[0]), r4(n[1]), Gl.nodes[n].get("node_type", "other")] for n in nodes],
            "edges": [[li[a], li[b]] for a, b in Gl.edges],
            "path": [pt(p) for p in path] if path else None,
            "path_km": round(dist, 2) if path else None,
        })
        if path and len(path) >= 2:
            current = path
    rec["regional"] = regional
    rec["refined"] = {
        "route": [pt(p) for p in refinement["refined_route"]],
        "distance_km": refinement["distance_km"],
        "node_count": refinement["node_count"],
        "edge_count": refinement["edge_count"],
        "refinement_level": refinement["refinement_level"],
    }

    # --- validation: per-segment, using the engine's own validator
    report = route_validator.validate_route(refinement["refined_route"])
    rec["validation"] = {
        "is_valid": report["is_valid"],
        "segment_count": report["segment_count"],
        "invalid_segments": report["invalid_segments"],
        "step_km": route_validator.step_km,
    }

    # --- cross-check against the public service entry point
    svc = RoutingService().calculate_route(origin, dest, refinement_level=levels, include_debug=True)
    same = svc.get("route_found") and [pt(p) for p in svc["coordinates"]] == rec["refined"]["route"]
    checks.append({"pair": f"{name_a}->{name_b}", "matches_calculate_route": bool(same)})
    rec["service_summary"] = {k: svc.get(k) for k in (
        "route_found", "total_distance_km", "global_nodes_count", "global_edges_count",
        "regional_nodes_count", "regional_edges_count", "refinement_level_reached", "traversed_chokepoints")}
    rec["service_computation_ms"] = (svc.get("debug") or {}).get("computation_time_ms")
    return rec


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="voyageiq-export.json")
    ap.add_argument("--levels", type=int, default=2, choices=[1, 2, 3], help="regional refinement levels to capture")
    ap.add_argument("--pair", action="append", metavar="A:B",
                    help=f"port pair by name, repeatable. Names: {', '.join(PORTS)}")
    args = ap.parse_args()

    pairs = DEFAULT_PAIRS
    if args.pair:
        pairs = []
        for s in args.pair:
            a, _, b = s.partition(":")
            if a not in PORTS or b not in PORTS:
                sys.exit(f"Unknown port in '{s}'. Known: {', '.join(PORTS)}")
            pairs.append((a, b))

    t0 = time.time()
    print("Loading (or building) the global graph ...")
    G = global_graph.load_or_build()
    print(f"  {G.number_of_nodes()} nodes, {G.number_of_edges()} edges ({time.time() - t0:.1f}s)")
    comps = list(nx.connected_components(G))

    nodes, idx, glob = export_global(G)
    choke = {k: {"name": v["name"], "bbox": list(v["bbox"]), "corridor": [pt(c) for c in v["corridor"]]}
             for k, v in get_supported_chokepoints().items()}

    checks, routes = [], []
    for a, b in pairs:
        print(f"Route {a} -> {b} ...")
        t1 = time.time()
        routes.append(export_route(a, b, args.levels, G, idx, checks))
        print(f"  done in {time.time() - t1:.1f}s")

    out = {
        "meta": {
            "exported_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "engine_version": settings.app_version,
            "settings": {
                "global_grid_step_deg": settings.global_grid_step_deg,
                "corridor_buffer_km": settings.corridor_buffer_km,
                "edge_validation_step_km": settings.edge_validation_step_km,
                "max_refinement_levels": settings.max_refinement_levels,
            },
            "global_nodes": G.number_of_nodes(),
            "global_edges": G.number_of_edges(),
            "connected_components": len(comps),
            "largest_component_nodes": max(len(c) for c in comps),
            "refinement_levels_captured": args.levels,
            "note": "All values computed by the engine's own modules. Search replay is a re-run of A* on the same graph with the same heuristic; see checks.",
        },
        "chokepoints": choke,
        "global": glob,
        "routes": routes,
        "checks": checks,
    }
    Path(args.out).write_text(json.dumps(out, separators=(",", ":")))
    size = Path(args.out).stat().st_size / 1024
    print(f"\nWrote {args.out} ({size:.0f} KB)")
    bad = [c for c in checks if False in c.values()]
    print("Self-checks:", "ALL PASS" if not bad else f"FAILED -> {bad}")
    print("Send me that file (or copy it to portfolio/src/data/voyageiq-export.json).")


if __name__ == "__main__":
    main()
