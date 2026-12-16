# Project scripts

_scripts/_ · Tooling · Setup, database, checks and CI

The scripts behind the npm commands and the GitHub workflows. They prepare a local environment, load data, generate types from the contract, and check and measure the code.

> **New here?** Start with `npm run setup`, which prepares a fresh clone.
> Then read the [command guide](../COMMANDS.md), which explains when to use each command and which services it needs.

## What lives here

- [setup/](setup/) Local environment checks, dependency installation and database startup. Start with `npm run setup`
- [database/](database/) Migration version checks and local database reset. Start with `npm run db:check-versions`
- [seeding/](seeding/) Network, scenario and test account loaders. Start with the [seed loader guide](seeding/README.md)
- [contracts/](contracts/) Fixture validation and TypeScript generation from schemas. Start with `npm run validate` or `npm run generate:types`
- [testing/](testing/) Code quality checks and CI test summaries. Start with `npm run check`
- [coverage/](coverage/) Coverage thresholds, combined reports and SonarQube export. Start with the [coverage workflow](../docs/reference/automation.md#test-coverage)
- [evaluation/](evaluation/) Latency measurements and scenario suggestion evaluation. Start with `npm run measure` or `npm run eval:suggestion`
- [lib/](lib/) Process execution and console output shared across scripts. Start with the [command runner](lib/run.mjs)

## How it fits together

Most scripts run through an npm command in the root [package.json](../package.json). The workflows in [.github/workflows/](../.github/workflows/) run the coverage and test summary scripts directly. Generated coverage reports go in `build/coverage/`, and CI writes test results to `build/test-results/`.

**Used by** Developers · [GitHub workflows](../.github/workflows/)

## Good to know

- Run npm commands from the repository root.
- `npm run db:reset` deletes the local database and all its data before rebuilding it. It asks first.
- `npm run setup` must work before dependencies are installed, so the files it loads use only Node built-ins.
- When you move or rename a script, update its path in `package.json` and in the workflows.
- Never commit the Metro seed data. It is kept outside the repository, and the [seed loader guide](seeding/README.md) explains how to set it up. See [ADR 0026](../docs/adr/0026-keep-metro-seed-data-outside-the-repository.md).
