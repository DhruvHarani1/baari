# Baari app (Expo Router: Android + web, iOS later)

Read the repository root `CLAUDE.md` first. App-specific rules:

- Expo SDK changes often. Before using an Expo / React Native API, check the docs for the SDK
  major in `package.json`: https://docs.expo.dev/versions/v<major>.0.0/ (index: https://docs.expo.dev/llms.txt).
- Add native-capable packages with `npx expo install <pkg>` so versions match the SDK.
- Routes live in `src/app/`; every file there is a screen. Non-route code goes in `src/lib/` or a shared `packages/*`.
- Route groups: `(auth)` login, `(patient)` patient mode, `(clinic)` clinic mode, `t/[code]` public tracking,
  `display/` TV display (web only), `admin/` platform admin (web only). Keep patient and clinic code separate so the
  app can be split into two store apps later.
- Every user-facing string comes from `@baari/i18n` (`useT()`); never hard-code text.
- `ios/` and `android/` are generated (Continuous Native Generation); never edit them by hand.
