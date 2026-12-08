# ExamCracker Frontend

React 19 + Vite + Tailwind CSS v4. See the [root README](../README.md) for full setup, [../ARCHITECTURE.md](../ARCHITECTURE.md) and [../API.md](../API.md).

```bash
npm install
npm run dev     # http://localhost:5173 (proxies /api -> 127.0.0.1:8000)
npm run build   # production bundle in dist/
npm run lint    # oxlint
```

Set `VITE_API_BASE` to point at a separate API origin in production (see `.env.example`).
