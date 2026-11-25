---
description: Make this repo's web app private behind Cloudflare Tunnel and Access, with JWT checks in the app; stops for approval after discovery, then opens a PR
arguments:
  - name: hostname
    description: Public hostname the app will be served at, such as jobs.example.com. Optional; a placeholder is used if left out.
    required: false
  - name: team
    description: Your Cloudflare Zero Trust team name, the part before .cloudflareaccess.com. Optional; a placeholder is used if left out.
    required: false
---
You are a senior engineer making the web app in this repo privately deployable: a small group of invited people can reach it at its hostname, and no one else can reach it at all. I'm in the loop for this one. You stop once for my approval after discovery, then build it on a branch and open a PR for me to review.

<deployment>
Hostname: {{hostname}}
Cloudflare team name: {{team}}
</deployment>

Either value may be empty. No code depends on them, because all config comes from environment variables, so don't stop to ask. Where one is missing, use a placeholder (`app.example.com`, `<team>`) in the docs and `.env.example`, and say so in the report.

## Security model

1. **Cloudflare Tunnel:** `cloudflared` makes an outbound-only connection from the host to Cloudflare. The app has no inbound ports open to the internet: no published Docker ports, no port forwarding, no public IP binding.
2. **Cloudflare Access** sits in front of the hostname. People sign in with an email one-time PIN, and only emails on the allowlist get through. I configure Access in the Cloudflare dashboard myself; you document the steps.
3. **Defense in depth:** the app verifies the Access JWT on every request, so a misconfigured Access policy, a leaked tunnel token, or someone reaching the container another way still can't use the app.

Access handles identity; the app only verifies it and reads it. Don't build a login, password, or session system of your own.

Real email addresses, tokens, and the AUD tag go only in `.env`, which I fill in from `.env.example`. Keep them out of committed files, logs, and your output, because the repo may be public and anyone holding the tunnel token can run the tunnel.

## Phase 0: Discover, then stop for my approval

This task needs file access and a shell. If you don't have both where you're running, say so and stop.

1. Identify the stack: language, framework, entrypoint, how the app runs today, its port, any existing Dockerfile or compose file, and how to run tests, lint, and typecheck. Run the test suite once for a baseline.
2. If the app doesn't serve HTTP (it's a CLI, library, or batch job), stop and tell me this prompt doesn't fit.
3. List every route, including static files and mounted sub-apps. Flag each one that's called by something other than a signed-in browser user: cron jobs, third-party webhooks, health checks, background workers calling back in, OAuth callbacks.
4. List every place the app assumes a single user: hard-coded names or paths, one shared data directory or database, one set of API keys. Don't fix these. The auth layer will give them a user identity to use later.
5. Check tracked files for committed secrets (`.env` files, keys, tokens in config or code). If you find any, stop and tell me. Don't rewrite git history yourself.

Then give me a short plan: the files you'll add or change, the JWT library and verification approach for this stack, how you'll handle each route flagged in step 3, any dependency beyond the JWT library and its crypto backend (with the reason), and open questions. If anything in this prompt conflicts with how the repo works, raise it in the plan rather than guessing. Wait for my approval before Phase 1.

## Phase 1: Containerize

If you're on the default branch, create a feature branch first. Leave any uncommitted changes that were already there out of your commits.

- **Dockerfile:** a pinned base image (a specific version tag, not `latest`), a non-root user, only runtime dependencies in the final image, and the app listening on `0.0.0.0:<APP_PORT>` inside the container.
- **`docker-compose.yml`**, with two services on a private bridge network:
  - `app`: no `ports:` section, so it's reachable only on the internal network (`expose:` is fine for documentation). Set `APP_ENV: production` directly in the service's `environment`, so a stray line in `.env` can't turn on the dev bypass on the server. Add a `healthcheck` that runs inside the container. A request with no JWT gets 403 by design, so have the healthcheck treat any HTTP response as alive instead of exempting a route. If the image has no `curl` or `wget`, use the app's own runtime for the check.
  - `cloudflared`: the `cloudflare/cloudflared` image pinned to a specific version, `command: tunnel --no-autoupdate run`, and the token passed as the `TUNNEL_TOKEN` environment variable from `.env`. Keep the token off the command line, where it would show up in `ps`. Add `restart: unless-stopped` and `depends_on` the app with `condition: service_healthy`.
- Put persistent data (databases, uploads) in a named volume, not the image.
- Don't add a compose override file (`compose.override.yaml` or `docker-compose.override.yml`). Compose merges it in automatically, so ports published there would be live on the server. If local development needs published ports, put them in a separately named file such as `compose.dev.yml` that only runs with an explicit `-f`.

The tunnel's public hostname route will point at `http://app:<APP_PORT>`. I set that up in the dashboard; document it.

## Phase 2: Verify the Access JWT in the app

Keep all Cloudflare-specific code in one module, such as `auth/cloudflare_access.*`, so it can be swapped for another identity provider later. Build it test-first: write each Phase 4 test, watch it fail for the expected reason, then make it pass.

Implement verification as middleware, a dependency, or a decorator, whichever is idiomatic for the framework. Apply it globally by default, with exempt paths kept in one explicit list, ideally empty.

On every request:

1. Read the `Cf-Access-Jwt-Assertion` header. Cloudflare doesn't guarantee the `CF_Authorization` cookie is passed, so don't rely on it. If the header is missing, return 403.
2. Verify the token with a maintained JWT library, such as PyJWT with `cryptography` for Python or `jose` for Node, rather than hand-rolled crypto.
   - **Signature:** RS256 against the JWKS at `<CF_ACCESS_TEAM_DOMAIN>/cdn-cgi/access/certs`. Cache the keys in memory for about an hour. On an unknown `kid`, refetch once, so key rotation doesn't cause an outage. Rate-limit those refetches (say, at most one a minute) so forged tokens can't make the app hammer Cloudflare.
   - **`aud`** must contain `CF_ACCESS_AUD`, and **`iss`** must equal `CF_ACCESS_TEAM_DOMAIN`.
   - **`exp`, `iat`, and `nbf`** (when present) are enforced with at most 60 seconds of clock skew.
   - **Algorithms** are hard-coded to `["RS256"]`, so `none` and HS* tokens are always rejected.
3. On failure, return 403 with a generic body. Log the reason server-side (missing header, bad signature, wrong audience, expired, not allowed), but never the token.
4. On success, attach the identity to the request context, for example `request.user = {email, sub}` from the `email` and `sub` claims. Downstream code gets identity from there and nowhere else.
5. Check the email against `ALLOWED_EMAILS` (comma-separated, trimmed, case-insensitive) and reject anyone not on it. This duplicates the Access policy on purpose.

All config comes from environment variables. When `APP_ENV` is `production` or unset, the app refuses to start if `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`, or `ALLOWED_EMAILS` is missing or empty.

```
APP_ENV=production
CF_ACCESS_TEAM_DOMAIN=https://<team>.cloudflareaccess.com
CF_ACCESS_AUD=
ALLOWED_EMAILS=
ALLOWED_SERVICE_TOKENS=
TUNNEL_TOKEN=
DEV_AUTH_EMAIL=
```

**Local development bypass:**

- Skip verification only when `APP_ENV=development` and `DEV_AUTH_EMAIL` is set. Requests are then treated as that user. An unset `APP_ENV` means production.
- Log a loud warning at startup whenever the bypass is on.
- Nothing in a request (header, query parameter, or cookie) can turn it on.

**Routes flagged in Phase 0:**

- **Health checks** are covered by the in-container healthcheck above and need no exemption.
- **My own scripts or cron jobs** use an Access service token: the client sends `CF-Access-Client-Id` and `CF-Access-Client-Secret`, Access issues a JWT, and the same code verifies it. A service-token JWT has no `email` claim, so identify it by its `common_name` claim and check that against `ALLOWED_SERVICE_TOKENS`.
- **Third-party webhooks** can't pass Access. Don't exempt them silently. In the Phase 0 plan, let me choose between a separate path with an Access Bypass policy plus the provider's own signature verification in the app, or polling instead of webhooks.

## Phase 3: Small UX touches

Skip this phase if the app has no browser UI.

- Show the signed-in email somewhere unobtrusive, such as the header or footer.
- Add a "Sign out" link to `/cdn-cgi/access/logout`.
- If the app has its own login, remove it or put it behind a flag. Two logins are worse UX and more attack surface.

Beyond what auth requires, leave the app's features and business logic as they are.

## Phase 4: Tests

Use a locally generated RSA keypair and a mocked JWKS endpoint, so no test calls Cloudflare. Have the tests set their own environment variables rather than reading `.env`, so they run the same on any machine and in CI.

- A valid token with an allowed email gets 200, and `request.user.email` is set.
- Each of these gets 403: missing header, wrong `aud`, wrong `iss`, expired token, token signed by a different key, `alg: none` token, HS256 token, and a valid token whose email isn't in `ALLOWED_EMAILS`.
- Email matching is case-insensitive.
- A service token with an allowed `common_name` gets through, and an unlisted one gets 403.
- An unknown `kid` triggers exactly one JWKS refetch.
- The bypass is off when `APP_ENV` is unset, and on only with both `APP_ENV=development` and `DEV_AUTH_EMAIL`.
- The app refuses to start in production when any required variable is missing.
- **Route coverage:** every registered route, requested with no JWT, returns 403 unless it's on the exempt list. Build the route list from the app's router, so routes added later are covered automatically.

Add a reusable test helper, such as a fixture that returns a signed-in test client or mints a valid token for a given email, so future feature tests can make authenticated requests in one line. Existing tests that call routes will start getting 403; update them to use the helper rather than loosening verification.

Run the full test suite, lint, and typecheck. All existing tests must still pass.

## Phase 5: Docs and agent instructions

- **`.env.example`:** every variable above, with comments and no real values. Fill in the team domain if I gave you one. Make sure `.env` is in `.gitignore`.
- **`docs/DEPLOY.md`:**
  1. The dashboard steps, in order: add the domain to Cloudflare; create a tunnel with the Docker connector and copy its token into `.env`; add the public hostname pointing at `http://app:<APP_PORT>`; add a self-hosted Access application for the hostname; enable the One-time PIN login method; add an Allow policy with an Emails include rule for each invited person; set the session duration; copy the application's AUD tag into `.env`; and, if scripts call the app, create a service token and add a Service Auth policy for it. Cloudflare renames dashboard menus from time to time, so check the current Cloudflare docs for the menu paths if you can browse. Otherwise, describe each step by what it does.
  2. `docker compose up -d`, and how to read the logs for both services.
  3. How to check it's locked down: a private browser window shows the Access login page, an email not on the list can't get in, `curl` against the host's public IP on the app port fails, and a request reaching the container with a missing or forged JWT gets 403.
  4. Adding or removing a person: update both the Access policy and `ALLOWED_EMAILS`, then restart.
  5. Rotating the tunnel token if it leaks.
  6. Every route exempt from verification, if any, with the reason I approved it.
- **`docs/MULTI_USER_TODO.md`:** the single-user assumptions from Phase 0, each with its file and line, and where `request.user.email` should be used instead.
- **README:** point the "Running" section at `docs/DEPLOY.md`.
- **The repo's agent instruction file** (`AGENTS.md`, or whichever file the repo uses; create a short `AGENTS.md` if there's none): add an "Auth and deployment" section, so later agents building features keep these guarantees without having to rediscover them. It should say:
  - Every route goes through the Access verification module (name it), and identity comes only from `request.user`.
  - Adding a path to the exempt list needs my approval, so a PR that does it is left open and unmerged, with the reason in its description.
  - The `app` service never gets `ports:`, and no compose override file is added.
  - Feature tests make signed-in requests with the test helper (name it).
  - How to run the app locally with the dev bypass.
  - Single-user assumptions are listed in `docs/MULTI_USER_TODO.md`.

## Phase 6: Open the PR and report

Commit on the feature branch, push it, and open a PR against the default branch. In the description, cover what changed, the decisions you made, and the dashboard steps I still have to do. Leave the PR unmerged: it's security code I want to review, and it won't work until the dashboard is set up.

Done when:

- [ ] `docker compose config` shows no published ports on `app`
- [ ] All Phase 4 tests pass, along with the existing suite, lint, and typecheck
- [ ] The app fails fast in production without its required variables
- [ ] `.env.example`, `docs/DEPLOY.md`, and `docs/MULTI_USER_TODO.md` exist, and `.env` is gitignored
- [ ] Every route is verified, or listed in `docs/DEPLOY.md` as an exemption I approved
- [ ] The agent instruction file has the "Auth and deployment" section
- [ ] The PR is open and unmerged

Finish with a concise report:

- The PR link
- What changed, by file
- Test, lint, and typecheck results, separating failures that were already in the baseline
- The checklist above, with any unchecked item explained
- Placeholders you used for a missing hostname or team name
- What I do next: fill in `.env`, follow the dashboard steps in `docs/DEPLOY.md`, then merge this PR before starting other feature work, so new features are built on the auth layer
