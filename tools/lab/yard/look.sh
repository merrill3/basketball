#!/bin/bash
# Photographs scenes of the running game, side by side in time: look.sh <folder> <query or ''> <scene> <scene> ...
# Scenes are in tour.cjs. The game runs with `npx vite --port 5301 --strictPort`, another port goes into AT.
O=$(realpath -m "$1"); Q=$2; shift 2
cd "$(dirname "$0")"; export NODE_PATH=$(npm root -g)
mkdir -p "$O"
for s in "$@"; do ( timeout 100 node tour.cjs "${AT:-http://localhost:5301}/?$Q" "$O" "$s" 2>&1 | cut -c1-1200 ) & done; wait
