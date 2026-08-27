"""Trailmark language plugin: javascript. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.js', '.jsx', '.mjs', '.cjs')
RX = [(r"""(?:require\(|from\s+|import\s+|import\()\s*['"]([^'"\n]+)['"]""", "spec")]
