# Riyura production DevTools restriction

**Engineering handoff and implementation plan**  
**Revision:** 2  
**Date:** 30 November 2026  
**Status:** Ready for implementation by a fresh coding agent  
**Repository:** `https://github.com/lowkeyarhan/Riyura-frontend`  
**Branch reviewed:** `main`  
**Commit reviewed:** `8c33d7d6d728dcf668abf35fa362338f2ce9eb99`  
**Commit message:** `chore(web): support Vercel root directory and Node 26`

> **This document supersedes the earlier draft** `2026-11-30-devtools-production-restriction-design.md` and Revision 1 of this plan. The chosen behaviour is now a **full-page redirect to a dedicated restriction page**, not an overlay that waits for DevTools to close. Do not implement both behaviours.

---

## 0. Instructions for the implementation agent

You are implementing this feature in an existing Next.js monorepo. Assume you have no prior conversation context. Follow this document and the repository instructions. Do not invent missing architecture or make unrelated refactors.

### Non-negotiable outcome

In a production build, when the best-effort DevTools detector confirms that developer tools are open:

1. Riyura must immediately navigate away from the current page to `/access-restricted?reason=devtools` using a **full document navigation**.
2. The restriction page must explain that developer tools were detected and access was restricted.
3. The current page must be replaced in browser history so Back does not simply return to the page that triggered the redirect.
4. The restricted page must not initialize the detector again, otherwise it can enter a redirect loop.
5. A button on the restriction page must let the user return to Riyura after closing DevTools. If DevTools is still open, the detector should trigger again after returning.
6. Right-click context menus and common in-page DevTools shortcuts should be suppressed in the normal production app, while normal development remains fully debuggable.

**Do not build the old iframe-unmount/overlay/unlock experience.** A full-page navigation unloads the current document and its child iframe browsing contexts. That is the desired playback stop. The four player pages do not need special lock state for this approach.

### Work sequence

1. Start by checking the repository state and current remote `main`. The reviewed commit may no longer be the latest by the time you implement.
2. Read `AGENTS.md` first. It contains repository-specific rules and says to read the Next.js 16 docs installed in `node_modules` before coding.
3. Inspect the current `AuthGate.tsx`, `app/layout.tsx`, `app-env.ts`, and route tree. This document records the reviewed baseline, not permission to ignore newer changes.
4. Implement only the files listed in Section 9 unless a real compile/runtime requirement forces a small additional change.
5. Run all checks in Section 11. Report exact commands and results. Do not claim a manual test was completed unless it was actually performed.
6. Do not commit, push, open a PR, or edit unrelated files unless explicitly asked.

### Repository safety commands

Run from the repository root:

```bash
git status --short
git branch --show-current
git rev-parse HEAD
git fetch origin
git log -1 --oneline origin/main
```

If the working tree contains user changes, preserve them. Do not reset, clean, checkout over, or overwrite user work. If `origin/main` has moved beyond the reviewed commit, inspect the changed files relevant to this feature before editing and adjust this plan's file assumptions as needed.

---

## 1. Product decision and user-visible behaviour

### 1.1 Chosen behaviour: redirect to a restriction page

When DevTools detection is confirmed, Riyura should **redirect**, not attempt to close the browser tab and not wait behind a modal overlay.

Target URL:

```text
/access-restricted?reason=devtools
```

Use:

```ts
window.location.replace("/access-restricted?reason=devtools");
```

This is intentional:

- `window.location.replace()` performs a real navigation and replaces the current session-history entry.
- A full document navigation unloads the old Riyura document and its active player iframes, which stops the embedded playback context.
- It does not rely on React rendering an overlay before a user can continue interacting with the player.
- It avoids changing the four player pages or their watch-party state logic.

Do not use `router.push()` or `router.replace()` for this security response. Use the browser's location API so the old document is discarded.

### 1.2 Why not close the tab?

Do not call `window.close()` as the primary response. Browsers generally only allow scripts to close windows/tabs that were opened by script. A normal tab opened directly by the user or browser UI is typically not script-closable. The reliable website-controlled response is to navigate to a restriction page and let the user close the tab themselves if they wish.

### 1.3 Restriction-page behaviour

Create a simple, polished page at `/access-restricted`:

- No normal app navbar or player UI.
- Dark Riyura styling consistent with the existing app.
- Clear heading: **Developer tools detected**.
- Explain that access has been restricted because browser developer tools were detected while Riyura was open.
- Tell the user to close Developer Tools before returning.
- Include a **Return to Riyura** link/button pointing to `/`.
- If DevTools remains open, returning to Riyura may immediately trigger the detector and redirect again. This is expected.
- The restriction page must remain readable when DevTools is open. It must not itself initialize the detector or re-redirect.

Do not show a native `alert()` dialog. Use the dedicated restriction page as the alert. Native alerts are intrusive, difficult to style, and do not provide a useful permanent destination.

---

## 2. CinemaOS.live: observed behaviour and evidence quality

The correct reference website is **[CinemaOS.live](https://cinemaos.live/)**. It is a web-based streaming/discovery application, not the Windows desktop launcher described in the earlier draft. That earlier `.app` comparison was the wrong product and is superseded by this section.

### 2.1 What the user reported

The user described two behaviours:

1. CinemaOS.live suppresses right-click context menus / common page interactions that would expose the usual page context menu.
2. If Safari Web Inspector is already open while the user is on another website, then the user navigates in the same browser tab to CinemaOS.live and attempts to play a movie, CinemaOS.live detects the inspector and closes or exits the website/player experience.

The supplied screenshot (`Screenshot 2026-11-30 at 9.56.12 pm.png`) shows Safari Web Inspector docked at the bottom of the browser while Google search results are open. The screenshot establishes the browser/inspector context; it does not show the CinemaOS response itself. The CinemaOS response is the user's direct observation, not an independently captured reproduction.

### 2.2 What has and has not been verified

- The reference URL is `https://cinemaos.live/`.
- Public search indexing returns the CinemaOS.live web application, but a direct page retrieval during this review returned HTTP 403 to the research browser.
- No CinemaOS.live source repository or verified client bundle implementation was established during this review.
- Therefore, **do not claim that CinemaOS.live uses `disable-devtool`, a particular detector, a particular library, or a specific `window.outerHeight` threshold**. We have observed behaviour, not its internal source code.

### 2.3 What Riyura should reproduce

Reproduce the observable behaviour as best-effort website code:

- Suppress context menus in the top-level Riyura document, with editable-field exceptions for usability.
- Intercept common DevTools keyboard shortcuts where the page receives the keyboard event.
- Start a multi-signal detector at the application root, so it runs on the landing, home, auth, watch, and party routes.
- If detection persists through a short confirmation window, navigate to the restriction page.

This is the closest practical website-level equivalent. It does not mean Riyura can disable Safari/Chrome's own menus, stop DevTools from opening, or protect a provider URL from the Network panel.

---

## 3. Goals, boundaries, and threat model

### 3.1 Goals

1. Local development remains completely debuggable.
2. Production suppresses the normal webpage context menu except in editable controls.
3. Production intercepts common DevTools shortcuts that reach the page's keyboard event handler.
4. Detection starts globally as soon as the client app hydrates, not only when a movie page mounts.
5. If the detector reports a persistent DevTools signal, perform a full-page redirect to `/access-restricted?reason=devtools`.
6. Keep the restricted route accessible to signed-in and signed-out visitors, without the normal auth redirect or navbar.
7. Keep the detector isolated in one root-level client component and avoid changes to stream APIs, provider DTOs, and player business logic.

### 3.2 Threat model

| User action | Expected result | Limitation |
|---|---|---|
| Right-click ordinary Riyura page content | Riyura suppresses the page context menu | This does not control browser chrome or cross-origin iframe documents. |
| Right-click in an input/textarea/chat editor | Keep the normal editing context menu | This is an intentional usability exception. |
| Press common Inspect/Console shortcuts | Riyura attempts to intercept them | Browser/OS-reserved shortcuts may be handled before the page sees the event. |
| Open DevTools through browser menus | Riyura cannot prevent the browser from opening it | Detector may recognize the resulting state and redirect. |
| Open DevTools before navigating to Riyura in the same tab | Root detector starts on Riyura load and may detect the already-open inspector | Must be manually tested in Safari and Chrome; not guaranteed by the platform. |
| Open undocked DevTools or a separate DevTools window | Detection may fail | No robust universal website API exists. |
| Inspect the Network panel or read the authenticated stream API response | Not prevented | The browser must receive the stream URL to load it. |
| Use cURL, a proxy, browser extension, automation, or disable JavaScript | Not prevented | This is not access control. |
| Record/capture playback | Not prevented | Requires content-owner/provider controls such as DRM where available. |

### 3.3 Explicit non-goals

- Closing user-opened browser tabs.
- Disabling DevTools at the browser/OS level.
- Hiding iframe URLs from browser Network, memory, page runtime, extensions, or the authorized stream response.
- Stopping a determined user from extracting URLs outside Riyura.
- DRM, a media proxy, URL signing, or rewriting provider pages.
- Logging users out, revoking Supabase sessions, or banning accounts merely because a heuristic fired.

---

## 4. Live Riyura repository baseline

The reviewed repository is a public monorepo using npm workspaces. The implementation agent must verify whether `main` has changed since the commit in the header.

### 4.1 Relevant project facts

- Root workspace package: `package.json`.
- Web workspace package: `app/web/package.json`, package name `@riyura/web`.
- Framework versions at review: Next.js `^16.4.6`, React `^19.3.1`, TypeScript `^7.0.2`, Tailwind CSS v4, Node engine `26.x`.
- `app/web/src/lib/app-env.ts` exports `getAppEnv()` and `isDevMode()`.
- `isDevMode()` reads `NEXT_PUBLIC_APP_ENV` if it is exactly `development` or `production`; otherwise it falls back to `NODE_ENV`.
- `app/web/app/layout.tsx` is the root server layout and already mounts app-wide providers, `AuthGate`, error handling, `DevModeBadge`, and analytics.
- `app/web/src/components/layout/AuthGate.tsx` owns auth/onboarding redirects and currently considers `/`, `/landing*`, and `/auth*` public routes.
- `AGENTS.md` says there is no test suite or CI and requires TypeScript/build/manual UI verification. It says newly added files must be reflected in the codebase graph.
- The reviewed tree contains `.claude/claude.md`; `AGENTS.md` refers to `docs/claude.md`, but that path was not present in the reviewed tree. Update the existing `.claude/claude.md` graph unless the current branch has introduced the `docs/claude.md` path.

### 4.2 Current stream URL flow

1. `app/web/src/hooks/player/useMoviePlayer.ts` requests `POST /api/stream/movie`.
2. `app/web/src/hooks/player/useTVShowPlayer.ts` requests `POST /api/stream/tv` as season/episode changes.
3. The BFF handlers `app/web/app/api/stream/movie/route.ts` and `app/web/app/api/stream/tv/route.ts` require a Bearer token, proxy to Spring, and return `ProviderProp[]` unchanged.
4. `ProviderProp` in `packages/props/global/provider.ts` exposes `id`, `name`, `url`, and `quality`.
5. Normal movie and TV pages place the provider `url` directly in an iframe `src`.
6. The watch-party hook stores a provider `streamUrl` returned from create/join/sync/SSE and the two party routes place it in iframe `src`.

The URL is intentionally delivered to the browser. This feature cannot make it secret.

### 4.3 Four player mount points

These were present at the reviewed commit:

| Route | File | Iframe source |
|---|---|---|
| Movie | `app/web/app/watch/movie/[id]/page.tsx` | `servers[activeServerIndex].url` |
| TV episode | `app/web/app/watch/tvshow/[id]/page.tsx` | `servers[activeServerIndex].url` |
| Movie watch party | `app/web/app/party/movie/page.tsx` | `streamUrl` from `useWatchParty` |
| TV watch party | `app/web/app/party/tv/page.tsx` | `streamUrl` from `useWatchParty` |

**For this redirect design, do not modify these four pages.** A top-level full document navigation unloads the old page and its iframe children. Confirm by testing actual audio/video stop on all four routes.

### 4.4 Progress and watch-party facts

- `app/web/src/hooks/player/useWatchProgress.ts` validates `postMessage` using both `event.source === iframe.contentWindow` and the provider origin.
- Normal movie/TV pages track progress in the Riyura page URL, but the reviewed code does not translate `?progress=` into an iframe seek request. Do not add resume behaviour as part of this task.
- Watch-party pages preserve live party state through `useWatchParty.ts`; the hook manages SSE, heartbeat, chat, and host progress. A full document navigation unloads those client processes, but the server-side party state remains on the backend until its own lifecycle/heartbeat rules apply.
- Do not call `leaveParty()` or make a backend request when restricting the browser. This would change party membership and is outside scope. The current browser simply leaves the page; server-side cleanup follows existing heartbeat/zombie logic.

### 4.5 Current security/config facts

- `app/web/next.config.ts` uses `Referrer-Policy: strict-origin-when-cross-origin`. Do not change it globally to `no-referrer`; providers may depend on Referer.
- `X-Frame-Options: SAMEORIGIN` protects Riyura from being embedded by other websites. It does not hide provider iframe URLs.
- `productionBrowserSourceMaps` is not enabled in the reviewed `next.config.ts`.
- The reviewed frontend tree did not expose obvious `terms`, `privacy`, or `legal` route names. Verify current routes before linking to policy pages; do not invent a policy URL.

---

## 5. Chosen technical approach

### 5.1 One root-level production guard

Create one client component at:

```text
app/web/src/components/layout/ProductionDevToolsGuard.tsx
```

Mount it exactly once from `app/web/app/layout.tsx` as a sibling near the existing global components. It must not turn the root layout into a client component.

This component has two responsibilities:

1. Install top-level document context-menu and keyboard shortcut listeners in production.
2. Dynamically load and initialize the DevTools detector in the browser only.

It does not need React context, playback lock state, or an overlay. The terminal response is navigation.

### 5.2 Use the existing environment gate

Use `isDevMode()` from `app/web/src/lib/app-env.ts`.

- If `isDevMode()` is `true`, return without importing the detector or attaching listeners.
- If it is `false`, initialize the production guard.
- Do not introduce a second environment variable.
- Remember `NEXT_PUBLIC_*` values are inlined at build time. Preview/staging builds that need normal debugging must set `NEXT_PUBLIC_APP_ENV=development` in the build environment and rebuild.
- Production deployment must not accidentally set `NEXT_PUBLIC_APP_ENV=development`.

### 5.3 Block context menu in the top-level Riyura document

Use a capture-phase `contextmenu` listener:

```ts
function isEditableTarget(target: EventTarget | null): boolean {
  const element = target instanceof Element
    ? target
    : target instanceof Node
      ? target.parentElement
      : null;

  return Boolean(
    element?.closest(
      'input, textarea, select, [contenteditable="true"], [role="textbox"]',
    ),
  );
}

function handleContextMenu(event: MouseEvent) {
  if (isEditableTarget(event.target)) return;
  event.preventDefault();
}

document.addEventListener("contextmenu", handleContextMenu, true);
```

This is an implementation sketch; adapt types/style to current code and verify `Element`/`Node` handling compiles under the repo's TS version.

Important:

- Keep right-click/editing menus in inputs, textareas, selects, contenteditable chat fields, and textbox roles.
- A top-level document cannot intercept context menus inside a cross-origin provider iframe. Do not claim that right-click is disabled inside the provider's own document.
- This only affects Riyura's webpage; it cannot remove Safari's/Chrome's own toolbar menus or browser chrome.
- Do not disable text selection, copy, cut, paste, or drag globally.

The `disable-devtool` package itself supports `disableMenu`, but use `disableMenu: false` and keep this small custom handler so editable controls can be exempted.

### 5.4 Block common DevTools keyboard shortcuts

The detector library already blocks a subset of shortcuts. Add a small custom capture-phase handler for common combinations not fully covered, especially the element-picker shortcut.

At minimum consider:

- `F12`.
- Windows/Linux: `Ctrl+Shift+I`, `Ctrl+Shift+J`, `Ctrl+Shift+C`.
- macOS Safari/Chromium common inspect/console combinations: `Command+Option+I`, `Command+Option+J`, `Command+Option+C`.
- View source combinations only where the platform/browser uses them and they do not conflict with essential app actions.

When a matching key is seen, call `preventDefault()` and `stopPropagation()` (or `stopImmediatePropagation()` where justified) in capture phase.

Do not block generic shortcuts such as refresh, back, forward, copy/paste, save, or tab navigation without a specific tested reason. Browser/OS-reserved shortcuts may never reach webpage JavaScript; do not promise complete keyboard blocking.

### 5.5 Detector dependency and configuration

Use `disable-devtool@0.3.9` as an isolated best-effort detector candidate. The package is not a security API. Pin the exact version to avoid silent behaviour changes.

Install through npm at the repository root/workspace, for example:

```bash
npm install -w @riyura/web disable-devtool@0.3.9
```

Do not hand-edit `package-lock.json`.

Use dynamic import inside the client component's `useEffect`; do not import the package into a server component or execute it during SSR.

Recommended initial detector configuration:

```ts
{
  interval: 500,
  disableMenu: false,
  detectors: [1, 3, 4, 5, 6, 7],
  ondevtoolopen: onDevToolsDetected,
  ondevtoolclose: onDevToolsClosed,
}
```

Important source-level findings from the package review:

- The source config sets the default polling interval to 500 ms. Do not document a guaranteed 200 ms detection interval.
- The default detector IDs are `[1, 3, 4, 5, 6, 7]`.
- Detector ID `2` (`Size`) is excluded by default because window-size checks can cause false positives. Keep it disabled for the first implementation.
- Detector ID `5` (`Debugger`) is enabled only in iOS Chrome/Edge according to its current source. Do not assume this is the Safari detector.
- The package's shortcut handler is not exhaustive. Riyura's custom handler supplements it.
- The package exposes `isRunning` and `isDevToolOpened()` but no supported public `destroy()` method. Initialize once for the root document lifetime; do not mount it per route or claim that its internal listeners are cleaned up on React unmount.
- `ondevtoolopen(type, next)` receives a `next` continuation that defaults to the package's close-window behaviour. **Do not call `next`.** Riyura owns the response and uses its restriction-page redirect.
- Do not configure `md5`/`tkName` URL-token bypass values.

If the package fails to compile or behaves incorrectly in the current toolchain, stop and report the concrete issue. Do not silently replace it with multiple unreviewed anti-debugging snippets.

### 5.6 Confirm a signal before redirecting

Do not redirect on a single transient callback at the exact instant it arrives. Add a short confirmation window to reduce accidental lockouts.

Recommended behaviour:

1. `ondevtoolopen` schedules one confirmation timer, approximately 600–750 ms.
2. If `ondevtoolclose` fires before the timer, clear the pending timer and do not redirect.
3. When the timer completes, call the library's `isDevToolOpened()`.
4. Redirect only if it still reports open.
5. Set an in-memory `redirectStarted` boolean before navigation so multiple detector callbacks cannot trigger repeated navigation attempts.

Illustrative logic:

```ts
let confirmationTimer: number | undefined;
let redirectStarted = false;

function onDevToolsDetected() {
  if (redirectStarted || confirmationTimer !== undefined) return;

  confirmationTimer = window.setTimeout(() => {
    confirmationTimer = undefined;

    if (!disableDevtool.isDevToolOpened() || redirectStarted) return;

    redirectStarted = true;
    window.location.replace("/access-restricted?reason=devtools");
  }, 650);
}

function onDevToolsClosed() {
  if (confirmationTimer !== undefined) {
    window.clearTimeout(confirmationTimer);
    confirmationTimer = undefined;
  }
}
```

This is illustrative. Check the installed version's TypeScript declarations and callback signatures before copying it. Because the package marks its open state immediately after calling `ondevtoolopen`, checking from a later timer allows that state to be visible. Verify this against the pinned version during implementation.

This confirmation delay is a false-positive mitigation, not a guarantee. Total detection + redirect time varies with polling, CPU load, background-tab throttling, and browser behaviour. Do not claim a universal 200 ms response.

### 5.7 Prevent detection/redirect loops

At initial client mount, inspect `window.location.pathname`.

If the current path is `/access-restricted`, do not:

- initialize `disable-devtool`;
- attach context-menu suppression;
- attach custom keyboard suppression;
- schedule another redirect.

This allows the restriction page to stay visible even while DevTools remains open. The guard is active again when the user clicks Return to Riyura and navigates back into the application.

The restricted route is a deliberate exception to the guard.

### 5.8 Redirect implementation

Use one constant for the path so it is not duplicated:

```ts
const ACCESS_RESTRICTED_URL = "/access-restricted?reason=devtools";
```

On confirmed detection:

```ts
window.location.replace(ACCESS_RESTRICTED_URL);
```

Do not use `window.close()`, `alert()`, `router.push()`, or `router.replace()` for the primary response.

The detector callback should not call its supplied `next` function. It should only schedule/perform Riyura's own redirect.

### 5.9 Create the public restriction page

Create:

```text
app/web/app/access-restricted/page.tsx
```

Implementation requirements:

- Use a normal Next.js server component unless client behaviour is actually necessary.
- Keep the page self-contained and statically rendered; it should not need Supabase, stream API, party state, or provider data.
- Use existing Tailwind v4 and visual conventions. Do not add a UI library.
- No navbar, footer overlay, player, or loading state.
- Use semantic heading and paragraph. Provide an accessible main landmark and a visible Return to Riyura link/button.
- Link to `/` so existing app routing/auth logic can send signed-in users to `/home` and visitors to the public landing flow.
- Do not accept a redirect destination from query parameters. The `reason=devtools` value is informational only; never use it to construct an arbitrary destination.
- It is acceptable for the route to render when visited directly; it is an informational route, not an authorization boundary.

### 5.10 Make the route compatible with `AuthGate`

The reviewed `AuthGate.tsx` currently:

- considers `/`, `/landing*`, and `/auth*` public;
- redirects unauthenticated users on private routes to `/auth`;
- redirects authenticated users who are not onboarded to `/onboarding`;
- redirects authenticated/onboarded users away from public routes to `/home`;
- hides the navbar on public routes.

A restriction page must remain readable regardless of authentication state. Update `app/web/src/components/layout/AuthGate.tsx` carefully:

1. Add `const isRestrictionRoute = pathname === "/access-restricted";`.
2. Include `isRestrictionRoute` in the public-route check so unauthenticated visitors are not sent to `/auth`.
3. In the effect that handles authenticated onboarding/home redirects, return early when `isRestrictionRoute` is true. Otherwise an authenticated user may be immediately redirected away to `/home` before reading the warning.
4. Let the existing public-route/navbar logic hide the normal navbar on this page.
5. Do not change other auth/onboarding behaviour.

After implementing, test the route both signed in and signed out. Also test an authenticated but not-yet-onboarded user if the local test setup allows it.

### 5.11 Mount the guard in the root layout

Update:

```text
app/web/app/layout.tsx
```

Mount `<ProductionDevToolsGuard />` exactly once as a sibling near the existing global components, preferably close to `DevModeBadge`. Preserve all existing provider nesting and do not add `"use client"` to the root layout.

The component itself is client-side (`"use client"`). It should return `null` and only install listeners / initialize the detector in its effect.

Do not mount it in `AuthGate`, a player route, or a player component. It must be present for users who open Riyura directly on any route.

---

## 6. User-facing policy message and wording

### 6.1 Recommended default copy (safe before legal review)

Use this copy for the first implementation:

**Developer tools detected**

> Riyura has restricted this page because browser developer tools were detected while the application was open. Close Developer Tools before returning to Riyura.

Button: **Return to Riyura**

This clearly explains what happened without making an unsupported legal claim.

### 6.2 Terms of Service vs Privacy Policy

Do **not** say that opening DevTools is a violation of Riyura's **Privacy Policy**. A privacy policy normally describes how the service collects, uses, stores, and shares personal information; it is not the right document for rules governing user conduct.

If Riyura wants to make inspection/extraction prohibited by policy, the appropriate place is the **Terms of Service** or an **Acceptable Use Policy**. The reviewed frontend tree did not show an obvious terms/privacy route, and this review did not establish the current legal text. Do not invent a policy URL or claim a rule already exists.

Only after the product owner/legal reviewer confirms that the Terms of Service has been updated, an additional line may say:

> Using developer tools to inspect, extract, copy, or redistribute third-party streaming URLs is prohibited under Riyura's Terms of Service.

Do not claim that every use of DevTools is unlawful or a privacy-policy violation. Opening browser tools can have legitimate purposes, and a heuristic can be wrong. The site can state its own platform-use rule, but it must match the actual published terms.

### 6.3 Do not log out or punish the account

The redirect is a browser UX restriction only. Do not:

- sign the user out of Supabase;
- revoke or delete sessions;
- ban/suspend a user account;
- call party leave APIs;
- store a permanent strike/violation record;
- send the raw stream URL or auth token to telemetry.

Those would be separate policy and backend features requiring explicit product decisions.

---

## 7. Detector caveats and browser-specific behaviour

### 7.1 What the detector can observe

Client-side DevTools detection is heuristic. Libraries use indirect effects such as console/object inspection behaviour, execution timing, and environment-specific debugger behaviour. These signals vary across browser versions and may produce false positives or miss undocked inspectors.

The library review does not prove that `disable-devtool` will reproduce CinemaOS.live's exact Safari behaviour. The user specifically reported Safari Web Inspector already open before navigating to CinemaOS.live; therefore Safari must be a first-class acceptance test, not an afterthought.

### 7.2 Size detector decision

Do not enable the `Size` detector in the first pass. The library intentionally omits it from its default set because viewport/window dimensions can change for unrelated reasons, including browser sidebars, zoom, resize, responsive layouts, and operating-system UI.

If the Safari pre-opened-inspector test fails with the default detector set:

1. Report that exact browser/version and reproduction steps.
2. Investigate whether the pinned library has a supported Safari-compatible signal.
3. Only then prototype a size-based supplemental signal behind a separate experimental change.
4. Require a large persistent difference across multiple samples and test zoom, resize, sidebars, fullscreen, and display scaling.
5. Do not silently enable size detection globally or ship it without false-positive testing.

Do not add an infinite `debugger` loop, `while(true)`, deliberate browser hang, or page-freezing trick.

### 7.3 Context menu boundary

The custom context-menu listener runs in Riyura's top-level document only. It cannot attach listeners inside third-party cross-origin provider iframe documents. Do not attempt to inject scripts into provider origins or modify provider pages.

### 7.4 Browser menu boundary

The browser's own toolbar/menu (for example Safari's View > Show Web Inspector) belongs to Safari, not the page. Riyura cannot disable those browser-chrome controls. Riyura can only observe some resulting side effects and redirect if the detector recognizes them.

---

## 8. Security reality and future work

This feature is best-effort deterrence. A public webpage cannot make a URL secret after the browser has received it.

The actual stream access model remains:

- the user authenticates to Riyura;
- the web client calls the authenticated stream BFF;
- the backend returns provider URLs;
- the browser loads the provider URL in an iframe.

An authorized user can still inspect their own network traffic or request the URL outside Riyura. The restriction-page redirect raises friction but does not revoke the URL or stop direct access.

If Riyura later controls media delivery or gets provider cooperation, prioritize:

- short-lived signed playback tokens issued server-side;
- tokens scoped to a specific asset and/or playback session;
- sensible expiration and refresh where supported;
- provider-supported origin allowlisting as a supplementary control;
- DRM only where the rights holder/provider supports a real license workflow.

Cloudflare Stream and Mux provide examples of signed playback models, but these are not drop-in controls for arbitrary third-party embed URLs.

Do not proxy/rewrite provider pages as part of this task. It is a separate high-complexity project involving scripts, cookies, CSP, CORS, redirects, manifests, segments, `postMessage`, bandwidth, and provider terms. A proxy URL would still be visible in Network.

Do not change global `Referrer-Policy` to `no-referrer` without testing every provider. Some providers may rely on Referer checks.

---

## 9. Exact file-level implementation list

| File | Required action | Notes |
|---|---|---|
| `app/web/src/components/layout/ProductionDevToolsGuard.tsx` | **Create** root-level client guard | Production gate, contextmenu/keyboard listeners, dynamic detector import, confirmation timer, full-page redirect; no context provider or overlay. |
| `app/web/app/access-restricted/page.tsx` | **Create** restriction page | Public, static page with message and Return to Riyura link. |
| `app/web/src/components/layout/AuthGate.tsx` | **Modify** route handling | Treat `/access-restricted` as public and exempt it from signed-in home/onboarding redirects. Hide navbar there. |
| `app/web/app/layout.tsx` | **Modify** root layout | Mount guard once without converting layout to client component or changing provider nesting. |
| `app/web/package.json` | **Modify** dependency list | Add exact `disable-devtool@0.3.9` if implementation confirms compatibility. |
| `package-lock.json` | Update via npm | Never hand-edit. |
| `.claude/claude.md` | **Modify** existing file graph | Add the new guard and `access-restricted` route in the appropriate places. Follow current repo instructions if the graph path has changed. |

### Files that must not be modified for this feature

Do not edit these solely to implement the redirect:

- `app/web/app/watch/movie/[id]/page.tsx`
- `app/web/app/watch/tvshow/[id]/page.tsx`
- `app/web/app/party/movie/page.tsx`
- `app/web/app/party/tv/page.tsx`
- `app/web/src/hooks/player/useWatchProgress.ts`
- `app/web/src/hooks/party/useWatchParty.ts`
- `app/web/app/api/stream/movie/route.ts`
- `app/web/app/api/stream/tv/route.ts`
- Spring backend routes/DTOs.

Reason: full document navigation unloads the old document and child iframe elements. No shared playback-lock hook is needed. Keep the diff small and focused.

---

## 10. Detailed implementation checklist for the coding agent

Follow in order. Do not skip the route/auth requirements; otherwise the redirect can immediately bounce to `/auth` or `/home` and the user will never see the warning.

### Step 1 — Inspect current state

- [ ] Run the repository safety commands in Section 0.
- [ ] Read `AGENTS.md`.
- [ ] Read the existing `.claude/claude.md` codebase graph. If `AGENTS.md` references a different path than the checked-out tree contains, note and update the actual existing graph file.
- [ ] Read installed Next.js 16 documentation relevant to App Router layouts, route pages, client components, and dynamic import from the installed `node_modules/next/dist/docs/` path as requested by `AGENTS.md`.
- [ ] Re-open current `app-env.ts`, `layout.tsx`, `AuthGate.tsx`, `DevModeBadge.tsx`, and `app/web/package.json`.
- [ ] Check whether `/access-restricted` or policy pages were added since the reviewed commit.

### Step 2 — Install detector

- [ ] Add exact `disable-devtool@0.3.9` to workspace package `@riyura/web` using npm.
- [ ] Inspect the installed package's actual type declarations and runtime source after install.
- [ ] Confirm `default` import shape, `isRunning`, `isDevToolOpened()`, `ondevtoolopen(type, next)`, and `ondevtoolclose` signatures.
- [ ] Do not rely on undocumented `destroy()` functionality; there is no supported public destroy method in the reviewed version.

### Step 3 — Build the root guard

- [ ] Mark `ProductionDevToolsGuard.tsx` as `"use client"`.
- [ ] In the effect, return immediately for `isDevMode()`.
- [ ] Return immediately when `window.location.pathname === "/access-restricted"`.
- [ ] Install the capture-phase `contextmenu` listener with editable target exceptions.
- [ ] Install narrowly scoped keyboard shortcut suppression.
- [ ] Dynamically import `disable-devtool` only in the browser effect.
- [ ] Avoid double initialization by checking `isRunning` and keeping a local initialized guard if appropriate.
- [ ] Use interval 500 ms and detector IDs `[1, 3, 4, 5, 6, 7]`; keep the Size detector disabled.
- [ ] Set `disableMenu: false`; the custom contextmenu listener handles the top-level page while preserving editable controls.
- [ ] In `ondevtoolopen`, schedule one 650 ms confirmation timer. Do not call the supplied `next` callback.
- [ ] In `ondevtoolclose`, cancel the pending timer.
- [ ] When confirmation succeeds, set `redirectStarted = true` and call `window.location.replace(ACCESS_RESTRICTED_URL)`.
- [ ] Handle dynamic import/init failures gracefully: log a generic non-sensitive warning in development diagnostics if needed, but do not crash the whole app.
- [ ] Do not log provider URLs, tokens, or personal data.
- [ ] Clean up the guard's own DOM listeners and pending timeout on React cleanup. Do not claim the library's internal listeners can be destroyed. The component is mounted once at the app root for the document lifetime.

### Step 4 — Build the restriction page

- [ ] Create `app/web/app/access-restricted/page.tsx`.
- [ ] Use the copy from Section 6.1 unless the product owner confirms legally reviewed Terms of Service wording.
- [ ] Add an obvious Return to Riyura link to `/`.
- [ ] Style it with existing Tailwind classes and the current Riyura dark visual language.
- [ ] Do not mount a player, data fetch, provider iframe, normal navbar, or the detector directly in this page.
- [ ] Do not add a native `alert()`.

### Step 5 — Update AuthGate

- [ ] Define `isRestrictionRoute` for the exact path `/access-restricted`.
- [ ] Include it in the public route condition.
- [ ] Make the authenticated redirect effect return early for this route.
- [ ] Ensure the navbar is hidden there.
- [ ] Do not change unrelated auth/onboarding redirects.

### Step 6 — Mount globally

- [ ] Mount `<ProductionDevToolsGuard />` exactly once in `app/web/app/layout.tsx`.
- [ ] Keep root layout a server component.
- [ ] Preserve existing provider nesting and sibling components.
- [ ] Do not mount in any player route or AuthGate.

### Step 7 — Update codebase graph

- [ ] Update `.claude/claude.md` for the new component and route (unless the latest branch has a newer canonical graph path).
- [ ] Do not create a duplicate graph file merely to match a stale path in `AGENTS.md` without checking the repository's actual conventions.

### Step 8 — Verify

- [ ] Run `npx tsc --noEmit -p app/web/tsconfig.json`.
- [ ] Run `npm run build` from the repository root.
- [ ] Run `npm run lint`; report any pre-existing or current failure accurately.
- [ ] Execute the manual matrix in Section 11, especially Safari Inspector already open before navigation.
- [ ] Confirm audible playback stops after redirect on all four player routes.
- [ ] Confirm no redirect loop and no immediate AuthGate redirect away from the restriction page.

### Step 9 — Report

At completion, report:

- files changed;
- dependency/version added;
- exact verification commands and results;
- browsers/devices actually manually tested;
- whether Safari pre-opened Web Inspector detection succeeded;
- any false positives or bypasses observed;
- what remains unverified.

Do not say “CinemaOS parity achieved” unless the manual tests actually demonstrate the targeted behaviour on the supported browsers.

---

## 11. Acceptance tests and manual browser matrix

The repository had no automated test suite or CI at the reviewed commit. TypeScript and build checks are required but do not replace manual browser verification.

### 11.1 Static/build checks

Run from the repository root:

```bash
npx tsc --noEmit -p app/web/tsconfig.json
npm run build
npm run lint
```

Report each command's actual exit code. Do not claim `lint` passed if the current ESLint setup fails. Do not claim tests passed when no test suite exists.

### 11.2 Functional matrix

| Scenario | Expected result |
|---|---|
| `npm run dev` / local development | No detector import/init, no context-menu suppression, no shortcut suppression, no redirect. |
| Production build with `NEXT_PUBLIC_APP_ENV=development` at build time | Guard remains off for debug-enabled staging/preview. |
| Production build with env unset and `NODE_ENV=production` | Guard initializes. |
| Right-click ordinary Riyura page content | No page context menu. |
| Right-click input, textarea, select, chat editor | Normal editing context menu remains available. |
| Right-click inside provider iframe | May still show provider's context menu; document this boundary. |
| Press common shortcut from the top-level Riyura page | The page handler suppresses it where the event reaches the document; browser-reserved shortcuts may still open tools. |
| Open DevTools from browser menu while on Riyura | Website cannot prevent opening; if detector recognizes it persistently, redirect to restriction page. |
| **Safari Web Inspector already open on another site, navigate same tab to Riyura, then attempt playback** | This is the critical CinemaOS-like test. Detector should redirect before/when the user starts playback if the detector recognizes the inspector. Record Safari version, OS, docking mode, and exact result. |
| Chrome DevTools already open before navigation | Same expected result where detector recognizes it. |
| DevTools briefly opened then immediately closed | Confirmation timer should cancel if `ondevtoolclose` arrives before timeout. No redirect. |
| Sustained detector signal | Redirect once; do not trigger multiple navigations. |
| Directly load `/access-restricted` signed out | Restriction page renders, no `/auth` redirect. |
| Directly load `/access-restricted` signed in/onboarded | Restriction page renders, no `/home` redirect. |
| Directly load `/access-restricted` signed in/not onboarded | Restriction page renders, no `/onboarding` redirect if this state can be tested. |
| Restriction page while DevTools remains open | Page stays visible; detector is not initialized on that route; no redirect loop. |
| Click Return to Riyura with DevTools closed | App navigation succeeds. |
| Click Return to Riyura with DevTools still open | Guard starts again and may redirect again; expected. |
| Movie watch route triggers redirect | The page unloads and movie audio/video stops. |
| TV watch route triggers redirect | The page unloads and TV audio/video stops. |
| Movie party triggers redirect | The page unloads and iframe playback stops; no explicit leave-party API is called. |
| TV party triggers redirect | The page unloads and iframe playback stops; no explicit leave-party API is called. |
| Browser resize, zoom, sidebars, fullscreen, responsive layout | No false redirect with the initial configuration (Size detector disabled). |
| JavaScript disabled, undocked tools, extension, cURL, proxy, direct provider URL | Expected bypasses; document them, do not treat as implementation regressions. |

### 11.3 Browser/device coverage

At minimum, test current stable:

- Safari on macOS (highest priority because the user's screenshot/report uses Safari Web Inspector);
- Chrome on macOS;
- Chrome or Edge on Windows;
- Firefox desktop if Riyura supports it;
- one mobile browser to ensure the detection library does not disrupt normal mobile use.

Record browser version, OS version, DevTools docking mode, whether tools were already open before navigation, detection result, time to redirect, and whether playback stopped. Do not generalize a result from one browser to all browsers.

### 11.4 Redirect/playback timing

Measure from the initial user-visible DevTools open state to restriction-page navigation and from navigation to audio stopping. The library polls every 500 ms by default and the confirmation timer adds approximately 650 ms after its callback. Browser scheduling can throttle background tabs, so there is no universal timing guarantee. Set acceptance based on observed results on supported devices; do not promise 200 ms.

---

## 12. False positives, failure handling, rollout, and rollback

### 12.1 False-positive risk

A false positive redirects a legitimate user away from playback. This is more disruptive than displaying a temporary overlay. Mitigations:

- conservative detector list;
- Size detector disabled;
- 650 ms confirmation timer and close callback cancellation;
- thorough Safari/Chrome/Firefox testing;
- no account ban, logout, or server-side penalty;
- simple rollback path.

If false positives remain frequent, do not keep adding anti-debugging tricks. Remove or disable the detector and reassess whether this feature is worth the user impact.

### 12.2 Detector/import failure

If dynamic import fails or the detector returns an initialization error:

- do not crash Riyura;
- keep the custom context-menu and shortcut handlers only if they installed successfully;
- report the failure accurately to the implementer;
- do not silently replace the detector with an unreviewed custom implementation.

### 12.3 Rollout

1. Deploy to a preview/staging build with `NEXT_PUBLIC_APP_ENV=development` for layout and restriction-route QA without activating the detector.
2. Build a separate production-mode preview with the guard enabled for detector testing. Ensure the team has an alternate debug build available.
3. Test the critical Safari pre-opened-inspector flow and the full browser matrix.
4. Deploy to production only after the false-positive rate is acceptable.
5. Monitor support reports for accidental restrictions. Avoid storing raw provider URLs, tokens, or unnecessary identifiers.

### 12.4 Rollback

The guard is gated by `isDevMode()`. For emergency rollback, rebuild the deployment with `NEXT_PUBLIC_APP_ENV=development`, or revert the feature commit. Because `NEXT_PUBLIC_*` values are build-time inlined, changing the variable in hosting settings without rebuilding does not change an already-built client bundle.

---

## 13. Risks and decisions

| Risk | Impact | Handling |
|---|---|---|
| False-positive detector signal | Legitimate playback is redirected away | Conservative defaults, confirmation timer, browser matrix, rollback. |
| Safari pre-opened inspector not detected | CinemaOS-like case is not reproduced on the user's target browser | Record exact result; investigate supported signals; do not falsely claim parity. |
| Browser menu opens DevTools regardless | The website cannot prevent it | Accept; detector is best-effort. |
| Cross-origin provider iframe context menu | Parent listener cannot intercept it | Accept and document; do not inject into provider origin. |
| User-opened tab cannot be closed | `window.close()` is ignored by many browsers | Use restriction-page redirect instead. |
| AuthGate redirects away from warning | User never sees restriction message | Explicit route exemption for both unauthenticated and authenticated paths. |
| Redirect loop | Restricted page repeatedly redirects | Skip all guard initialization on `/access-restricted`. |
| Player not stopped | Media may continue if page transition is SPA-only | Use full document `window.location.replace`; test actual audio stop. |
| Party user leaves page | Browser SSE/heartbeat ends; server cleans stale membership by current backend rules | Do not call `leaveParty`; preserve existing server lifecycle. |
| Provider URL still extractable | Stream source can still be reused | Clearly accepted; provider-side signed URLs are future work. |
| Terms wording is inaccurate | Misleading/legal risk | Say “developer tools detected” only; add ToS claim only after legal/policy update. |
| Detector library has no destroy API | Can't safely remount it per route | Mount one time at root, skip restricted path at initial document load. |

### Final decision

**Implement the production-only root detector and redirect to a dedicated `/access-restricted` page.** Suppress top-level context menus (with editable-field exceptions) and common in-page shortcuts. Do not attempt to close the user's tab. Do not build a playback overlay, shared lock context, or special iframe unmount logic in the four player pages. Full document navigation is the chosen playback-stop mechanism.

Treat the feature as a deterrent, not as security that protects provider URLs. Use a neutral warning until Riyura's Terms of Service/Acceptable Use wording is verified. Never call it a Privacy Policy violation.

---

## 14. Research references

### Riyura source reviewed

- Repository: <https://github.com/lowkeyarhan/Riyura-frontend>
- Reviewed `main` commit: <https://github.com/lowkeyarhan/Riyura-frontend/commit/8c33d7d6d728dcf668abf35fa362338f2ce9eb99>
- `AGENTS.md`
- `.claude/claude.md`
- `app/web/src/lib/app-env.ts`
- `app/web/app/layout.tsx`
- `app/web/src/components/layout/AuthGate.tsx`
- `app/web/src/components/ui/DevModeBadge.tsx`
- `app/web/app/watch/movie/[id]/page.tsx`
- `app/web/app/watch/tvshow/[id]/page.tsx`
- `app/web/app/party/movie/page.tsx`
- `app/web/app/party/tv/page.tsx`
- `app/web/src/hooks/player/useWatchProgress.ts`
- `app/web/src/hooks/player/useMoviePlayer.ts`
- `app/web/src/hooks/player/useTVShowPlayer.ts`
- `app/web/src/hooks/party/useWatchParty.ts`
- `app/web/app/api/stream/movie/route.ts`
- `app/web/app/api/stream/tv/route.ts`
- `app/web/next.config.ts`
- `app/web/package.json`
- `packages/props/global/provider.ts`
- `docs/WATCH_PARTY.md`

### CinemaOS.live reference and user observation

- Correct reference website: <https://cinemaos.live/>
- User-supplied screenshot: Safari Web Inspector docked under Google search results, captured 30 November 2026.
- User-reported behaviour: CinemaOS.live suppresses right-click and exits/restricts its experience when the inspector is already open before navigating to the site and attempting playback.
- Internal CinemaOS.live detector implementation was not verified. Do not attribute a library or exact algorithm to the site.

### Detector implementation

- `disable-devtool` npm package: <https://www.npmjs.com/package/disable-devtool>
- Package source config: <https://github.com/theajack/disable-devtool/blob/master/src/utils/config.ts>
- Package shortcut listener: <https://github.com/theajack/disable-devtool/blob/master/src/utils/key-menu.ts>
- Package public types/API: <https://github.com/theajack/disable-devtool/blob/master/src/type.d.ts>
- Package detector registry: <https://github.com/theajack/disable-devtool/blob/master/src/detector/index.ts>
- `devtools-detect` documented limitations: <https://github.com/sindresorhus/devtools-detect>
- Musch and Johns, “U Can't Debug This: Detecting JavaScript Anti-Debugging Techniques in the Wild,” USENIX Security 2021: <https://www.usenix.org/conference/usenixsecurity21/presentation/musch>

### Browser platform behaviour

- MDN `Window.close()`: script-closable windows and why user-opened tabs generally cannot be closed by page JavaScript: <https://developer.mozilla.org/en-US/docs/Web/API/Window/close>
- MDN `Location.replace()`: replaces the current resource/history entry: <https://developer.mozilla.org/en-US/docs/Web/API/Location/replace>
- Chrome DevTools documentation, disabling JavaScript in DevTools: <https://developer.chrome.com/docs/devtools/javascript/disable>
- Chrome Enterprise policies: <https://support.google.com/chrome/a/answer/2657289?hl=en>
- Firefox Enterprise `DisableDeveloperTools` policy: <https://firefox-admin-docs.mozilla.org/reference/policies/disabledevelopertools/>

### Playback authorization / Next.js

- Cloudflare Stream signed playback: <https://developers.cloudflare.com/stream/viewing-videos/securing-your-stream/>
- Mux secure playback: <https://www.mux.com/docs/guides/secure-video-playback>
- Next.js environment variables and build-time `NEXT_PUBLIC_*` inlining: <https://nextjs.org/docs/app/guides/environment-variables>
- Next.js production browser source maps: <https://nextjs.org/docs/pages/api-reference/config/next-config-js/productionBrowserSourceMaps>
