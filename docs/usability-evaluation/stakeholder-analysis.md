# Stakeholder analysis

Related issue: MET-A-027 (#26)

## Purpose

The usability test showed that the stewards and operator generally understood and responded positively to our proposed solution, but did not always have the same expectations of its functionality and actually requested features that directly conflicted with each others wants.

This analysis looks at whose needs are affected by our design decisions, particularly when a feature requested by one role introduces additional work for another. Metro has already established the need for the system; the focus here is how we design it for its intended users.

The individual requests and observations are documented in [steward feedback](steward-feedback.md), [operator feedback](operator/operator-feedback.md), [raw observations](raw-observations.md) and [findings](findings.md). This document analyses the relationships between those needs rather than introducing a second list of requirements.

## How we use the Agile course theory

We use the Stakeholder Map introduced in ASE-4 (Working with Stakeholders, slides 7–13).

The model groups stakeholders according to their influence over and stake in the product. It distinguishes between Promoters, Defenders, Latents and Audience.

The purpose of the map is to help us understand how to involve different stakeholders in development, rather than determine whose needs are more important.

## Who we actually work with

For this analysis, we focus on the stakeholders we have worked with directly during the development process and usability evaluation.

| Stakeholder | Stake in the product | Influence on our development | Contact during the project | Category |
| --- | --- | --- | --- | --- |
| Product Owner | High | High | Our main and regular point of contact | Promoter |
| Stewards | High | Limited direct influence | One usability testing session with three stewards | Defenders |
| Operators | High | Limited direct influence | One usability testing session with one operator | Defenders |

We consider stewards and operators to have an equal stake in the product. Both will use the application as part of their work, and both depend on the other role using it correctly.

Neither role should automatically take priority over the other.

We have placed both user groups in the Defender category because they are directly affected by our design decisions but have had limited opportunities to influence those decisions directly during the project.

We have had much more regular contact with the Product Owner, who helps us understand Metro's requirements, clarify uncertainties and decide which functionality should be prioritised.

Having limited contact with the stewards and operators does not mean that they have a limited stake in the product.

Our assessment concerns their influence within our development process. It is not an assessment of their formal authority or responsibilities within Metro.

### Why we have limited the stakeholder map

Other roles were introduced during the initial project phase, but we have not had ongoing contact with them during development.

We therefore do not have enough information to meaningfully assess their influence or how they should be involved in our development process.

Rather than assigning roles to categories simply to fill out the stakeholder map, we have left the Latents and Audience categories empty.

This does not mean that other employees or passengers are unaffected by the application. It means that this particular analysis focuses on the stakeholder relationships we have actually experienced during the project.

## How this affects our development

Following ASE-4, we should involve the Product Owner extensively and actively seek feedback from both primary user groups whenever possible.

Our limited direct contact with stewards and operators makes the usability evaluation particularly valuable. It also means that we cannot assume that every proposed improvement represents an agreed requirement across Metro.

ASE-5 (Requirements, Done & Risk Management) describes Product Backlog Items as reminders for future stakeholder conversations.

We use this principle when documenting the suggestions from the usability test. Where the users have conflicting expectations, we should use their feedback as the starting point for further discussion rather than immediately implement one role's preferred solution.

When we cannot obtain further feedback, we should document our assumptions and leave unresolved questions for future development.

## Shared and conflicting needs

| Area | Steward perspective | Operator perspective | Design implication | Evidence |
| --- | --- | --- | --- | --- |
| Staffing | Quickly find a relevant assignment without duplicating another steward's work | Know where staff are needed, reserved or present | Shared need for accurate staffing information; allow deliberate exceptions | SW-15–18, OP-11–17, D-01–02 |
| Station selection and redirection | Choose a station based on actual availability and circumstances | Coordinate distribution and redirect staff when needed | Clarify when self-selection is appropriate and when intervention is necessary | SW-17, SW-22, OP-13, TEAM-02–04 |
| Task information | Access specific instructions and prepare before arrival without rereading familiar procedures | Understand the assigned work and its progress | Separate task descriptions from reporting requirements | SW-33, SW-38, SW-42, OP-05, OP-29 |
| Individual task reporting | Avoid unnecessary phone interaction during familiar duties | Follow completion of individual tasks | Establish which confirmations are operationally necessary before adding interactions | SW-42, OP-05, OP-29, I-20 |
| Notifications | Notice important updates without keeping the phone out | Communicate changes and coordinate staffing | Make relevant alerts noticeable without unnecessary interruptions | SW-01–06, TEAM-01 |
| Communication | Access relevant messages with minimal interaction | Follow several conversations and distribute messages efficiently | Shared need for efficient communication; retain urgent radio procedures | SW-23–32, OP-04, OP-18–25 |
| Map and overview | Find relevant stations and understand coverage | Prioritise affected area, staffing and progress during active scenarios | Adapt each interface to its own role rather than forcing identical layouts | SW-07–14, OP-01–10 |
| Accessibility | Read and interact with the phone under field conditions | Receive understandable and reliable information | Accessible, low-effort reporting benefits both roles | SW-28, SW-39–42, TEAM-05–06 |

The complete change register remains in the linked feedback and findings documents. The design implications in this table are our interpretation, not approved requirements.

## Other important trade-offs from the meeting

- **Wider awareness versus relevant assignments:** S2 wants all active scenarios visible on the network map, while the team wants the assignment view to show only relevant staffing positions. Both can coexist.
- **Staffing control versus flexibility:** S1 and S3 experienced duplicate reservations, and O1 wants to prevent them. S2 described occasions requiring extra staff. The team's proposed plus/minus control lets the operator deliberately change the requirement rather than accepting accidental overbooking.
- **Communication versus interruptions:** Both roles want persistent chat and still rely on radio for urgent information. O1 wants a one-way broadcast; a shared discussion chat is a separate proposal. Agree communication rules with Metro before expanding either.
- **Arrival information versus extra reporting:** S2 described reporting train boarding by radio. The team suggested automatic train identification and ETA as a future idea, but it would require reliable data and agreement about employee tracking. Do not introduce frequent manual updates without establishing the need.
- **Alerts versus attention:** S3 wants recurring arrival reminders and a loud start alarm. The team also wants an end alarm. These may reduce missed information but should not create unnecessary interruptions.

See [sprint follow-up](usability-follow-up.md) for the team's current shortlist. It does not settle these wider trade-offs.

## Task reporting: operational visibility versus interaction cost

S2 explained that experienced stewards generally know the standard procedures and do not need to read them repeatedly. S1 nevertheless wanted more precise assignment information before arrival, including preparations such as a vest or tools. These needs can coexist: instructions should be available without becoming mandatory interactions.

The operator wanted to see the completion of individual tasks directly on the dashboard. This could support coordination by making outstanding preparations visible without individual status enquiries.

However, the steward is the person who would have to provide the additional information. During the interviews, we learned that stewards aim to minimise visible phone use outside activities such as ticketing because it can make them appear inattentive to passengers or absent from their work, even when using the phone for work purposes.

Our additional interview observations also indicate that O1 expressed concerns about whether stewards consistently carry out assigned duties. His request for detailed reporting may therefore reflect both operational information needs and a desire for greater oversight. This is one operator's perception, not evidence that stewards fail to perform their duties or that Metro intends the system to monitor employee performance.

This creates a potential conflict: the operator benefits from additional visibility, while the steward bears the interaction cost. Requiring frequent confirmations could interfere with field work or result in delayed or missed reporting. These are potential consequences, not outcomes measured in the test.

## Prioritising needs

Both roles are primary stakeholders. We should not rank one above the other across the entire system. Instead, we propose the following order when resolving individual design conflicts:

1. Meet operational safety and coordination requirements confirmed by Metro.
2. Avoid interfering unnecessarily with either role's primary responsibilities, including passenger assistance.
3. Provide necessary information using the least burdensome reliable interaction.
4. Improve role-specific navigation, accessibility and presentation.
5. Establish the operational value of additional reporting or oversight before imposing work on another role.

The operator should help identify what information is necessary for coordination. Stewards should have a strong influence on how that information is collected. Metro should resolve disagreements concerning mandatory reporting and its purpose.

## Possible approaches to task reporting

| Approach | Additional steward interaction | Operator visibility | Consideration |
| --- | --- | --- | --- |
| Task descriptions only | None for reporting | No explicit task completion information | Supports preparation but does not confirm progress |
| One assignment-readiness confirmation | One additional confirmation if not already captured | Overall readiness | May be sufficient if intermediate tasks do not affect coordination |
| Mandatory individual checklist | One confirmation per task | Detailed self-reported progress | Requires justification for each additional interaction |
| Optional checklist | Variable | Incomplete or variable progress | Missing confirmation must not be interpreted as failure to perform a task |
| Selected operational milestones | Only confirmations identified as necessary | Focused progress information | Requires Metro to identify which milestones matter |
| Reuse existing status events | No duplicate reporting | Information already captured by the system | Cannot establish completion of actions not actually reported |

We propose investigating selected operational milestones combined with accessible task descriptions and reuse of existing status information. This is a design option, not an agreed solution. Explicitly reported, pending and unknown states should remain distinguishable; a missing confirmation is not proof that a task was not performed.

## Questions for Metro

- Which individual tasks require confirmation for operational coordination, and why?
- Is overall assignment readiness sufficient in some scenarios?
- Is employee performance monitoring part of the intended purpose of the system, or is the need limited to operational coordination?
- What reporting can reasonably be expected while stewards are assisting passengers, and what happens if a report is delayed?
- Can the required information be collected through existing status interactions rather than additional steps?

## How the analysis informs our follow-up

Following the usability evaluation, we selected a number of improvements that address needs identified during the test.

The staffing changes respond to a shared need. Both stewards and the operator want to avoid unintended duplicate assignments, while retaining the flexibility to request additional assistance when necessary.

The operator's AllChat and the improved notification sounds also respond to needs from both roles. They should make relevant information easier to distribute and notice without requiring unnecessary interactions.

Making station tasks visible before arrival addresses the steward's need to prepare without introducing additional reporting responsibilities.

Other requests, particularly detailed individual task reporting, require further clarification because they may introduce additional work for one role in order to benefit the other.

We have therefore retained these as suggestions for future development rather than treating them as established requirements.

See [sprint follow-up](usability-follow-up.md) for the registered issues and [suggested-pbis.md](suggested-pbis.md) for the remaining proposals.

## Conclusion

The evaluation supports several of our existing design choices, including simple status interactions, separate role-specific interfaces and shared staffing information. The feedback also shows that increasing visibility for one user does not automatically improve the overall user experience.

We should retain the simplicity of the steward workflow while ensuring the operator receives the information necessary for coordination. The usability test provides a basis for discussing this balance with Metro, but does not establish a final reporting policy or represent the preferences of every steward or operator.
