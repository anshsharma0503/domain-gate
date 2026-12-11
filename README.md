# DomainGate

A two-screen Expo app for the HB+ workspace. Members sign in with Google using a verified `@hbplus.fit` address. The dashboard shows their name, email and role. Admins also see a notice read from a restricted database table.

**Live deployment** is pending. After you deploy and verify the site, replace this sentence with the actual Netlify URL.

**Stack.** Expo SDK 58, Expo Router, React Native 0.88, React Native Web, JavaScript/JSX, React Context and StyleSheet. Supabase Auth handles Google OAuth 2.0 with PKCE. Supabase Postgres provides profiles and Row Level Security. Netlify serves the web export.

## Run it locally

1. Install Node 22 LTS (22.13 or later in that release line), npm and Git. Open a terminal in this folder.
2. Run `npm ci`. The lockfile pins the tested dependencies.
3. In PowerShell, run `Copy-Item .env.example .env.local`. On macOS or Linux, use `cp .env.example .env.local`.
4. Complete the Supabase and Google steps below. Add the project URL and **publishable** key from the project's Connect dialog to `.env.local`.

   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

5. Run `npm run web -- --port 8081` and open `http://localhost:8081`. Use this exact origin during local OAuth tests. Restart Expo after changing the environment. The login screen also opens without configuration and explains the missing setup when you press the button.

Expo inlines `EXPO_PUBLIC_*` values into the application. Only the URL and client-facing key belong there. Store the Google client secret in the Supabase provider settings. Keep database passwords, service-role keys and Supabase secret keys out of the app and Git. [Expo environment variables](https://docs.expo.dev/guides/environment-variables/) · [Supabase API keys](https://supabase.com/docs/guides/api/api-keys)

## Configure Supabase and Google

1. **Create a Supabase project.** Use a fresh project for the assignment. Ensure its Data API is enabled and includes the `public` schema. Keep `private` and `auth` outside the exposed schemas.
2. **Install the database.** In SQL Editor, run all of [supabase/setup.sql](supabase/setup.sql) as the project owner. It creates the tables, hook, profile function, grants, policies and initial admin notice. You can run it again to apply the same definitions.
3. **Enable the signup hook.** Open Authentication → Hooks → Before User Created. Select the Postgres function `public.before_user_created` and save. Creating the function and registering it are separate steps. [Supabase hook setup](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook)
4. **Choose the allowed sign-in methods.** In Authentication → Sign In / Providers, allow new user signups, enable Google and disable Email/password, Phone, anonymous sign-ins and other providers. Keep manual identity linking disabled. In the Google provider panel, copy the callback URL Supabase displays.
5. **Configure Google Auth Platform.** In a Google Cloud project, set up Branding and Audience, then create an OAuth client of type **Web application**. Enter the Supabase callback exactly under **Authorized redirect URIs**. It normally looks like `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`. Use basic identity scopes (openid, email and profile). For an External app in Testing, add your test accounts under Audience. To observe the app's domain-denial message, Google must allow the outside-domain tester through its own consent screen. A Workspace Internal audience can reject outsiders earlier at Google. [Google provider setup](https://supabase.com/docs/guides/auth/social-login/auth-google)
6. **Connect the provider.** Copy the Google web client ID and secret into Supabase's Google provider settings and save. All three platforms use this client through Supabase's hosted OAuth flow.
7. **Set application redirects.** In Supabase Authentication → URL Configuration, set the development Site URL to `http://localhost:8081`. Add both exact entries below to Redirect URLs. Keep the native entry when you deploy. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

   ```text
   http://localhost:8081/auth/callback
   domaingate://auth/callback
   ```

Google sends its response to **Supabase**. Supabase sends its one-use code to **DomainGate**. Putting the Netlify callback into Google's redirect URI field would break the first leg.

## Run on mobile

| Target | Steps |
| --- | --- |
| Android emulator | Install Android Studio, its SDK and a compatible JDK, configure the Android environment, and start a virtual device in Device Manager. From this folder, run `npm run android`. Select the running emulator if prompted. |
| iOS Simulator | On a Mac with Xcode, its command-line tools, CocoaPods and an installed iOS Simulator runtime, run `npm ci`, configure `.env.local`, then run `npm run ios`. Xcode and the iOS Simulator require macOS. |
| Web production preview | Run `npm run build`, then `npm run preview`. Open `http://localhost:8081`. Stop the Expo dev server first so the registered port is free. |

The native commands generate and install a local debug build with the registered `domaingate` scheme. Use that installed app to test the browser return. Expo Go has its own scheme. Subsequent JavaScript edits can use the existing Metro development server. [Expo local builds](https://docs.expo.dev/guides/local-app-development/) · [Expo OAuth redirects](https://docs.expo.dev/guides/authentication/)

## How access works

```text
Login → Supabase Auth → Google → Supabase Auth → app callback
      → exchange PKCE code → verify user → open_workspace() → dashboard
```

1. One React Context owns the current Supabase session, profile, loading state and error. The login button locks immediately to prevent duplicate requests. Browser redirects return to the same origin. Mobile opens a system browser authentication session.
2. Supabase generates a random verifier and a SHA-256 challenge (PKCE). Only the initiating app installation or browser can exchange the returned code with the saved verifier. The SDK persists and refreshes the session using browser storage on web and app-local SQLite on native. SQLite storage is sandboxed by the OS and is unencrypted at rest. Native refresh follows the app's foreground state. [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) · [Expo and Supabase](https://docs.expo.dev/guides/using-supabase/)
3. The Before User Created hook accepts Google signups with the exact domain, ignoring case. After sign-in or restoration, the client fetches the current user from Supabase Auth and checks their confirmed address against the verified Google identity.
4. The `open_workspace()` database function checks the signed caller ID and OAuth authentication method, the current confirmed account address, ban status, and the matching Google-verified identity. An existing account or old JWT still goes through this check. A rejected domain displays **Access restricted. Please login using your official domain email.**
5. The function derives the name and email from trusted records and inserts or updates the profile by the Auth user ID. A conflict updates only name and email. The original creation time and role survive every login. Authenticated clients only have table-level SELECT privileges. Profile RLS additionally requires verified membership and ownership.
6. An Admin reads the notice through a second RLS policy that checks the caller's current profile role. A User receives no rows. The frontend shows the dashboard only after the database admits the session. Logout uses Supabase's local sign-out scope to end this device's session. [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Supabase sign-out](https://supabase.com/docs/reference/javascript/auth-signout)

### Assign an Admin

Sign in once with the target account to create its profile. In Supabase Table Editor, find the correct user in `public.profiles` and change `role` from `User` to `Admin` using project-owner access. Alternatively, use SQL Editor and the actual user's ID.

```sql
update public.profiles
set role = 'Admin'
where id = 'REPLACE_WITH_AUTH_USER_UUID'::uuid
returning id, email, role;
```

Refresh the web page or reopen the app to load the new role. Set the role back to `User` to revoke it. Database policy changes apply to the next read, even with the same access token.

## Deploy to Netlify step by step

1. Finish the local configuration above. Run `npm test`, `npm run test:web` (requires Google Chrome), and `npm run build`. Test the configured app with your real Google accounts.
2. Create an empty GitHub repository. From this folder, inspect `git status` and the files you intend to publish. If you have uncommitted work, run `git add .` and `git commit -m "Prepare DomainGate for submission"`. Confirm that `.env.local` is ignored. Connect your repository and push.

   ```sh
   git remote add origin YOUR_GITHUB_REPOSITORY_URL
   git push -u origin main
   ```

3. In Netlify, open **Add new project → Import an existing project → GitHub**. Select the repository and the `main` branch. Leave the base directory at the repository root. [Netlify project import](https://docs.netlify.com/manage/projects/add-new-project/)
4. Confirm build command **`npm run build`** and publish directory **`dist`**. [netlify.toml](netlify.toml) selects Node 22 and rewrites application paths to `/index.html` with HTTP 200. This lets a browser open `/dashboard` or `/auth/callback` directly. [Expo web output](https://docs.expo.dev/guides/publishing-websites/) · [Netlify SPA rewrites](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/)
5. Add **`EXPO_PUBLIC_SUPABASE_URL`** and **`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`** in Netlify's environment settings for the production build. Deploy and copy the actual HTTPS origin. Rebuild after changing either value. If Netlify already built the site before the variables were set, trigger a new deploy.
6. In Supabase URL Configuration, set **Site URL** to that HTTPS origin. Add the same origin followed by **`/auth/callback`** to Redirect URLs. Keep the native callback and any local development redirects you still use. Google Cloud continues to use the Supabase callback from step 5 of provider setup.
7. In a private browser window, open the deployed `/dashboard`. Confirm you reach login, sign in with an allowed account, refresh, log out and try the direct URL again. Try the outside-domain account and check the exact rejection message. Record the verified live URL at the top of this README for submission.

## Verification

Local verification passed for all **9 unit/database tests** and **8 Chrome tests**, plus the web production export and Android/iOS JavaScript exports. Hosted Google sign-in, signed-in restoration and logout, native simulator runs and the Netlify deployment require the configured services and devices listed below.

The npm override updates the glob matcher used by Expo's build-time fingerprint tool to the patched 11.x line. The lockfile records the tested release. [Upstream advisory](https://github.com/advisories/GHSA-3924-r96c-gp9w)

| Check | Local evidence |
| --- | --- |
| Exact domain, case, malformed addresses, matching verified identity, error messages | `npm test` runs JavaScript unit checks. |
| Signup hook, repeat login, default role, owner-assigned Admin, cross-user isolation, admin notices, banned or changed identities, denied writes | `npm test` runs the submitted SQL twice on disposable PostgreSQL (PGlite) and executes queries as the API and Auth roles. The isolated tests supply auth-schema rows and claims. |
| Desktop and phone layouts, logged-out direct entry, page reload, offline sign-in, callback errors, OAuth request and busy state | `npm run test:web` exports a separate bundle under `.expo/` and runs Chrome against a loopback server. It stops the OAuth navigation before the provider and creates no signed-in session. |
| Production bundle | `npm run build` exports the web app to `dist/`. For native JavaScript bundles, run `npx expo export --platform android --platform ios --output-dir .expo/native-export`. |

### Manual checks with real accounts

| Scenario | Expected result |
| --- | --- |
| New official member, then returning member | Google consent returns to the app. Dashboard shows the Google name, normalized email and User role. A second sign-in keeps the same profile ID, creation time and role. |
| Outside-domain account | Exact domain error on login, no protected screen, and no new Auth user if the signup hook handled the rejection. |
| Cancel, interrupt the network, retry | Cancelling Google consent or closing the native auth window returns to login. An interrupted exchange or profile fetch keeps the dashboard closed. Restore connectivity and retry. |
| Restore and expire | Refresh a signed-in web page and relaunch the native app. The session check precedes the dashboard. A valid refresh restores access. Expired or rejected credentials require another sign-in. |
| Logout and browser Back | After logout, revisiting the dashboard via Back, refresh or URL returns to login. A failed logout request displays a retry message. |
| Role and admin data | Promote the account, refresh and read the notice. Demote it and refresh. An ordinary User cannot read the notice or change a role through the Data API. The local SQL tests exercise these restrictions directly. |
| Android and iOS | In each installed build, confirm the Google browser round trip, cancellation, app relaunch, sign-out, and layout with the keyboard and OS navigation bars. |
| Production | Verify the Netlify origin and callback with a real browser and record the live link. |

**Without an official test account**, use a separate Supabase project, separate Google OAuth client, and a disposable local copy of this repository. In that copy, replace `ALLOWED_DOMAIN` in `utils/domainValidator.js` and the exact-domain expression in `private.allowed_email` in `supabase/setup.sql` with a Google Workspace domain you control. Keep the verified-identity, RLS and role checks. Configure only the disposable project and its callback, use a genuine account from that domain, and test another domain for rejection. Keep the submitted app, Git branch and production project pinned to `hbplus.fit`. A final positive test for HB+ itself requires a real authorized HB+ identity.

See [the implementation and interview walkthrough](docs/WALKTHROUGH.md) for the file map, phase-by-phase checks and interview questions.
