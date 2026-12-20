# Suggested PBIs following the usability evaluation

Related issue: [MET-A-027 (#26)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/26)

## Purpose

During the usability test, the stewards and operator gave us several ideas for improving the application.

Some of the changes have been selected for further work this semester, while others would need more extensive development or additional discussions with Metro.

This document collects the remaining suggestions so that the next cohort can understand what the users wanted, why they wanted it and how the functionality could potentially be developed.

The proposed solutions include ideas developed by the usability team after the test. These are distinguished from the original participant feedback.

The suggestions are not approved requirements or commitments for the current sprint.

## Work that has already been added

The following issues address parts of the usability feedback and should be taken into account before refining the remaining suggestions.

| Issue | Functionality |
| --- | --- |
| [MET-A-031 (#461)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/461) | Steward map parity with operator route and closure view. |
| [MET-A-032 (#505)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/505) | One-way operator announcements to stewards through AllChat. |
| [MET-A-033 (#506)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/506) | Scenario start/end alarms and check-in/out confirmation sounds. |
| [#507](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/507) | Prevent unintended overstaffing and allow deliberate staffing adjustments. |
| [#508](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/508) | Display train counts per Destination ID. |
| [#509](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/509) | Sort the operator's station chats, with staffed stations first. |
| [#510](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/510) | Show existing station tasks while the steward is en route. |

The reasoning behind the selected changes is described in [sprint-follow-up.md](sprint-follow-up.md).

The registered issues should be checked for their current implementation status before starting the suggested PBIs below.

## Overview of suggested PBIs

| Suggested PBI | Main functionality | Feedback from |
| --- | --- | --- |
| 1. Daily working zones and individual steward assignments | Relevant assignments, working zones, individual assignments and redirection | Stewards, operator and usability team |
| 2. Visual scenario map and network-wide awareness | Interactive Metro overview, visual disruptions and operational warnings | S1, S2, S3 and usability team |
| 3. Train assignments and travel information | Staffing onboard trains, reporting train travel and potential ETA information | S2, S3 and usability team |
| 4. Clear and accessible steward communication | Clear message senders, accessible chat, shared discussions and en-route communication | Stewards and operator |
| 5. Operator dashboard suited to active scenarios | Modular dashboard, simultaneous chats, map interaction and operational overview | O1 |
| 6. Clear scenario instructions and agreed operational progress | Understanding the scenario, preparing for tasks and agreed progress reporting | Stewards and operator |
| 7. Arrival reminders and intuitive mobile interactions | Arrival reminders, clearer controls and accessible interactions | S1, S3 |

The numbering is only used to identify the proposals in this document. It does not represent official MET-A backlog IDs or their priority.

---

## Suggested PBI 1 – Daily working zones and individual steward assignments

### User story

As a steward, I want to register which zone I am working in at the beginning of my shift, so that I am shown relevant staffing assignments when a scenario starts.

### Background

During the usability test, the stewards wanted it to be clearer which stations they should go to.

The usability team discussed allowing stewards to select their working zone when they start their working day. This would prevent them from having to look through stations that are too far away or are not relevant to their current working area.

The operator also wanted to be able to redirect a steward who was already on their way to a station.

We developed this idea further by discussing whether the operator could individually request assistance from stewards outside the affected working zone when additional staffing is needed.

This functionality should build on the staffing restrictions and adjustments registered in #507.

### Acceptance criteria

- [ ] A steward can select their working zone at the beginning of each working day or shift.
- [ ] A steward can update their working zone if they are moved to another area.
- [ ] When a scenario starts, the steward is shown available staffing assignments within their selected working zone.
- [ ] Stations that no longer require additional staffing are not offered as available assignments.
- [ ] The operator can identify the relevant stewards and their current working zones.
- [ ] The operator can request assistance from a specific steward outside the affected working zone.
- [ ] The operator can redirect a steward to another assignment.
- [ ] The steward is clearly informed when they are assigned or redirected, and the operator can see whether the assignment has been acknowledged.
- [ ] Changes to assignments are reflected in the staffing overview without leaving outdated reservations.
- [ ] The steward retains access to the general Metro overview, including scenarios outside their working zone.

### PBI information

| Field | Value |
| --- | --- |
| Epic | A-EP4 Steward self-localization and status |
| Track | cross-team |
| Type | feature |
| Size | XL  |
| Priority | To refine |
| Provenance | AAU-tilføjet (ingen kilde-story) |
| Dependencies | Existing steward accounts, staffing requirements, status reporting, #507 and MET-A-033 |

### Questions for Metro

- How are working zones currently defined?
- Can a steward work in several zones during the same shift?
- Should assignments outside the zone be hidden by default or available as additional options?
- What should happen to their existing reservation when they are redirected?
- Which steward identities and availability information should the operator be able to see?

A working zone should not be interpreted as the steward's confirmed physical location.

### Related feedback

I-02, I-03, I-13, I-32; SW-15–22; OP-11–17; TEAM-02–04.

---

## Suggested PBI 2 – Visual scenario map and network-wide awareness

### User story

As a steward, I want to understand what is happening across the entire Metro network, so that I can react to disruptions, prepare for changes in passenger flow and guide passengers even when I am not directly involved in a scenario.

### Background

S2 described a problem with the current communication across radio channels.

A scenario may be announced on a different radio channel but still affect the passengers he is helping. This can leave him unaware of why the operation has changed or why more passengers than usual are arriving at his station.

He wanted the application's start screen to show the entire Metro network and all active scenarios, including those he is not involved in.

S1 also suggested making the map more visual, for example by showing a small train travelling back and forth when a shuttle is operating and highlighting the relevant stations.

We discussed extending this idea to other operational changes, such as closed stretches, reversing stations and disruption symbols.

We also discussed providing warnings about disruptions in other areas that may lead to an increased number of passengers elsewhere.

MET-A-031 already addresses part of the steward map functionality. This proposal should build on that work rather than repeat it.

### Acceptance criteria

- [ ] All stewards can access an overview of the entire Metro network, including when they are not assigned to a scenario.
- [ ] All active scenarios can be viewed, including scenarios outside the steward's working zone.
- [ ] The steward can pan the map and select stations or affected areas to access relevant information about what is happening there.
- [ ] The map builds on the route and closure information introduced through MET-A-031.
- [ ] Shuttle operation is represented visually between the relevant stations.
- [ ] Different types of operational changes and disruptions can be represented using understandable symbols where the required information is available.
- [ ] Relevant stations are clearly highlighted when a scenario starts or changes.
- [ ] The operator can communicate warnings about disruptions or expected changes in passenger flow to the relevant stewards.
- [ ] Warnings can be associated with the relevant station or area on the map and remain accessible after the original notification has been dismissed.
- [ ] Relevant general operational information, can be made available where provided by Metro.
- [ ] The steward can distinguish their own staffing assignment from general operational information.
- [ ] The map updates when scenarios start, change or end.

### PBI information

| Field | Value |
| --- | --- |
| Epic | A-EP3 Shared situational overview |
| Track | cross-team |
| Type | feature |
| Size | XL |
| Priority | To refine |
| Provenance | AAU-tilføjet (ingen kilde-story) |
| Dependencies | MET-A-031, MET-A-032, existing scenario state and available operational data |

### Questions for Metro

- Does the system need to support several independently active scenarios at the same time?
- What information about disruption types and affected trains is available?
- Which warnings should reach stewards outside the affected area?
- Who is responsible for updating or removing warnings?
- Should warnings about expected passenger influx be entered by the operator or derived from operational information?
- Where should information such as travel guarantee be obtained?

Visual representations of shuttle operation and other planned movements must not be presented as live train tracking unless live data is available.

The general network overview should remain separate from the filtered staffing assignment view.

### Related feedback

D-04, D-14; I-22, I-23, I-24, I-31; SW-07–14, SW-37, SW-43, SW-48, SW-52; TEAM-09.

---

## Suggested PBI 3 – Train assignments and travel information

### User story

As a steward, I want to be able to report which train I am travelling on and take staffing assignments onboard trains, so that the operator knows how I am progressing towards my assignment and whether trains requiring staffing are covered.

### Background

S3 explained that when shuttle trains are operating, a steward may be required to remain onboard the train.

The application currently supports staffing assignments at stations, but does not support a train being staffed in the same way.

S2 also explained that stewards normally communicate over the radio when they board a train and which train they are travelling on. This helps the operator understand when they can be expected to arrive at their assignment.

We discussed allowing stewards to report this information through the application.

A further idea was to investigate whether the application could automatically identify which train the steward is travelling on and provide an expected arrival time or delay information.

These automatic capabilities would require suitable data and further clarification.

### Acceptance criteria

- [ ] A shuttle train can be represented as an assignment requiring staffing.
- [ ] The steward can identify and select the relevant train assignment.
- [ ] The steward can register as en route to, checked into and checked out of the train.
- [ ] The operator can see the required, reserved and actual staffing of the train.
- [ ] The same staffing restrictions apply to train assignments as to station assignments.
- [ ] A steward travelling towards an assignment can report which train they have boarded and when they boarded it.
- [ ] The operator can see the reported travel information alongside the steward's en-route status.
- [ ] The steward can update the information if they change trains or their journey changes.
- [ ] Travelling on a train towards an assignment is clearly distinguished from being assigned to work onboard that train.
- [ ] If reliable data is available, expected arrival and delay information can be presented without requiring repeated manual status updates.

### PBI information

| Field | Value |
| --- | --- |
| Epic | A-EP4 Steward self-localization and status |
| Track | cross-team |
| Type | feature |
| Size | L for manual functionality; re-estimate automatic tracking separately |
| Priority | To refine |
| Provenance | AAU-tilføjet (ingen kilde-story) |
| Dependencies | Existing status reporting, scenario data and #507 |

### Questions for Metro

- How are individual shuttle trains identified?
- Is there an existing source of train identity, movement and delay information?
- Which travel information does the operator actually need?
- Would reporting the train and boarding time be sufficient?
- How can the information be provided without unnecessarily tracking employees or requiring frequent manual updates?
- What should happen when a steward changes between train and station assignments?

Automatic train identification and ETA calculation should be investigated separately before being treated as required functionality.

### Related feedback

I-08, I-24, I-29; SW-18, SW-19, SW-51; OP-S03; TEAM-10.

---

## Suggested PBI 4 – Clear and accessible steward communication

### User story

As a steward, I want an accessible and understandable way to communicate and retrieve important messages, so that I can stay informed while working without relying entirely on the radio.

### Background

The stewards saw more value in the chat functionality than we had originally expected.

They explained that radio communication may be missed during breaks, when visiting the toilet or when listening to another radio channel.

Having written information available afterwards would therefore be useful.

S2 found the chat difficult to locate, and S3 was confused because messages sent by other stewards looked like messages he had sent himself.

S1 also raised the issue of dyslexia and suggested supporting speech-to-text.

We discussed a shared discussion chat where relevant stewards could communicate with each other.

This is different from the operator-only AllChat announcement channel registered in MET-A-032.

O1 also wanted to communicate with stewards who had not yet arrived at their selected station.

### Acceptance criteria

- [ ] The steward can easily access relevant chats from the main application workflow.
- [ ] Unread messages are clearly indicated.
- [ ] Messages sent by the current steward are visually distinguishable from messages sent by other people.
- [ ] The sender of a message can be identified.
- [ ] Relevant messages remain accessible after their original notification has been dismissed.
- [ ] Operator announcements are clearly distinguishable from ordinary conversations.
- [ ] Stewards can use speech-to-text when composing a message, either through supported device functionality or an in-app microphone.
- [ ] Dictated messages can be reviewed and edited before sending.
- [ ] A shared discussion chat is available to the agreed group of stewards.
- [ ] Relevant communication can take place before the steward arrives at their assignment.
- [ ] The operator can identify whether the sender is assigned to a station or train, where relevant.
- [ ] Chat access and message recipients follow the communication rules agreed with Metro.

### PBI information

| Field | Value |
| --- | --- |
| Epic | A-EP5 Low-radio dispatch |
| Track | cross-team |
| Type | feature |
| Size | XL |
| Priority | To refine |
| Provenance | AAU-tilføjet (ingen kilde-story) |
| Dependencies | Existing chat functionality, MET-A-029 and MET-A-032 |

### Questions for Metro

- Who should be able to participate in the shared discussion chat?
- Should stewards be able to send messages directly to each other?
- Which station conversations should a steward be able to access before arriving?
- Should chat be available outside an active scenario?
- Which information must be communicated over radio rather than chat?
- How long should messages remain accessible?
- Does the existing Android keyboard provide suitable speech-to-text functionality?

D-16, concerning incorrect message sender presentation, is an independent usability defect and can be registered separately from this larger proposal.

### Related feedback

D-03, D-11, D-16; I-04, I-14, I-27, I-33; SW-23–32, SW-47; OP-14, OP-20, OP-23–25.

---

## Suggested PBI 5 – Operator dashboard suited to active scenarios

### User story

As an operator, I want the dashboard to adapt to what I am currently doing, so that I can focus on the information most relevant to selecting or coordinating a scenario.

### Background

O1 liked the general design of the operator dashboard, but explained that his information needs change once a scenario is activated.

The map is particularly useful when selecting and understanding a scenario. During an active scenario, he would rather use more of the screen for staffing, communication and operational progress.

He wanted to be able to follow several relevant station chats simultaneously, rather than constantly opening and closing individual conversations.

He also suggested using the map more actively by clicking on a station to open its chat.

The operator proposed making the dashboard more modular so that the different components could be rearranged or resized.

His design proposal is available in [operator-feedback.md](operator/operator-feedback.md).

Sorting station chats and adding operator announcements have already been registered in #509 and MET-A-032. This proposal concerns the larger dashboard improvements.

### Acceptance criteria

- [ ] The dashboard provides a layout suited to scenario selection and a layout suited to active-scenario coordination.
- [ ] The operator can minimise and expand the map or access it separately where appropriate.
- [ ] Staffing information focuses on the locations relevant to the active scenario.
- [ ] Several relevant station chats can be monitored without repeatedly opening separate conversations.
- [ ] Selecting a station on the map opens the corresponding chat.
- [ ] The operator can see staffing information while using the chat.
- [ ] Steward identities and assignments are presented where relevant to coordination.
- [ ] Staffing numbers and map indicators are readable on the intended screens.
- [ ] Relevant stations and information are ordered according to their operational relevance.
- [ ] The layout reduces unnecessary scrolling and navigation.
- [ ] Dashboard components can be rearranged or resized where agreed.
- [ ] A clock is visible on the dashboard.
- [ ] Agreed operational task progress can be displayed if the reporting requirements in suggested PBI 6 have been clarified with Metro.

### PBI information

| Field | Value |
| --- | --- |
| Epic | A-EP3 Shared situational overview |
| Track | frontend |
| Type | feature |
| Size | XL |
| Priority | To refine |
| Provenance | AAU-tilføjet (ingen kilde-story) |
| Dependencies | Existing operator dashboard, MET-A-032, #507, #508, #509 and agreed task reporting requirements |

### Questions for Metro

- What are the available screen sizes and resolutions in the control room?
- Would two predefined layouts be sufficient, or does the operator need to configure the layout freely?
- Which information should always remain visible?
- How many station chats would the operator realistically want to monitor simultaneously?
- Should the map be collapsible, resizable or available in a separate window?
- Which operational progress information is actually needed?

The proposed dashboard design has not been evaluated with additional operators.

### Related feedback

D-12, D-13; I-10, I-11, I-16–18, I-26; OP-01–10, OP-16, OP-22, OP-29.

---

## Suggested PBI 6 – Clear scenario instructions and agreed operational progress

### User story

As a steward, I want to immediately understand what has happened and what I am expected to do when a scenario starts, so that I can react correctly and prepare for my assignment.

### Background

S2 wanted the active scenario to be much clearer, particularly when a scenario changes.

S1 wanted more precise information about the assignment, including whether he needs to put on a vest, find equipment or redirect passengers in a particular way.

We discussed making the most important information particularly prominent when a scenario starts, so that the steward does not have to navigate through several screens or read a long description to understand what is happening.

However, S2 also explained that experienced stewards generally know their routine responsibilities and do not need to read them repeatedly.

The operator wanted to follow the completion of individual steward tasks.

This creates a potential conflict because the operator benefits from additional visibility, while the steward has to spend additional time interacting with the application.

Showing the existing station tasks while en route has already been registered in #510. This proposal concerns the wider scenario information, additional preparation details and clarification of operational reporting.

### Acceptance criteria

- [ ] When a scenario starts, the steward is presented with a prominent and understandable explanation of what has happened.
- [ ] The scenario name or number, affected area and reason are clearly visible where the information is available.
- [ ] The steward can understand whether the scenario affects them and whether they need to take an assignment.
- [ ] The relevant assignment and expected actions are clearly presented.
- [ ] When a scenario changes, the application explains what has changed and whether the steward needs to react differently.
- [ ] Relevant preparation requirements and equipment are included where specified by Metro.
- [ ] Information about how passengers should be redirected is clearly available.
- [ ] Detailed instructions remain accessible without requiring experienced stewards to acknowledge every routine task.
- [ ] The application distinguishes between scenario activation, preparations and established operation using states agreed with Metro.
- [ ] Metro clarifies which operational milestones require explicit confirmation and which tasks can remain informational.
- [ ] Any agreed task reporting provides useful information to the operator without unnecessarily increasing the steward's phone use.
- [ ] Safety-relevant task descriptions and instructions are supplied or approved by Metro.

### PBI information

| Field | Value |
| --- | --- |
| Epic | A-EP6 Decision support: classification and checklists |
| Track | cross-team |
| Type | feature |
| Size | L – re-estimate after clarification |
| Priority | To refine |
| Provenance | AAU-tilføjet (ingen kilde-story) |
| Dependencies | MET-A-021, MET-A-033, #510 and clarification with Metro |

### Questions for Metro

- What information should a steward receive immediately when a scenario starts?
- How should changes to an active scenario be communicated?
- Which task descriptions require incident-specific instructions?
- Which operational milestones actually need confirmation?
- Would an overall readiness confirmation be sufficient?
- Does the operator need information about individual tasks for coordination, or is the purpose employee oversight?
- How can additional reporting be introduced without interfering with passenger assistance?

The earlier decision to display tasks rather than implement safety-relevant checklists should be respected.

The operator's request for individual task reporting does not automatically override that decision. Further reporting functionality should only be introduced after clarification with Metro.

See [stakeholder-analysis.md](stakeholder-analysis.md) for the discussion of the conflicting needs.

### Related feedback

D-04; I-06, I-09, I-20, I-25, I-28; SW-08, SW-33–38, SW-42, SW-49; OP-05, OP-29.

---

## Suggested PBI 7 – Arrival reminders and intuitive mobile interactions

### User story

As a steward, I want the application to remind me when a status update is needed and make its interactions easy to understand, so that I can focus on my work rather than my phone.

### Background

S3 explained that stewards may forget to check in once they arrive at a station because they are already occupied with their responsibilities.

He suggested having recurring reminders while the steward is still registered as en route, for example every 5–10 minutes until they confirm arrival.

During the test, S3 was also confused by the grey confirmation slider before choosing a station. He repeatedly attempted to dismiss a notification banner by swiping upwards.

S1 raised accessibility considerations, including the need to interact with the phone while wearing gloves.

The scenario alarms and check-in/out confirmation sounds have already been registered in MET-A-033. This proposal concerns the remaining reminders and mobile interaction improvements.

### Acceptance criteria

- [ ] A steward who remains registered as en route receives a reminder to confirm arrival at an agreed interval.
- [ ] Arrival reminders stop when the steward checks in or the assignment is cancelled.
- [ ] Reminders are updated appropriately when the steward is redirected.
- [ ] Notification banners use a familiar or clearly explained dismissal gesture.
- [ ] Dismissing a notification does not remove access to important information.
- [ ] The confirmation slider is hidden or clearly inactive until the steward has made the required selection.
- [ ] The wording of confirmation controls makes it clear what the steward is confirming.
- [ ] Successful, pending and failed status updates are clearly distinguishable.
- [ ] Staffing numbers, status labels and other relevant information are readable without relying solely on colour.
- [ ] The revised interactions are checked on the intended mobile devices for accessibility and use under field conditions, including when the steward is wearing gloves.

### PBI information

| Field | Value |
| --- | --- |
| Epic | A-EP4 Steward self-localization and status |
| Track | mobile |
| Type | feature |
| Size | M |
| Priority | To refine |
| Provenance | AAU-tilføjet (ingen kilde-story) |
| Dependencies | Existing status reporting and MET-A-033 |

### Questions for Metro

- How frequently should a steward be reminded to confirm arrival?
- Should the reminders use sound, vibration or both?
- How should reminders behave when the phone is locked or silent?
- When would a reminder interfere unnecessarily with the steward's work?
- How can we improve accessibility without introducing additional steps?

The suggested 5–10 minute reminder interval came from S3 and has not been agreed as an operational requirement.

### Related feedback

D-05–07, D-15; I-21; SW-39–46.

---

## Smaller remaining improvements and defects

Not all usability feedback needs to become a larger PBI. Some of the following changes can be handled independently as smaller issues.

| Change | Feedback from | Suggested follow-up |
| --- | --- | --- |
| Correct inconsistent staffing colours and missing yellow en-route status | S3, O1 | Investigate D-02 and D-08, including whether they share a cause with #507. |
| Distinguish other stewards' messages from one's own | S3 | Register or link independent defect D-16; also related to suggested PBI 4. |
| Make staffing numbers and map indicators larger | S3, O1 | Small UI improvement related to suggested PBIs 2, 5 and 7. |
| Improve readability of station names | Steward feedback | Small UI improvement related to the map. |
| Make the affected-stations list easier to find | S2 | Independent UI improvement. |
| Send operator chat messages by pressing Enter | Later team follow-up | Independent UX issue. Retain the Send button and prevent empty messages from being sent. Consider Shift+Enter for multiline messages. |
| Make the dedicated scenario-switch functionality easier to understand | O1 observation | Investigate D-09. O1 did not use the dedicated switch workflow, but this does not establish a technical failure. |
| Clarify the purpose of scenario suggestions | O1 | Further usability investigation related to MET-A-019. |
| Explore structured scenario suggestion inputs using train stop and DID information | O1 | Further investigation related to MET-A-019. |
| Evaluate whether scenario suggestions are more relevant to M3/M4 | O1 | Requires feedback from M3/M4 operators. |
| Clarify when radio, chat and broadcasts should be used | Both roles | Discussion with Metro before expanding communication functionality. |
| Verify offline behaviour | Test limitation | Further testing of existing functionality. |

The smaller improvements should not automatically be added to completed or existing PBIs. If selected for implementation, they can be registered independently to keep the original PBI scope manageable.

---

## Other feedback to retain for future development

The following feedback was also collected during the usability evaluation, but concerns broader operational systems, additional stakeholders or functionality outside the current application scope.

We retain it here so it is available during handover rather than disappearing from the documentation.

| Feedback | Who raised it | Consideration |
| --- | --- | --- |
| Communication with PIO | S1 | Would introduce additional participants and communication responsibilities. |
| Reporting broken ticket machines, escalators and elevators | S1, S3 equipment knowledge | Explore whether equipment reporting belongs within this application. |
| Equipment identification | S3 | Escalators have identifiers at the top, ticket machines have identifiers at the bottom, and elevators are referred to by direction. This may be relevant if equipment reporting is introduced. |
| More accurate passenger display information | S1 | Concerns broader Metro passenger information systems. |
| Larger and more readable text on passenger displays | S1 | Should be communicated to the relevant Metro stakeholders. |
| English labelling of Copenhagen Airport | S1 | Passenger information improvement outside the current application. |
| Better coordination of simultaneous train and station announcements | S1 | Broader operational communication consideration. |
| Longer pilot period before relying on the application | S1 | Relevant to deployment, adoption and operational evaluation. |
| Reinforcing check-in habits through existing work procedures | S2 | Operational adoption consideration rather than necessarily new functionality. |

---

## Design considerations across all suggested PBIs

The usability evaluation also gave us several insights that should influence the general design of the application.

### Minimise unnecessary phone interaction

Stewards aim to remain attentive and available to passengers.

The application should provide necessary information without requiring repeated interactions or confirmations of routine activities.

### Make important information persistent

Radio messages and phone notifications may be missed.

Relevant written information should remain accessible after the original announcement, especially when it affects the steward's work or ability to assist passengers.

### Consider accessibility and field conditions

The application should be understandable and usable by employees with different reading abilities and under different working conditions.

This includes readable text, clear status indicators, familiar interaction patterns and the ability to interact while wearing gloves.

Important information should not rely solely on colour.

### Distinguish between planned and actual operation

A map showing how a scenario is intended to operate is not necessarily showing actual train movements or live operational readiness.

Staffing, train information and scenario states should make this distinction clear.

### Respect both user groups

The stewards and operators have an equal stake in the product.

When additional information benefits one role but introduces additional work for the other, we should establish whether the information is operationally necessary and how it can be provided with the least unnecessary interaction.

See [stakeholder-analysis.md](stakeholder-analysis.md).

### Retain the successful parts of the application

Several participants understood the existing status reporting workflow quickly and responded positively to the general structure of the application.

Further development should preserve the simple interactions that worked well, rather than introduce unnecessary complexity.

### Retest the proposed changes

These suggestions are based on a usability test with three stewards and one M1/M2 operator.

The proposed solutions have not themselves been evaluated with the users.

Where possible, future development should include further evaluation with both roles, using the intended work phones and relevant control-room equipment.

## Conclusion

The usability test gave us useful feedback about how the application could better support the stewards and operator.

The remaining suggestions have been grouped into larger candidate PBIs so that they can be refined and prioritised without introducing a large number of small, overlapping backlog items.

The proposed sizes, dependencies and acceptance criteria are preliminary.

Before implementing the functionality, the next cohort should review the status of the existing issues, clarify the unresolved requirements with Metro and determine which suggestions are still relevant.

The original participant feedback remains the evidence behind these proposals.