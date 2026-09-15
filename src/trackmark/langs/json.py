"""Trailmark language plugin: json. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.json',)
RX = [('"\\$ref"\\s*:\\s*"([^"#]+)"', 'path'), ('"extends"\\s*:\\s*"(\\.{1,2}/[^"]+)"', 'path')]
