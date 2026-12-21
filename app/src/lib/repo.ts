// Todo el SQL de la app. No importa nada de Expo para poder probarlo en Node (test/repo.test.ts).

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
  price: number;
  cost: number;
  stock: number;
  min_stock: number;
  image_path: string | null;
  created_at: number;
  updated_at: number;
};
export type ProductInput = Pick<Product, 'name' | 'barcode' | 'sku' | 'price' | 'cost' | 'stock' | 'min_stock'>;
export type ProductImage = {
  id: string;
  product_id: string;
  path: string;
  embedding_json: string | null;
  created_at: number;
};
export type MovementType = 'IN' | 'OUT' | 'SALE' | 'ADJUSTMENT' | 'VOID';
export type Movement = {
  id: string;
  product_id: string;
  product_name: string | null;
  type: MovementType;
  quantity: number;
  note: string | null;
  sale_id: string | null;
  created_at: number;
};
export type SaleItem = {
  id: string;
  sale_id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
};
export type Sale = { id: string; total: number; created_at: number; voided_at: number | null; items: SaleItem[] };
export type Range = { start: number; end: number };

export class StockError extends Error {
  productName: string;
  constructor(productName: string) {
    super(`Stock insuficiente: ${productName}`);
    this.productName = productName;
  }
}
export class DuplicateBarcodeError extends Error {}

export const isOut = (p: Product) => p.stock <= 0;
export const isLow = (p: Product) => p.stock > 0 && p.stock <= p.min_stock;
/** Los ajustes guardan la cantidad con signo; el resto siempre positiva. */
export const signedQuantity = (m: Movement) =>
  m.type === 'ADJUSTMENT' ? m.quantity : m.type === 'IN' || m.type === 'VOID' ? m.quantity : -m.quantity;

const COLUMNS = {
  products: ['id', 'name', 'barcode', 'sku', 'price', 'cost', 'stock', 'min_stock', 'image_path', 'created_at', 'updated_at'],
  product_images: ['id', 'product_id', 'path', 'embedding_json', 'created_at'],
  stock_movements: ['id', 'product_id', 'product_name', 'type', 'quantity', 'note', 'sale_id', 'created_at'],
  sales: ['id', 'total', 'created_at', 'voided_at'],
  sale_items: ['id', 'sale_id', 'product_id', 'product_name', 'quantity', 'unit_price'],
} as const;
type Table = keyof typeof COLUMNS;

export async function migrate(db: Sql) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, barcode TEXT, sku TEXT,
      price REAL NOT NULL DEFAULT 0, cost REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0, min_stock INTEGER NOT NULL DEFAULT 0,
      image_path TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS product_images (
      id TEXT PRIMARY KEY, product_id TEXT NOT NULL, path TEXT NOT NULL,
      embedding_json TEXT, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY, product_id TEXT NOT NULL, product_name TEXT, type TEXT NOT NULL,
      quantity INTEGER NOT NULL, note TEXT, sale_id TEXT, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sales (
      id TEXT PRIMARY KEY, total REAL NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, voided_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS sale_items (
      id TEXT PRIMARY KEY, sale_id TEXT NOT NULL, product_id TEXT NOT NULL,
      product_name TEXT NOT NULL, quantity INTEGER NOT NULL, unit_price REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
    CREATE INDEX IF NOT EXISTS idx_images_product ON product_images(product_id);
    CREATE INDEX IF NOT EXISTS idx_movements_date ON stock_movements(created_at);
    CREATE INDEX IF NOT EXISTS idx_movements_product ON stock_movements(product_id);
    CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(created_at);
    CREATE INDEX IF NOT EXISTS idx_items_sale ON sale_items(sale_id);
  `);
}

const insert = (t: Sql, table: Table, row: Record<string, unknown>) => {
  // Solo columnas conocidas: un respaldo importado no puede inyectar SQL.
  const cols = COLUMNS[table];
  return t.run(
    `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
    ...cols.map((c) => (row[c] ?? null) as Value),
  );
};

// ---- Productos ----

export const listProducts = (db: Sql) => db.all<Product>('SELECT * FROM products ORDER BY name COLLATE NOCASE');
export const getProduct = (db: Sql, id: string) => db.get<Product>('SELECT * FROM products WHERE id = ?', id);
export const getByBarcode = (db: Sql, barcode: string) =>
  db.get<Product>('SELECT * FROM products WHERE barcode = ?', barcode);
export const listImages = (db: Sql, productId: string) =>
  db.all<ProductImage>('SELECT * FROM product_images WHERE product_id = ? ORDER BY created_at, rowid', productId);
export const listAllImages = (db: Sql) => db.all<ProductImage>('SELECT * FROM product_images');
export const setEmbedding = (db: Sql, imageId: string, json: string) =>
  db.run('UPDATE product_images SET embedding_json = ? WHERE id = ?', json, imageId);

const movement = (
  t: Sql,
  newId: NewId,
  p: { id: string; name: string },
  type: MovementType,
  quantity: number,
  note: string | null = null,
  saleId: string | null = null,
) =>
  insert(t, 'stock_movements', {
    id: newId(),
    product_id: p.id,
    product_name: p.name,
    type,
    quantity,
    note,
    sale_id: saleId,
    created_at: Date.now(),
  });

/**
 * Crea (sin `id`) o edita un producto. Cualquier cambio de stock deja un movimiento.
 * `photos` son las fotos finales, la primera es la principal. Devuelve las que sobran.
 */
export async function saveProduct(
  db: Db,
  newId: NewId,
  input: ProductInput,
  photos: { path: string; embedding_json: string | null }[],
  id?: string,
): Promise<{ id: string; removed: string[] }> {
  return db.tx(async (t) => {
    const productId = id ?? newId();
    if (input.barcode) {
      const other = await t.get('SELECT id FROM products WHERE barcode = ? AND id <> ?', input.barcode, productId);
      if (other) throw new DuplicateBarcodeError();
    }
    const old = id ? await getProduct(t, id) : null;
    if (id && !old) throw new Error('El producto ya no existe');
    const now = Date.now();
    const row = {
      ...input,
      id: productId,
      image_path: photos[0]?.path ?? null,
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
    const delta = input.stock - (old?.stock ?? 0);
    if (delta !== 0) await movement(t, newId, row, old ? 'ADJUSTMENT' : 'IN', delta);

    const images = await listImages(t, productId);
    await t.run('DELETE FROM product_images WHERE product_id = ?', productId);
    for (const [i, photo] of photos.entries()) {
      const prev = images.find((x) => x.path === photo.path);
      await insert(t, 'product_images', {
        id: prev?.id ?? newId(),
        product_id: productId,
        path: photo.path,
        embedding_json: photo.embedding_json ?? prev?.embedding_json ?? null,
        created_at: now + i,
      });
    }
    const keep = new Set(photos.map((p) => p.path));
    const before = new Set([...images.map((x) => x.path), ...(old?.image_path ? [old.image_path] : [])]);
    return { id: productId, removed: [...before].filter((p) => !keep.has(p)) };
  });
}

/** Borra el producto; el historial conserva su nombre. Devuelve las fotos a borrar. */
export async function deleteProduct(db: Db, id: string): Promise<string[]> {
  return db.tx(async (t) => {
    const p = await getProduct(t, id);
    if (!p) return [];
    const images = await listImages(t, id);
    await t.run('UPDATE stock_movements SET product_name = ? WHERE product_id = ?', p.name, id);
    await t.run('DELETE FROM product_images WHERE product_id = ?', id);
    await t.run('DELETE FROM products WHERE id = ?', id);
    return [...new Set([...images.map((x) => x.path), ...(p.image_path ? [p.image_path] : [])])];
  });
}

// ---- Stock y ventas ----

/** Entrada (IN), salida (OUT) o ajuste (ADJUSTMENT). `delta` lleva signo. */
export async function moveStock(
  db: Db,
  newId: NewId,
  productId: string,
  type: 'IN' | 'OUT' | 'ADJUSTMENT',
  delta: number,
  note: string | null = null,
) {
  await db.tx(async (t) => {
    const p = await getProduct(t, productId);
    if (!p) throw new Error('El producto ya no existe');
    if (p.stock + delta < 0) throw new StockError(p.name);
    await t.run('UPDATE products SET stock = ?, updated_at = ? WHERE id = ?', p.stock + delta, Date.now(), p.id);
    await movement(t, newId, p, type, type === 'ADJUSTMENT' ? delta : Math.abs(delta), note);
  });
}

/** Venta, stock y movimientos en una sola transacción, con el stock actual. */
export async function completeSale(db: Db, newId: NewId, lines: { productId: string; quantity: number }[]) {
  if (!lines.length) throw new Error('Venta vacía');
  return db.tx(async (t) => {
    const saleId = newId();
    const now = Date.now();
    let total = 0;
    const items: SaleItem[] = [];
    for (const line of lines) {
      const p = await getProduct(t, line.productId);
      if (!p) throw new Error('El producto ya no existe');
      if (line.quantity <= 0 || line.quantity > p.stock) throw new StockError(p.name);
      total += p.price * line.quantity;
      items.push({
        id: newId(),
        sale_id: saleId,
        product_id: p.id,
        product_name: p.name,
        quantity: line.quantity,
        unit_price: p.price,
      });
      await t.run('UPDATE products SET stock = ?, updated_at = ? WHERE id = ?', p.stock - line.quantity, now, p.id);
      await movement(t, newId, p, 'SALE', line.quantity, null, saleId);
    }
    await insert(t, 'sales', { id: saleId, total: Math.round(total * 100) / 100, created_at: now });
    for (const item of items) await insert(t, 'sale_items', item);
    return saleId;
  });
}

/** Anula una venta y devuelve el stock de los productos que sigan existiendo. */
export async function voidSale(db: Db, newId: NewId, saleId: string) {
  await db.tx(async (t) => {
    const sale = await t.get<{ voided_at: number | null }>('SELECT voided_at FROM sales WHERE id = ?', saleId);
    if (!sale || sale.voided_at) return;
    const items = await t.all<SaleItem>('SELECT * FROM sale_items WHERE sale_id = ?', saleId);
    for (const item of items) {
      const p = await getProduct(t, item.product_id);
      if (!p) continue;
      await t.run('UPDATE products SET stock = ?, updated_at = ? WHERE id = ?', p.stock + item.quantity, Date.now(), p.id);
      await movement(t, newId, p, 'VOID', item.quantity, null, saleId);
    }
    await t.run('UPDATE sales SET voided_at = ? WHERE id = ?', Date.now(), saleId);
  });
}

const EVER: Range = { start: 0, end: Number.MAX_SAFE_INTEGER };

export async function listSales(db: Sql, range: Range = EVER): Promise<Sale[]> {
  const sales = await db.all<Omit<Sale, 'items'>>(
    'SELECT * FROM sales WHERE created_at BETWEEN ? AND ? ORDER BY created_at DESC',
    range.start,
    range.end,
  );
  const items = await db.all<SaleItem>(
    `SELECT i.* FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE s.created_at BETWEEN ? AND ?`,
    range.start,
    range.end,
  );
  const bySale = new Map<string, SaleItem[]>();
  for (const i of items) bySale.set(i.sale_id, [...(bySale.get(i.sale_id) ?? []), i]);
  return sales.map((s) => ({ ...s, items: bySale.get(s.id) ?? [] }));
}

export function listMovements(db: Sql, opts: { productId?: string; range?: Range; limit?: number } = {}) {
  const range = opts.range ?? EVER;
  return db.all<Movement>(
    `SELECT m.id, m.product_id, COALESCE(p.name, m.product_name) AS product_name, m.type, m.quantity,
            m.note, m.sale_id, m.created_at
       FROM stock_movements m LEFT JOIN products p ON p.id = m.product_id
      WHERE m.created_at BETWEEN ? AND ? AND (? IS NULL OR m.product_id = ?)
      ORDER BY m.created_at DESC, m.rowid DESC LIMIT ?`,
    range.start,
    range.end,
    opts.productId ?? null,
    opts.productId ?? null,
    opts.limit ?? -1,
  );
}

// ---- Respaldo ----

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
  if (!data || !Array.isArray(data.products)) throw new Error('No es un respaldo de Mi Stock');
  return data;
}

const fileName = (path: unknown) => (typeof path === 'string' ? (path.split(/[\\/]/).pop() ?? '') : '');
const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

/**
 * Importa respaldos de esta app y de la versión anterior (Flutter).
 * `hasPhoto` indica si el archivo de una foto está disponible; si no, se descarta la referencia.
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

    const known = async (table: Table) => new Set((await t.all<{ id: string }>(`SELECT id FROM ${table}`)).map((r) => r.id));
    const add = async (table: Table, rows: Row[] = [], fix: (row: Row) => Row | null) => {
      const have = await known(table);
      for (const row of rows) {
        if (have.has(String(row.id))) continue;
        const fixed = fix(row);
        if (!fixed) continue;
        await insert(t, table, fixed);
        have.add(String(row.id));
      }
    };

    await add('product_images', data.product_images, (r) => {
      const path = photo(r.path);
      return path ? { ...r, path, product_id: mapped(r.product_id) } : null;
    });
    // El respaldo antiguo podía tener la foto principal solo en products.image_path.
    for (const p of await listProducts(t)) {
      if (!p.image_path) continue;
      const has = await t.get('SELECT 1 FROM product_images WHERE product_id = ? AND path = ?', p.id, p.image_path);
      if (!has)
        await insert(t, 'product_images', { id: newId(), product_id: p.id, path: p.image_path, created_at: p.created_at });
    }

    const oldSales = await known('sales');
    await add('sales', data.sales, (r) => r);
    await add('sale_items', data.sale_items, (r) =>
      oldSales.has(String(r.sale_id)) ? null : { ...r, product_id: mapped(r.product_id) },
    );
    await add('stock_movements', data.stock_movements, (r) => ({ ...r, product_id: mapped(r.product_id) }));
  });
}
