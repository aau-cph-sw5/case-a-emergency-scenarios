# Case A. Emergency Scenarios

_Nød-scenarier_ · 5th Semester, BSc Software Engineering, AAU Copenhagen · Autumn 2026

A shared situational-awareness tool that lets the control room select the active emergency or alternative-operation scenario and gives both the control room and the stewards a live graphical overview, replacing a document that is hard to navigate under pressure and reducing radio traffic.

> **New here?** Read the [documentation hub](https://github.com/aau-cph-sw5/semester-docs) first,
> in particular [CONTRIBUTING](https://github.com/aau-cph-sw5/semester-docs/blob/main/CONTRIBUTING.md),
> [onboarding](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/01-onboarding.md) and
> [handling Metro material](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/10-data-handling.md).

## The work

28 backlog items across 10 epics, one GitHub issue each. [Board](https://github.com/orgs/aau-cph-sw5/projects) · [Full backlog](https://github.com/aau-cph-sw5/semester-docs/blob/main/backlog/case-a-emergency-scenarios.md)

This case now carries the semester's machine-intelligence work: `MET-A-019`, scenario suggestion from a free-text incident description, and `MET-A-020`, its measured evaluation against expert-labelled examples, were raised to Must in August. Neither is in the starting set below, but the team that builds them should know from week one that they are coming in sprints 4 and 5.

**Start with the minimum demonstrable product**, the 12 items proposed for sprints 1 to 3:

- `MET-A-001` Derive the scenario domain model from the Metro alternative-operation presentations
- `MET-A-002` Scenario reference data schema, persistence and seed loader
- `MET-A-003` Scenario state contract published and versioned
- `MET-A-004` Real-time propagation of scenario and position changes to connected clients
- `MET-A-005` Active scenario and own assignment readable with no network
- `MET-A-007` Operator selects and activates a scenario from the predefined list
- `MET-A-008` Required staffing for the active scenario shown to the operator
- `MET-A-010` Steward graphical scenario overview on the mobile client
- `MET-A-011` Control-room live coverage overview with steward positions
- `MET-A-013` Steward sets current location with a single action
- `MET-A-023` Append-only incident event log with actor and timestamp
- `MET-A-025` Authentication and role-based interface routing

**2 items are blocked** on an answer from Metro Service, down from five before Metro's August answers. They are not dead: read them, and bring the question to the next sprint review. Filter the issues by `status:blocked` to see them, and by `needs:metro` for everything that still carries a question for Metro.

## Getting it running

Follow these steps in order on a new computer. Run every command from the
repository root.

### 1. Install the tools

- [Git](https://git-scm.com/downloads)
- [Node.js](https://nodejs.org/) 20.19 or later. Check with `node --version`.
- [Docker Desktop](https://www.docker.com/products/docker-desktop/). It runs the
  local PostgreSQL database, so you don't install PostgreSQL yourself.

### 2. Clone the repository

```bash
git clone https://github.com/aau-cph-sw5/case-a-emergency-scenarios.git
cd case-a-emergency-scenarios
git switch dev
```

### 3. Run the setup

Start Docker Desktop, wait until it is running, then run:

```bash
npm run setup
```

This installs the dependencies, creates `.env` with a local JWT secret, starts
the database, applies the migrations and creates the test users. It ends with
`Setup complete`. A warning that the network and scenario seeds were skipped is
expected the first time: the next step loads the data.

### 4. Load scenarios

Choose one:

- **Demo data.** Loads three invented scenarios and needs no extra files. It
  does not include the network or map positions.

  ```bash
  npm run seed:demo
  ```

- **Metro data.** Loads the network and the real scenarios. The files are
  confidential and must stay outside the repository. Follow
  [the seed loader guide](scripts/seeding/README.md) to download them and set
  `NETWORK_SEED_FILE` and `SEED_SCENARIOS_DIR` in `.env`, then run
  `npm run setup` again.

### 5. Start the API and the web client

```bash
npm run dev:web
```

Open `http://localhost:5173` and log in with one of the operator accounts. The
setup created them; the usernames and passwords are in
[COMMANDS.md](COMMANDS.md#seed-users).

The API and Socket.IO server run at `http://localhost:3000`. If the web client
can't connect, check that `http://localhost:3000/healthcheck` responds.

### 6. Start the mobile app (optional)

Keep step 5 running and start Expo in a second terminal:

```bash
npm run mobile
```

Install **Expo Go** on your phone and scan the QR code in the terminal. The phone
and the computer must be on the same network. This does not work on the
university Wi-Fi, so share your phone's internet with the computer there. Log in
with one of the steward accounts in [COMMANDS.md](COMMANDS.md#seed-users).

To use a virtual phone in Android Studio instead, follow
[the Expo guide](docs/instructions/Developing-with-expo-guide.md).

### Day to day

| When | Run |
| --- | --- |
| You start working | Start Docker Desktop, then `npm run db:up` and `npm run dev:web` |
| You have pulled changes | `npm run setup`. It is safe to re-run and skips finished work |
| You want an empty database | `npm run db:reset`. It deletes all local data and rebuilds the database. Run `npm run seed:demo` again if you use the demo data |
| You want to check your code | `npm run check` and `npm test` |

### More commands and guides

| Guide | What it covers |
| --- | --- |
| [COMMANDS.md](COMMANDS.md) | All commands, the test users, the stub API and the production build |
| [Database guide](src/api/db/README.md) | Migrations and resetting the local database |
| [Seed loader guide](scripts/seeding/README.md) | Loading the network and the scenarios |
| [Expo guide](docs/instructions/Developing-with-expo-guide.md) | The mobile app on a phone or an emulator, and push notifications |
| [Integration tests](tests/integration/README.md) | How the tests use their own database |

### If something fails

| Problem | What to do |
| --- | --- |
| `Docker is installed but not running` | Start Docker Desktop, wait until it is ready and run `npm run setup` again |
| `The database did not start` | Port 5432 may be in use. Set `POSTGRES_PORT` in `.env` to a free port, use the same port in `DATABASE_URL` and run `npm run setup` again |
| `password authentication failed for user "metro_app"` | Your database is older than that role. Run `npm run db:reset`, which deletes all local data |
| The scenario list is empty | Load scenarios, as in step 4 |
| Seeding fails | See [the seed loader guide](scripts/seeding/README.md#if-it-fails) |

## Hosted staging and production

Each existing Render Node service serves its matching browser-based web client,
API, and Socket.IO endpoint from a single URL. The staging service deploys the
`staging` branch; the production service deploys `main`.

Configure each Render service with:

```text
Build Command: npm ci && npm run build
Start Command: npm start
```

Render provides `PORT`; do not set it manually. Visit the relevant Render URL
to use the browser-based web client. The deployed web client connects to
Socket.IO on that same origin, so it needs no deployment-specific URL variable.

Set `DATABASE_URL` on each service to the connection string of that
environment's own database, the one the Database migrations workflow migrates.
Routes that use the database fail without it; `POST /api/v1/position-reports`
is the first.

For Expo to connect to a hosted environment, set `API_URL` in the repository
root `.env` before starting or building the mobile app, then restart Expo:

```env
# Staging example
API_URL=https://case-a-emergency-scenarios-staging.onrender.com
```

Use the production service URL when making a production mobile build. Do not
commit `.env`.

## Local database

The project has a local PostgreSQL database and Flyway Open Source migrations
for development. See [the local database guide](src/api/db/README.md).

## Where to find the code

The application lives in [src/](src/). Start with the feature, then choose
the part of the system that owns the change.

| Feature | Both clients | Control room | Steward app |
| --- | --- | --- | --- |
| Map | [Renderer and geometry](src/shared/map/) | [Viewer and route editor](src/web/map/) | [Overlay, zoom and legend](src/mobile/map/) |
| Network | [Connections and turnbacks](src/shared/network/) | [Network loader](src/web/data/useNetwork.ts) | [Loader and cache](src/mobile/network/) |
| Scenarios | [Staffing and station state](src/shared/scenario/) | [Selection and activation](src/web/scenarios/), [builder](src/web/scenario-builder/) | [Overview](src/mobile/steward/), [offline copy](src/mobile/offline/) |
| Staffing | [Staffing rules](src/shared/scenario/staffing.ts) | [Station coverage](src/web/station-coverage/) | [Position reports](src/mobile/positions/) |
| Chat | [Message validation](src/shared/chat/) | [Operator panel](src/web/chat/) | [Conversations and queue](src/mobile/chat/) |
| Login | [Screen and session rules](src/shared/auth/) | [Browser storage](src/web/auth/) | [Device storage](src/mobile/auth/) |

- [API](src/api/BACKEND-README.md) starts in [server.ts](src/api/server.ts).
  Follow a request through routes, controllers, services and repositories.
  Database configuration and migrations live in [db/](src/api/db/).
- [Web](src/web/App.tsx) starts the operator, analyst and administration views.
  [Mobile](src/mobile/App.tsx) starts the Expo app. Keep feature-specific UI,
  hooks, styles and requests in the same folder. Use each client's `ui/` for
  controls used across features.
- [Shared](src/shared/) holds code used by multiple applications, including
  the API. Keep application imports out of shared modules. Use
  [Theme.tsx](src/shared/Theme.tsx) for design tokens.
- [Contracts](contracts/v1/) define the API. Generate [types](src/shared/types/v1/)
  with `npm run generate:types`. [Fixtures](fixtures/) contain invented data for
  tests and the [stub server](stub-server/).
- [Tests](tests/) are grouped by runner and feature. For example, map logic
  lives in [unit/map/](tests/unit/map/) and rendering tests live in
  [jest/map/](tests/jest/map/). Preserve the `.web.test.tsx` or `.web.test.ts`
  suffix for the web Jest preset.
- [Scripts](scripts/README.md), [Docker](docker/) and [GitHub workflows](.github/workflows/)
  support development and deployment. See [docs/](docs/) for guides and decisions.

### Local folders

Git ignores the folders below. They appear as you work on the project.

| Folder | Purpose |
| --- | --- |
| `build/api/`, `build/shared/` | Compiled server and the shared modules it imports |
| `build/web/` | Browser app served by the compiled server |
| `build/coverage/`, `build/test-results/` | Coverage reports and CI test summaries |
| `node_modules/` | Installed npm dependencies |
| `.idea/`, `.vscode/` | Editor settings |
| `.memdb/`, `src/mobile/.expo/` | Local code index and Expo state |

After deleting `build/`, run `npm run build` before `npm start`. Run
`npm run test:coverage` to recreate the local coverage report.

## Branches

`main` is production, `staging` is the integration branch and should always
run, and `dev` is the shared working branch. One feature branch per item is
named for that item.

## Pull requests

All pull requests must follow the naming convention and use the provided PR description template. GitHub Actions automatically validates both the title and description.

### PR title

Titles must use the following format:

`<type>: <description> [<ticket>]`

**Allowed types:**

- `feat` — New feature
- `fix` — Bug fix
- `docs` — Documentation changes
- `refactor` — Code changes that do not alter functionality
- `test` — Adding or updating tests
- `chore` — Maintenance, dependencies, configuration and CI changes

The ticket must be either `MET-A-<number>` or `NO-PBI` if there is no related backlog item.

**Examples:**

```text
feat: add emergency scenario endpoint [MET-A-025]
fix: handle invalid station data [MET-A-003]
test: add contract tests [MET-A-003]
chore: update dependencies [NO-PBI]
```

### PR description

All pull requests must use the repository's PR template and complete the following sections:

- **Description:** Explain what was changed and why.
- **Context:** Link to the related GitHub issue, or specify `NO-PBI` if there is no related issue.
- **Testing:** Explain how the changes were tested. Use `N/A` with an explanation if testing is not applicable.
- **Type of change:** Select at least one checkbox that describes the changes.

The automated description checker verifies that the required sections are completed, that Context contains an issue reference or `NO-PBI`, and that at least one change type is selected.

## AI assistants

> Record here which assistants this team used and for what, per [the semester policy](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/11-ai-use.md). Two lines is enough.

## Licence

MIT, per Section 7 of the AAU and Metro Service collaboration framework.

### Authentication

```bash
npm run setup # creates .env and a local JWT_SECRET when needed
npm run seed:users
npm run dev
```

```text
POST /api/v1/auth/login
body: username, password, client → token, role, lineGroup, expiresAt

GET  /api/v1/me  (Authorization: Bearer <token>)

POST /api/v1/auth/logout  (Authorization: Bearer <token>)
```

`client` is `mobile` for the steward app or `web` for the operator dashboard and the analyst dashboard.
The server checks that the account's database role is allowed for that client
before creating a session. The client value does not prove which device made the
request; protected actions still check the account's role. Test accounts are created by `npm run seed:users`; see
[COMMANDS.md](COMMANDS.md#seed-users) for the usernames and passwords.
