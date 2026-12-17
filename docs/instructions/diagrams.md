# Diagram conventions

These rules apply to all Case A diagrams.

A dedicated notation guide may add rules for that diagram type.

## 1. Use project terminology

Use the names already established in:

- [the Case A backlog](https://github.com/aau-cph-sw5/semester-docs/blob/main/backlog/case-a-emergency-scenarios.md)
- existing approved models, including [domain-model.md](../reference/domain-model.md) and [database-er-model.md](../reference/database-er-model.md)
- shared contracts in [contracts/v1/](../../contracts/v1/)
- accepted ADRs in [docs/adr/](../adr/)
- [the semester glossary](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/12-glossary.md)
- [the Case A glossary](../reference/glossary.md)

Do not use two different names for the same concept without explaining the difference.

For the three student groups, use:

```text
Group 7 / G7
Group 9 / G9
Group 10 / G10
```

Use `group`, not `team`, when referring to Groups 7, 9, and 10.

## 2. One diagram should have one main purpose

A diagram should answer one clear question.

Good:

```text
Case A entity and domain model
Database ER model
Steward deployment state machine
Scenario activation sequence
Sprint evolution and cross-group dependencies
```

Avoid:

```text
System diagram
Model 2
Final diagram
```

If one diagram explains several unrelated areas, split it into focused views.

## 3. Use the project guide or standard notation

Follow the Case A guide when one exists. Otherwise use standard Mermaid and UML notation. Do not invent new arrow types or symbols.

| Diagram | Mermaid and notation | Guide |
|---|---|---|
| Entity / Domain Model | `classDiagram`, UML class diagram notation | [entity-domain-model-guide.md](entity-domain-model-guide.md) |
| Relational Data Model | `erDiagram`, Crow's Foot ER notation | Standard Crow's Foot ER notation, no separate guide |
| State Machine | `stateDiagram-v2`, UML state machine | Standard UML state machine notation, no separate guide |
| Sequence Diagram | `sequenceDiagram`, UML sequence diagram | Standard UML sequence notation, no separate guide |
| Integration Evolving Model | `flowchart LR`, Case A project notation | [integration-evolving-guide.md](integration-evolving-guide.md) |

## 4. Meaning must not depend on colour

Colour can make a diagram easier to scan, but it must not be the only thing that communicates meaning.

Use:

- labels
- UML symbols
- line types
- multiplicities
- group names
- stereotypes
- legends

For example, an enumeration may use a grey fill, and it must still be identifiable from `<<enumeration>>`.

## 5. Arrows must have a defined meaning

An arrow is not decoration. Its meaning depends on the diagram type.

| Diagram | Arrow meaning |
|---|---|
| Entity / Domain Model | Navigable UML association, composition, aggregation, generalization, or dependency as defined in [entity-domain-model-guide.md](entity-domain-model-guide.md) |
| State Machine | Valid state transition |
| Sequence Diagram | Message or return between participants |
| Integration Evolving Model | Direct relationship, evolution, or cross-group dependency as defined in [integration-evolving-guide.md](integration-evolving-guide.md) |

Do not use the same arrow style for two different meanings in the same diagram.

## 6. Label relationships

Use labels that explain the relationship.

Good:

```text
coversSegment
versions
currentVersion
station
fulfills
activatedBy
```

Avoid:

```text
related
link
data
connection
```

## 7. Show multiplicity or cardinality where it matters

Do not use a plain line when the number of related instances matters to the model.

Examples:

```text
1
0..1
0..*
1..*
2..*
```

If the correct multiplicity is not known, do not guess. Record it as an open question.

## 8. Keep diagrams aligned with the source

A diagram is documentation. If a PR changes something represented by a diagram, update the diagram in the same PR.

Examples:

- When you change persisted tables or migrations, update [database-er-model.md](../reference/database-er-model.md) and, when domain concepts change, [domain-model.md](../reference/domain-model.md).
- When you change steward position-report or status transitions, update [steward-deployment-state.md](../reference/steward-deployment-state.md).
- When you change activation, Socket.IO, push-notification, or auth session flows, update [scenario-activation-sequence.md](../reference/scenario-activation-sequence.md) or [auth-session-sequence.md](../reference/auth-session-sequence.md).
- When cross-group dependencies change, update the Integration Evolving Model.

## 9. Keep confidential Metro material out

Do not reproduce confidential Metro slides, scenario seed files, station layouts, operational screenshots, or other non-public material in this repository. Follow [AGENTS.md](../../AGENTS.md) and [ADR 0026](../adr/0026-keep-metro-seed-data-outside-the-repository.md).

A diagram may document the domain or system model derived from approved project understanding without reproducing the confidential source.

## 10. Keep editable Mermaid sources

Write every repository diagram as a Mermaid code block in Markdown so it stays diffable and editable in Git.

Do not commit a screenshot or PNG as the only source for a diagram that is expected to change.

## 11. File names and folders

Place diagram files in the folder that matches their role in [CONTRIBUTING.md](../../CONTRIBUTING.md#where-the-documentation-lives):

- Put diagrams that document the implemented system, such as the domain model, database ER model, state machines, and sequence diagrams, in `docs/reference/`.
- Put diagram rules and notation guides in `docs/instructions/`.
- Put sprint-scoped diagrams in `docs/records/sprints/`, or in `docs/records/other/` when they belong to no sprint.
- Do not create a directory for a single file.

Use lowercase letters and hyphens in file names.

Good:

```text
domain-model.md
database-er-model.md
steward-deployment-state.md
scenario-activation-sequence.md
auth-session-sequence.md
sprint-evolution.md
```

Avoid:

```text
Diagram FINAL 3.md
metro_scenario_ER_diagram_documented.md
newmodel.png
model_latest_latest.md
```

## 12. Add context around the diagram

A diagram document should state:

- what it models
- what it does not model
- the relevant source, migrations, ADRs, or PBI
- assumptions
- unresolved questions where needed

Someone from another group, or a future student inheriting the repository, should be able to understand the diagram without asking its author what it means.

## Review checklist

Before merging a diagram:

- [ ] The purpose is clear
- [ ] Terminology matches the project and semester glossary
- [ ] The correct notation and guide are used
- [ ] Relationship meanings are clear
- [ ] Multiplicities or cardinalities are shown where needed
- [ ] Assumptions are identified
- [ ] No confidential Metro material is included
- [ ] The diagram is written as an editable Mermaid block in Markdown
- [ ] The file uses a lowercase hyphenated name in the right `docs/` folder
- [ ] Another group can understand the diagram without an oral explanation
