# pCloud tagging frontend — draft plan

## Goal

Build a personal, single-user web UI to browse pCloud files, add/remove tags, and find files by tag. pCloud remains the source of file contents; a local SQLite database is the source of tags.

The pCloud API exposes file and folder operations, but no general-purpose custom-tag operation. Tags therefore stay local and are not visible in pCloud or other clients.

## Progress checklist

- [x] TypeScript workspace and backend test/build/lint scripts
- [x] Typed pCloud config loading and validation
- [x] Read-only pCloud `listfolder` adapter with mocked HTTP tests
- [x] Preserve pCloud IDs as strings at the API boundary
- [x] GitHub Actions workflow for tests, backend type-check, and build
- [x] Local Fastify folder-listing API, loopback-only startup, and configured-origin CORS
- [x] Backend tests passing (4 source test files, 28 tests)
- [x] Scaffold the React/Vite frontend and browse folders/files
- [x] Add local SQLite tag persistence and tag API
- [ ] Add tag editing UI and tag-based filtering
- [ ] Implement refresh/recovery while preserving tags through renames and temporary listing gaps
- [ ] Add end-to-end acceptance coverage with mocked pCloud responses
- [ ] Complete MVP documentation and full validation

## Recommended stack

- **Frontend:** React, TypeScript, Vite, and Vitest with React Testing Library.
- **Local API:** Node.js, Fastify, and TypeScript.
- **Persistence:** SQLite, accessed through Node's built-in `node:sqlite` module.
- **Integration tests:** Vitest and Fastify's injected request API; mock pCloud HTTP responses rather than using a real account.
- **End-to-end smoke test:** Playwright after the main user flow is in place.

Use TypeScript end to end. Keep the frontend and backend in separate `web/` and `server/` directories, with shared API contract types in `shared/` as the application grows.

## Architecture and data boundaries

The browser must never read `~/.pcloud.json` or receive the pCloud auth token. The local FastAPI service reads the config file, calls pCloud, and exposes only the data the UI needs. Bind the service to `127.0.0.1`; in production, prefer serving the built frontend from the same origin. During development, allow only the configured Vite origin.

Reuse the CLI config conventions:

- Default config path: `~/.pcloud.json` (allow an explicit local override for testing/development).
- Read `auth_token` and `base_url`; do not store credentials or print the token.
- Honor the configured US/EU `base_url`; never guess or silently switch regions.
- Treat the API as read-only for the MVP. Do not add file/folder mutation operations.

Store tags locally, associated with pCloud's numeric `fileid`, not a path or filename. Paths and names can change; refresh cached file details from pCloud while retaining tag associations. Keep locally tagged records when a file is temporarily missing from a listing, and make that state visible rather than silently deleting tags.

Suggested initial tables:

- `files`: `file_id` primary key, current name/path, parent folder ID, file/folder kind, modified time, and last-seen time.
- `tags`: normalized unique tag name and display name.
- `file_tags`: file ID/tag ID association with a unique constraint on the pair.

Use SQLite integer storage for pCloud IDs and ensure the TypeScript/JSON boundary preserves 64-bit values. Use strings at JSON boundaries and `bigint` only at the SQLite and internal numeric boundary. Add database migrations when schema changes begin; do not make tag state depend on a full pCloud rescan.

## Test-driven delivery plan

Use red-green-refactor for each behavior: add a focused test first, run it and confirm a meaningful behavioral failure (not just a missing import or symbol), implement the smallest change, then rerun the focused test before refactoring. Keep pCloud calls behind a small adapter so service and UI tests can use deterministic fixtures.

1. **Bootstrap and configuration**
   - Add failing Vitest tests for valid/missing/malformed config, unsupported base URLs, and secret redaction.
   - Implement typed config loading and startup diagnostics. Never include the token in errors, logs, test snapshots, or API responses.
   - Add fake config fixtures only; never read the real account config in tests.
2. **pCloud listing adapter**
   - Add HTTP-mocked tests for `listfolder`, including nested folders, files, 64-bit IDs, API errors, and empty results.
   - Implement the read-only adapter and map API responses into internal models.
   - Confirm folder/file identity uses IDs rather than paths.
3. **Browse files**
   - Add API/service tests for listing a folder, then frontend tests for loading, empty, error, and populated states.
   - Implement the folder navigation and file list.
4. **Tag persistence**
   - Add repository tests for creating/reusing tags, attaching/removing tags, duplicate associations, normalization, invalid input, and transaction rollback.
   - Implement the SQLite schema and tag endpoints.
5. **Tag UI and search**
   - Add component tests for adding/removing tags and filtering by one or more tags before implementing the UI.
   - Keep behavior clear for files not currently present in a pCloud listing.
6. **Refresh and recovery**
   - Test that refresh updates cached file details without dropping tags, including rename/move and temporarily missing files.
   - Add refresh UX, useful API error states, and a simple export/import or backup path for the local tag database.
7. **End-to-end acceptance**
   - With pCloud calls mocked, verify: browse a folder → tag a file → refresh → find it by tag.
   - Run the focused backend and frontend suites, then the full test/build/lint checks before calling the MVP complete.

## MVP acceptance criteria

- The app can read the existing CLI config without exposing its token to the browser.
- The UI can browse pCloud folders and files using the account's configured region.
- A user can add/remove tags and find files by tag after restarting the app.
- A rename or move does not detach tags from a file ID.
- Missing config, expired/invalid auth, pCloud errors, and local database errors are visible; none are converted into empty-success results.
- Tests use mocked pCloud responses and do not require credentials or network access.

## pCloud API references

References below are copied from `/home/vutrankien_vn/src/pcloud-cli/AGENTS.md`; verify details against the official docs when implementing.

- API documentation: https://docs.pcloud.com/
- HTTP/JSON protocol: https://docs.pcloud.com/protocols/http_json_protocol/
- Authentication: https://docs.pcloud.com/methods/intro/authentication.html
- Metadata structure: https://docs.pcloud.com/structures/metadata.html
- `listfolder`: https://docs.pcloud.com/methods/folder/listfolder.html
- US API host: `https://api.pcloud.com`
- EU API host: `https://eapi.pcloud.com`

The CLI reference notes that `listfolder` accepts a path or folder ID and returns metadata with a `contents` array. Prefer IDs for API identity and navigation where supported.
