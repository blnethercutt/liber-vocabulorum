#!/bin/sh
# Copies the web app from the repository root into the iPad app's bundled www folder.
cd "$(dirname "$0")/.."
mkdir -p ios/Vocabula/www/data
cp index.html words.js ios/Vocabula/www/
cp data/* ios/Vocabula/www/data/
echo "Synced the web app into ios/Vocabula/www"
