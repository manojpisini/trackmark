"""Trailmark language plugin: powershell. RX = (regex with 1 capture group, resolver kind)."""
EXT = ('.ps1', '.psm1', '.psd1')
RX = [('(?i)^\\s*(?:\\.|Import-Module)\\s+["\']?([\\w./\\\\\\-$]+)', 'path')]
