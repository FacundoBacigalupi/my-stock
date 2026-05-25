import 'package:sqflite/sqflite.dart';
import 'package:path/path.dart';
import 'package:uuid/uuid.dart';

enum ImportMode { replaceAll, mergeNew }

class DatabaseHelper {
  static final DatabaseHelper instance = DatabaseHelper._internal();
  static Database? _database;

  DatabaseHelper._internal();

  Future<Database> get database async {
    _database ??= await _initDatabase();
    return _database!;
  }

  Future<Database> _initDatabase() async {
    final dbPath = await getDatabasesPath();
    final path = join(dbPath, 'my_stock.db');
    return openDatabase(
      path,
      version: 3,
      onCreate: _onCreate,
      onUpgrade: _onUpgrade,
    );
  }

  Future<void> _onCreate(Database db, int version) async {
    await db.execute('''
      CREATE TABLE products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        barcode TEXT,
        sku TEXT,
        price REAL NOT NULL DEFAULT 0,
        cost REAL NOT NULL DEFAULT 0,
        stock INTEGER NOT NULL DEFAULT 0,
        min_stock INTEGER NOT NULL DEFAULT 0,
        image_path TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE stock_movements (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        type TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        note TEXT,
        sale_id TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (product_id) REFERENCES products (id)
      )
    ''');

    await db.execute('''
      CREATE TABLE sales (
        id TEXT PRIMARY KEY,
        total REAL NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE sale_items (
        id TEXT PRIMARY KEY,
        sale_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        FOREIGN KEY (sale_id) REFERENCES sales (id),
        FOREIGN KEY (product_id) REFERENCES products (id)
      )
    ''');

    await _createProductImagesTable(db);
  }

  Future<void> _onUpgrade(Database db, int oldVersion, int newVersion) async {
    if (oldVersion < 2) {
      await _createProductImagesTable(db);
    }
    if (oldVersion < 3) {
      await _ensureProductImageEmbeddingColumn(db);
    }
  }

  Future<void> _createProductImagesTable(Database db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS product_images (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        path TEXT NOT NULL,
        embedding_json TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (product_id) REFERENCES products (id)
      )
    ''');
    await _ensureProductImageEmbeddingColumn(db);
  }

  Future<void> _ensureProductImageEmbeddingColumn(Database db) async {
    final columns = await db.rawQuery('PRAGMA table_info(product_images)');
    final hasEmbedding = columns.any(
      (column) => column['name'] == 'embedding_json',
    );
    if (!hasEmbedding) {
      await db.execute(
        'ALTER TABLE product_images ADD COLUMN embedding_json TEXT',
      );
    }
  }

  Future<Map<String, dynamic>> exportAll() async {
    final db = await database;
    final products = await db.query('products');
    final movements = await db.query('stock_movements');
    final sales = await db.query('sales');
    final saleItems = await db.query('sale_items');
    final productImages = await db.query('product_images');
    return {
      'products': products,
      'product_images': productImages,
      'stock_movements': movements,
      'sales': sales,
      'sale_items': saleItems,
    };
  }

  Future<void> importAll(
    Map<String, dynamic> data, {
    ImportMode mode = ImportMode.replaceAll,
  }) async {
    final db = await database;
    await db.transaction((txn) async {
      if (mode == ImportMode.mergeNew) {
        await _mergeImport(txn, data);
        return;
      }

      await txn.delete('product_images');
      await txn.delete('sale_items');
      await txn.delete('stock_movements');
      await txn.delete('sales');
      await txn.delete('products');

      for (final row in (data['products'] as List)) {
        await txn.insert('products', Map<String, dynamic>.from(row));
      }
      for (final row in (data['product_images'] as List? ?? const [])) {
        await txn.insert('product_images', Map<String, dynamic>.from(row));
      }
      for (final row in (data['sales'] as List)) {
        await txn.insert('sales', Map<String, dynamic>.from(row));
      }
      for (final row in (data['sale_items'] as List)) {
        await txn.insert('sale_items', Map<String, dynamic>.from(row));
      }
      for (final row in (data['stock_movements'] as List)) {
        await txn.insert('stock_movements', Map<String, dynamic>.from(row));
      }
    });
  }

  Future<void> _mergeImport(Transaction txn, Map<String, dynamic> data) async {
    final uuid = const Uuid();
    final productIdMap = <String, String>{};

    final existingProducts = await txn.query('products');
    final productsByBarcode = <String, String>{};
    final productsByName = <String, String>{};
    final productIds = <String>{};

    for (final product in existingProducts) {
      final id = product['id'] as String;
      productIds.add(id);
      final barcode = _normalized(product['barcode']);
      final name = _normalized(product['name']);
      if (barcode != null) productsByBarcode[barcode] = id;
      if (name != null) productsByName[name] = id;
    }

    for (final raw in (data['products'] as List? ?? const [])) {
      final row = Map<String, dynamic>.from(raw as Map);
      final importedId = row['id'] as String;
      final barcode = _normalized(row['barcode']);
      final name = _normalized(row['name']);

      final existingId = barcode != null
          ? productsByBarcode[barcode]
          : productsByName[name];
      if (existingId != null) {
        productIdMap[importedId] = existingId;
        continue;
      }

      var targetId = importedId;
      if (productIds.contains(targetId)) {
        targetId = uuid.v4();
        row['id'] = targetId;
      }

      await txn.insert('products', row);
      productIdMap[importedId] = targetId;
      productIds.add(targetId);
      if (barcode != null) productsByBarcode[barcode] = targetId;
      if (name != null) productsByName[name] = targetId;
    }

    final existingProductImageIds = (await txn.query(
      'product_images',
    )).map((row) => row['id'] as String).toSet();
    for (final raw in (data['product_images'] as List? ?? const [])) {
      final row = Map<String, dynamic>.from(raw as Map);
      final id = row['id'] as String;
      final importedProductId = row['product_id'] as String;
      final productId = productIdMap[importedProductId] ?? importedProductId;
      if (existingProductImageIds.contains(id) ||
          !productIds.contains(productId)) {
        continue;
      }
      row['product_id'] = productId;
      await txn.insert('product_images', row);
      existingProductImageIds.add(id);
    }

    final existingSaleIds = (await txn.query(
      'sales',
    )).map((row) => row['id'] as String).toSet();
    final importedSaleIds = <String>{};
    for (final raw in (data['sales'] as List? ?? const [])) {
      final row = Map<String, dynamic>.from(raw as Map);
      final id = row['id'] as String;
      if (existingSaleIds.contains(id)) continue;
      await txn.insert('sales', row);
      existingSaleIds.add(id);
      importedSaleIds.add(id);
    }

    final existingSaleItemIds = (await txn.query(
      'sale_items',
    )).map((row) => row['id'] as String).toSet();
    for (final raw in (data['sale_items'] as List? ?? const [])) {
      final row = Map<String, dynamic>.from(raw as Map);
      final id = row['id'] as String;
      final saleId = row['sale_id'] as String;
      final importedProductId = row['product_id'] as String;
      final productId = productIdMap[importedProductId] ?? importedProductId;
      if (existingSaleItemIds.contains(id) ||
          !importedSaleIds.contains(saleId) ||
          !productIds.contains(productId)) {
        continue;
      }
      row['product_id'] = productId;
      await txn.insert('sale_items', row);
      existingSaleItemIds.add(id);
    }

    final existingMovementIds = (await txn.query(
      'stock_movements',
    )).map((row) => row['id'] as String).toSet();
    for (final raw in (data['stock_movements'] as List? ?? const [])) {
      final row = Map<String, dynamic>.from(raw as Map);
      final id = row['id'] as String;
      final importedProductId = row['product_id'] as String;
      final productId = productIdMap[importedProductId] ?? importedProductId;
      if (existingMovementIds.contains(id) || !productIds.contains(productId)) {
        continue;
      }
      row['product_id'] = productId;
      await txn.insert('stock_movements', row);
      existingMovementIds.add(id);
    }
  }

  String? _normalized(Object? value) {
    final text = value?.toString().trim().toLowerCase();
    return text == null || text.isEmpty ? null : text;
  }
}
