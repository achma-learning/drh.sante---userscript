#!/bin/sh
# Assemble la démo à partir du vrai script, sans le modifier : seuls location, fetch et les stockages du navigateur sont remplacés.
set -e
cd "$(dirname "$0")"
mkdir -p dist
cp template.html dist/index.html
cp data.js dist/
cp ../drh-concours-stats.user.js dist/
{ echo 'function runUserscript(location, fetch, sessionStorage, localStorage) {'; cat ../drh-concours-stats.user.js; echo '}'; } > dist/demo-run.js
