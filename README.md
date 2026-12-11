# DomainGate

DomainGate is a cross-platform authentication application for the HB+ workspace, built using React Native, Expo and Supabase.

The application allows users to sign in with Google and restricts access exclusively to users with a verified `@hbplus.fit` email address.

Authenticated and authorized users can access a protected dashboard displaying their name, email and account role. Administrators can also access restricted content based on their assigned role.

## Project Links

- **Live Deployment:** https://domain-gate.netlify.app
- **GitHub Repository:** https://github.com/anshsharma0503/domain-gate

## Features

### Core Features

- Google OAuth 2.0 authentication.
- Email domain restriction to `@hbplus.fit`.
- Cross-platform support for Web, Android and iOS.
- Shared React Native codebase.
- Protected dashboard.
- Logout functionality.
- Authentication loading states.
- Authentication error handling.
- Session persistence.
- Responsive, minimal and professional user interface.

### Bonus Features

- Role-based access control (Admin / User).
- User profile storage using Supabase PostgreSQL.
- Protected routes.
- Database-level authorization using Row Level Security (RLS).
- Prevention of duplicate user profiles.

## Technology Stack

| Technology | Purpose |
|---|---|
| React Native | Cross-platform application development |
| React Native Web | Web browser support |
| Expo | Development and build environment |
| Expo Router | Navigation and route protection |
| JavaScript / JSX | Application development |
| Google OAuth 2.0 | Google authentication |
| Supabase Auth | Authentication and session management |
| Supabase PostgreSQL | User profile storage |
| React Context API | Authentication state management |
| React Native StyleSheet | UI styling and responsive layouts |
| Git and GitHub | Version control |
| Netlify | Web application deployment |

The application uses Expo SDK 58 and React Native 0.88, with dependency versions managed through the project lockfile.

## Application Architecture

```text
        Web Browser / Mobile Application
                       |
                       v
             React Native + Expo
                       |
                       v
              React Auth Context
                       |
                       v
                 Supabase Auth
                       |
                       v
                Google OAuth 2.0
                       |
                       v
              Email Domain Validation
                       |
              +--------+--------+
              |                 |
           Allowed           Restricted
              |                 |
              v                 v
       Supabase Database    Error Message
              |
              v
       Protected Dashboard
              |
              v
         Admin / User
```

## Application Pages

### Login Page

The login page provides:

- Google Sign-In button.
- Allowed email domain information.
- Loading indicator during authentication.
- Error messages for authentication failures.
- Responsive layout for desktop and mobile devices.

### Dashboard Page

The dashboard is accessible only to authenticated and authorized users.

It displays:

- Welcome message.
- User name.
- Email address.
- Account role.
- Logout button.
- Restricted notice for administrators.

## Authentication Flow

1. The user opens the application.
2. The user clicks the Login with Google button.
3. Supabase initiates the Google OAuth authentication process.
4. Google authenticates the user.
5. Supabase verifies the authentication response.
6. The Before User Created authentication hook checks the email domain for new accounts.
7. The application receives the OAuth callback and exchanges the authorization code for a session using PKCE.
8. The application verifies the authenticated user's identity.
9. The database authorization function checks the user's eligibility.
10. If authorized, the user profile is created or updated.
11. The user is redirected to the protected dashboard.
12. Unauthorized users remain on the login page and receive an access restriction message.

```text
Login
  |
  v
Supabase Auth
  |
  v
Google OAuth
  |
  v
Supabase Authentication Callback
  |
  v
Domain Restriction Check
  |
  +-- Unauthorized --> Access Restricted
  |
  v
Application Callback and PKCE Code Exchange
  |
  v
Verified Identity and Database Authorization
  |
  v
Protected Dashboard
```

## Email Domain Restriction

Only users with a verified email address belonging exactly to `hbplus.fit` are allowed to access the application.

| Email Address | Access |
|---|---|
| example@hbplus.fit | Allowed |
| admin@hbplus.fit | Allowed |
| example@gmail.com | Restricted |
| example@yahoo.com | Restricted |
| example@fakehbplus.fit | Restricted |
| example@hbplus.fit.example.com | Restricted |

Email domain validation is case-insensitive.

Unauthorized users receive the following message:

> Access restricted. Please login using your official domain email.

### Domain Validation Implementation

Domain restriction is implemented at multiple levels.

#### 1. Client-Side Validation

The application checks the authenticated user's email and verified Google identity before displaying the dashboard.

This provides immediate feedback and prevents unauthorized navigation through the application.

#### 2. Server-Side Validation

Supabase uses the Before User Created authentication hook to validate new accounts before they are created.

The hook verifies that:

- The authentication provider is Google.
- The email address belongs to the exact allowed domain.

Unauthorized new accounts are rejected.

The following PostgreSQL function implements the exact domain check:

```sql
create or replace function private.allowed_email(address text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    address ~* '^[^@[:space:]]+@hbplus[.]fit$',
    false
  );
$$;
```

#### 3. Database-Level Authorization

The database function `private.current_google_member()` verifies:

- Current authenticated user ID.
- Confirmed email address.
- Exact allowed email domain.
- Verified Google identity.
- Matching identity and account email addresses.
- OAuth authentication method.
- Account ban status.

The `public.open_workspace()` function uses these checks before creating or updating a user profile.

This ensures that previously created accounts and restored sessions must also satisfy the application's authorization requirements.

Client-side validation is not treated as the only security mechanism.

## Database Design

The application uses Supabase PostgreSQL to store user information and role-based content.

### Profiles Table

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key linked to the authenticated user |
| name | Text | User's name |
| email | Text | Verified email address |
| role | Text | User or Admin |
| created_at | Timestamp | Profile creation time |

Every authorized new user receives the `User` role by default.

The profile is created or updated using the authenticated user's unique ID. This prevents duplicate profiles during subsequent logins.

Existing roles and profile creation timestamps are preserved.

### Admin Notices Table

| Column | Data Type | Description |
|---|---|---|
| id | Integer | Primary key |
| body | Text | Restricted administrative content |

Only verified users with the Admin role can access records from this table.

## Role-Based Access Control

The application supports two roles:

| Role | Permissions |
|---|---|
| User | Access personal profile and dashboard |
| Admin | Access personal dashboard and restricted administrative content |

New users receive the User role automatically.

Administrator roles can be assigned through the Supabase Table Editor or SQL Editor using project-owner access.

Role-based restrictions are enforced through database policies rather than only hiding frontend components.

Users cannot promote themselves to Admin or modify their own role through the application.

### Assigning an Admin Role

After an authorized user signs in and their profile is created, an administrator can update their role in the Supabase Table Editor.

Alternatively, execute the following SQL query:

```sql
update public.profiles
set role = 'Admin'
where id = 'REPLACE_WITH_AUTH_USER_UUID'::uuid
returning id, email, role;
```

Refresh the application to load the updated role.

To revoke administrative access, change the role back to `User`.

## Security Implementation

The application implements the following security measures:

- Google OAuth 2.0 authentication.
- Authorization code flow with PKCE.
- Server-side email domain restriction.
- Verified Google identity checks.
- Protected dashboard navigation.
- Session restoration and validation.
- Database-level Row Level Security.
- Role-based authorization.
- Prevention of unauthorized profile modification.
- Prevention of self-assigned administrator roles.
- Restricted database permissions.
- Environment-based application configuration.
- No private credentials stored in the frontend repository.

### Authentication State Management

React Context API manages:

- Current authenticated user.
- Supabase session.
- User profile.
- Authentication loading state.
- Authentication errors.

Protected content is displayed only after authentication and authorization checks are completed.

The application also prevents duplicate login requests during authentication.

### Token and Session Handling

Supabase manages the authentication session, access tokens and refresh tokens.

The application uses PKCE to secure the OAuth authorization code exchange.

Sessions are persisted using:

- Browser storage on web.
- App-local SQLite storage on native platforms.

Native session storage is sandboxed by the operating system but is not encrypted at rest.

The application supports session restoration and token refresh through the Supabase SDK.

Logout uses Supabase's local sign-out scope to terminate the current device's session.

### Row Level Security

Row Level Security policies ensure that:

- Users can access only their own verified profile.
- Unauthorized users cannot retrieve protected records.
- Only administrators can access admin notices.
- Users cannot directly modify their roles.
- Database access restrictions remain effective even if frontend restrictions are bypassed.

## Prerequisites

Before running the application locally, ensure that the following are installed:

- Node.js 22 LTS (22.13 or later within the release line).
- npm.
- Git.
- A Supabase account.
- A Google Cloud account.

For mobile development:

- Android Studio for Android emulator testing.
- Xcode and macOS for iOS simulator testing.

## Local Setup Instructions

### 1. Clone the Repository

```bash
git clone https://github.com/anshsharma0503/domain-gate.git
```

Navigate into the project directory:

```bash
cd domain-gate
```

### 2. Install Dependencies

```bash
npm ci
```

The project lockfile ensures consistent dependency versions.

### 3. Configure Environment Variables

Create a `.env.local` file in the project root.

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

On macOS or Linux:

```bash
cp .env.example .env.local
```

Add the following environment variables:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Replace the placeholder values with the actual Supabase project URL and publishable key.

Only client-facing Supabase credentials should be included in the application environment variables.

The following credentials must not be exposed:

- Supabase secret key.
- Supabase service-role key.
- Google OAuth Client Secret.
- Database password.

## Supabase Configuration

### 1. Create a Supabase Project

Visit:

https://supabase.com/dashboard

Create a new project.

Recommended configuration:

- Enable Data API.
- Enable Row Level Security.
- Disable automatic API access grants for new tables.

Ensure that the `public` schema is exposed through the Data API.

Keep the `private` and `auth` schemas outside the exposed schemas.

### 2. Configure the Database

Open the Supabase SQL Editor.

Copy and execute the complete SQL code from:

[supabase/setup.sql](supabase/setup.sql)

This file creates:

- Profiles table.
- Admin notices table.
- Domain validation function.
- Before User Created authentication hook function.
- Verified membership function.
- Profile creation and authorization function.
- Database permissions.
- Row Level Security policies.

### 3. Enable the Authentication Hook

Navigate to:

Authentication > Hooks > Before User Created

Select the PostgreSQL function:

```text
public.before_user_created
```

Save the configuration.

Creating the function through SQL does not automatically activate the hook.

### 4. Configure Authentication Providers

Navigate to:

Authentication > Sign In / Providers

Configure the authentication settings as follows:

| Setting | Status |
|---|---|
| Google | Enabled |
| Email | Disabled |
| Phone | Disabled |
| Other providers | Disabled |
| Anonymous sign-ins | Disabled |
| Manual identity linking | Disabled |
| New user signups | Enabled |

New user signups must remain enabled so authorized users can create their accounts through Google.

The authentication hook restricts unauthorized registrations.

## Google OAuth Configuration

### 1. Create a Google Cloud Project

Visit:

https://console.cloud.google.com/

Create a Google Cloud project for DomainGate.

### 2. Configure Google Auth Platform

Configure the following:

- Application name.
- User support email.
- Developer contact information.
- External audience.

Use the basic Google identity scopes:

- OpenID.
- Email.
- Profile.

If the OAuth application is in Testing mode, add the intended test and evaluator accounts as required by Google's audience configuration.

Google must allow an account to proceed through its authentication process before the application's domain restriction can be evaluated.

### 3. Create OAuth Client Credentials

Navigate to Google Auth Platform > Clients.

Create a new OAuth Client with the following configuration:

```text
Application Type: Web application
Name: DomainGate
```

Add the Supabase callback URL under Authorized Redirect URIs:

```text
https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback
```

Use the exact callback URL provided by the Google provider settings in Supabase.

### 4. Connect Google with Supabase

Copy the generated Google Client ID and Client Secret.

Navigate to:

Supabase > Authentication > Sign In / Providers > Google

Enable the Google provider and enter:

- Google Client ID.
- Google Client Secret.

Save the configuration.

The Google Client Secret is stored securely in Supabase and is not included in the application source code.

## Redirect URL Configuration

Navigate to:

Supabase > Authentication > URL Configuration

### Local Development

Site URL:

```text
http://localhost:8081
```

Redirect URLs:

```text
http://localhost:8081/auth/callback
domaingate://auth/callback
```

### Production Deployment

The submitted application uses the following Site URL:

```text
https://domain-gate.netlify.app
```

The production callback URL is:

```text
https://domain-gate.netlify.app/auth/callback
```

All required redirect URLs are:

```text
http://localhost:8081/auth/callback
domaingate://auth/callback
https://domain-gate.netlify.app/auth/callback
```

The Google Cloud authorized redirect URI remains the Supabase callback URL.

Google redirects to Supabase first, and Supabase subsequently redirects to the appropriate DomainGate application callback.

## Running the Application

### Web Browser

Start the development server:

```bash
npm run web -- --port 8081
```

Open:

http://localhost:8081

Restart the development server after changing environment variables.

### Android

Install Android Studio and configure an Android virtual device.

Start the Android emulator and execute:

```bash
npm run android
```

The application will generate and install a local development build.

### iOS

On macOS, install Xcode, its command-line tools, CocoaPods and an iOS simulator runtime.

Execute:

```bash
npm run ios
```

The iOS simulator requires macOS.

### Native Authentication

The application uses the following custom deep-link scheme:

```text
domaingate://auth/callback
```

The installed native development build handles the OAuth callback through this scheme.

Expo Go uses its own application scheme and should not be treated as equivalent to the configured native development build for OAuth testing.

## Production Build

Generate the production web build:

```bash
npm run build
```

The generated output is stored in:

```text
dist/
```

To preview the production build locally:

```bash
npm run preview
```

Stop the development server before starting the production preview if both use the same port.

## Netlify Deployment

The web application is deployed using Netlify.

Live Application:

https://domain-gate.netlify.app

### Deployment Configuration

| Setting | Value |
|---|---|
| Framework | Expo |
| Repository | anshsharma0503/domain-gate |
| Branch | main |
| Build command | npm run build |
| Publish directory | dist |
| Node.js version | 22 |

The project includes a `netlify.toml` configuration file.

Application routes are rewritten to `index.html` with an HTTP 200 response to support direct URL access and page refreshes in the web application.

### Deploying a New Instance

1. Push the source code to a GitHub repository.
2. Sign in to Netlify.
3. Import the GitHub repository.
4. Select the main branch.
5. Configure the build command as `npm run build`.
6. Set the publish directory to `dist`.
7. Add the required Supabase environment variables.
8. Start the deployment.
9. Ensure the deployed website is publicly accessible.
10. Configure the production Site URL and callback URL in Supabase.
11. Verify Google authentication and domain restriction on the deployed website.

The required Netlify environment variables are:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=YOUR_SUPABASE_PROJECT_URL
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

The environment variables must be available during the production build.

A new deployment is required after modifying these values.

## Testing and Verification

### Automated Tests

Run the unit and database tests:

```bash
npm test
```

Run browser tests:

```bash
npm run test:web
```

Google Chrome is required for the browser tests.

Generate Android and iOS JavaScript bundles:

```bash
npx expo export --platform android --platform ios --output-dir .expo/native-export
```

During development, the following automated verification was reported:

- 9 unit and database tests passed.
- 8 Chrome browser tests passed.
- Web production export completed successfully.
- Android JavaScript export completed successfully.
- iOS JavaScript export completed successfully.

The database tests use disposable PostgreSQL through PGlite and exercise the submitted database functions, grants and authorization policies.

The browser tests cover logged-out route access, responsive layouts, callback errors, OAuth request initiation and authentication loading states without creating a real authenticated Google session.

### Manual Verification

Google authentication was manually tested using a personal Gmail account on both the local application and the deployed Netlify application.

Both environments correctly displayed:

> Access restricted. Please login using your official domain email.

### Testing Status

| Test Case | Status |
|---|---|
| Local web application | Verified |
| Unauthorized Gmail domain rejection | Verified on localhost and Netlify |
| Required access restriction message | Verified |
| Exact domain validation | Covered by automated tests |
| Similar unauthorized domain rejection | Covered by automated tests |
| Signed-out visit directly to `/dashboard` | Redirected to login on Netlify |
| Authentication loading state | Covered by automated tests |
| Authentication error handling | Covered by automated tests |
| Responsive browser layout | Covered by automated tests |
| User profile database logic | Covered by isolated database tests |
| Duplicate profile prevention | Covered by isolated database tests |
| Admin/User database authorization | Covered by isolated database tests |
| Android JavaScript export | Passed during development |
| iOS JavaScript export | Passed during development |
| Netlify deployment | Verified |
| Production Google OAuth request | Verified callback URL `https://domain-gate.netlify.app/auth/callback` and S256 PKCE |
| Supabase sign-in providers | Verified Google sign-in is enabled and email sign-in is disabled |
| Unit and database tests | All 9 passed again in the pre-submission review |
| Successful official-domain Google login | Pending authorized account |
| Authenticated dashboard verification | Pending authorized account |
| Live session persistence | Pending authorized account |
| Live logout verification | Pending authorized account |
| Live user profile creation | Pending authorized account |
| Live Admin/User role verification | Pending authorized account |
| Android emulator execution | Pending manual verification |
| iOS simulator execution | Pending manual verification |

## Expected Application Behavior

| Scenario | Expected Result |
|---|---|
| Authorized Google account | Dashboard access granted |
| Unauthorized Google account | Access restriction message displayed |
| Direct dashboard access without login | Redirect to login page |
| Successful first login | User profile created |
| Repeated login | Existing profile updated without duplication |
| Default account role | User |
| Administrator login | Admin-only content displayed |
| User attempts administrator access | Restricted |
| User attempts to change own role | Restricted by database permissions |
| Page refresh with valid authorized session | Session restored |
| Logout | Session cleared and redirected to login |
| Authentication failure | Appropriate error message |
| Cancelled login | Return to login page |
| Network failure | Appropriate error handling |

## Known Limitations

- An official `@hbplus.fit` Google account was not available during manual development testing.
- Successful official-domain authentication and authenticated dashboard behavior require an authorized company account for final end-to-end verification.
- Database functions, profile creation, role restrictions and authorization policies have been covered by isolated automated tests.
- Unauthorized Google authentication has been manually verified on both localhost and the production deployment.
- Android and iOS JavaScript bundles have been exported successfully during development, but native emulator and simulator execution remain pending manual verification.
- Native session storage is sandboxed by the operating system but is not encrypted at rest.
- If the Google OAuth application is in Testing mode, intended evaluator accounts must satisfy Google's audience and test-user configuration.

The deployed application retains the exact `@hbplus.fit` domain restriction.

No personal email exceptions or authentication bypasses have been added for demonstration purposes.

### Test successful sign-in with a domain you control

1. Make a disposable local copy of the app and create a separate Supabase project. Point the copy's `.env.local` at that project's URL and publishable key.
2. In the copy, set `ALLOWED_DOMAIN` in `utils/domainValidator.js` to your Google Workspace domain. Update the domain pattern in `private.allowed_email` in `supabase/setup.sql` to match the same exact domain, using `[.]` for each literal dot.
3. Run the modified SQL in the test project and enable its `public.before_user_created` hook. Configure Google sign-in with a test OAuth client using the test project's Supabase callback. Allow `http://localhost:8081/auth/callback` in the test project's redirect settings.
4. Run `npm run web -- --port 8081` from the copy and sign in with a verified Google Workspace account from your domain. Check that the dashboard shows the account's email and default User role, then refresh and log out. Use this copy only for testing. The submitted application and production project stay restricted to `@hbplus.fit`.

## Additional Documentation

For a detailed implementation walkthrough, architecture explanations and interview preparation, refer to:

[Implementation and Interview Walkthrough](docs/WALKTHROUGH.md)

## References

- React Native: https://reactnative.dev/
- Expo: https://docs.expo.dev/
- Expo Router: https://docs.expo.dev/router/introduction/
- Supabase: https://supabase.com/docs
- Supabase Authentication: https://supabase.com/docs/guides/auth
- Supabase Auth Hooks: https://supabase.com/docs/guides/auth/auth-hooks
- Supabase PKCE Flow: https://supabase.com/docs/guides/auth/sessions/pkce-flow
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Google OAuth: https://developers.google.com/identity/protocols/oauth2
- Netlify: https://docs.netlify.com/

## Author

**Ansh Sharma**

GitHub: https://github.com/anshsharma0503

Developed as part of a technical hiring assignment focused on cross-platform development, Google authentication, secure domain restriction and role-based authorization.
