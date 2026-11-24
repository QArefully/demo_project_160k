---
name: e2e-implement
description: Implement an E2E test plan with Playwright Page Objects, focused validation, and bug-preserving failure investigation. Use when an approved plan is supplied by a user or agent and implementation and execution are requested.
disable-model-invocation: true
---

# E2E Implement

Goal: implement the supplied plan as maintainable Playwright coverage and finish only with a green focused E2E test or a documented bug or decision blocker.

## 1. Accept or stop

The plan may be provided inline, as a file such as `plan.md`, or handed off by another agent.

If no implementation plan is supplied, stop and ask for it. Do not discover a new journey or invent a plan.

Read the plan and the referenced repository files. If the outcome, scope, required edits, journey, assertions, or validation boundary is materially ambiguous, stop and ask one focused question. Do not resolve product decisions by assumption.

If the plan requires edits to unit or integration tests, stop and request an E2E-only plan.

Completion criterion: the plan is present, implementation-ready, and unambiguous.

## 2. Implement the plan

Read existing E2E fixtures, Page Objects, and nearby specs before editing. Preserve the established test-data, isolation, naming, fixture, and locator patterns.

Implement only the planned E2E behavior:

- keep business-readable steps and assertions in `e2e/tests`;
- model reusable locators and UI actions in `e2e/pages` with Page Objects;
- expose new Page Objects through `e2e/fixtures/test.ts` when tests need dependency injection;
- keep state-changing data task-owned and isolated;
- use stable role, label, text, and scoped-region locators;
- consult existing code before adding a locator, route helper, fixture, or test-data helper.

When locator behavior is uncertain, invoke `$finding-locators` and `$playwright-mcp`. When a Playwright API or option is uncertain, consult current official Playwright documentation, then apply the smallest supported pattern.

Keep the spec human-readable:

- define reused scenario values and expectations once at module scope as simple named constants;
- keep the test body focused on user actions and meaningful assertions;
- extract only repeated mechanics or assertion groups into small helpers;
- favor explicit expectations over deriving them through indexing or transformations;
- assert the observable contract and UI behavior required by the journey, without testing incidental transport shape.

Page Objects should contain stable locators and reusable UI actions. Keep journey-specific expectations in the spec or a nearby local helper.

Do not edit production code or unit and integration tests to make E2E coverage pass. If implementation exposes a likely production bug, continue to the failure investigation below and stop at a documented blocker.

Completion criterion: every planned E2E edit is implemented, reusable behavior lives in a Page Object, and no unit or integration test changed.

## 3. Validate

Run focused checks for the files changed:

```powershell
npm run typecheck -w @shop/e2e
npm run test -w @shop/e2e -- <implemented-spec-or-test-filter>
```

Use the narrowest spec or Playwright test filter that proves the planned journey. Inspect command failures in full. The E2E runner may start its own isolated seeded application; do not run `npm run reset`.

Before validation, self-review the changed spec for readable flow, repeated literals, unnecessary helpers, and assertions that do not protect the planned outcome. Simplify without reducing coverage.

Completion criterion: the implemented E2E test executes and the spec is easy to follow without tracing derived setup. A typecheck-only result is not completion.

## 4. Investigate red tests

Preserve the planned assertions and expected behavior. Do not weaken them, add sleeps, broaden locators, hide requests, skip cases, add retries, or change fixtures merely to turn red green.

For a red test:

1. Capture the assertion, trace, screenshot, and relevant console or network output.
2. Inspect the changed test and Page Object plus the production route, state, API, or contract that governs the failed behavior.
3. Invoke `$playwright-mcp` and `$finding-locators` to reproduce the same journey against the local UI. Re-snapshot after navigation or state changes.
4. Decide whether the failure is a test implementation error or unexpected application behavior.
5. Correct a confirmed test implementation error to match the plan, then rerun the focused E2E test.

If the UI contradicts the plan, the evidence indicates a production bug, or the correct expectation or behavior remains uncertain, stop. Record the observed versus expected behavior and the evidence. Ask the user only the question required to continue.

Completion criterion: the test is green for the intended behavior, or the work stops with a precise bug or user-decision blocker supported by code and live UI evidence.

## 5. Report the result

Finish with a concise TLDR:

```markdown
TLDR: <implemented and green | blocked by bug | blocked for user input>

- Changed: <high-level E2E files and reusable Page Object behavior>
- Validation: <focused commands and result>
- Potential issues / open questions: <material items, or None>
```

Include the failing assertion and observed behavior when blocked. Do not claim green from typecheck, screenshot, or a manual path alone.

Completion criterion: the report states the reached boundary, validation evidence, and every material issue or open question.
