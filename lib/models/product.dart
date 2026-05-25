class Product {
  final String id;
  final String name;
  final String? barcode;
  final String? sku;
  final double price;
  final double cost;
  final int stock;
  final int minStock;
  final String? imagePath;
  final DateTime createdAt;
  final DateTime updatedAt;

  const Product({
    required this.id,
    required this.name,
    this.barcode,
    this.sku,
    required this.price,
    required this.cost,
    required this.stock,
    required this.minStock,
    this.imagePath,
    required this.createdAt,
    required this.updatedAt,
  });

  bool get isLowStock => stock > 0 && stock <= minStock;
  bool get isOutOfStock => stock <= 0;
  double get stockValue => stock * cost;

  Product copyWith({
    String? id,
    String? name,
    Object? barcode = _sentinel,
    Object? sku = _sentinel,
    double? price,
    double? cost,
    int? stock,
    int? minStock,
    Object? imagePath = _sentinel,
    DateTime? createdAt,
    DateTime? updatedAt,
  }) {
    return Product(
      id: id ?? this.id,
      name: name ?? this.name,
      barcode: barcode == _sentinel ? this.barcode : barcode as String?,
      sku: sku == _sentinel ? this.sku : sku as String?,
      price: price ?? this.price,
      cost: cost ?? this.cost,
      stock: stock ?? this.stock,
      minStock: minStock ?? this.minStock,
      imagePath: imagePath == _sentinel ? this.imagePath : imagePath as String?,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'name': name,
      'barcode': barcode,
      'sku': sku,
      'price': price,
      'cost': cost,
      'stock': stock,
      'min_stock': minStock,
      'image_path': imagePath,
      'created_at': createdAt.millisecondsSinceEpoch,
      'updated_at': updatedAt.millisecondsSinceEpoch,
    };
  }

  factory Product.fromMap(Map<String, dynamic> map) {
    return Product(
      id: map['id'] as String,
      name: map['name'] as String,
      barcode: map['barcode'] as String?,
      sku: map['sku'] as String?,
      price: (map['price'] as num).toDouble(),
      cost: (map['cost'] as num).toDouble(),
      stock: map['stock'] as int,
      minStock: map['min_stock'] as int,
      imagePath: map['image_path'] as String?,
      createdAt: DateTime.fromMillisecondsSinceEpoch(map['created_at'] as int),
      updatedAt: DateTime.fromMillisecondsSinceEpoch(map['updated_at'] as int),
    );
  }
}

const _sentinel = Object();
