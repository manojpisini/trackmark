"""Trailmark language plugin: java. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.java',)
RX = [('^\\s*import\\s+(?:static\\s+)?([\\w.]+?)(?:\\.\\*)?\\s*;', 'dotted')]
