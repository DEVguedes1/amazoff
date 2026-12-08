#!/usr/bin/env bash
# Sourced after the Riak image generates riak.conf.
sed -i 's/^nodename = .*/nodename = riak@127.0.0.1/' "$RIAK_CONF"
cat >> "$RIAK_CONF" <<'CONFIG'

buckets.default.n_val = 1
buckets.default.r = 1
buckets.default.w = 1
buckets.default.dw = 1
buckets.default.allow_mult = false
buckets.default.last_write_wins = false
bitcask.expiry = 2d
CONFIG
