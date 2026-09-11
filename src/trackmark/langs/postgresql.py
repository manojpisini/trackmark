"""Trailmark language plugin: postgresql. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.psql', '.pgsql', '.sql')
RX = [('^\\s*\\\\ir?\\s+(\\S+)', 'path')]
