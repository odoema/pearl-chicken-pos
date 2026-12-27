#!/bin/sh
# Pull, then run the rules suite; add "all" for the attack probe too.
cd "$(dirname "$0")" && git pull -q && sh cloudtest.sh 14
[ "$1" ] && SUITE=./audit-probe.mjs sh cloudtest.sh 30
