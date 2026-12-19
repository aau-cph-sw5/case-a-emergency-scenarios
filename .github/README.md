# GitHub automation

_.github/_ · Repository automation · Issues, pull requests and workflows

The repository's GitHub templates and automation. It defines issue shapes, pull-request checks, release notifications and continuous integration.

> **New here?** Read [CONTRIBUTING.md](../CONTRIBUTING.md) for branch and pull-request rules,
> then inspect [PULL_REQUEST_TEMPLATE.md](PULL_REQUEST_TEMPLATE.md) before opening a pull request.
> Read [automation reference](../docs/reference/automation.md) for what the workflow checks.

## What lives here

- [ISSUE_TEMPLATE/](ISSUE_TEMPLATE/) Forms for bugs, product backlog items and sub-issues
- [workflows/](workflows/) GitHub Actions checks for code quality, tests, migrations and notifications
- [PULL_REQUEST_TEMPLATE.md](PULL_REQUEST_TEMPLATE.md) Required pull-request sections
- [labeler.yml](labeler.yml) Automatic issue and pull-request labeling rules

## How it fits together

Pull requests and pushes trigger workflows that validate titles and descriptions, migration versions, code quality and tests. Database workflows apply migrations to staging and production environments; notification workflows report contract and review events.

**Used by** [Root npm commands](../package.json) · [Documentation](../docs/) · Repository contributors

## Good to know

- GitHub Actions environments and secrets are managed in repository settings, never committed here.
