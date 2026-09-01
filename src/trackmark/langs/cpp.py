"""Trailmark language plugin: cpp. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.cpp', '.cc', '.cxx', '.hpp', '.hh', '.hxx', '.h')
RX = [('^\\s*#\\s*include\\s+"([^"]+)"', 'path')]
