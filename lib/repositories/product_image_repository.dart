import 'package:uuid/uuid.dart';

import '../core/database/database_helper.dart';
import '../models/product_image.dart';

class ProductImageRepository {
  final _db = DatabaseHelper.instance;
  final _uuid = const Uuid();

  Future<List<ProductImage>> getByProduct(String productId) async {
    final db = await _db.database;
    final maps = await db.query(
      'product_images',
      where: 'product_id = ?',
      whereArgs: [productId],
      orderBy: 'created_at ASC',
    );
    return maps.map(ProductImage.fromMap).toList();
  }

  Future<ProductImage> insert(
    String productId,
    String path, {
    String? embeddingJson,
  }) async {
    final db = await _db.database;
    final image = ProductImage(
      id: _uuid.v4(),
      productId: productId,
      path: path,
      embeddingJson: embeddingJson,
      createdAt: DateTime.now(),
    );
    await db.insert('product_images', image.toMap());
    return image;
  }

  Future<void> updateEmbedding(String id, String embeddingJson) async {
    final db = await _db.database;
    await db.update(
      'product_images',
      {'embedding_json': embeddingJson},
      where: 'id = ?',
      whereArgs: [id],
    );
  }

  Future<void> delete(String id) async {
    final db = await _db.database;
    await db.delete('product_images', where: 'id = ?', whereArgs: [id]);
  }
}
