# Mi Stock (Expo)

Versión React Native de Mi Stock. La app Flutter de la raíz queda como referencia.

## Comandos

```bash
npm install
npm test            # capa de datos (node:test + node:sqlite)
npm run typecheck
npx eas-cli build -p android --profile preview       # APK instalable
npx eas-cli build -p android --profile development   # cliente de desarrollo, luego `npm start`
```

No funciona en Expo Go (usa TFLite nativo).

## Estructura

- `src/app/` pantallas (Expo Router)
- `src/components/` UI compartida y gráfico de ventas
- `src/lib/repo.ts` todo el SQL; sin dependencias de Expo para poder probarlo
- `src/i18n/` 10 idiomas

## Reglas

- Cada cambio de stock deja un movimiento.
- Texto nuevo: añadirlo a los 10 archivos de `src/i18n/`.
- Cambios de esquema: actualizar `migrate` (con `ALTER TABLE` para bases existentes) y `COLUMNS` en `repo.ts`.

## Traer datos de la app Flutter

En la app antigua: Configuración → Exportar respaldo. En la nueva: Configuración → Importar respaldo.
El respaldo antiguo no incluye las fotos.
