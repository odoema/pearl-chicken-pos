#!/bin/sh
# Pull, then run the rules suite and the attack probe.
cd "$(dirname "$0")" && git pull -q && sh cloudtest.sh && SUITE=./audit-probe.mjs sh cloudtest.sh 30
