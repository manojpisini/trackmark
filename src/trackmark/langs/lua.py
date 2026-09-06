"""Trailmark language plugin: lua. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.lua',)
RX = [('require\\s*\\(?\\s*[\'"]([\\w.\\-/]+)[\'"]', 'dotted')]
