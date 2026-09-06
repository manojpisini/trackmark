"""Trailmark language plugin: bash. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.sh', '.bash', '.zsh')
RX = [('^\\s*(?:source|\\.)\\s+[\\"\']?([\\w./\\-${}]+)', 'path')]
