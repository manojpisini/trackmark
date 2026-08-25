"""One module per language. Each defines EXT, optional NAMES (filename prefixes), RX [(regex, kind)], optional SEP/SNAKE.
kinds: path (relative file) | dotted (module path, suffix-matched) | go (package dir tail) | dir (directory name).
Add a language = drop a new file here; nothing else to register."""
import importlib, os, pkgutil

LANGS = {m.name: importlib.import_module(f"{__name__}.{m.name}") for m in pkgutil.iter_modules(__path__)}
BY_EXT = {}
for _l in LANGS.values():
    for _e in _l.EXT: BY_EXT.setdefault(_e, []).append(_l)


def for_file(p):
    b = os.path.basename(p); got = list(BY_EXT.get(os.path.splitext(b)[1].lower(), []))
    return got + [l for l in LANGS.values() if l not in got and any(b.startswith(n) for n in getattr(l, "NAMES", ()))]
