---
name: e2e-planner
description: Plan Playwright E2E implementation for a feature, Jira ticket, route, or UI change. Use when the user wants an implementation-ready E2E plan, a human-oriented planning brief, existing unit/integration coverage audited, and live UI locators verified.
disable-model-invocation: true
---

# E2E Planner

Goal: produce the smallest Playwright plan another agent can implement without rediscovering required edits, plus a concise human-readable summary of coverage and planning context.

The output is a plan and supporting brief, not test implementation. `plan.md` remains the primary artifact for the implementation agent; `planning-brief.md` is optional reading for a human.

## 1. Frame the work

Resolve the domain or Jira ID, narrow target, main user outcome, and optional output folder. Ask when any materially affect the journey or implementation boundary.

For no supplied output folder, use:

```text
.agents\temp\<jira-or-domain>-<YYYY-MM-DD>\
```

Create these artifacts there without overwriting unrelated content:

- `code-scout.json`
- `code-scout-report.md`
- `ui-scout-report.md`
- `plan-review.md`
- `plan.md`
- `planning-brief.md`

Completion criterion: scope and output folder are unambiguous.

## 2. Launch both scouts in parallel

Launch two `general-purpose` subagents in the same turn. Do not draft `plan.md` before both return.

### Code scout

Use the default model.

1. Run:

   ```powershell
   npx tsx .agents\skills\e2e-planner\scripts\scout-code-lineage.ts `
     --root . `
     --target <file-or-narrow-feature-directory> `
     --term <domain-term> `
     --output <output-folder>\code-scout.json
   ```

   Prefer exact production files. For directory targets, repeat `--term`; the script ranks seeds instead of treating every file as a seed. Inspect the JSON diagnostics and treat scores as evidence, not proof.
2. Verify the highest-ranked lineage, routes, contracts, state transitions, and success boundary against source.
3. Audit strong and medium tests. Separate direct and indirect imports from path/body matches; identify gaps at the correct test layer.
4. Inspect E2E specs, fixtures, Page Objects, and helper utilities for reusable data-selection, action, and network-response patterns.
5. Write `code-scout-report.md` with domain behavior, cited lineage, coverage, uncovered lower-layer gaps, and implementation constraints.

### UI scout

Set `model` to `mai-code-2-flash`.

1. Invoke `$playwright-mcp`, then `$finding-locators`, and follow both skills.
2. Exercise only the agreed main path with isolated state where possible.
3. Re-snapshot after navigation and meaningful state changes.
4. Identify qualifying items from data currently displayed by the application. Capture the visible evidence needed to drive and correlate later steps at runtime rather than binding the journey to environment-specific identities.
5. Reuse existing Page Objects and semantically validate unique locators that select by the current UI state, list position, or captured runtime values.
6. Observe relevant request and response data needed for portable correlation. Note which request action and response extraction would be reusable beyond the planned spec.
7. Write `ui-scout-report.md` with setup, ordered visible steps, verified locators/assertions, and relevant network, console, fixture, and cleanup observations. Separate facts from hypotheses.

Completion criterion: the two reports preserve the evidence and behavior details that do not belong in `plan.md`.

## 3. Draft the implementation plan and human brief

Verify implementation-relevant report claims against cited source, then write `plan.md` in this shape:

```markdown
# E2E implementation plan: <domain>

## Outcome
- Implement: <main user outcome>
- Done when: <observable completion boundary>
- In scope: <one or very small number of expensive journeys>
- Out of scope: <behavior the implementation agent must not add>

## Changes
- `<file-to-edit>` — <exact change>

## Test implementation
1. <setup, data, or isolation action>
2. <ordered interaction, verified semantic locator, assertion, and response correlation>

## Validation
- `<focused E2E command>`
- `<smallest relevant type or lint command>`
- `<broad completion command, when required>`
```

Keep only statements that change an implementation decision, test behavior, setup, or validation action. Put evidence and rationale in scout reports and review findings in `plan-review.md`.

Make the plan readable by identifying:

- how the test discovers qualifying scenario data from the page or live API response at runtime, and which displayed values it captures for later correlation;
- the portable invariants and expected outcomes to assert without relying on environment-specific item identities, names, IDs, ordering, content, or fixture rows;
- the reusable Page Object or test helper needed for a network wait, request correlation, response parsing, and extraction when that mechanics is shared or obscures the journey; inline only genuinely single-purpose transport mechanics;
- behavior or assertions shared across multiple states, when a small helper would clarify the journey;
- the narrow reusable Page Object behavior needed by the test, distinct from test-specific expectations.

Treat displayed UI data and live API responses as runtime inputs unless the target explicitly requires a dedicated, isolated fixture. A plan may constrain required properties such as availability or quantity, but it must select the qualifying item after observing the current environment. Derive later navigation, request matching, and response expectations from values captured during that run. Use order-independent assertions unless order is itself part of the observable contract.

For network-dependent journeys, decide helper ownership in `Changes` before handoff:

- put a response-waiting action with the Page Object method that triggers the UI action when the method can return the matched response and parsed typed result;
- use a shared E2E helper or fixture when response correlation or parsing is reusable across unrelated journeys or Page Objects;
- keep the user-visible action and contract assertions in the spec, while moving repeated wait, predicate, status, and parsing mechanics out of it when the extraction improves reuse or readability;
- name the proposed helper's responsibility and consumers; do not add a helper solely to wrap one Playwright call.

Prefer a plan that keeps the journey direct: one visible action and its assertions at a time, with edge coverage left at lower test layers unless it serves the main outcome.

`plan.md` excludes:

- production-lineage and coverage-audit narration;
- scout chronology, run-specific browser results, hypotheses, and process notes;
- script/tool-maintenance findings;
- read-only production files; list a file under `Changes` only when it must be edited;
- review status, findings, or correction history;
- artifact inventories, duplicate acceptance checklists, and implementation questions.

Resolve blocking questions before finalizing. Use one test for each distinct main user outcome; keep edge cases in lower test layers.

Completion criterion: every `plan.md` bullet maps to a concrete edit, behavior, invariant, or validation action.

After finalizing `plan.md`, create a short `planning-brief.md` by condensing what the scouts already reported. Reuse the code scout's test-coverage and gap findings rather than repeating its audit. Include only a short summary of the proposed journey, existing unit/integration/E2E coverage, intentional lower-layer-only gaps, material problems or trade-offs, and unresolved human decisions. Cite relevant files when useful, but leave implementation steps and commands in `plan.md`. Say `None` when there are no material gaps or questions.

Completion criterion: the brief is brief, adds useful human context, and does not duplicate or compete with `plan.md`.

## 4. Review the draft

Launch one `rubber-duck` subagent with both scout reports, `plan.md`, and `planning-brief.md`. Require only high- and medium-severity findings, each with a concrete fix. Check:

- journey logic, sequencing, setup, cleanup, locators, assertions, and validation;
- narrow protection of main outcomes without edge-case padding;
- a direct, readable test structure with clear ownership between scenario data, shared helpers, and Page Objects;
- runtime discovery of scenario data and relational assertions that survive valid environment changes in identities, names, IDs, ordering, or content;
- an explicit, justified helper decision for network waits, correlation, and response extraction, including shared reuse when the mechanics span tests or Page Objects;
- every `plan.md` statement being necessary to implement, run, or validate the change;
- material coverage gaps and questions not being omitted from `planning-brief.md`;
- a clear separation between the implementation handoff in `plan.md` and supporting context in `planning-brief.md`;
- exclusion of lineage, coverage, process, and review material from `plan.md`.

Write:

```markdown
## High findings
- [file/section] Finding; required correction

## Medium findings
- [file/section] Finding; required correction

## Review outcome
- Ready / Revise
```

Completion criterion: all findings are actionable and no lower-severity comments appear.

## 5. Finalize the handoff

Address every finding or stop for a required product decision. Keep corrections in `plan-review.md`; keep `plan.md` within the minimal template; keep supporting human context concise in `planning-brief.md`.

In the assistant response, list the final plan, human planning brief, both scout reports, review report, included journeys, and intentional lower-layer-only gaps. Keep that handoff out of `plan.md`.

Completion criterion: `plan.md` follows the actual UI, names only implementation-relevant changes, remains the primary handoff, and has passed high/medium review. `planning-brief.md` concisely preserves material coverage context and questions.
