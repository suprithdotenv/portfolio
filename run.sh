#!/usr/bin/env bash
# Launch the portfolio dev server. Uses the user-local Node in ~/.local/node if present.
set -e
cd "$(dirname "$0")"
[ -x "$HOME/.local/node/bin/node" ] && export PATH="$HOME/.local/node/bin:$PATH"
[ -d node_modules ] || npm install
case "${1:-dev}" in
  dev)     npm run dev ;;
  build)   npm run build ;;
  preview) npm run build && npm run preview ;;
  stop)    npx astro dev stop; npx astro preview stop ;;
  *) echo "usage: ./run.sh [dev|build|preview|stop]"; exit 1 ;;
esac
