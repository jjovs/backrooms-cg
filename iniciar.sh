#!/bin/sh
cd "$(dirname "$0")"
if command -v python3 >/dev/null 2>&1; then exec python3 servidor.py
elif command -v python >/dev/null 2>&1; then exec python servidor.py
else echo "Instale o Python 3 ou use: npx http-server -p 8000"; fi
