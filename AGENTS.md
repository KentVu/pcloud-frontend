# Agent guidance

This is a personal, local-first pCloud file-tagging frontend. Read `plan.md` before making architectural changes; it records the MVP scope, data boundaries, testing approach, and pCloud API references.

## Project boundaries

- Keep the pCloud credential file and auth token in the local TypeScript service. Never read credentials from frontend code, return tokens to the browser, or include real credentials in tests, logs, screenshots, or docs.
- Bind the service to loopback only. Keep development CORS limited to the configured frontend origin.
- Treat pCloud as read-only in the MVP. Do not add file/folder mutations or account-wide behavior unless the user asks.
- Store tags in local SQLite and associate them with numeric pCloud file IDs, not names or paths.
- Use mocked pCloud HTTP responses for automated tests; tests must not require a live account or network.

## Test-driven development

For behavior changes:

1. Write a focused test expressing the expected behavior before implementation.
2. Run it and confirm a meaningful behavioral failure; a missing symbol or compile/import error alone is not a sufficient red step.
3. Commit the failing test before implementation.
4. Push the failing-test commit and open a pull request before implementation.
5. Implement the smallest change that passes.
6. Rerun the focused test, then relevant full checks.
7. Refactor only while tests remain green.

Cover user-visible states and failures, not only happy paths. Surface configuration, pCloud, and database errors explicitly; do not silently return empty or success-shaped fallback data.

## Implementation conventions

- Keep the frontend (`web/`) and backend (`server/`) concerns separate.
- Put pCloud HTTP access behind a small backend adapter so it can be tested independently.
- Keep pCloud IDs lossless across API, TypeScript, JSON, and SQLite boundaries. Use string IDs across HTTP/JSON and `bigint` for SQLite or internal numeric operations.
- Preserve existing tags across refreshes and file renames/moves; do not discard tag data merely because a file is temporarily absent from a listing.
- Avoid adding dependencies or abstractions without a need in the plan or a demonstrated implementation requirement.
- Update `plan.md` when a user-approved architectural or scope decision changes the plan.

## Validation

As the project is scaffolded, document the exact test, lint, and build commands in the relevant package manifests/README. At minimum, run the focused test for each change and the complete backend and frontend suites before handoff.
