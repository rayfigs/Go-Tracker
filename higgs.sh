#!/bin/bash
# Higgsfield wrapper - run from anywhere

SCRIPT_DIR="/Users/reinaldo/Documents/Marketing Frameworks/VSL-Cinematic-Script-Generator"

cd "$SCRIPT_DIR" || exit 1
npx tsx scripts/higgsfield-browser.ts "$@"
