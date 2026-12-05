# VoyageIQ graph export

Exports the engine's **real** global graph, regional corridor graphs, A* search replay and route validation as one JSON file for the portfolio's exploded-architecture view.
Nothing here modifies your engine; the script imports its modules and writes only the file you name.

## Run it (Ubuntu)

```bash
# 1. go to your engine checkout (the repo that contains app/ and requirements.txt)
cd ~/path/to/maritime-route-engine

# 2. use the virtualenv you already run the engine with; if you have none:
python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
#    (if one exists:  source .venv/bin/activate)

# 3. data: the engine needs the OSM water polygons (about 1.2 GB unzipped).
#    Skip this block if data/water-polygons-split-4326/ or data/cache/ already exists.
mkdir -p data && cd data
wget https://osmdata.openstreetmap.de/download/water-polygons-split-4326.zip
unzip water-polygons-split-4326.zip && cd ..

# 4. export (first run builds data/cache/global_graph.pickle if it is missing; this can take several minutes)
python /home/suprithshetty/builds/portfolio/tools/voyageiq_export/export_graph.py --out voyageiq-export.json

# 5. hand it to the portfolio
cp voyageiq-export.json /home/suprithshetty/builds/portfolio/src/data/voyageiq-export.json
```

Do **not** use `python -I`; the script needs the current folder on the import path.

Options: `--levels 1|2|3` (regional refinement levels captured, default 2), `--pair "Mumbai:Singapore"` (repeatable; default pairs are Shanghai→Rotterdam, New York→Piraeus, Dubai (Jebel Ali)→Tokyo).

## What to look for in the output
The last lines should read `Self-checks: ALL PASS`. Two checks run per route:
1. the A* replay used for the search animation gives the same distance as the engine's `find_shortest_path`;
2. the refined route equals what `RoutingService.calculate_route` returns for the same ports.

If either fails, send me the printed line: the visualisation must not claim a match that did not happen.

## Tested how
Run against an unmodified copy of the engine with a **synthetic** water polygon (world minus three rectangular continents): both routes exported, both checks passed. That proves the script's logic, not real-world geography; the real file will be the first real-data run.
