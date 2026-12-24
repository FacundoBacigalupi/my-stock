# Mi Stock

> 📚 Educational project, built with the help of AI.

<img src="Docs/images/icon.png" alt="Mi Stock icon" width="120">

Android product catalog, built with Expo (React Native): browse and search your products by name, barcode, SKU or category, and narrow them down with filters. ("Mi Stock" means "My Stock" in Spanish.) Everything is stored on the device.

**[⬇ Download the APK](https://github.com/FacundoBacigalupi/my-stock/releases/latest)**

## Screenshots

<table>
<tr>
<td align="center"><img src="Docs/images/screenshots/home.jpg" alt="Catalog" width="240"><br>Catalog</td>
<td align="center"><img src="Docs/images/screenshots/filters.jpg" alt="Filters" width="240"><br>Filters</td>
<td align="center"><img src="Docs/images/screenshots/add-product.jpg" alt="Add product" width="240"><br>Add product</td>
<td align="center"><img src="Docs/images/screenshots/settings.jpg" alt="Settings" width="240"><br>Settings</td>
</tr>
</table>

## Features

- **Search**: by name, barcode, SKU or category; ignores case and accents, and every word must match
- **Barcodes**: scan with the camera (or type the code) to open a product, or create it if it does not exist
- **Filters**: a Filters button with an active-filter count, quick category pills (several at once), and a sheet with sort (name, price, stock, newest), categories, stock state and price range, with a live "Show results (N)"
- **Products**: create, edit and delete, with a category, price, cost, stock and up to 5 photos
- **Backups**: JSON export and import, photos included
- **10 languages**: Spanish, English, Chinese, Hindi, Arabic, French, Bengali, Portuguese, Indonesian, Russian
- **Light and dark themes**

Version 2.1.0 removed sales, stock movements, reports and the photo search: the app is now a catalog. Stock is a plain number you edit on the product.

## Technology

| Layer | Technology |
|---|---|
| App | Expo SDK 58, React Native, TypeScript |
| Navigation | Expo Router |
| Database | SQLite via expo-sqlite |
| Scanning | expo-camera |
| Builds | EAS |

## Development

See [`app/README.md`](app/README.md).

## Previous version

The root of the repository still holds the first version, written in Flutter. Its documentation (it describes the Flutter app, with sales, movements and photo search): [Architecture](Docs/ARCHITECTURE.md) · [Database and backups](Docs/DATA.md) · [Photo search](Docs/PHOTO_SEARCH.md). To move your data to the new app, export a backup in the old one and import it in the new one (the old backup has no photos; its sales and movements are ignored).

## License

[MIT](LICENSE) © 2026 Facundo Bacigalupi. Third-party assets, models and libraries keep their own licenses.
