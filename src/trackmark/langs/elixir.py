"""Trailmark language plugin: elixir. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.ex', '.exs')
RX = [('^\\s*(?:alias|import|use|require)\\s+([A-Z][\\w.]*)', 'dotted')]
SNAKE = True
