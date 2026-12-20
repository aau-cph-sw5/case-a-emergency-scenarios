# Usability evaluation – sprint follow-up

Related issue: [MET-A-027 (#26)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/26)

## What we decided to work on

After going through the feedback from the usability test, we selected a number of changes that we think would improve the existing solution without introducing too much new functionality during the remaining sprint.

We want to keep the scope of our existing PBIs manageable rather than continually adding new requirements to them.

The following issues have been registered based on the usability feedback.

| Issue | What we want to change | Why |
| --- | --- | --- |
| [MET-A-032 – AllChat (#505)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/505) | Allow the operator to send a one-way announcement to all relevant stewards. | The operator wants to communicate information without having to write to each station separately. Stewards may also miss information communicated over the radio. |
| [MET-A-033 – Scenario alarms and status confirmation sounds (#506)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/506) | Add noticeable alarms when a scenario starts and ends, together with confirmation sounds when checking in and out. | Stewards often keep their phones in their pockets and need to notice important changes without constantly looking at the screen. |
| [Staffing limits and adjustments (#507)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/507) | Prevent unintended overstaffing and allow the operator to adjust the required staffing using plus and minus controls. | Multiple stewards should not take the same assignment when only one is required. However, S2 explained that additional stewards may sometimes be necessary. |
| [Display train counts per DID (#508)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/508) | Display how many trains should operate with each Destination ID. | The operator needs to understand the train distribution required by the scenario, rather than only seeing the DIDs. |
| [Sort operator station chats (#509)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/509) | Sort the station chats in a logical geographical order and put staffed stations first. | The operator explained that he would not have time to search through an unordered list of conversations during a scenario. |
| [Display station tasks while en route (#510)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/510) | Make existing station tasks visible as soon as the steward has selected the station and is on their way. | S1 wants to prepare for the assignment before arriving, for example by putting on a vest or finding the required equipment. |

## Related existing work

[MET-A-031 – Steward map parity with operator route and closure view (#461)](https://github.com/aau-cph-sw5/case-a-emergency-scenarios/issues/461) also addresses part of the feedback concerning the steward map.

The larger idea of an interactive, network-wide overview of all active scenarios remains a suggestion for future development. We should build on the existing map functionality rather than implement it again.

## Other defects

The usability test also identified problems that are not necessarily part of the remaining sprint.

For example, S3 experienced that messages from other stewards looked like messages he had sent himself. This should be registered as an independent defect.

See [findings.md](findings.md) for the complete list of observed defects and usability problems.

## Remaining suggestions

We received several other suggestions that would require more extensive changes or further discussions with Metro.

These have been grouped into larger candidate PBIs in [suggested-pbis.md](suggested-pbis.md).

The purpose is to make it easier for the next cohort to understand what the stewards and operator requested, why the changes would be useful and what still needs to be clarified.

Registering or suggesting a change does not mean that it has been implemented or evaluated with the users.