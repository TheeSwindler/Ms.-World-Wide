#!/bin/bash
# Rebuilds web/globe.js. Needs node packages: d3-geo topojson-client world-atlas esbuild (set NM to their node_modules folder).
set -e
cd "$(dirname "$0")"; NM=${NM:-/home/claude/geodata/node_modules}
NM=$NM node -e "
const fs=require('fs'),NM=process.env.NM,tj=require(NM+'/topojson-client'),w=JSON.parse(fs.readFileSync(NM+'/world-atlas/land-110m.json'));
const f=tj.feature(w,w.objects.land),r=(a)=>typeof a[0]==='number'?a.map(v=>+v.toFixed(2)):a.map(r);const g=(f.features?f.features[0]:f).geometry;fs.writeFileSync('land.json',JSON.stringify({type:g.type,coordinates:r(g.coordinates)}));"
NODE_PATH=$NM $NM/.bin/esbuild globe-src.mjs --bundle --minify --format=iife --target=chrome90 --outfile=../web/globe.js
