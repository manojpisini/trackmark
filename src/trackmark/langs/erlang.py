"""Trailmark language plugin: erlang. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.erl', '.hrl')
RX = [('-include(?:_lib)?\\("([^"]+)"\\)', 'path')]
