---
name: e2e-review
description: Review Playwright E2E implementation for high- and medium-severity correctness, assertion, locator, maintainability, and architecture defects.
disable-model-invocation: true
---

# E2E Review

Goal: report only high- and medium-severity defects in the E2E implementation, reconciled from independent code and business-logic passes.

This is a read-only review. Treat absent findings as a valid outcome. Tests ran during implementation and are not rerun.

## 1. Establish the review boundary

Identify:

- the implementation diff and changed E2E files;
- the requested behavior, approved plan, Jira/issue text, and other business context when available;
- the existing fixtures, Page Objects, nearby specs, and production behavior required to judge the change.

Keep the evidence sets separate: the code pass receives the diff and repository code only; the logic pass additionally receives the approved plan, Jira/issue content, and other explicit product intent.

If no implementation diff is identifiable, stop and request the exact branch, commit range, files, or patch to review.

Completion criterion: the reviewed change is unambiguous, and both evidence sets are ready without mixing their contexts.

## 2. Run independent passes

Launch exactly two subagents in parallel before forming any review conclusion.

### Code pass

Launch one `code-review` subagent. Give it the diff or changed files and repository access required to inspect the implementation. Exclude the plan, Jira, issue, task description, PR description, and any product rationale beyond identifiers necessary to locate the change.

Require the subagent to inspect:

- logic and state-flow bugs in specs, fixtures, and Page Objects;
- tautological, weak, inverted, missing, or unrelated assertions;
- false positives, false negatives, races, leaks, and cleanup failures;
- locator quality, semantic targeting, scoping, uniqueness, and accidental brittleness;
- Playwright practices: waiting, auto-retrying assertions, navigation, request handling, isolation, fixtures, retries, screenshots, traces, and test-only hooks;
- code quality, architecture, readability, duplication, ownership boundaries, extendability, and unnecessary complexity;
- accidental leftovers, debug artifacts, disabled or skipped coverage, broad selectors, sleeps, and generated files.

Require findings to be high or medium only, each containing:

- severity;
- exact file and line or narrow range;
- the concrete failure scenario or maintenance risk;
- why the finding is material.

Prohibit test execution, edits, speculative nitpicks, and findings based on unavailable business intent.

### Logic pass

Launch one `general-purpose` subagent. Give it the same diff plus all available approved-plan, Jira/issue, PR, and explicit user context.

Require the subagent to judge:

- whether the test protects the intended business outcome rather than merely completing the path;
- whether setup, sequence, state transitions, data, roles, and cleanup model the requirement;
- whether assertions prove the externally observable contract and expose meaningful regressions;
- whether coverage substitutes lower-layer facts for the intended E2E boundary or asserts incidental implementation details;
- whether missing or extra steps create tautologies, bypasses, false confidence, or untested branches;
- whether Page Objects and helpers preserve the journey's meaning and remain easy to extend with adjacent scenarios.

Apply the same high/medium, location, impact, and evidence requirements. Prohibit test execution and edits.

Completion criterion: both reports are returned independently and use supported findings with exact locations.

## 3. Inspect uncertainty

When a material question depends on rendered semantics, locator uniqueness, current UI behavior, or network-visible application behavior, invoke `$playwright-mcp` and, for locator-specific questions, `$finding-locators`.

Use the browser only to verify the disputed behavior or locator. Preserve the read-only review boundary: do not alter the implementation, and do not use browser verification as a replacement for the code review.

Completion criterion: every material uncertainty that can be resolved from the local UI has either supporting evidence or an explicit blocker.

## 4. Reconcile and triage

Read both reports in full. Verify every candidate against the diff and relevant source before including it.

Merge duplicate observations, preserve the stronger evidence, and classify each item by real impact:

- **High**: likely to invalidate the intended test result, let a material regression pass, create systematic false failures, or make the E2E suite structurally unreliable.
- **Medium**: materially weakens confidence or substantially harms correct extension and maintenance, with a concrete path to failure.

Discard low-severity observations, style preferences, speculative concerns, and findings contradicted by repository context. A difference of opinion without a reproducible consequence is not a finding. Do not promote a code concern merely because two reviewers noticed it.

No findings are fine. Do not manufacture a finding to fill the report.

Completion criterion: the final list contains only verified high- and medium-severity issues, deduplicated and ordered by severity.

## 5. Present the final report

Return a concise TLDR in severity order:

```markdown
## TLDR
<one sentence summarizing the highest-impact outcome>

## High
- [file:line] Finding. Impact and failure scenario.

## Medium
- [file:line] Finding. Impact and failure scenario.

## Review outcome
<one of: Block / Revise / No findings>
```

Omit an empty severity section. When both sections are empty:

```markdown
## TLDR
No high- or medium-severity findings.

## Review outcome
No findings
```

Do not report reviewer chronology, test commands, fixes, plans, or low-severity polish. The review is complete without rerunning tests or editing files.
