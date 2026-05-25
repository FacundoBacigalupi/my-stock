import 'package:uuid/uuid.dart';
import '../core/database/database_helper.dart';
import '../models/sale.dart';
import '../models/sale_item.dart';

class SaleRepository {
  final _db = DatabaseHelper.instance;
  final _uuid = const Uuid();

  Future<List<Sale>> getAll() async {
    final db = await _db.database;
    final saleMaps = await db.query('sales', orderBy: 'created_at DESC');
    return _withItems(saleMaps);
  }

  Future<List<Sale>> getBetween(DateTime start, DateTime end) async {
    final db = await _db.database;
    final saleMaps = await db.query(
      'sales',
      where: 'created_at BETWEEN ? AND ?',
      whereArgs: [start.millisecondsSinceEpoch, end.millisecondsSinceEpoch],
      orderBy: 'created_at DESC',
    );
    return _withItems(saleMaps);
  }

  Future<List<Sale>> getToday() async {
    final db = await _db.database;
    final now = DateTime.now();
    final startOfDay = DateTime(
      now.year,
      now.month,
      now.day,
    ).millisecondsSinceEpoch;
    final endOfDay = DateTime(
      now.year,
      now.month,
      now.day,
      23,
      59,
      59,
    ).millisecondsSinceEpoch;
    final saleMaps = await db.query(
      'sales',
      where: 'created_at BETWEEN ? AND ?',
      whereArgs: [startOfDay, endOfDay],
      orderBy: 'created_at DESC',
    );
    return saleMaps.map((m) => Sale.fromMap(m)).toList();
  }

  Future<double> todayTotal() async {
    final sales = await getToday();
    return sales.fold<double>(0.0, (sum, s) => sum + s.total);
  }

  Future<Sale> insertWithItems(List<SaleItem> items) async {
    final db = await _db.database;
    final saleId = _uuid.v4();
    final total = items.fold(0.0, (sum, i) => sum + i.subtotal);
    final now = DateTime.now();

    final sale = Sale(id: saleId, total: total, createdAt: now, items: items);

    await db.transaction((txn) async {
      await txn.insert('sales', sale.toMap());
      for (final item in items) {
        final saleItem = SaleItem(
          id: _uuid.v4(),
          saleId: saleId,
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        );
        await txn.insert('sale_items', saleItem.toMap());
      }
    });

    return sale;
  }

  Future<void> delete(String id) async {
    final db = await _db.database;
    await db.transaction((txn) async {
      await txn.delete('sale_items', where: 'sale_id = ?', whereArgs: [id]);
      await txn.delete('sales', where: 'id = ?', whereArgs: [id]);
    });
  }

  Future<List<Sale>> _withItems(List<Map<String, Object?>> saleMaps) async {
    final db = await _db.database;
    final sales = <Sale>[];
    for (final saleMap in saleMaps) {
      final itemMaps = await db.query(
        'sale_items',
        where: 'sale_id = ?',
        whereArgs: [saleMap['id']],
      );
      final items = itemMaps.map(SaleItem.fromMap).toList();
      sales.add(Sale.fromMap(saleMap, items: items));
    }
    return sales;
  }
}
