import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  outputDir: '.expo/test-results',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:43179', channel: 'chrome', headless: true },
  webServer: {
    command: 'expo export --platform web --output-dir .expo/web-tests --max-workers 3 && sirv .expo/web-tests --single --host 127.0.0.1 --port 43179',
    url: 'http://127.0.0.1:43179',
    timeout: 180_000,
    env: {
      CI: '1',
      EXPO_NO_DOTENV: '1',
      EXPO_NO_TELEMETRY: '1',
      EXPO_PUBLIC_SUPABASE_URL: 'https://domaingate-test.invalid',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_browser_test',
    },
  },
});
