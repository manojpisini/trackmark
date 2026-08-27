"""Trailmark language plugin: typescript. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.ts', '.tsx', '.mts', '.cts')
RX = [(r"""(?:require\(|from\s+|import\s+|import\()\s*['"]([^'"\n]+)['"]""", "spec")]
