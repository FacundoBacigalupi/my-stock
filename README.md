# Mi Stock

Aplicación móvil de gestión de inventario y stock para Android, construida con Flutter.

## Funcionalidades

- **Productos** — alta, edición y eliminación con soporte de múltiples fotos por producto
- **Código de barras** — escaneo con la cámara para crear o buscar productos al instante
- **Reconocimiento visual** — búsqueda de productos por foto usando MobileNet V3 Small (TFLite)
- **Movimientos de stock** — entradas, salidas y ajustes (positivos o negativos) con historial por producto
- **Ventas** — carrito de compras, registro de ventas y seguimiento de totales
- **Reportes** — exportación a PDF y XLS con rango de fechas configurable (ventas y movimientos)
- **Dashboard** — resumen de stock bajo, valor total, ventas recientes y accesos rápidos
- **Internacionalización** — 10 idiomas: español, inglés, chino, hindi, árabe, francés, bengalí, portugués, indonesio, ruso

## Tecnologías

| Capa | Tecnología |
|---|---|
| UI | Flutter 3 + Material 3 |
| Estado | Riverpod 2 |
| Base de datos | SQLite via sqflite |
| ML | TFLite (MobileNet V3 Small) |
| Escaneo | mobile_scanner |
| i18n | Flutter Localizations + ARB |

## Requisitos previos

- Flutter SDK `^3.12.0`
- Android SDK con target API 21+
- Modelo TFLite en `assets/models/mobilenet_v3_small.tflite`

## Configuración inicial

```bash
flutter pub get
```

El modelo `mobilenet_v3_small.tflite` (~3.9 MB) debe descargarse manualmente y colocarse en `assets/models/`. No se incluye en el repositorio por tamaño.

## Build para distribución

Ver sección **Build APK** más abajo.

## Build APK

```bash
flutter build apk --release --split-per-abi
```

Esto genera tres APKs optimizados en `build/app/outputs/flutter-apk/`:

| Archivo | Arquitectura | Dispositivo |
|---|---|---|
| `app-armeabi-v7a-release.apk` | ARM 32-bit | Dispositivos Android más viejos |
| `app-arm64-v8a-release.apk` | ARM 64-bit | La mayoría de Android modernos (Samsung, Xiaomi, etc.) |
| `app-x86_64-release.apk` | x86 64-bit | Emuladores |

Para instalar en un Samsung u otro Android moderno, usá `app-arm64-v8a-release.apk`.

### Instalación en el dispositivo

```bash
adb install build/app/outputs/flutter-apk/app-arm64-v8a-release.apk
```

O simplemente copiá el APK al teléfono y abrilo desde el administrador de archivos (requiere activar "Instalar apps de fuentes desconocidas" en Ajustes → Seguridad).
