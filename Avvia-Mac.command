#!/bin/bash
set -e
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! command -v npm >/dev/null || ! command -v ffmpeg >/dev/null; then
  echo 'Install Node.js and FFmpeg: brew install node ffmpeg'; read -r -p 'Press Enter to close' _; exit 1
fi
if [ ! -x node_modules/.bin/electron ]; then npm install; fi
npm start
