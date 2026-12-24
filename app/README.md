# My Stock (Expo)

Product catalog: browse and search products by name, barcode, SKU or category, and filter by category, stock state and price, with sorting. No sales or stock movements. The Flutter app at the root is kept as reference.

## Commands

```bash
npm install
npm test            # data layer (node:test + node:sqlite)
npm run typecheck
npx eas-cli build -p android --profile preview       # installable APK
npx eas-cli build -p android --profile development   # development client, then `npm start`
```

It needs a development build (not Expo Go): `expo-dev-client` is installed.

## Structure

- `src/app/` screens (Expo Router)
- `src/components/` shared UI
- `src/lib/repo.ts` all the SQL; no Expo dependencies so it can be tested
- `src/components/FilterSheet.tsx` the filters sheet; the filtering and sorting logic is in `repo.ts`
- `src/i18n/` 10 languages

## Rules

- Stock is a plain number on the product; there is no movement history.
- New text goes into all 10 files in `src/i18n/`.
- Schema changes: update `migrate` (with `ALTER TABLE` for existing databases) and `COLUMNS` in `repo.ts`.

## Bringing data from the Flutter app

In the old app: Settings → Export backup. In the new one: Settings → Import backup.
Sales and movements in old backups are ignored. The old backup does not include photos.
