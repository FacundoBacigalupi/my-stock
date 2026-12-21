# My Stock (Expo)

React Native version of My Stock. The Flutter app at the root is kept as reference.

## Commands

```bash
npm install
npm test            # data layer (node:test + node:sqlite)
npm run typecheck
npx eas-cli build -p android --profile preview       # installable APK
npx eas-cli build -p android --profile development   # development client, then `npm start`
```

It does not work in Expo Go (it uses native TFLite).

## Structure

- `src/app/` screens (Expo Router)
- `src/components/` shared UI and sales chart
- `src/lib/repo.ts` all the SQL; no Expo dependencies so it can be tested
- `src/i18n/` 10 languages

## Rules

- Every stock change leaves a movement.
- New text goes into all 10 files in `src/i18n/`.
- Schema changes: update `migrate` (with `ALTER TABLE` for existing databases) and `COLUMNS` in `repo.ts`.

## Bringing data from the Flutter app

In the old app: Settings → Export backup. In the new one: Settings → Import backup.
The old backup does not include photos.
