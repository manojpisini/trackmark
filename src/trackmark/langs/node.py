"""Trailmark language plugin: node. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.cjs', '.mjs')
NAMES = ('package.json',)
RX = [(r"""(?:require\(|from\s+|import\s+|import\()\s*['"]([^'"\n]+)['"]""", "spec"), (r'"(?:main|module|bin|types)"\s*:\s*"(\.?/?[^"]+)"', "path")]
