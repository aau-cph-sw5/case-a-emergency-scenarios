# Issue Guidelines

We use two shared boards across all three teams that build Case A.

<table>
<tr><td><b>Project: Case A. Emergency Scenarios</b></td><td></td></tr>
<tr><td>The product backlog. This is where the MET-A-xxx issues lie: the features that constitute the product itself, as well as the sub-issues we create for given items, with good and correct parent/children relationships.</td><td>https://github.com/orgs/aau-cph-sw5/projects/3</td></tr>
</table>

<table>
<tr><td><b>Project: Management</b></td><td></td></tr>
<tr><td>For administrative tasks: everything that is about moving the project itself forward rather than the product, for example repo/tooling setup, meeting notes and presentations.</td><td>https://github.com/orgs/aau-cph-sw5/projects/10</td></tr>
</table>

## Create issues via templates

Always use "New issue" or "Create sub-issue" and select a template. This gives you the right fields, and the <code>case:A</code> label is set automatically. Read CONVENTIONS.md in semester-docs before creating an issue.

<table>
<tr><td><b>Product Backlog Item</b></td><td><b>Sub-issue / Task</b></td><td><b>Defect Report</b></td></tr>
<tr><td>A new PBI: feature, tech work, spike, etc. Requires user story, acceptance criteria, epic, track, type, size, priority and provenance.</td><td>A smaller sub-task under an existing PBI, not an independent backlog item. Requires only "Done when" and track.</td><td>Report an error in the Case A solution.</td></tr>
</table>

## What does a good issue look like?

### What is a good title?

<table>
<tr><td><b>Short and specific</b></td></tr>
<tr><td>Describes what should happen, not how. For example <code>Show active incidents on the map</code> rather than <code>Map feature</code> or <code>Fix map</code>.</td></tr>
<tr><td><b>Issues</b></td></tr>
<tr><td>Starts with the backlog number followed by the title. For example <code>MET-A-003 Scenario state contract published and versioned</code>.</td></tr>
<tr><td><b>Defect reports</b></td></tr>
<tr><td>The defect report template starts with <code>[Bug]:</code>. Keep this title unless the defect is converted into or linked to a MET-A or MAN-A issue.</td></tr>
<tr><td><b>Sub-issues</b></td></tr>
<tr><td>Create the sub-issue through <code>Create sub-issue</code> under the parent issue. The sub-issue template sets the title prefix <code>Sub-issue of </code>; append the parent issue's number and a short description in parentheses. For example <code>Sub-issue of MET-A-003 (Stub server)</code>. This way you can always see which parent issue a sub-issue belongs to, also outside the board.</td></tr>
</table>

### What is a good description with success criteria? and why

<table>
<tr><td><b>User story (PBI)</b></td></tr>
<tr><td>Written as <code>As &lt;role&gt; I want &lt;goal&gt; so &lt;value&gt;</code>. For example <code>As steward I want to see my own position on the map, so I can navigate to the incident without radio contact</code>.</td></tr>
<tr><td><b>Acceptance criteria (PBI)</b></td></tr>
<tr><td>Written as <code>Given ... when ... then ...</code>. Each criterion must be able to be tested, fail in isolation and have a measurable threshold. No vague formulations.</td></tr>
<tr><td><b>Done when (sub-issue)</b></td></tr>
<tr><td>Sub-issues do not need a user story. Instead write one or more concrete conditions for when the task can be closed.</td></tr>
<tr><td><b>Size</b></td></tr>
<tr><td>XL and XXL must not be pulled into a sprint before they are split. Split them into sub-issues.</td></tr>
<tr><td><b>Done</b></td></tr>
<tr><td>When all criteria are fulfilled, the issue is Done.</td></tr>
</table>

### Use checklists

Divide the work into points that you can cross off. This way you and others can see how far an issue has progressed, without opening the code or asking.

<table>
<tr><td><b>Why</b></td></tr>
<tr><td>You can see immediately what is missing. Others can follow the progress. And GitHub shows for example <code>2 of 5 tasks</code> at the issue in the overview.</td></tr>
<tr><td><b>Where</b></td></tr>
<tr><td>In the description of an issue or sub-issue, for example under acceptance criteria or "Done when". It also works in pull requests and comments.</td></tr>
<tr><td><b>How to create one</b></td></tr>
<tr><td>Write <code>- [ ]</code> in front of each point. When the point is completed, you just click the box in the issue, so it becomes <code>- [x]</code>.</td></tr>
<tr><td><b>From point to sub-issue</b></td></tr>
<tr><td>If a point turns out to be larger than expected, you can hold the mouse over it and select "Convert to sub-issue". It will then become a sub-issue under the current issue.</td></tr>
</table>

Example of "Done when" in a sub-issue:

```markdown
- [ ] The stub server responds to GET /scenarios
- [ ] The response follows scenario state contract v1
- [ ] README describes how the server is started
```


### Remember now

<table>
<tr><td>
<ul>
<li>Remember to create sub-issues under the relevant parent issue, so they are linked correctly and count in the parent card's progress.</li>
<li>Remember to move it to Ready and In progress yourself. These are the team's decisions. Backlog and In review are set by the board itself (see "Who moves the issue?").</li>
<li>Remember to set <code>status:blocked</code> and/or <code>needs:metro</code>, if the issue is waiting for something.</li>
<li>Remember to move the issue to "Done" when the pull request is merged and all acceptance criteria are demonstrated. "In review" is set by the board itself, when the pull request is linked.</li>
<li>Remember to link the pull request to the issue under <b>Development</b> in the right side of the pull request (see the example under "Pull requests must be linked to their issue").</li>
<li>Use <code>NO-PBI</code> in the pull request title and PR context when there is no associated PBI. This includes work for a <code>MAN-A</code> management issue, because the pull request title check does not accept <code>MAN-A</code> in the ticket field.</li>
</ul>
</td><td></td></tr>
</table>

## Issue and Sub-issue life cycle

This is how an issue moves through the different statuses, from when it is created until it is Done.

```mermaid
classDiagram
direction LR
    class Backlog {
        Created
        Missing refinement
    }
    class Ready {
        Definition of Ready fulfilled
        Can be pulled into sprint
    }
    class InProgress["In progress"] {
        Pulled into sprint
        Active work in progress
    }
    class InReview["In review"] {
        Pull request opened
        Linked to the issue
        Acceptance criteria checked
    }
    class Done {
        Merged to development
        Definition of Done fulfilled
        Acceptance criteria fulfilled
    }
    class Blocked {
        Waiting for response
        Depends on another issue
    }
    Backlog --> Ready
    Ready --> InProgress
    InProgress --> InReview
    InReview --> Done
    Backlog ..> Blocked
    Blocked ..> Backlog
    InProgress ..> Blocked
    Blocked ..> InProgress
    InReview --> InProgress : Changes requested
    Done ..> InProgress : Reopened
```
  
### Who moves the issue?

The board moves an issue itself when something happens in GitHub. Ready and In progress are the team's decisions and are moved manually. You also move Done yourself for the time being (see the example below).

<table>
<tr><td><b>Status</b></td><td><b>How the issue gets there</b></td><td><b>Who</b></td></tr>
<tr><td>Backlog</td><td>A new issue is created or added to the board</td><td>Automatic</td></tr>
<tr><td>Ready</td><td>At refinement the team agrees that the Definition of Ready is fulfilled</td><td>Manually</td></tr>
<tr><td>In progress</td><td>At sprint planning it is pulled into the sprint. It is also moved automatically here when a reviewer requests changes, or the issue is reopened.</td><td>Manually</td></tr>
<tr><td>In review</td><td>You link your pull request to the issue under <b>Development</b> (in the right side of the pull request)</td><td>Automatic</td></tr>
<tr><td>Done</td><td>When the pull request is merged, you move the issue to Done. The issue will then close automatically.</td><td>Manually (for the time being)</td></tr>
<tr><td>Blocked</td><td>The issue is waiting for Metro or another issue. Also set the <code>status:blocked</code> label.</td><td>Manually</td></tr>
</table>


### Pull requests must be linked to their issue

When the pull request is linked to the issue, the reviewer can immediately see the user story and acceptance criteria, and the board moves the issue to In review.

Pull request titles must use this format:

```text
<type>: <description> [MET-A-<number>]
```

or:

```text
<type>: <description> [NO-PBI]
```

Allowed types are `feat`, `fix`, `docs`, `refactor`, `test`, and `chore`.
Use `NO-PBI` for pull requests with no associated PBI, including work for a
`MAN-A` management issue.

<table>
<tr><td><b>Example: issue #42, pull request to <code>dev</code></b></td></tr>
<tr><td>
<ol>
<li>Open the pull request. In the right side under <b>Development</b>: select #42. → #42 moves itself to <b>In review</b>.</li>
<li>The pull request is merged. → #42 remains in In review. It does <b>not</b> move itself to Done.</li>
<li>Move #42 to <b>Done</b> on the board. → #42 closes automatically.</li>
</ol>
</td></tr>
<tr><td><b>Why not just write <code>Closes #42</code>?</b></td></tr>
<tr><td>It only works for pull requests to <code>main</code>. Ours go to <code>dev</code>, so GitHub ignores it. When <code>dev</code> becomes the repository's default branch, <code>Closes #42</code> works, and then steps 1 and 3 happen automatically.</td></tr>
</table>



## Views

**Case A: Emergency Scenarios**

<table>
<tr><td><b>All Items</b></td><td><b>Overview - parent/child</b></td><td><b>Kanban - Items</b></td><td><b>Sub-issues</b></td><td><b>My items</b></td></tr>
<tr><td>Full list of all top-level issues with status, assignees, linked pull requests and sub-issues progress.</td><td>Shows the parent/child hierarchy between issues and their sub-issues.</td><td>The Kanban view itself, grouped by status: Backlog, Ready, In progress, Blocked, In review, Done.</td><td>Separate view for sub-issues, kept away from the main overview. They move through the same statuses.</td><td>Only the items assigned to you yourself.</td></tr>
</table>

In addition, there are group views (for example <code>group-7</code>, <code>group-9</code>, <code>group-10</code>), one per team. It is not certain that everyone from one's group has been assigned yet, so it may be necessary to create or adjust one's group's view oneself over time.

**Management**

<table>
<tr><td><b>Backlog</b></td><td><b>Board</b></td><td><b>Current iteration</b></td><td><b>Roadmap</b></td><td><b>My items</b></td></tr>
<tr><td>Contains meeting issues (status MEETINGS) as parent issues, with sub-issues created based on agreements from the respective meetings.</td><td>The Kanban view itself with the columns MEETINGS, Todo, In progress and Done.</td><td>Only what is active in the current iteration/sprint.</td><td>Timeline view of items over time.</td><td>Only the items assigned to you yourself.</td></tr>
</table>

