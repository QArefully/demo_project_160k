---
name: e2e-orchestration
description: Orchestrate focused Playwright E2E planning, implementation, one review, and fresh-worker fixes for a Jira ID or test area.
disable-model-invocation: true
---

# E2E Orchestration

Goal: turn one Jira ID or test area into focused, validated Playwright coverage through `/e2e-planner`, `/e2e-implement`, one `/e2e-review`, and a fresh fixer when required.

Orchestrate; do not perform phase work in the orchestrator context.

## 1. Resolve mode and target

Treat the supplied Jira ID or test area as the single work input. The invocation may explicitly select `autonomous` mode; otherwise use `approval` mode.

- `approval`: stop after planning and require user approval of `plan.md`.
- `autonomous`: continue from planning through implementation, review, and fixes without plan approval.

Ask one focused question for a missing target, selected mode ambiguity, or a high-impact uncertainty that changes the journey, product expectation, or validation boundary. Do not ask for material that a phase agent can discover.

Completion criterion: one target and one mode are unambiguous.

## 2. Plan with a new agent

Launch a new `general-purpose` subagent and omit `model` so it inherits the orchestrator model. Direct it to invoke `/e2e-planner` for the target and:

- perform any subagent work required by that skill;
- preserve its standard artifact set and return the output folder, `plan.md` path, artifact paths, a TLDR, explicit decisions, and potential issues;
- report blockers instead of inventing product intent.

Read only `plan.md` first. Open `planning-brief.md` or targeted source/report sections only when a material decision or blocker requires them; do not bulk-read the scout or review artifacts.

If planning reveals a high-impact uncertainty, stop and ask.

In `approval` mode, present the plan TLDR, decisions, and potential issues, then stop for approval. In `autonomous` mode, continue.

Completion criterion: `plan.md` is implementation-ready and, in `approval` mode, explicitly approved.

## 3. Implement with a new cheap agent

Launch a new `general-purpose` subagent with `model` exactly `mai-code-2-flash`. Direct it to invoke `/e2e-implement` with:

- the approved `plan.md` path;
- the Jira ID or test area only as an identifier;
- only the exact referenced files needed by the plan.

Do not pass scout reports or the full planning artifact folder. The implementation agent returns changed files, focused validation evidence, and any blocker.

Stop for a production-bug or product-decision blocker. Otherwise use the implementation summary and diff to establish the review boundary.

Completion criterion: the planned E2E change has a green focused test, or a precise blocker is documented with evidence.

## 4. Review once

Launch a new `general-purpose` subagent and omit `model` so it inherits the orchestrator model. Direct it to invoke `/e2e-review` with:

- the implementation diff or exact changed files;
- `plan.md` and only the business context explicitly approved or supplied;
- the requirement to return the report in the skill's high/medium format.

Do not provide scout chronology or unrelated planning reports. This is the only review round; never relaunch review after fixes.

Triage each returned item against the cited diff and narrow source slice:

- keep verified high/medium defects;
- deduplicate overlapping findings;
- discard unsupported, low, or preference-only comments;
- convert only retained findings into a fix brief with file, line, failure scenario, and required outcome.

Stop when a retained finding depends on a high-impact product or architecture decision.

Completion criterion: the implementation has no retained findings, or a complete deduplicated fix brief exists.

## 5. Fix with fresh cheap workers

When retained findings exist, launch a fresh `general-purpose` subagent with `model` exactly `mai-code-2-flash`. Do not give fixes to the implementation or review agent.

Give the fixer only:

- the fix brief;
- exact affected files and line references;
- the narrow `plan.md` sections needed to preserve intended behavior;
- the requirement to run the smallest relevant typecheck and focused E2E test.

The fixer may inspect dependencies of an affected file, but must not bulk-load the planning or scout artifacts. It returns changed files, each resolved finding, validation evidence, and unresolved blockers.

Do one fix pass. If it ends with a blocker or a finding cannot be resolved without changing approved behavior, stop and ask. Do not trigger another review round.

Completion criterion: every retained finding is resolved with focused validation, or a precise blocker is presented.

## 6. Report the boundary

Finish with a concise TLDR:

```markdown
## TLDR
<implemented and green | awaiting plan approval | blocked>

- Target and mode: <Jira ID or test area; mode>
- Changed: <high-level E2E files and reusable Page Object behavior>
- Validation: <focused commands and evidence>
- Review: <No findings | N high / N medium fixed>
- Decisions: <decisions taken, or None>
- Potential issues / open questions: <material items, or None>
- Artifacts: <plan path and other relevant handoff paths>
```

Highlight autonomous-mode decisions so the user can see what the orchestrator chose. Keep the report high-level; do not reproduce full agent reports.

Completion criterion: the report states the reached boundary, evidence, decisions, material issues, and relevant artifacts without claiming completion from typecheck alone.
