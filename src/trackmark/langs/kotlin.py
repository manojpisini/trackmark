"""Trailmark language plugin: kotlin. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.kt', '.kts')
RX = [('^\\s*import\\s+([\\w.]+)', 'dotted')]
