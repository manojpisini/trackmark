"""Trailmark language plugin: zig. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.zig',)
RX = [('@import\\("([^"]+\\.zig)"\\)', 'path')]
