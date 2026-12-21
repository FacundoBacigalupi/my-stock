# Architecture

![Layers](images/architecture.svg)

| Folder (`lib/`) | Contents |
|---|---|
| `screens/` | home, products, movements, sales, scanner, settings |
| `providers/` | Riverpod state: products, sales and cart, language, theme |
| `repositories/` | access to each table |
| `models/` | classes with `toMap` / `fromMap` |
| `core/database` | schema, migrations, export and import |
| `core/image` | embeddings and photo comparison |
| `core/reports` | PDF and XLS export |
| `l10n/` | 10 languages (ARB files; the `.dart` ones are generated) |

`MainShell` (in `app.dart`) keeps five tabs in an `IndexedStack`.

## Sale flow
`CartNotifier.completeSale()` saves the sale and its items in one transaction and then, for each item, updates the stock and records a movement.
