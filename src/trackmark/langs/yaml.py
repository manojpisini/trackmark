"""Trailmark language plugin: yaml. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.yml', '.yaml')
RX = [('^\\s*(?:\\$ref|extends|include|file|path):\\s*["\']?(\\.{0,2}/?[\\w./\\-]+\\.(?:ya?ml|json))', 'path')]
