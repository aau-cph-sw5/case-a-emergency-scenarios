# Usability test – MET-A-027

Related issue: [MET-A-027 (#26)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/26)

## Purpose

We conducted a usability test with Metro Service employees to see how our system works for the people who would actually be using it.

The main purpose was to test whether stewards could quickly find the relevant stations and tasks during a fallback scenario. We also wanted to understand how information is communicated between stewards and the control room, whether the application fits into their existing way of working and which parts of the interface could be improved.

## Participants

- 3 stewards (S1, S2 and S3).
- 1 operator working with M1/M2 (O1).

The participants were Metro Service employees. The test took place on 25 November 2026.

## Documentation

| Document | Content |
| --- | --- |
| [Test protocol](test-guide/test-protocol.md) | Test setup, procedure and tasks. |
| [Interview guide](test-guide/interview-guide.md) | Questions used before, during and after the test. |
| [Raw observations](raw-observations.md) | Available timings, observations and measurement limitations. |
| [Evaluation](evaluation.md) | What we learned from testing our application with the users. |
| [Steward feedback](steward-feedback.md) | Feedback and requests from the stewards, including their reasons for wanting the changes. |
| [Operator feedback](operator/operator-feedback.md) | Feedback and requests concerning the operator application, including design proposals. |
| [Stakeholder analysis](stakeholder-analysis.md) | How we understand and balance the needs of the different users. |
| [Findings](findings.md) | Defects, usability problems, improvement suggestions and links to registered issues. |
| [Sprint follow-up](usability-follow-up.md) | Changes selected following the usability evaluation and integration discussions. |
| [Suggested PBIs](suggested-pbis.md) | Larger suggestions for future development, including draft user stories, acceptance criteria and questions for Metro. |

## Follow-up from the usability test

Following the test, we discussed the feedback within the usability team and during integration.

We selected a number of improvements to register in the backlog. These include operator announcements, scenario alarms, confirmation sounds, staffing restrictions, train counts per DID, station chat ordering and showing station tasks before arrival.

The selected changes and corresponding GitHub issues are documented in [sprint follow-up](usability-follow-up.md).

The remaining suggestions are documented in [suggested-pbis.md](suggested-pbis.md) for future development and handover. They are not commitments for the current sprint.

## Acceptance criteria

- [x] A task-based protocol is written.
- [x] 3 stewards and 1 operator are tested.
- [x] Available timings, observed errors, and qualitative usability findings are documented alongside participant numbers and measurement limitations.
- [ ] At least two defects found by the test are entered as backlog items.
- [x] The protocol and raw timings are committed so the test can be repeated by the 2027 cohort.

## Measurement limitations

The test provided useful qualitative observations, but reliable aggregate timings and error rates could not be calculated.

Several participants reacted before we could reliably start or stop the timer. The operator also explored parts of the application before the corresponding tasks were introduced.

See [raw observations](raw-observations.md) for the recorded values and [evaluation](evaluation.md) for their interpretation.

The measurement limitations and any changes to the original acceptance criteria must be agreed with the Product Owner.

## Data handling

The participants are referred to as S1, S2, S3 and O1 throughout the documentation.

The original recordings and full interview transcripts are stored separately and are not included in this repository.

The documentation contains anonymised observations and paraphrased feedback from the interviews.

## Remaining work

- Register or link at least two independent defects identified during the test.
- Confirm the measurement limitations and acceptance criteria with the Product Owner.
- Record the tested version of the system and device information where available.
- Merge the test documentation and available raw timings.
- Retain the remaining improvement suggestions for handover.