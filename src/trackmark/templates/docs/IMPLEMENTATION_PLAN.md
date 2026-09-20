<!-- TEMPLATE: delete this line once filled. `ingest` turns this file into phases and tasks; unfilled templates are refused. -->
# Implementation plan

Format (read by `ingest`): one `### P<n> · Title` per phase, an `> **Exit:** … · **Est:** …` line, then checkbox tasks WITHOUT ids (ids are allocated).
Inline tags are optional: `(est: 2h)`, `(after: P1.01)`. A task written as `[x]` stays open unless you run `ingest --trust-checkboxes`.

### P1 · Example phase (replace me)
> **Exit:** a measurable criterion · **Est:** 2 d

- [ ] Verb + artifact + how it is verified (est: 2h)
- [ ] A second task that needs the first (est: 1h) (after: P1.01)
