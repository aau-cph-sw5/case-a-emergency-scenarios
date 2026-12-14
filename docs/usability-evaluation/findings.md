# Usability test findings

Related issue: [MET-A-027 (#26)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/26)

This document contains the problems we identified during the usability test and the improvements suggested by the stewards, operator and usability team.

The feedback references indicate who raised each point. Where we have proposed a specific solution ourselves, this is distinguished from the original participant feedback.

Participant requests and their sources are documented in [steward feedback](steward-feedback.md) and [operator feedback](operator/operator-feedback.md).

Observations from the individual tasks are documented in [raw observations](raw-observations.md).

The changes selected for further work are documented in [sprint follow-up](usability-follow-up.md). Larger suggestions that we do not expect to address this semester are collected in [suggested PBIs](suggested-pbis.md).

The severity assessments below are provisional. We distinguish between functional defects, usability problems, reported concerns and suggestions for new functionality.

## Severity

We use the following severity levels when categorising defects
and usability problems.

| Severity | Description |
| --- | --- |
| Critical | May lead to the user misunderstanding an important station or task assignment. |
| High | Prevents or significantly delays an important action. |
| Medium | Causes confusion or an error that the user can recover from. |
| Low | Minor issue that does not significantly affect task completion. |

The severity levels below are our initial assessment and can be
changed during backlog refinement.

## Defects and usability problems

| ID | Finding | Classification / severity | Evidence | Expected behaviour or follow-up | Issue |
| --- | --- | --- | --- | --- | --- |
| D-01 | Duplicate station reservations and check-ins | Functional defect / High | S1, S3; O1 confirmed expected behaviour | Prevent reservations beyond required staffing. Count stewards who are en route towards reserved positions without showing them as having arrived. Allow the operator to deliberately increase or decrease required staffing when additional assistance is needed. | [#507](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/507) |
| D-02 | Confusing station coverage status | Observed problem / High | S3 | Coverage indicators and counts should agree and distinguish missing, en-route, arrived and excess staffing. Investigate whether D-01 causes this. | Pending |
| D-03 | Chat discoverability | Usability problem / Medium | S2, S3 | Make chat easy to find and unread messages noticeable. | Pending |
| D-04 | Scenario and station visibility | Usability problem / Medium | S1, S2 | Make the active scenario identifier and relevant staffing stations easier to find. Clearly communicate what is happening and what the steward needs to do. | Related work: [MET-A-031 (#461)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/461); further work suggested |
| D-05 | Unclear confirmation buttons | Usability feedback / Medium | S3 | S3 did not know he had to choose a station first. Hide or tone down the grey slider until a station is selected; explain the action and confirm success (I-05). | Pending |
| D-06 | Staffing number readability | Usability feedback / Medium | S3 | Make counts readable and understandable without relying solely on colour. | Pending |
| D-07 | Notification visibility | Reported concern / High, verify | S1, S3 | Investigate notification behaviour on locked and silent work phones. Provide noticeable scenario alarms and clear confirmation of status changes. | Related improvement: [MET-A-033 (#506)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/506) |
| D-08 | Missing yellow en-route status on operator map | Observed defect / High | O1, task 3 | Make map status consistent with staffing overview. Investigate with D-02. | Pending |
| D-09 | Dedicated switch workflow not used | Observed usability problem / Medium | O1, task 6 | Investigate why O1 stopped and restarted instead of using Switch. This does not establish a technical failure. | Pending |
| D-10 | Station chat ordering | Usability problem / Medium | O1, after-interview Q2 | Put staffed stations first and order stations logically so the operator does not have to search through an unordered list of chats. | [#509](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/509) || D-11 | Unclear message sender assignment | Usability problem / Medium | O1, supplementary G | Distinguish station and train assignments and identify the sender appropriately. | Pending |
| D-12 | Navigation between station chats | Workflow limitation / Medium | O1, supplementary H/I; Q1 | Allow monitoring relevant chats without repeatedly opening individual views (I-11). | Pending |
| D-13 | Small operator map staffing indicators | Usability feedback / Medium | O1, task 4 | Improve readability on the intended dashboard. | Pending |
| D-14 | Map cannot be dragged | Observed usability problem / Medium | S3, supplementary notes | Allow the steward to pan the map to view other stations. | Pending |
| D-15 | Banner dismissal is confusing | Observed usability problem / Medium | S3, supplementary notes | S3 repeatedly swiped upwards; support or explain a familiar dismissal gesture. | Pending |
| D-16 | Other stewards' messages look like one's own | Observed usability problem / Medium | S3, supplementary notes | Make own messages visually distinct and identify other senders. | Pending |

### Reproduction of the main functional findings

#### D-01 – Duplicate reservations

Activate a scenario with a station requiring one steward.

Register en route on one device, attempt the same reservation
and check-in on a second device, and compare both clients with
the operator dashboard.

Repeat with simultaneous selections.

Check offline queued reports against ADR 0013 and ADR 0015.
Server-side validation is a proposed approach.

#### D-02 / D-08 – Coverage status

Compare the map and staffing overview after en-route registration
and arrival.

Repeat with multiple stewards assigned to the same station.

Verify whether the two display problems share a cause.

#### D-03 – Chat discoverability

Ask a user unfamiliar with the interface to find chat without
hints, then send a message and observe whether it is noticed.

### Evidence references

- D-01: S1 Forsøg 1, 05:51–09:44; S3 Nørreport, 08:18–10:59;
  S2 interview feedback regarding additional staffing;
  O1 after-interview, questions 4 and 6.
- D-02: S3 Nørreport, 06:25–10:59; S3 timing notes: coverage
  task took more than 20 seconds.
- D-03: S2 after-interview; S3 Nørreport, 18:43–19:04.
- D-04: S1 after-interview, 19:47–20:35; S2 usability tests;
  S2 after-interview.
- D-05: S3 Nørreport, 05:46–06:07.
- D-06: S3 Nørreport, 12:53.
- D-07: S1 after-interview, 03:35–08:55 and 15:08–17:08;
  S3 Nørreport, 02:39–04:26 and 18:43–19:04.

Operator findings D-08–D-13 refer to the task and interview
question numbers in the table above.

- D-05, D-14–16 and I-21: S3 supplementary observer notes, p. 2. These notes also confirm D-01, D-02 and D-07.
- D-10, I-07, I-12, I-15–16 and I-22–26: usability team meeting notes, with participant attribution in the feedback registers.

## Improvement suggestions

The following suggestions are based on the usability test and our subsequent discussions within the usability team.

Some changes have been registered in GitHub, while others are suggestions for future development. A registered issue is not necessarily implemented, and a suggested improvement is not an approved requirement.

| ID | Proposal | Feedback | Backlog follow-up | Details |
| --- | --- | --- | --- | --- |
| I-01 | Distinct scenario start and end alarms | SW-01–03, SW-06; TEAM-01 | [MET-A-033 (#506)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/506) | Stewards need to notice when a scenario starts or ends, including when their phone is locked or in their pocket. Important alerts should be distinguishable from ordinary messages. |
| I-02 | Daily steward working zones | TEAM-02; OP-T01; later team refinement | Suggested PBI 1 | Let stewards select their working zone when starting their working day or shift and change it if they move elsewhere. A working zone indicates their assigned area, not their confirmed physical location. |
| I-03 | Filter available assignments | TEAM-03; OP-T02 | Suggested PBI 1 | Only offer staffing assignments relevant to the steward's working zone that still require additional staff. Retain the steward's current assignment and access to general operational information. The operator should also be able to focus on locations relevant to staffing. |
| I-04 | Speech-to-text in chat | SW-28, SW-41; TEAM-05 | Suggested PBI 4 | Make it easier for employees with dyslexia to write messages. Investigate existing Android keyboard dictation before introducing an additional microphone feature. |
| I-05 | Audible status confirmation | SW-04; TEAM-06 | [MET-A-033 (#506)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/506) | Play a confirmation sound after successful check-in and checkout so the steward knows that the action has been registered. Failed or pending requests should not produce a successful confirmation sound. |
| I-06 | Pre-arrival task information | SW-33, SW-34, SW-38; TEAM-07 | [#510](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/510); wider improvements in suggested PBI 6 | S1 wants to see what the assignment involves before arriving. Show the existing station tasks while the steward is en route, with further preparation information where provided by Metro. |
| I-07 | Flexible staffing | SW-17; OP-S06; TEAM-08 | [#507](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/507) | S2 explained that extra stewards may sometimes be needed. We propose plus and minus controls so the operator can deliberately adjust required staffing without allowing accidental overbooking. |
| I-08 | Expected arrival information | SW-18, SW-51; OP-S03; TEAM-10 | Suggested PBI 3 | S2 explained that stewards currently communicate when they board a train and which train they are on. Explore reporting this in the application, with possible future ETA and delay information. |
| I-09 | Operational readiness | SW-35; OP-S16 | Suggested PBI 6 | Distinguish between a scenario being activated and its operation actually being established. These are not necessarily the same point in time. |
| I-10 | Active-scenario dashboard | OP-01–03 | Suggested PBI 5 | Change the operator dashboard to focus on the affected area, staffing and coordination after activation. The map is particularly useful when selecting a scenario, but O1 would prefer to use some of that space differently once it is active. |
| I-11 | Simultaneous chats and task progress | OP-04–05 | Suggested PBIs 5 and 6 | Make relevant station chats and agreed task progress visible together so the operator does not need to navigate between several views. |
| I-12 | One-way broadcasts | OP-18–19; team meeting notes | [MET-A-032 (#505)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/505) | Allow the operator to send one announcement to all intended stewards. Examples include asking for additional assistance or communicating information about a missing person. |
| I-13 | Steward redirection | OP-13; later team refinement | Suggested PBI 1 | Allow the operator to redirect an individual steward or request assistance from someone outside the affected working zone. Clarify how the steward acknowledges the assignment and how existing reservations are handled. |
| I-14 | En-route communication | OP-14 | Suggested PBI 4 | Allow relevant written communication with stewards before they arrive at their assignment. |
| I-15 | Train counts and DID information | OP-26–28 | [#508](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/508) | Display how many trains should operate with each Destination ID and the total number required by the scenario. Planned train counts should not be confused with live operational data. |
| I-16 | Station ordering | OP-06, OP-21 | [#509](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/509); wider dashboard improvements in suggested PBI 5 | Put staffed stations at the top of the chat list and order the stations logically. The operator should not have to search through an unordered list during a scenario. |
| I-17 | Dashboard clock | OP-09 | Suggested PBI 5 | Display a clock on the operator dashboard. |
| I-18 | Configurable dashboard | OP-02, OP-08 | Suggested PBI 5 | Explore a more modular dashboard where relevant components can be rearranged, minimised or expanded. |
| I-19 | Structured scenario suggestions | OP-30–31 | Further investigation, related to MET-A-019 | O1 suggested using more structured information, such as selecting a stopped train and its DID. The purpose of the current suggestion feature was not immediately clear to him. Explore whether it would be more relevant to M3/M4 operators. |
| I-20 | Individual task completion | OP-05, OP-29 | Suggested PBIs 5 and 6 | O1 wants to follow individual task completion. Before introducing additional confirmations, establish which information is operationally necessary and how it can be provided without unnecessary phone interaction. |
| I-21 | Arrival reminders | SW-44 (S3) | Suggested PBI 7 | S3 suggested recurring reminders when a steward has not confirmed arrival, as employees may forget to check in while carrying out their work. He suggested an interval of 5–10 minutes; the actual interval needs clarification. |
| I-22 | Shared network map | SW-13–14, SW-52 (S2); later team refinement | Related work: [MET-A-031 (#461)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/461); suggested PBI 2 | Let all stewards see and explore the entire Metro network, including active scenarios outside their own working zone. Show relevant routes, closures and operational changes using the available scenario data. |
| I-23 | Operator warnings | TEAM-09; later team refinement | Suggested PBI 2; related to [MET-A-032 (#505)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/505) | Explore persistent warnings associated with a station or area on the map. This could include disruptions in another area that may cause additional passengers to arrive at the steward's station. |
| I-24 | Shuttle visualisation and train assignments | SW-19 (S3), SW-48 (S1) | Suggested PBIs 2 and 3 | Visually represent shuttle operation and allow stewards to take staffing assignments onboard trains. These are related but separate functions. |
| I-25 | Passenger redirection instructions | SW-49; TEAM-11 | Suggested PBI 6 | Make it clear where passengers should be directed during a scenario. The individual requester was not recorded in the team notes. Instructions must come from or be approved by Metro. |
| I-26 | Open chat from map | O1; team meeting notes | Suggested PBI 5 | Allow the operator to click on a station on the map and open the corresponding conversation directly. |
| I-27 | Shared discussion chat | SW-30; TEAM-12 | Suggested PBI 4 | Explore a shared discussion chat for relevant stewards. This is different from the one-way announcement channel requested by the operator. |
| I-28 | Immediately understandable scenario information | S1, S2; later team refinement | Suggested PBI 6 | When a scenario starts or changes, prominently explain what has happened, whether it affects the steward, where they are needed and what they should do. |
| I-29 | Manual train travel reporting | S2; later team refinement | Suggested PBI 3 | Allow a steward travelling towards an assignment to report which train they have boarded. Distinguish travelling on a train from being assigned to staff that train. |
| I-30 | Keyboard shortcut for sending messages | Later team follow-up | Independent UX improvement | Allow the operator to send a chat message by pressing Enter, while retaining the existing Send button. |
| I-31 | Visual indicators for different disruption types | SW-48 (S1); later team refinement | Suggested PBI 2 | Use understandable visual indicators to explain what is happening. Examples include a train moving back and forth during shuttle operation or a symbol representing a broken door. Only display information supported by the available data. |
| I-32 | Individual assignments outside working zones | Later team refinement; builds on SW-17, OP-13 | Suggested PBI 1 | Allow the operator to request help from a specific steward outside the affected working zone when additional staffing is needed. |
| I-33 | Clear identification of chat participants | SW-47 (S3), OP-20; D-11, D-16 | Suggested PBI 4; independent defect to register | Clearly distinguish the current user's messages from messages sent by other people. Where relevant, show whether the sender is assigned to a station or train. |

The full proposals for future functionality, including draft user stories and acceptance criteria, are available in [suggested-pbis.md](suggested-pbis.md).

The suggested PBI numbers refer to the sections in that document. They are not official MET-A backlog IDs.

## Other feedback and scope

The participant feedback registers retain additional requests that
are not yet refined, including PIO communication, shuttle train
assignments, cross-area information and passenger information.

They should not automatically become sprint scope.

## Backlog follow-up

After reviewing the usability feedback, we selected a number of improvements to register in the backlog.

The issues are listed in [sprint follow-up](usability-follow-up.md), together with an explanation of why the changes were selected.

The remaining feedback has been grouped into larger candidate PBIs in [suggested-pbis.md](suggested-pbis.md) for future development and handover.

### Defect registration

D-01 has been registered as [#507 – Enforce staffing limits and allow staffing adjustments](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/507).

D-16 is another independent usability defect identified during the test and should be registered separately if it has not already been addressed.

D-02 and D-08 should also be investigated. They concern inconsistent staffing and coverage indicators and may share an underlying cause with the staffing defect. We should avoid registering the same underlying problem several times.

Registering a defect does not require us to fix it during the current sprint.

### Further refinement

The remaining suggestions should be discussed with the Product Owner and, where possible, the stewards and operators before implementation.

We want to preserve the parts of the existing workflow that worked well while improving the areas that caused confusion or unnecessary interaction.

The proposed solutions and severity assessments have not been independently validated with the participants after the usability test.