"""Trailmark language plugin: web. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.html', '.htm', '.css', '.scss')
RX = [('(?:src|href)=["\'](?!https?:|//|#|data:|mailto:)([^"\'#?]+)', 'path'), ('@import\\s+(?:url\\()?["\']([^"\')]+)', 'path'), ('url\\(["\']?(?!data:|https?:)([^"\')#?]+)', 'path')]
