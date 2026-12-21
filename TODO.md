# TODO

## Bugs
- [ ] You can sell more than you have: stock is clamped to 0 but the sale and the movement store the full quantity. Validate in the cart.
- [ ] `completeSale` is not atomic: sale, stock and movements should go in a single transaction and read the current stock.
- [ ] The backup doesn't include photos; restoring on another phone leaves broken paths.

## Medium
- [ ] Real tests (the current one only checks `true`): repositories, sale, import.
- [ ] Cache the main photo's embedding (it is recomputed on every search).
- [ ] Compute embeddings off the UI thread (isolate).
- [ ] Enable `PRAGMA foreign_keys` and add indexes.
- [ ] Real screenshots in the README.
- [ ] Before distributing: change `applicationId` (`com.example.my_stock`) and sign the release with your own key (it uses the debug one today).

## Ideas
- [ ] Void sales, returning the stock.
- [ ] Automatic backup.
- [ ] Sales charts.
