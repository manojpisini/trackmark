"""Trailmark language plugin: odin. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.odin',)
RX = [('^\\s*import\\s+(?:\\w+\\s+)?"(\\.{1,2}/[^"]*)"', 'path')]
