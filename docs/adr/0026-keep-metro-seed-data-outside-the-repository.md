# ADR 0026. Keep Metro Seed Data Outside the Repository

**Status.** Accepted
**Date.** 2026-10-14
**Deciders.** Not recorded. The seed files were removed from the repository by F1ddl3 on 2026-10-14, and `SEED_SCENARIOS_DIR` was introduced by Elias Hildebrandt, group 7, on 2026-10-28 (Git history).
**Related backlog items.** Not recorded.

## Context

The scenarios the product runs on come from Metro Service as JSON files. They
describe how Metro responds to real disruptions, and they are confidential
Metro material. The product's repository is shared by all the students on the
case and is not a place for confidential data.

In the first weeks, some scenario seed files were committed to
`docs/scenario-state/`. Once a file is committed, it stays in the Git history
even after it is deleted, and every clone carries it.

## Decision

Metro's scenario seed data and network file are never committed. They are kept
in a folder outside the repository, and the seed loader reads them from there.

- Each developer downloads the seed data from the project OneDrive into a folder
  of their own choice, outside the repository.
- `.env` points to it with `SEED_SCENARIOS_DIR` for the scenarios and
  `NETWORK_SEED_FILE` for the network. `npm run seed` refuses to run if
  `SEED_SCENARIOS_DIR` points inside the repository.
- `stations.json` and `shafts.json` in `docs/scenario-state/` stay in the
  repository. At the sprint 3 review, Metro agreed that infrastructure
  abbreviations and track-switch information can be committed.
- The fixtures in `fixtures/` and the data used by tests are invented and
  contain nothing from Metro Service.
- `AGENTS.md` forbids reading, copying, quoting or committing the seed data,
  for developers and for coding agents.

## Consequences

What becomes easier. Metro's material cannot be committed by mistake, whatever
the file is called, because the loader never looks inside the repository. The
repository can be shared, for example with examiners, without exposing Metro
data.

What becomes harder. A new developer cannot run the product with real scenarios
until they have access to the OneDrive and have set up `.env`. CI and the tests
cannot use Metro's scenarios, so they run on invented fixtures, which can miss a
case that only real data has. Every developer's folder has to be kept up to date
by hand when Metro sends new files.

What this commits us to. The files deleted on 2026-10-14 are still in the Git
history. Removing them completely would mean rewriting the history of the
shared repository, which this decision does not do.

## Alternatives considered

Not recorded at the time. These are the options a successor would weigh.

**Commit the seed data to a private repository.** Simpler setup, but everyone
with access to the product repository would get the data, and it would stay in
the history.

**Commit encrypted seed data.** Keeps one source, but the key would have to be
shared with every developer anyway, and a mistake in the setup would commit the
plain files.

## Notes

Recorded retrospectively on 2026-12-14. The setup is described in
`scripts/README.md` and `.env.example`. Whether the deleted files should be
removed from the Git history is a question for Metro Service and the course.
