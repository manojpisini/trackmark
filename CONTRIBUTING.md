# Contributing to TrackMark

Thank you for contributing to TrackMark!

## Development Setup

### Prerequisites
- Python `>= 3.11` and [`uv`](https://docs.astral.sh/uv/)
- [`bun`](https://bun.sh/) `>= 1.1` (only required when editing `frontend/` TypeScript/Preact sources; compiled static assets live in `src/trackmark/web/assets/`)

### 1. Install Dependencies
```bash
uv pip install -e ".[all]" pytest httpx hypothesis build
```

### 2. Run Tests
```bash
uv run --no-sync pytest -q
```

### 3. Rebuild Frontend (when editing `frontend/`)
```bash
cd frontend
bun install
bun run build
```

## Code & Commit Guidelines
- Keep the core CLI (`src/trackmark/core/`) **standard-library only** (no third-party runtime dependencies; `starlette`, `uvicorn`, `pywinpty` belong in optional extras).
- Write past-tense, specific commit messages describing the code change (e.g., `Added bounded SSE queue coalescing for stalled tabs`).
- Add unit tests in `tests/` for every new feature or bug fix.
- Verify `uv run --no-sync pytest -q` and `uv build` pass before opening a Pull Request.
