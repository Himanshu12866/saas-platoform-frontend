# WorkForge — Production configuration hardening

Based on the six uploaded backend configuration files and the previously delivered Socket.IO implementation. This patch does not replace auth, workspace/project/task services, realtime hooks, frontend code or package.json. It assumes the previously supplied socket initializer still returns the Socket.IO server instance (it does in the account deletion patch).

## Review results

Existing good practices: Helmet, exact frontend-origin CORS, cookie parsing, a JSON body limit, database-aware health endpoint, fail-fast required secret checks, startup model/index initialization, and a dedicated Node start command.

Changes made:
- Removed duplicate workspace-router registration and duplicate TaskComment.init() call.
- Preserved every actual route prefix and health response shape.
- Disabled the Express identification header explicitly; kept Helmet.
- Marked API responses no-store and added explicit URL-encoded payload limits.
- Validated database URI shape, JWT secret length, environment name, port, frontend origin, expiry and refresh duration, and optional proxy hop count.
- Production refuses an unset or non-HTTPS CLIENT_URL. Use development mode for local HTTP.
- Added a bounded, signal-aware shutdown: disconnect Socket.IO and stop the attached HTTP server, allow existing HTTP connections to close, then disconnect MongoDB. Health reports 503 while shutting down if still reachable.
- Created an empty-secret .env.example and repository-root ignore suggestions.

## Apply
1. Commit or back up your current working implementation.
2. Replace only backend/src/app.js, backend/src/server.js, backend/src/config/env.js, and backend/src/config/db.js with their matching files from this archive. Merge if you have local additional changes. Do not replace any directories wholesale.
3. Add backend/.env.example; keep your existing real backend/.env unchanged. DO NOT copy empty placeholder values over your real settings.
4. Merge gitignore-root-additions.txt into the repository root .gitignore. Existing frontend ignore patterns may remain. Do not replace your existing .gitignore wholesale.
5. There are no new npm packages. Your existing backend npm start script already runs node src/server.js.

Local settings:
    NODE_ENV=development
    CLIENT_URL=http://localhost:3000
    JWT_ACCESS_EXPIRY=15m
    REFRESH_TOKEN_DAYS=7
    TRUST_PROXY_HOPS=0

Keep your actual MONGODB_URI and JWT_ACCESS_SECRET. Set CLIENT_URL to the exact frontend origin, without a trailing slash. The patch allows JWT durations with s, m, h or d units (1s–24h), refresh durations of 1–365 days, and ports 1–65535.

TRUST_PROXY_HOPS defaults to 0 (disabled). For production, set it only after confirming the hosting proxy arrangement and trusted forwarded-header behavior. Do not set it blindly to true or guess a hop count; IP-based rate limits rely on correct client IP handling.

## Tests on your machine
From backend:
    npm start

GET http://localhost:5000/api/v1/health
Expected 200, success true, database connected, Cache-Control: no-store.

GET http://localhost:5000/api/v1/does-not-exist
Expected 404 with JSON error.

Run the frontend production build, if not done yet:
    cd frontend
    npm run build
    npm start

Run frontend from the repository root or adjust the path appropriately. Stop the dev server first so there is no port conflict. Keep the backend local development environment while using local HTTP.

Smoke test: sign in, refresh the browser, create a workspace/project/task, drag a task between columns, open an analytics tab, verify realtime updates, log out. Test using disposable accounts/workspaces only. Press Ctrl+C in the terminal running the backend; expect log messages indicating shutdown and database disconnect. Restart and confirm health returns 200.

From project root:
    git check-ignore -v backend/.env frontend/.env.local
    git ls-files -- ":(glob)**/.env*"
Verify real secret files are not tracked. The example is safe to track only with blank or dummy values. If a secret was ever committed/pushed, removing it from the index is not sufficient to undo disclosure; rotate it.

From backend (when registry access is available):
    npm audit --omit=dev
Review the findings before applying updates. Do not use npm audit fix --force without checking breaking changes. Repeat for frontend. Commit package-lock.json and use npm ci for repeatable deployment.

## Deployment note
The existing auth controller sets an HttpOnly refresh cookie, SameSite=Strict, path /api/v1/auth, and Secure in production. For reliable browser refresh, deploy frontend and API on the same site (e.g. https://app.example.com and https://api.example.com), or configure a suitable same-origin proxy with HTTPS and WebSocket forwarding. Two unrelated hosting domains can break the refresh flow. Do not blindly disable strict cookie security or change to cross-site cookies; choose deployment topology first. Socket.IO still requires the backend URL and exact client origin to be configured.

Current rate limiter and Socket.IO adapter are designed for one API instance; scaling to multiple instances needs a shared rate-limit store and a suitable Socket.IO adapter before promising cross-instance synchronization.

## Still needed for deeper review
- backend/src/middlewares/error.middleware.js (verify no production stack traces/internal DB errors and correct parser-error status responses)
- backend/src/middlewares/workspace.middleware.js (verify tenant membership/roles)
- backend/src/utils/token.js (verify token settings align with HTTP and Socket.IO)
- frontend production build output and dependency audit output (do not share credentials)

Validation performed here: node --check on all four JS files, isolated mocked environment and lifecycle tests (valid/invalid settings, route and readiness checks, model init counts, signal shutdown order), and actual temporary Git ignore checks. Full Express/MongoDB/Socket.IO runtime testing, dependency auditing, and Next.js build must be done in the actual project on your computer; the full application and its dependencies were not available in this workspace. This is configuration hardening, not a complete security audit.

References:
- Express: https://expressjs.com/en/advanced/best-practice-security/
- Express reverse proxy configuration: https://expressjs.com/en/guide/behind-proxies/
- Express readiness and graceful shutdown: https://expressjs.com/en/advanced/healthcheck-graceful-shutdown/
- Socket.IO Server API: https://socket.io/docs/v4/server-api/
- MDN Set-Cookie: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie
