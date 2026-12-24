import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import * as repo from '../src/lib/repo.ts';

async function openDb(): Promise<repo.Db> {
  const raw = new DatabaseSync(':memory:');
  const sql: repo.Sql = {
    all: async <T>(q: string, ...p: repo.Value[]) => raw.prepare(q).all(...p).map((r) => ({ ...r })) as T[],
    get: async <T>(q: string, ...p: repo.Value[]) => {
      const r = raw.prepare(q).get(...p);
      return (r ? { ...r } : null) as T | null;
    },
    run: async (q, ...p) => void raw.prepare(q).run(...p),
    exec: async (q) => raw.exec(q),
  };
  const db: repo.Db = {
    ...sql,
    tx: async (fn) => {
      raw.exec('BEGIN');
      try {
        const out = await fn(sql);
        raw.exec('COMMIT');
        return out;
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  await repo.migrate(db);
  return db;
}

const input = (over: Partial<repo.ProductInput> = {}): repo.ProductInput => ({
  name: 'Yerba',
  barcode: '779',
  sku: null,
  category: 'Almacén',
  price: 10,
  cost: 6,
  stock: 5,
  min_stock: 2,
  ...over,
});
const add = async (db: repo.Db, over: Partial<repo.ProductInput> = {}) =>
  (await repo.saveProduct(db, randomUUID, input(over), [])).id;

test('creates and edits a product, keeping the category', async () => {
  const db = await openDb();
  const id = await add(db);
  await repo.saveProduct(db, randomUUID, input({ category: 'Bebidas', stock: 3 }), [], id);
  const p = (await repo.getProduct(db, id))!;
  assert.equal(p.category, 'Bebidas');
  assert.equal(p.stock, 3);
});

test('rejects duplicate barcodes', async () => {
  const db = await openDb();
  await add(db);
  await assert.rejects(add(db, { name: 'Otro' }), repo.DuplicateBarcodeError);
});

test('finds by barcode', async () => {
  const db = await openDb();
  const id = await add(db);
  assert.equal((await repo.getByBarcode(db, '779'))!.id, id);
  assert.equal(await repo.getByBarcode(db, '000'), null);
});

test('search ignores case and accents and needs every word', async () => {
  const db = await openDb();
  await add(db, { name: 'Café molido', barcode: '111', sku: 'CAF-1', category: 'Almacén' });
  await add(db, { name: 'Té verde', barcode: '222', category: 'Infusiones' });
  const find = async (q: string) => (await repo.listProducts(db)).filter((p) => repo.matchesQuery(p, q)).map((p) => p.name);
  assert.deepEqual(await find('cafe'), ['Café molido']);
  assert.deepEqual(await find('MOLIDO cafe'), ['Café molido']);
  assert.deepEqual(await find('caf-1'), ['Café molido']);
  assert.deepEqual(await find('222'), ['Té verde']);
  assert.deepEqual(await find('infusiones'), ['Té verde']);
  assert.deepEqual(await find('cafe verde'), []);
  assert.equal((await find('')).length, 2);
});

test('lists distinct categories and filters stock state', async () => {
  const db = await openDb();
  await add(db, { name: 'A', barcode: null, category: 'Bebidas' });
  await add(db, { name: 'B', barcode: null, category: 'almacén', stock: 1 });
  await add(db, { name: 'C', barcode: null, category: 'Bebidas', stock: 0 });
  await add(db, { name: 'D', barcode: null, category: null });
  const all = await repo.listProducts(db);
  assert.deepEqual(repo.categoriesOf(all), ['almacén', 'Bebidas']);
  const names = (f: repo.StockFilter) => all.filter((p) => repo.matchesStock(p, f)).map((p) => p.name);
  assert.deepEqual(names('in'), ['A', 'D']);
  assert.deepEqual(names('low'), ['B']);
  assert.deepEqual(names('out'), ['C']);
  assert.equal(names('all').length, 4);
});

test('deleting a product returns its photos', async () => {
  const db = await openDb();
  const id = (await repo.saveProduct(db, randomUUID, input(), ['a.jpg', 'b.jpg'])).id;
  assert.deepEqual((await repo.deleteProduct(db, id)).sort(), ['a.jpg', 'b.jpg']);
  assert.equal(await repo.getProduct(db, id), null);
  assert.equal((await repo.listAllImages(db)).length, 0);
});

test('editing returns the photos that are no longer used', async () => {
  const db = await openDb();
  const { id } = await repo.saveProduct(db, randomUUID, input(), ['a.jpg', 'b.jpg']);
  const { removed } = await repo.saveProduct(db, randomUUID, input(), ['b.jpg'], id);
  assert.deepEqual(removed, ['a.jpg']);
  assert.equal((await repo.getProduct(db, id))!.image_path, 'b.jpg');
});

test('migrates a database from before categories', async () => {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`CREATE TABLE products (id TEXT PRIMARY KEY, name TEXT NOT NULL, barcode TEXT, sku TEXT,
    price REAL NOT NULL DEFAULT 0, cost REAL NOT NULL DEFAULT 0, stock INTEGER NOT NULL DEFAULT 0,
    min_stock INTEGER NOT NULL DEFAULT 0, image_path TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE stock_movements (id TEXT PRIMARY KEY);
    INSERT INTO products (id, name, created_at, updated_at) VALUES ('p', 'Viejo', 1, 1);`);
  const sql: repo.Sql = {
    all: async <T>(q: string, ...p: repo.Value[]) => raw.prepare(q).all(...p).map((r) => ({ ...r })) as T[],
    get: async () => null,
    run: async () => {},
    exec: async (q) => raw.exec(q),
  };
  await repo.migrate(sql);
  await repo.migrate(sql); // idempotent
  assert.equal((raw.prepare('SELECT category FROM products').get() as { category: null }).category, null);
});

test('backup round trip, and merging does not duplicate', async () => {
  const db = await openDb();
  await repo.saveProduct(db, randomUUID, input(), ['a.jpg']);
  const data = repo.parseBackup(JSON.stringify(await repo.exportData(db)));

  const copy = await openDb();
  await repo.importData(copy, randomUUID, data, 'replace', () => true);
  await repo.importData(copy, randomUUID, data, 'merge', () => true);
  assert.deepEqual(await repo.exportData(copy), await repo.exportData(db));
});

test('imports a backup from the previous app, ignoring sales and movements', async () => {
  const db = await openDb();
  const old = {
    products: [{ id: 'p', ...input({ category: undefined as never }), image_path: '/data/user/0/x/cache/f.jpg', created_at: 1, updated_at: 1 }],
    product_images: [{ id: 'i1', product_id: 'p', path: 'f.jpg', embedding_json: '[1,2]', created_at: 1 }],
    stock_movements: [{ id: 'm', product_id: 'p', type: 'IN', quantity: 5, created_at: 1 }],
    sales: [{ id: 's', total: 10, created_at: 1 }],
    sale_items: [{ id: 'i', sale_id: 's', product_id: 'p', product_name: 'Yerba', quantity: 1, unit_price: 10 }],
  };
  await repo.importData(db, randomUUID, old, 'replace', () => false);
  const p = (await repo.getProduct(db, 'p'))!;
  assert.equal(p.image_path, null);
  assert.equal(p.category, null);
  assert.equal((await repo.listAllImages(db)).length, 0);
  await repo.importData(db, randomUUID, old, 'replace', (n) => n === 'f.jpg');
  assert.equal((await repo.getProduct(db, 'p'))!.image_path, 'f.jpg');
  assert.equal((await repo.listAllImages(db)).length, 1);
});

test('filters by several categories, price range and stock, and sorts', async () => {
  const db = await openDb();
  await add(db, { name: 'Agua', barcode: null, category: 'Bebidas', price: 5, stock: 10 });
  await add(db, { name: 'Vino', barcode: null, category: 'Bebidas', price: 30, stock: 1 });
  await add(db, { name: 'Arroz', barcode: null, category: 'Almacén', price: 12, stock: 0 });
  await add(db, { name: 'Sal', barcode: null, category: null, price: 2, stock: 8 });
  const all = await repo.listProducts(db);
  const run = (over: Partial<repo.Filters>) => repo.applyFilters(all, { ...repo.NO_FILTERS, ...over }).map((p) => p.name);

  assert.deepEqual(run({}), ['Agua', 'Arroz', 'Sal', 'Vino']);
  assert.deepEqual(run({ categories: ['Bebidas', 'Almacén'] }), ['Agua', 'Arroz', 'Vino']);
  assert.deepEqual(run({ min: 5, max: 12 }), ['Agua', 'Arroz']);
  assert.deepEqual(run({ min: 12 }), ['Arroz', 'Vino']);
  assert.deepEqual(run({ stock: 'out' }), ['Arroz']);
  assert.deepEqual(run({ sort: 'priceDesc' }), ['Vino', 'Arroz', 'Agua', 'Sal']);
  assert.deepEqual(run({ sort: 'priceAsc', categories: ['Bebidas'] }), ['Agua', 'Vino']);
  assert.deepEqual(run({ sort: 'stockDesc' }), ['Agua', 'Sal', 'Vino', 'Arroz']);
  assert.deepEqual(run({ query: 'a', categories: ['Bebidas'], max: 10 }), ['Agua']);
});

test('counts the active filters', () => {
  const f = repo.NO_FILTERS;
  assert.equal(repo.activeFilters(f), 0);
  assert.equal(repo.activeFilters({ ...f, query: 'x' }), 0);
  assert.equal(repo.activeFilters({ ...f, categories: ['a', 'b'], stock: 'low', min: 1, sort: 'priceAsc' }), 5);
});
