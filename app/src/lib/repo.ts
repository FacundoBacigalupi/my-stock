// All the app's SQL. Imports nothing from Expo so it can be tested in Node (test/repo.test.ts).

export type Sql = {
  all<T>(sql: string, ...params: Value[]): Promise<T[]>;
  get<T>(sql: string, ...params: Value[]): Promise<T | null>;
  run(sql: string, ...params: Value[]): Promise<void>;
  exec(sql: string): Promise<void>;
};
export type Db = Sql & { tx<T>(fn: (t: Sql) => Promise<T>): Promise<T> };
export type Value = string | number | null;
export type NewId = () => string;

export type Product = {
  id: string;
  name: string;
  barcode: string | null;
  sku: string | null;
  category: string | null;
  price: number;
  cost: number;
  stock: number;
  min_stock: number;
  image_path: string | null;
  created_at: number;
  updated_at: number;
};
export type ProductInput = Pick<
  Product,
  'name' | 'barcode' | 'sku' | 'category' | 'price' | 'cost' | 'stock' | 'min_stock'
>;
export type ProductImage = {
  id: string;
  product_id: string;
  path: string;
  created_at: number;
};

export class DuplicateBarcodeError extends Error {}

export const isOut = (p: Product) => p.stock <= 0;
export const isLow = (p: Product) => p.stock > 0 && p.stock <= p.min_stock;

export type StockFilter = 'all' | 'in' | 'low' | 'out';
export const matchesStock = (p: Product, filter: StockFilter) =>
  filter === 'all' ||
  (filter === 'out' ? isOut(p) : filter === 'low' ? isLow(p) : !isOut(p) && !isLow(p));

// Case and accent insensitive: "cafe" finds "Café".
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Every word of the query must appear in the name, barcode, SKU or category. */
export function matchesQuery(p: Product, query: string) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const fields = [p.name, p.barcode, p.sku, p.category].filter(Boolean).map((v) => fold(v!));
  return words.every((w) => fields.some((f) => f.includes(w)));
}

/** Distinct categories, alphabetical. */
export const categoriesOf = (products: Product[]) =>
  [...new Set(products.map((p) => p.category).filter((c): c is string => !!c))].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' }),
  );

export type Sort = 'name' | 'priceAsc' | 'priceDesc' | 'stockDesc' | 'newest';
export type Filters = {
  query: string;
  categories: string[];
  stock: StockFilter;
  min: number | null;
  max: number | null;
  sort: Sort;
};
export const NO_FILTERS: Filters = { query: '', categories: [], stock: 'all', min: null, max: null, sort: 'name' };

/** How many of the filters (not the search text) are on: the badge on the Filters button. */
export const activeFilters = (f: Filters) =>
  f.categories.length + (f.stock !== 'all' ? 1 : 0) + (f.min !== null || f.max !== null ? 1 : 0) + (f.sort !== 'name' ? 1 : 0);

const byName = (a: Product, b: Product) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
const SORTS: Record<Sort, (a: Product, b: Product) => number> = {
  name: byName,
  priceAsc: (a, b) => a.price - b.price || byName(a, b),
  priceDesc: (a, b) => b.price - a.price || byName(a, b),
  stockDesc: (a, b) => b.stock - a.stock || byName(a, b),
  newest: (a, b) => b.created_at - a.created_at || byName(a, b),
};

export function applyFilters(products: Product[], f: Filters): Product[] {
  return products
    .filter(
      (p) =>
        (!f.categories.length || (p.category !== null && f.categories.includes(p.category))) &&
        matchesStock(p, f.stock) &&
        (f.min === null || p.price >= f.min) &&
        (f.max === null || p.price <= f.max) &&
        matchesQuery(p, f.query),
    )
    .sort(SORTS[f.sort]);
}

const COLUMNS = {
  products: ['id', 'name', 'barcode', 'sku', 'category', 'price', 'cost', 'stock', 'min_stock', 'image_path', 'created_at', 'updated_at'],
  product_images: ['id', 'product_id', 'path', 'created_at'],
} as const;
type Table = keyof typeof COLUMNS;

export async function migrate(db: Sql) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, barcode TEXT, sku TEXT, category TEXT,
      price REAL NOT NULL DEFAULT 0, cost REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0, min_stock INTEGER NOT NULL DEFAULT 0,
      image_path TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS product_images (
      id TEXT PRIMARY KEY, product_id TEXT NOT NULL, path TEXT NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
    CREATE INDEX IF NOT EXISTS idx_images_product ON product_images(product_id);
  `);
  // Databases from before categories existed.
  const columns = await db.all<{ name: string }>('PRAGMA table_info(products)');
  if (!columns.some((c) => c.name === 'category')) await db.exec('ALTER TABLE products ADD COLUMN category TEXT');
  await db.exec('CREATE INDEX IF NOT EXISTS idx_products_category ON products(category)');
  // Older databases may still hold the sales and movements tables and product_images.embedding_json:
  // they are left alone (nothing reads them) so no data is destroyed.
}

const insert = (t: Sql, table: Table, row: Record<string, unknown>) => {
  // Known columns only: an imported backup cannot inject SQL.
  const cols = COLUMNS[table];
  return t.run(
    `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
    ...cols.map((c) => (row[c] ?? null) as Value),
  );
};

// ---- Products ----

export const listProducts = (db: Sql) => db.all<Product>('SELECT * FROM products ORDER BY name COLLATE NOCASE');
export const getProduct = (db: Sql, id: string) => db.get<Product>('SELECT * FROM products WHERE id = ?', id);
export const getByBarcode = (db: Sql, barcode: string) =>
  db.get<Product>('SELECT * FROM products WHERE barcode = ?', barcode);
export const listImages = (db: Sql, productId: string) =>
  db.all<ProductImage>('SELECT * FROM product_images WHERE product_id = ? ORDER BY created_at, rowid', productId);
export const listAllImages = (db: Sql) => db.all<ProductImage>('SELECT * FROM product_images');

/**
 * Creates (without `id`) or edits a product.
 * `photos` are the final photos (file names), the first is the main one. Returns the leftover ones.
 */
export async function saveProduct(
  db: Db,
  newId: NewId,
  input: ProductInput,
  photos: string[],
  id?: string,
): Promise<{ id: string; removed: string[] }> {
  return db.tx(async (t) => {
    const productId = id ?? newId();
    if (input.barcode) {
      const other = await t.get('SELECT id FROM products WHERE barcode = ? AND id <> ?', input.barcode, productId);
      if (other) throw new DuplicateBarcodeError();
    }
    const old = id ? await getProduct(t, id) : null;
    if (id && !old) throw new Error('The product no longer exists');
    const now = Date.now();
    const row = {
      ...input,
      id: productId,
      image_path: photos[0] ?? null,
      created_at: old?.created_at ?? now,
      updated_at: now,
    };
    if (old) {
      const cols = COLUMNS.products.filter((c) => c !== 'id');
      await t.run(
        `UPDATE products SET ${cols.map((c) => `${c} = ?`).join(',')} WHERE id = ?`,
        ...cols.map((c) => row[c]),
        productId,
      );
    } else {
      await insert(t, 'products', row);
    }

    const images = await listImages(t, productId);
    await t.run('DELETE FROM product_images WHERE product_id = ?', productId);
    for (const [i, path] of photos.entries()) {
      const prev = images.find((x) => x.path === path);
      await insert(t, 'product_images', {
        id: prev?.id ?? newId(),
        product_id: productId,
        path,
        created_at: now + i,
      });
    }
    const keep = new Set(photos);
    const before = new Set([...images.map((x) => x.path), ...(old?.image_path ? [old.image_path] : [])]);
    return { id: productId, removed: [...before].filter((p) => !keep.has(p)) };
  });
}

/** Deletes the product. Returns the photos to delete. */
export async function deleteProduct(db: Db, id: string): Promise<string[]> {
  return db.tx(async (t) => {
    const p = await getProduct(t, id);
    if (!p) return [];
    const images = await listImages(t, id);
    await t.run('DELETE FROM product_images WHERE product_id = ?', id);
    await t.run('DELETE FROM products WHERE id = ?', id);
    return [...new Set([...images.map((x) => x.path), ...(p.image_path ? [p.image_path] : [])])];
  });
}

// ---- Backup ----

export type ImportMode = 'replace' | 'merge';
type Row = Record<string, unknown>;
export type Backup = Partial<Record<Table, Row[]>> & { photos?: Record<string, string> };

export async function exportData(db: Sql): Promise<Record<Table, Row[]>> {
  const out = {} as Record<Table, Row[]>;
  for (const table of Object.keys(COLUMNS) as Table[]) out[table] = await db.all<Row>(`SELECT * FROM ${table}`);
  return out;
}

export function parseBackup(json: string): Backup {
  const data = JSON.parse(json);
  if (!data || !Array.isArray(data.products)) throw new Error('Not a My Stock backup');
  return data;
}

const fileName = (path: unknown) => (typeof path === 'string' ? (path.split(/[\\/]/).pop() ?? '') : '');
const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

/**
 * Imports backups from this app and from the previous versions. Sales and movements in old
 * backups are ignored. `hasPhoto` says whether a photo file is available; if not, the reference is dropped.
 */
export async function importData(
  db: Db,
  newId: NewId,
  data: Backup,
  mode: ImportMode,
  hasPhoto: (name: string) => boolean,
) {
  const photo = (path: unknown) => {
    const name = fileName(path);
    return name && hasPhoto(name) ? name : null;
  };
  await db.tx(async (t) => {
    if (mode === 'replace') for (const table of Object.keys(COLUMNS)) await t.run(`DELETE FROM ${table}`);
    const existing = await listProducts(t);
    const ids = new Set(existing.map((p) => p.id));
    const byBarcode = new Map(existing.filter((p) => p.barcode).map((p) => [norm(p.barcode), p.id]));
    const byName = new Map(existing.map((p) => [norm(p.name), p.id]));
    const idMap = new Map<unknown, string>();
    const mapped = (id: unknown) => idMap.get(id) ?? String(id);

    for (const row of data.products ?? []) {
      const barcode = norm(row.barcode);
      const match = mode === 'merge' ? (barcode ? byBarcode.get(barcode) : byName.get(norm(row.name))) : undefined;
      if (match) {
        idMap.set(row.id, match);
        continue;
      }
      const id = ids.has(String(row.id)) ? newId() : String(row.id);
      await insert(t, 'products', { ...row, id, image_path: photo(row.image_path) });
      idMap.set(row.id, id);
      ids.add(id);
      if (barcode) byBarcode.set(barcode, id);
      byName.set(norm(row.name), id);
    }

    const have = new Set((await t.all<{ id: string }>('SELECT id FROM product_images')).map((r) => r.id));
    for (const row of data.product_images ?? []) {
      const path = photo(row.path);
      if (!path || have.has(String(row.id))) continue;
      await insert(t, 'product_images', { ...row, path, product_id: mapped(row.product_id) });
      have.add(String(row.id));
    }
    // The old backup could have the main photo only in products.image_path.
    for (const p of await listProducts(t)) {
      if (!p.image_path) continue;
      const has = await t.get('SELECT 1 FROM product_images WHERE product_id = ? AND path = ?', p.id, p.image_path);
      if (!has)
        await insert(t, 'product_images', { id: newId(), product_id: p.id, path: p.image_path, created_at: p.created_at });
    }
  });
}
