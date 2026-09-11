"""Trailmark language plugin: sql. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.sql',)
RX = [(r"^\s*(?:source\s+|@@?)(\S+?);?\s*$", "path")]
