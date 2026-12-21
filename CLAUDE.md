# CLAUDE.md

The current app is the Expo one in `app/` (see `app/README.md`). The rest describes the old Flutter app, kept for reference.

Android stock app in Flutter (Dart `^3.12.0`), Riverpod 2, sqflite, TFLite.

## Commands
`flutter pub get` · `flutter run` · `flutter analyze` · `flutter test` · `flutter build apk --release --split-per-abi`

## Rules
- New strings go into all 10 `lib/l10n/*.arb` files; don't edit the generated `app_localizations*.dart`.
- Screens use providers; SQL lives in repositories and `DatabaseHelper`.
- Schema change: bump the version and update `_onCreate`, `_onUpgrade`, `exportAll` and `importAll`.
- Every stock change must leave a movement.

## Docs
`Docs/ARCHITECTURE.md`, `Docs/DATA.md`, `Docs/PHOTO_SEARCH.md`, `TODO.md`.
