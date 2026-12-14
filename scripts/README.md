# Project scripts

Run npm commands from the repository root. The [command guide](../COMMANDS.md)
explains when to use each command and which services it needs.

| Folder | What lives here | Starting point |
| --- | --- | --- |
| [setup/](setup/) | Local environment checks, dependency installation and database startup | `npm run setup` |
| [database/](database/) | Migration version checks and local database reset | `npm run db:check-versions` |
| [seeding/](seeding/) | Network, scenario and test account loaders | [Seed loader guide](seeding/README.md) |
| [contracts/](contracts/) | Fixture validation and TypeScript generation from schemas | `npm run validate`, `npm run generate:types` |
| [testing/](testing/) | Code quality checks and CI test summaries | `npm run check` |
| [coverage/](coverage/) | Coverage thresholds, combined reports and SonarQube export | [Coverage workflow](../docs/reference/automation.md#test-coverage) |
| [evaluation/](evaluation/) | Latency measurements and scenario suggestion evaluation | `npm run measure`, `npm run eval:suggestion` |
| [lib/](lib/) | Process execution and console output shared across scripts | [Command runner](lib/run.mjs) |

Coverage tools live in `scripts/coverage/`. Their generated reports go in
`build/coverage/`. CI writes test results to `build/test-results/`.
