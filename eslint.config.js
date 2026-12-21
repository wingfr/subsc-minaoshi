// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // supabase/functions は Deno（Supabase の Edge Function）で動くので、アプリの lint の対象から外す
    ignores: ['dist/*', 'supabase/functions/*'],
  },
]);
