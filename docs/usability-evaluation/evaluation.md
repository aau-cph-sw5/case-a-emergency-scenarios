# Usability test evaluation

Related issue: MET-A-027 (#26)

## Why we tested the application

Metro asked us to develop a system that supports stewards and operators during fallback scenarios. We already know that Metro wants this functionality. What we wanted to learn from the test was whether the way we chose to build it makes sense to the people who will use it.

Our focus was on the user experience of our proposed solution: what the participants understood immediately, what they liked, where they got confused and what we had misunderstood about their daily work. We did not attempt to prove that our application is faster or better than the existing Metro tools.

We tested three stewards (S1, S2 and S3) and one M1/M2 operator (O1) on 25 November 2026. We interviewed them before and after letting them interact with the application. The supplementary S3 observer notes and our subsequent usability team meeting gave us more detail about the same test, not additional participants.

See the [test protocol](test-guide/test-protocol.md), [interview guide](test-guide/interview-guide.md) and [raw observations](raw-observations.md) for the method and evidence. The individual requests are in [steward feedback](steward-feedback.md) and [operator feedback](operator/operator-feedback.md); proposed changes are collected in [findings](findings.md).

## What the users liked

| Part of our solution | What we learned |
| --- | --- |
| Choosing an assignment and reporting status | The stewards generally understood the workflow quickly. S2 specifically described check-in as easy and intuitive. |
| Reporting that a steward is on the way | Both roles saw value in knowing about an assignment before the steward arrives. O1 quickly understood this information. |
| Graphical overview | Both roles understood the purpose of the map and staffing information. S3 liked having readable station names. |
| Chat | Both roles saw more potential in written communication than we had originally expected. |
| Task information | S1 appreciated the idea of knowing what to prepare before arriving. S2 wanted information to remain available without getting in the way of familiar work. |
| Operator dashboard | O1 liked the overall structure, visual design and timestamps. He began exploring on his own and found activation, stand-down and incoming messages quickly. |
| Overall steward experience | S3 was described by the observers as very positively surprised, with relatively few readability and interaction problems. He did not see installing another app on his work phone as a problem. |

These observations support several of the design decisions we made. They do not establish that every participant completed every task independently, but they give us a useful indication of which parts of the application we should retain.

## What happened during the tasks

### Steward application

| Task | What we observed |
| --- | --- |
| Find a station and its task | Generally understood; S1 and S2 wanted relevant stations to stand out more, and S1 wanted more specific instructions. |
| Register en route | Generally understood, but multiple stewards could reserve the same staffing position. |
| Confirm arrival | A straightforward interaction for several participants. S3 was confused by the disabled slider before station selection and requested reminders to check in after arrival. |
| Understand coverage | The purpose was understood, but status colours and numbers caused confusion; S2 needed help finding the affected-stations list. |
| Scenario changes | Participants interacted with changes during facilitated tests. We did not establish that they would independently notice every change during normal work. |
| Chat | Useful to the participants, but S2 found it hard to find, S3 missed a message and had difficulty distinguishing other people's messages from his own. |
| Checkout | Generally understood; not every final system state was verified. |
| Offline behaviour | The controlled offline task was replaced by chat testing. Offline usability remains unverified. |

### Operator application

| Task | What we observed |
| --- | --- |
| Find and understand a scenario | O1 found the relevant scenario and inferred the meaning of staffing indicators. |
| Activate | Found independently. |
| Understand coverage | Quickly identified an en-route steward but noticed that the map did not show yellow. |
| Chat | Found an incoming message immediately. Wanted a less cumbersome way to reach other station chats. |
| End scenario | Quickly found stand-down. |
| Switch scenario | Stopped one scenario and started another instead of using the dedicated switch button. We do not know why. |
| Discover scenario changes | Not sufficiently observed. |

## What we learned about the work

### Station selection and the wider Metro overview serve different purposes

The stewards want to quickly find the station where they are needed. S1 and S2 wanted relevant stations to stand out, and S1 and S3 encountered duplicate assignments. O1 also wanted the system to prevent two people taking a position intended for one. However, S2 explained that sometimes extra staffing is needed. We therefore need a way to prevent accidental overbooking while allowing deliberate exceptions.

S2 also described a separate problem: stewards use different radio channels and may not hear about a scenario in another area, even when it affects the passengers they are helping. He wanted the application's start screen to show the entire Metro network and all active scenarios. The team proposed showing closed stretches, reversing stations and running routes so stewards can understand what is happening outside their own assignment.

We should not confuse these two needs. A network overview can show the wider situation, while an assignment list can focus on stations requiring staffing. The working-zone idea came from our team and has not been tested or agreed with Metro. A working zone is not the same as a steward's actual location.

### Task information should help the steward prepare, not get in the way

S1 wanted more precise instructions before arriving, so he could prepare equipment, tools or a vest on the way. We also noted that passenger redirection should be particularly clear. S2 explained that experienced stewards often know the standard procedures and do not need to read them repeatedly.

O1, on the other hand, wanted to see each task being completed. This could give him useful information about outstanding preparations, but it would also require more interaction from the steward. The stewards try to avoid having their phones out unnecessarily because it can look as if they are inattentive to passengers, even when using them for work.

We should distinguish between making instructions available and requiring a report after every task. See the [stakeholder analysis](stakeholder-analysis.md) for the conflict between the operator's desire for oversight and the stewards' need to focus on their work.

### The different stages of a scenario

The meeting notes describe different timeframes. S1 mentioned being expected to reach a stopped train within five minutes. A team member recalled a steward often reaching a station and completing local preparations after around 15 minutes, with around 15–20 minutes before the scenario is properly running and people are in position. O1 described the wider setup, including shuttle operation, as sometimes taking around an hour.

These are reported examples of different operational activities, not measured application timings or agreed service targets. They should not be averaged or treated as contradictory measurements of the same event. They help explain S3's request to know when a scenario is actually running, rather than only when it has been activated. The exact stages and responsibilities need clarification with Metro.

S3 also wanted to register on a shuttle train as an assignment, because a steward may be required on board. S1 wanted a visual indication of shuttle movement on the map. S2 explained that stewards currently report which train they board and when over the radio, which helps the operator anticipate arrival and delays. Our team discussed automatic train identification and arrival estimates as a future idea, not something already implemented or validated.

### Chat is more important than we expected

Both roles saw a greater role for chat than we had initially understood. Written messages can remain available when a steward misses a radio call during a break or toilet visit. S2's cross-channel example also shows why information should remain accessible outside the immediate conversation.

S1 mentioned non-urgent communication with PIO and examples such as equipment faults and missing-person announcements. O1 wanted to send one-way announcements to all relevant stewards, for example to request additional help at a station. A shared discussion chat and an operator-only broadcast channel are different ideas and should not be treated as the same feature.

O1 also wanted station chats to be open or easy to reach, with staffed stations at the top and the ability to click a station on the map. S3 wanted other people's messages to look different from his own; O1 wanted clear sender information, including whether the sender is assigned to a station or a train. S1 raised dyslexia and the use of speech-to-text.

Both roles still want the radio for urgent operational communication. We need Metro to clarify which messages belong on the radio, in persistent chat or in a broadcast. Chat has not been validated as a replacement for urgent radio procedures.

### Notifications and mobile interactions

S1 and S3 wanted important information to be noticeable while the phone is in a pocket. S3 explained that ticket scanners make a loud sound, so stewards often silence their work phones. He suggested a distinct alarm when a scenario starts, and recurring reminders if a steward forgets to check in after arriving. Our team also discussed an alarm at scenario end. S1 wanted a confirmation sound after check-in and potentially a different sound at checkout.

We also observed that S3 repeatedly tried to swipe a notification banner upwards, tried to drag the map, and was confused by a grey confirmation slider before choosing a station. These are useful examples of where our design did not match familiar mobile interactions. Audible alerts, gestures, readability and accessibility should be considered together, especially when users have gloves on or are occupied with passengers.

### The operator dashboard should adapt to the work

O1 liked the general dashboard but wanted different information to take priority depending on whether a scenario is being selected or is already active. During an active scenario he wants staffing, station chats, task progress and train counts by Destination ID (DID) to be easy to see. He would like the map to be smaller or adjustable while still allowing him to interact with stations on it. A modular dashboard is therefore an idea worth exploring.

O1 also initially understood the incident search input as a message being sent to stewards. He suggested a structured interaction involving train stops and DIDs. We need to clarify whether he meant scenario selection, a structured message or both. His comments concern the user experience, not the accuracy of the recommendation functionality, and may not apply to M3/M4 operators.

## Quantitative observations

| Measurement | Stewards (3 participants) | Operator (1 participant) |
| --- | --- | --- |
| Time to identify the correct station separately | Not reliably recorded | Not applicable |
| Station selection and en route | Around/under 10 seconds (S3, combined) | Not applicable |
| Confirm arrival | 1 second (S3) | Not applicable |
| Understand coverage | 20+ seconds (S3) | 3 seconds |
| Scenario change and select a new station | 16 seconds (S3) | Not recorded |
| Find chat and write a message | 20+ seconds (S3, combined) | Not recorded |
| Checkout | 6 seconds (S3) | Not applicable |
| Find and understand scenario | Not applicable | 20 seconds |
| Error rate / independent completion rate | Cannot calculate reliably | Cannot calculate reliably |

The stewards often performed the basic interactions before we could reliably start or stop the timer. O1 explored the dashboard independently, which also made separate timings difficult to collect. The measurements above are individual observations, not averages. The chat measurement includes writing time, and the station selection measurement includes en-route registration. See [raw observations](raw-observations.md) for the original values and differences between the notes.

## Evaluation using ISO 9241-11

| Dimension | What the test tells us |
| --- | --- |
| Effectiveness | The core workflows were generally understood, but duplicate assignments, inconsistent coverage and some confusing interactions need attention. Independent completion was not consistently verified. |
| Efficiency | Several interactions appeared quick and required little explanation. Other interactions, particularly coverage interpretation and finding relevant chats, required more effort. We cannot calculate reliable overall timings. |
| Satisfaction | Both roles responded positively to several aspects of our solution. S3's overall reaction and O1's positive response to the dashboard support retaining the general design direction. No numerical satisfaction score was collected. |

## Research questions

| Question | Answer from the test |
| --- | --- |
| Can stewards quickly identify their station and tasks? | Generally understood, but standalone timings are unavailable and more relevant information was requested. |
| Can they report and understand their status? | The basic interactions were received positively; confirmation and staffing accuracy need attention. |
| Is the graphical overview understandable? | Its purpose was understood, but colours, numbers and navigation need improvement. |
| Are scenario changes clear? | Participants interacted with changes, but independent detection remains insufficiently tested. |
| Is offline information and its freshness understood? | Not sufficiently tested. |
| Do the workflows fit the stewards' work? | The general approach was received positively. Phone use, task preparation, chat and cross-area awareness need further consideration. |
| Does the operator dashboard provide a useful overview? | O1 liked it and found core interactions independently, but wanted a more focused, adjustable active-scenario layout and easier communication. |

## Limitations

Only three stewards and one M1/M2 operator participated. Some interactions were demonstrated or facilitated, and not every task was independently verified. We did not consistently record user errors or task boundaries, so no reliable aggregate timing or error rate can be reported. The supplementary notes improve the evidence for S3, but do not add another participant.

The scenarios were simulated and the working environment sometimes interrupted the tests. Personal Android phones were used because the intended university hardware was unavailable. The tested versions and notification configuration should be confirmed. We cannot generalise one operator's preferences to all operators or to M3/M4.

Our follow-up meeting produced possible solutions and a shortlist for the current sprint. Neither the ideas nor the shortlist constitute validated requirements. The proposed changes have not been retested.

## How we use the feedback in further development

The usability test gave us a better understanding of how the stewards and operator would use our application during their work.

Several parts of the existing workflow were understood quickly, and the participants generally responded positively to the solution. We therefore want to retain the simple interactions that worked well rather than redesign the entire application.

At the same time, the test showed us that some information needs to be easier to find and that the different roles have different expectations of the application.

In particular, we identified the importance of:

- Making scenario changes noticeable without requiring the stewards to keep their phones out.
- Making staffing information accurate and preventing unintended duplicate assignments.
- Helping stewards understand and prepare for their assignments before arrival.
- Making communication easier to access and reducing unnecessary navigation.
- Providing relevant operational information without hiding disruptions elsewhere on the Metro network.
- Balancing the operator's need for information with the steward's need to minimise phone interaction.

Following the usability test and integration discussions, we selected a number of improvements to register in the backlog.

These changes are documented in [sprint follow-up](usability-follow-up.md), and the corresponding GitHub issues are linked in [findings.md](findings.md).

The remaining suggestions have been grouped into larger candidate PBIs in [suggested-pbis.md](suggested-pbis.md), including the feedback behind them and the questions that need further clarification with Metro.

The stakeholder analysis in [stakeholder-analysis.md](stakeholder-analysis.md) explains why some requests require additional discussion before implementation.

The proposed improvements are based on the usability feedback, but the revised functionality has not itself been evaluated with the participants. We therefore cannot conclude from this test that the proposed changes will resolve all the identified usability problems.

## Conclusion

The test supports the general direction of our proposed solution. The participants understood several core interactions, liked the status reporting and graphical information, and saw meaningful uses for chat. We also learned where our design needs to better reflect their working conditions and responsibilities.

The most important refinements concern accurate staffing, relevant information, persistent communication and minimal interaction for the stewards. The operator's needs should inform what information is necessary, but we need to balance this with the work required to provide it.

See [findings](findings.md) for the full set of changes, [stakeholder analysis](stakeholder-analysis.md) for how we balance conflicting needs, and [sprint follow-up](usability-follow-up.md) for the smaller set we are currently considering. The quantitative acceptance criterion remains unresolved unless the Product Owner approves a change.
