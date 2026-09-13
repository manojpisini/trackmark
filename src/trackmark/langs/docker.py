"""Trailmark language plugin: docker. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.yml', '.yaml')
NAMES = ('docker-compose', 'compose')
RX = [('^\\s*(?:dockerfile|env_file|extends|context|file):\\s*["\']?([\\w./\\-]+)', 'path')]
