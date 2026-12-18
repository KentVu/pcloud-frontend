# pCloud tagging frontend

A personal, single-user app for browsing a pCloud account and keeping tags next to those files. pCloud remains the source of file and folder listings. Tags live in a local SQLite database, keyed by numeric pCloud file ID, so a rename or move does not drop them.

The browser talks only to a local service on `127.0.0.1`. That service reads the pCloud session file, calls the pCloud API, and returns folder listings and tag data. The auth token stays on the machine.

The page can open folders and list files. The local service can add, list, remove, and find tags. Editing tags in the page is still to come. The service only lists pCloud folders; it does not upload, rename, move, or delete anything in the account.

## Sign in with pcloud-cli

The service starts only after a pCloud session file exists. Complete the login flow in [pcloud-cli](https://github.com/KentVu/pcloud-cli), preferably that fork. Its `onboard` command asks for your region, email, and password, and writes `~/.pcloud.json`. If pCloud requires email verification, the wizard sends a code and asks you to enter it before saving the session. The password is used once and is not written to disk.

Go 1.26 or later:

```sh
git clone https://github.com/KentVu/pcloud-cli.git
cd pcloud-cli
go install .
pcloud-cli onboard
```

`onboard` writes `~/.pcloud.json`. This app reads two fields from that file:

- `auth_token` — the session token
- `base_url` — `https://api.pcloud.com` (US) or `https://eapi.pcloud.com` (EU)

Any other `base_url` is rejected. The region has to be the one where the account’s data lives. `onboard` may also store `userid`; this app ignores that field.

Keep `~/.pcloud.json` private. Leave it in the home directory. Do not commit it, paste it into the page, or put the token in logs.

To use a different file, set `PCLOUD_CONFIG_PATH`. A path that starts with `~/` is expanded from the home directory.

## Run

Node.js 22 or later.

```sh
npm ci
npm run dev --workspace server
npm run dev --workspace web
```

Open <http://127.0.0.1:5173>. The Vite dev server proxies `/folders` to the service at `http://127.0.0.1:3000`. The service listens on loopback only and accepts browser calls from `FRONTEND_ORIGIN` (default `http://127.0.0.1:5173`).

| Variable | Default | Purpose |
| --- | --- | --- |
| `PCLOUD_CONFIG_PATH` | `~/.pcloud.json` | Session file written by `pcloud-cli onboard` |
| `TAG_DATABASE_PATH` | `~/.pcloud-tags.sqlite` | Local tag database |
| `PORT` | `3000` | Loopback port for the service |
| `FRONTEND_ORIGIN` | `http://127.0.0.1:5173` | Browser origin allowed to call the service |

A missing file, invalid JSON, a missing token, an unsupported region, a pCloud error, or a database error is reported as an error. The app does not turn those failures into an empty listing.

## Local API

The loopback service exposes:

- `GET /folders/:folderId` lists one folder. The root folder ID is `0`.
- `GET /files/:fileId/tags` lists tags on a file.
- `POST /files/:fileId/tags` with JSON `{ "name": "receipts" }` adds a tag.
- `DELETE /files/:fileId/tags?name=receipts` removes a tag.
- `GET /tags/files?name=receipts` returns the file IDs that have that tag.

Tag names are trimmed and matched without regard to case. File IDs travel as decimal strings so large pCloud IDs stay exact. During development, Vite proxies `/folders` only. Call the tag routes on the service port directly.

## Checks

From the repository root:

```sh
npm test
npm run lint
npm run build
```

`npm test` runs the server and web suites. Tests use mocked pCloud HTTP responses. They do not read `~/.pcloud.json` or call pCloud. [`.github/workflows/test.yml`](.github/workflows/test.yml) runs the same checks, with lint and build invoked per workspace.
