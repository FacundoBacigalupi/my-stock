import 'package:uuid/uuid.dart';
import '../core/database/database_helper.dart';
import '../models/stock_movement.dart';

class StockMovementRepository {
  final _db = DatabaseHelper.instance;
  final _uuid = const Uuid();

  Future<List<StockMovement>> getAll({int limit = 50}) async {
    final db = await _db.database;
    final maps = await db.rawQuery(
      '''
      SELECT sm.*, p.name as product_name
      FROM stock_movements sm
      LEFT JOIN products p ON sm.product_id = p.id
      ORDER BY sm.created_at DESC
      LIMIT ?
    ''',
      [limit],
    );
    return maps.map(StockMovement.fromMap).toList();
  }

  Future<List<StockMovement>> getBetween(DateTime start, DateTime end) async {
    final db = await _db.database;
    final maps = await db.rawQuery(
      '''
      SELECT sm.*, p.name as product_name
      FROM stock_movements sm
      LEFT JOIN products p ON sm.product_id = p.id
      WHERE sm.created_at BETWEEN ? AND ?
      ORDER BY sm.created_at DESC
    ''',
      [start.millisecondsSinceEpoch, end.millisecondsSinceEpoch],
    );
    return maps.map(StockMovement.fromMap).toList();
  }

  Future<List<StockMovement>> getByProduct(String productId) async {
    final db = await _db.database;
    final maps = await db.rawQuery(
      '''
      SELECT sm.*, p.name as product_name
      FROM stock_movements sm
      LEFT JOIN products p ON sm.product_id = p.id
      WHERE sm.product_id = ?
      ORDER BY sm.created_at DESC
    ''',
      [productId],
    );
    return maps.map(StockMovement.fromMap).toList();
  }

  Future<StockMovement> insert(StockMovement movement) async {
    final db = await _db.database;
    final newMovement = StockMovement(
      id: _uuid.v4(),
      productId: movement.productId,
      productName: movement.productName,
      type: movement.type,
      quantity: movement.quantity,
      note: movement.note,
      saleId: movement.saleId,
      createdAt: DateTime.now(),
    );
    await db.insert('stock_movements', newMovement.toMap());
    return newMovement;
  }

  Future<void> stampProductNameBeforeDelete(
      String productId, String productName) async {
    final db = await _db.database;
    await db.rawUpdate(
      '''
      UPDATE stock_movements
      SET note = CASE
        WHEN note IS NULL OR note = '' THEN ?
        ELSE ? || ' - ' || note
      END
      WHERE product_id = ?
      ''',
      [productName, productName, productId],
    );
  }

  Future<void> insertRaw(StockMovement movement) async {
    final db = await _db.database;
    await db.insert('stock_movements', movement.toMap());
  }

  Future<List<StockMovement>> getRecent(int limit) async {
    final db = await _db.database;
    final maps = await db.rawQuery(
      '''
      SELECT sm.*, p.name as product_name
      FROM stock_movements sm
      LEFT JOIN products p ON sm.product_id = p.id
      ORDER BY sm.created_at DESC
      LIMIT ?
    ''',
      [limit],
    );
    return maps.map(StockMovement.fromMap).toList();
  }
}
