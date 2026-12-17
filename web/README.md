# pCloud frontend

## Development

1. Start the loopback-only backend: `npm run dev --workspace server`
2. Start Vite: `npm run dev --workspace web`
3. Open `http://127.0.0.1:5173`

The Vite server proxies `/folders` requests to `http://127.0.0.1:3000`.

## Checks

- Tests: `npm test --workspace web`
- Lint: `npm run lint --workspace web`
- Build: `npm run build --workspace web`
