"""Trailmark language plugin: c. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.c', '.h')
RX = [('^\\s*#\\s*include\\s+"([^"]+)"', 'path')]
