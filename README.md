# Mi Stock

> 📚 Educational project, built with the help of AI.

<img src="Docs/images/icon.png" alt="Mi Stock icon" width="120">

Android inventory and stock management app, built with Expo (React Native). ("Mi Stock" means "My Stock" in Spanish.) Everything is stored on the device.

**[⬇ Download the APK](https://github.com/FacundoBacigalupi/my-stock/releases/latest)**

## Screenshots

<table>
<tr>
<td align="center"><img src="Docs/images/screenshots/home.jpg" alt="Home" width="240"><br>Home</td>
<td align="center"><img src="Docs/images/screenshots/products.jpg" alt="Products" width="240"><br>Products</td>
<td align="center"><img src="Docs/images/screenshots/detail.jpg" alt="Product detail" width="240"><br>Product detail</td>
</tr>
<tr>
<td align="center"><img src="Docs/images/screenshots/movements.jpg" alt="Stock movements" width="240"><br>Stock movements</td>
<td align="center"><img src="Docs/images/screenshots/sales.jpg" alt="Sales" width="240"><br>Sales</td>
<td align="center"><img src="Docs/images/screenshots/settings.jpg" alt="Settings" width="240"><br>Settings</td>
</tr>
</table>

## Features

- **Products**: create, edit and delete, with up to 5 photos per product
- **Barcodes**: scan with the camera (or type the code) to create or find products
- **Photo search**: find a product from a picture with MobileNet V3 Small (TFLite), on the device
- **Stock movements**: inbound, outbound and adjustments, with history per product
- **Sales**: cart that never exceeds the stock, sale voiding and a chart by day, week and month
- **Reports**: PDF and Excel export of sales and movements by date range
- **Backups**: JSON export and import, photos included
- **10 languages**: Spanish, English, Chinese, Hindi, Arabic, French, Bengali, Portuguese, Indonesian, Russian
- **Light and dark themes**

## Technology

| Layer | Technology |
|---|---|
| App | Expo SDK 58, React Native, TypeScript |
| Navigation | Expo Router |
| Database | SQLite via expo-sqlite |
| Scanning | expo-camera |
| ML | react-native-fast-tflite |
| Builds | EAS |

## Development

See [`app/README.md`](app/README.md).

## Previous version

The root of the repository still holds the first version, written in Flutter. Its documentation: [Architecture](Docs/ARCHITECTURE.md) · [Database and backups](Docs/DATA.md) · [Photo search](Docs/PHOTO_SEARCH.md). To move your data to the new app, export a backup in the old one and import it in the new one (the old backup has no photos).

## License

[MIT](LICENSE) © 2026 Facundo Bacigalupi. Third-party assets, models and libraries keep their own licenses.
