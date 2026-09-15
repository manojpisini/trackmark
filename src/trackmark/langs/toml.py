"""Trailmark language plugin: toml. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.toml',)
RX = [('^\\s*(?:path|include|extends)\\s*=\\s*"([^"]+)"', 'path')]
