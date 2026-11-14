#!/usr/bin/env bash
# STAGING-ONLY wrapper; see preflight.py.
set -euo pipefail
exec python3 "$(dirname "$0")/preflight.py" "$(cd "$(dirname "$0")/../.." && pwd)"
