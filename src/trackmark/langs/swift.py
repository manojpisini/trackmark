"""Trailmark language plugin: swift. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.swift',)
RX = [('^\\s*(?:@testable\\s+)?import\\s+(\\w+)', 'dir')]
