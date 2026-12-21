# Database and backups

SQLite (`my_stock.db`), version 3.

![Model](images/data-model.svg)

- IDs are UUIDs and dates are milliseconds since epoch.
- When a product is deleted, its name is copied into the note of its movements.
- Migrations: v2 adds `product_images`; v3 adds `embedding_json`. A schema change requires bumping `version` and extending `_onUpgrade` and `_onCreate`.

## Backup
Settings exports every table to JSON and shares it. On import:

- **Replace all:** deletes and re-inserts.
- **Merge:** joins products by barcode (or by name if there is none) and skips repeated IDs.

The JSON stores image **paths**, not the files.
