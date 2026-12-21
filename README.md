# Mi Stock

> 📚 Educational project, built with the help of AI.

> **The app now lives in [`app/`](app/README.md)** (Expo / React Native, built with EAS). The Flutter code below is the previous version.

<img src="Docs/images/icon.png" alt="Mi Stock icon" width="120">

Android inventory and stock management app, built with Flutter. ("Mi Stock" means "My Stock" in Spanish.)

![Layers](Docs/images/architecture.svg)

**Documentation:** [Architecture](Docs/ARCHITECTURE.md) · [Database and backups](Docs/DATA.md) · [Photo search](Docs/PHOTO_SEARCH.md) · [TODO](TODO.md)

## Features

- **Products**: create, edit and delete, with multiple photos per product
- **Barcodes**: scan with the camera to create or find products instantly
- **Visual recognition**: find products from a photo using MobileNet V3 Small (TFLite)
- **Stock movements**: inbound, outbound and adjustments (positive or negative), with history per product
- **Sales**: shopping cart, sales records and totals
- **Reports**: PDF and XLS export with a configurable date range (sales and movements)
- **Dashboard**: low stock, total value, recent sales and shortcuts
- **Internationalization**: 10 languages: Spanish, English, Chinese, Hindi, Arabic, French, Bengali, Portuguese, Indonesian, Russian

## Technology

| Layer | Technology |
|---|---|
| UI | Flutter 3 + Material 3 |
| State | Riverpod 2 |
| Database | SQLite via sqflite |
| ML | TFLite (MobileNet V3 Small) |
| Scanning | mobile_scanner |
| i18n | Flutter Localizations + ARB |

## Requirements

- Flutter SDK `^3.12.0`
- Android SDK with target API 21+

## Setup

```bash
flutter pub get
```

The model `assets/models/mobilenet_v3_small.tflite` is already included in the repository.

## Building the APK

```bash
flutter build apk --release --split-per-abi
```

This produces three APKs in `build/app/outputs/flutter-apk/`:

| File | Architecture | Device |
|---|---|---|
| `app-armeabi-v7a-release.apk` | ARM 32-bit | Older Android devices |
| `app-arm64-v8a-release.apk` | ARM 64-bit | Most modern Android phones (Samsung, Xiaomi, etc.) |
| `app-x86_64-release.apk` | x86 64-bit | Emulators |

For a Samsung or another modern Android phone, use `app-arm64-v8a-release.apk`.

### Installing on the device

```bash
adb install build/app/outputs/flutter-apk/app-arm64-v8a-release.apk
```

Or copy the APK to the phone and open it from the file manager (requires enabling "Install apps from unknown sources" under Settings → Security).
