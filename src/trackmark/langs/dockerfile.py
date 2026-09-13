"""Trailmark language plugin: dockerfile. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.dockerfile',)
NAMES = ('Dockerfile', 'Containerfile')
RX = [('(?i)^\\s*(?:COPY|ADD)\\s+(?:--\\S+\\s+)*([^\\s]+)\\s', 'path')]
