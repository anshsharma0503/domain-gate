# Understanding DomainGate

## The architecture in MERN terms

You already know most of the frontend model. A screen is a React function component. Props, hooks and Context behave as they do in React DOM. React Native provides `View`, `Text`, `Image` and `Pressable`. React Native Web translates those components into browser elements. The shared screen changes its layout using the viewport width.

Expo supplies the build tools, system-browser integration, deep links and native storage. Expo Router maps files to URLs. For example, `app/dashboard.jsx` is the component for `/dashboard`, similar to registering a route with React Router.

Supabase takes over two familiar backend responsibilities. Auth communicates with Google and issues the application's access and refresh tokens. Postgres stores rows and enforces permissions. The client calls Supabase's generated API and a small SQL function, much as a React app would call an Express endpoint. RLS runs inside the database for each request.

## Build phases and file walkthrough

| Phase | Files and implementation | How to check it and explain it |
| --- | --- | --- |
| 1. Initialize Expo | `package.json`, lockfile and `app.json` select a compatible Expo SDK, React Native and Router. The app config registers the native scheme. | Run `npm ci` and `npx expo install --check`. Expo bundles the same application for three render targets. |
| 2. Add routes | `app/_layout.jsx` wraps Router's stack with `AuthProvider`. Each screen has a stable path. | Open `/dashboard` directly in a fresh browser. The screen can be addressed by URL while its component decides whether to display content. |
| 3. Build the screens | `app/index.jsx`, `app/dashboard.jsx` and `components/WorkspaceScreen.jsx` share the frame, actions, status messages and styles. | Resize the browser or run `npm run test:web`. Explain how `useWindowDimensions` determines the single- or two-column layout and how disabled buttons and loading indicators communicate progress. |
| 4. Connect providers | `.env.example`, `lib/supabase.js` and the two `lib/sessionStorage` modules configure the SDK. Metro resolves the native module on Android and iOS. | Compare the redirect URI in Google Cloud with the one in Supabase. Explain why the Google client secret belongs at Supabase and the publishable key belongs in the client. |
| 5. Complete OAuth | `services/authService.js` starts Google sign-in, opens the appropriate browser and exchanges the code. `app/auth/callback.jsx` also supports direct callback launches. `utils/oauth.js` reads query and fragment errors. | Use Chrome's test for the outgoing S256 request, then perform a real sign-in. A system browser result and a native deep link can carry the same code, so the service reuses the same exchange promise. |
| 6. Restrict the domain | `utils/domainValidator.js` checks the exact address and verified Google identity. `supabase/setup.sql` gates signups and independently checks current Auth records before exposing data. | Run the domain and PostgreSQL tests. Explain why an editable display name, user metadata, or a domain hint sent to Google cannot authorize a request. |
| 7. Manage sessions and routes | `context/AuthContext.jsx` subscribes to auth changes and loads the profile. The dashboard waits for validation, then redirects if the member is missing. Logout uses the SDK. | Refresh a signed-in page, then log out and use Back. The context discards late results from a previous auth event so an old request cannot reopen the dashboard. |
| 8. Persist profiles and roles | `supabase/setup.sql` defines the tables, upsert, privileges and RLS. The dashboard fetches a notice only for an Admin. | Sign in twice, compare the profile ID and creation time, change the role in Supabase and refresh. The database grants clients no write privilege on roles. |
| 9. Verify behavior | `tests/domain.test.mjs`, `tests/database.test.mjs` and `tests/browser/workspace.spec.mjs` exercise separate parts of the real implementation. `playwright.config.mjs` exports an isolated test build. | Run `npm test` and `npm run test:web`. Explain which results come from PostgreSQL or Chrome and which still require a real Google account and installed mobile app. |
| 10. Prepare deployment | `netlify.toml` publishes Expo's `dist` directory and applies a single-page fallback. `README.md` lists the environment settings and both redirect destinations. | Build and preview locally, then open the deployed callback and dashboard by URL after following the deployment guide. Netlify serves the UI and Supabase remains the backend. |

## Follow one request through the code

1. Pressing **Login with Google** calls `login()` in Context. A ref prevents a second tap from starting another request before React re-renders the disabled button.
2. `startGoogleLogin()` requests a provider URL from Supabase. The SDK saves a private verifier on the initiating device and includes its challenge in the URL. The browser goes through Google and Supabase. On new accounts, the registered signup hook runs before account creation.
3. The callback carries a short-lived code or an error. The SDK exchanges the code and verifier for a Supabase session. The application listens for the resulting auth event. It also receives an initial event when it restores a saved session.
4. The context closes access while checking the session. It calls `getUser()` and `open_workspace()` outside the auth listener's call stack. This avoids waiting on a second Auth operation while the SDK is handling the first one.
5. In SQL, `auth.uid()` supplies the caller ID. `private.current_google_member()` checks today's Auth and Google identity records. `open_workspace()` creates or updates the profile in one database statement. Its elevated privileges are limited by its fixed SQL, empty search path, zero caller-supplied identity fields and explicit membership check.
6. React renders the returned profile. `AdminSection` requests a row from `admin_notices`; RLS checks the role again. Logout triggers a signed-out event, clears the profile in memory and returns the visitor to login.

## Interview questions

**Why check the domain in three places?** The signup hook stops unwanted new accounts. Frontend validation gives a clear response on login and restoration. Database checks cover existing users and direct API requests. Each one handles a different entry point.

**Which email do you trust?** The server compares the current confirmed account address with the matching Google identity's `email` and `email_verified` fields. It checks the exact domain case-insensitively. Changing a field in user-editable metadata cannot satisfy this check.

**Why use PKCE?** A mobile app and browser app cannot keep a shared client secret confidential. With PKCE, the app that started login holds the verifier needed to redeem the one-use code. Supabase manages this exchange.

**Why use both a session and a profile?** The session identifies an authenticated account and lets the SDK authorize requests. The profile represents an admitted HB+ member and contains the app's role. A restored session must obtain its profile again before React displays private content.

**How does an old account lose access?** The database rechecks the live account and provider identity during protected reads. A mismatched email, unverified Google identity or ban hides the profile and notice. A later role demotion also blocks the next admin read.

**Why use an upsert?** The Auth UUID is the profile's primary key. PostgreSQL enforces uniqueness even if two devices sign in concurrently. On conflict the function updates name and email, leaving the assigned role and creation time intact.

**Could a User promote themselves by changing React state?** Changing a screen could display different labels. The role is stored in Postgres, clients have no update grant, and the notice query has its own RLS policy. The caller still cannot obtain the protected row.

**What does logout guarantee?** A successful local-scope sign-out removes the stored session for this app/device and revokes its refresh capability. Other devices keep their own sessions. A previously issued access JWT can remain valid until expiry, subject to the database's current membership and role checks. [Supabase sessions](https://supabase.com/docs/guides/auth/sessions)

**Why is a Netlify rewrite needed?** The web export has one HTML entry point. A direct request for `/dashboard` must receive that HTML so Expo Router can match the route and the app can check access.

**What did the automated tests actually prove?** The unit tests cover identity and error rules. The SQL tests run the production policies in PostgreSQL with isolated auth fixtures. The browser tests run the exported UI and inspect the OAuth authorization request. Google consent, hosted hook registration, live refresh, device browser returns and the production site have their own manual checks in the README.

<details>
<summary>Sign-in artwork</summary>

The optimized [doorway illustration](../assets/doorway.jpg) was created with the built-in ImageGen tool. The production prompt was “Create a portrait editorial architectural photograph for a minimalist workspace sign-in screen. A monumental series of nested rounded arch doorways cut into matte chalky lilac plaster, receding toward a luminous small pale peach opening at the back. Off-center perspective, sculptural layered violet and periwinkle walls with hard oblique late sunlight, deep plum shadows and a few broad low steps. Refined, tactile, quiet, almost surreal, architecture fills the frame. No people, text, logos, symbols or UI. Portrait 4:5 composition.” The button uses Google's [identity artwork](https://developers.google.com/static/identity/images/g-logo.png).

</details>
