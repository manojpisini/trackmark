"""Trailmark language plugin: assembly. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.asm', '.s', '.nasm', '.inc')
RX = [('(?i)^\\s*(?:%include|\\.include|#include|include)\\s+[\\"<\']?([\\w./\\-]+)', 'path')]
