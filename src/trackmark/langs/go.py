"""Trailmark language plugin: go. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.go',)
RX = [('^\\s*(?:import\\s+)?(?:[\\w.]+\\s+)?"([\\w.\\-]+(?:/[\\w.\\-]+)+)"\\s*$', 'go')]
SEP = "/"
