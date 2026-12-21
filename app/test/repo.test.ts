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
  price: 10,
  cost: 6,
  stock: 5,
  min_stock: 2,
  ...over,
});
const add = async (db: repo.Db, over: Partial<repo.ProductInput> = {}) =>
  (await repo.saveProduct(db, randomUUID, input(over), [])).id;
const stock = async (db: repo.Db, id: string) => (await repo.getProduct(db, id))!.stock;

test('crear y editar stock deja movimientos', async () => {
  const db = await openDb();
  const id = await add(db);
  await repo.saveProduct(db, randomUUID, input({ stock: 3 }), [], id);
  const movements = await repo.listMovements(db, { productId: id });
  assert.deepEqual(
    movements.map((m) => [m.type, repo.signedQuantity(m)]),
    [['ADJUSTMENT', -2], ['IN', 5]],
  );
});

test('no permite códigos de barras repetidos', async () => {
  const db = await openDb();
  await add(db);
  await assert.rejects(add(db, { name: 'Otro' }), repo.DuplicateBarcodeError);
});

test('no se vende más de lo que hay y no queda nada a medias', async () => {
  const db = await openDb();
  const a = await add(db);
  const b = await add(db, { name: 'Café', barcode: null, stock: 1 });
  await assert.rejects(
    repo.completeSale(db, randomUUID, [{ productId: a, quantity: 2 }, { productId: b, quantity: 2 }]),
    repo.StockError,
  );
  assert.equal(await stock(db, a), 5);
  assert.equal((await repo.listSales(db)).length, 0);
  assert.equal((await repo.listMovements(db)).length, 2);
});

test('anular una venta devuelve el stock una sola vez', async () => {
  const db = await openDb();
  const id = await add(db);
  const sale = await repo.completeSale(db, randomUUID, [{ productId: id, quantity: 4 }]);
  assert.equal(await stock(db, id), 1);
  await repo.voidSale(db, randomUUID, sale);
  await repo.voidSale(db, randomUUID, sale);
  assert.equal(await stock(db, id), 5);
  const [s] = await repo.listSales(db);
  assert.equal(s.total, 40);
  assert.ok(s.voided_at);
});

test('una salida no deja stock negativo', async () => {
  const db = await openDb();
  const id = await add(db);
  await assert.rejects(repo.moveStock(db, randomUUID, id, 'OUT', -6), repo.StockError);
  await repo.moveStock(db, randomUUID, id, 'OUT', -5);
  assert.equal(await stock(db, id), 0);
});

test('borrar un producto conserva su nombre en el historial', async () => {
  const db = await openDb();
  const id = await add(db);
  await repo.deleteProduct(db, id);
  assert.equal((await repo.listMovements(db))[0].product_name, 'Yerba');
});

test('respaldo: ida y vuelta, y combinar no duplica', async () => {
  const db = await openDb();
  const id = (await repo.saveProduct(db, randomUUID, input(), [{ path: 'a.jpg', embedding_json: null }])).id;
  await repo.completeSale(db, randomUUID, [{ productId: id, quantity: 1 }]);
  const data = repo.parseBackup(JSON.stringify(await repo.exportData(db)));

  const copy = await openDb();
  await repo.importData(copy, randomUUID, data, 'replace', () => true);
  await repo.importData(copy, randomUUID, data, 'merge', () => true);
  assert.deepEqual(await repo.exportData(copy), await repo.exportData(db));
});

test('importa un respaldo de la app anterior (Flutter)', async () => {
  const db = await openDb();
  const old = {
    products: [{ id: 'p', ...input(), image_path: '/data/user/0/x/cache/f.jpg', created_at: 1, updated_at: 1 }],
    product_images: [],
    stock_movements: [{ id: 'm', product_id: 'p', type: 'IN', quantity: 5, note: null, sale_id: null, created_at: 1 }],
    sales: [{ id: 's', total: 10, created_at: 1 }],
    sale_items: [{ id: 'i', sale_id: 's', product_id: 'p', product_name: 'Yerba', quantity: 1, unit_price: 10 }],
  };
  await repo.importData(db, randomUUID, old, 'replace', () => false);
  assert.equal((await repo.getProduct(db, 'p'))!.image_path, null);
  assert.equal((await repo.listSales(db))[0].items.length, 1);
  assert.equal((await repo.listMovements(db))[0].product_name, 'Yerba');
});
