"""Trailmark language plugin: rust. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.rs',)
RX = [('^\\s*(?:pub\\s+)?mod\\s+(\\w+)\\s*;', 'path'), ('^\\s*(?:pub\\s+)?use\\s+(?:crate::)?([\\w:]+)', 'dotted')]
SEP = "::"
