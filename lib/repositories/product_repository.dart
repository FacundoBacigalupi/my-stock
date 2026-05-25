import 'package:uuid/uuid.dart';
import '../core/database/database_helper.dart';
import '../models/product.dart';

class ProductRepository {
  final _db = DatabaseHelper.instance;
  final _uuid = const Uuid();

  Future<List<Product>> getAll() async {
    final db = await _db.database;
    final maps = await db.query('products', orderBy: 'name ASC');
    return maps.map(Product.fromMap).toList();
  }

  Future<Product?> getById(String id) async {
    final db = await _db.database;
    final maps = await db.query('products', where: 'id = ?', whereArgs: [id]);
    if (maps.isEmpty) return null;
    return Product.fromMap(maps.first);
  }

  Future<Product?> getByBarcode(String barcode) async {
    final db = await _db.database;
    final maps = await db.query(
      'products',
      where: 'barcode = ?',
      whereArgs: [barcode],
    );
    if (maps.isEmpty) return null;
    return Product.fromMap(maps.first);
  }

  Future<List<Product>> search(String query) async {
    final db = await _db.database;
    final q = '%$query%';
    final maps = await db.query(
      'products',
      where: 'name LIKE ? OR barcode LIKE ? OR sku LIKE ?',
      whereArgs: [q, q, q],
      orderBy: 'name ASC',
    );
    return maps.map(Product.fromMap).toList();
  }

  Future<List<Product>> getLowStock() async {
    final db = await _db.database;
    final maps = await db.query(
      'products',
      where: 'stock <= min_stock AND min_stock > 0',
      orderBy: 'stock ASC',
    );
    return maps.map(Product.fromMap).toList();
  }

  Future<Product> insert(Product product) async {
    final db = await _db.database;
    final now = DateTime.now();
    final newProduct = product.copyWith(
      id: _uuid.v4(),
      createdAt: now,
      updatedAt: now,
    );
    await db.insert('products', newProduct.toMap());
    return newProduct;
  }

  Future<Product> insertWithId(Product product) async {
    final db = await _db.database;
    await db.insert('products', product.toMap());
    return product;
  }

  Future<void> update(Product product) async {
    final db = await _db.database;
    await db.update(
      'products',
      product.copyWith(updatedAt: DateTime.now()).toMap(),
      where: 'id = ?',
      whereArgs: [product.id],
    );
  }

  Future<void> updateStock(String id, int newStock) async {
    final db = await _db.database;
    await db.update(
      'products',
      {'stock': newStock, 'updated_at': DateTime.now().millisecondsSinceEpoch},
      where: 'id = ?',
      whereArgs: [id],
    );
  }

  Future<void> delete(String id) async {
    final db = await _db.database;
    await db.delete('products', where: 'id = ?', whereArgs: [id]);
  }

  Future<int> count() async {
    final db = await _db.database;
    final result = await db.rawQuery('SELECT COUNT(*) as count FROM products');
    return result.first['count'] as int;
  }

  Future<double> totalStockValue() async {
    final db = await _db.database;
    final result = await db.rawQuery(
      'SELECT SUM(stock * cost) as total FROM products',
    );
    return (result.first['total'] as num?)?.toDouble() ?? 0;
  }
}
