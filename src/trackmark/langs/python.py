"""Trailmark language plugin: python. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.py', '.pyi')
RX = [('^\\s*from\\s+(\\.*[\\w.]*)\\s+import', 'dotted'), ('^\\s*import\\s+([\\w.]+)', 'dotted')]
