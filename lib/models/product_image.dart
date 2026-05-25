class ProductImage {
  final String id;
  final String productId;
  final String path;
  final String? embeddingJson;
  final DateTime createdAt;

  const ProductImage({
    required this.id,
    required this.productId,
    required this.path,
    this.embeddingJson,
    required this.createdAt,
  });

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'product_id': productId,
      'path': path,
      'embedding_json': embeddingJson,
      'created_at': createdAt.millisecondsSinceEpoch,
    };
  }

  factory ProductImage.fromMap(Map<String, dynamic> map) {
    return ProductImage(
      id: map['id'] as String,
      productId: map['product_id'] as String,
      path: map['path'] as String,
      embeddingJson: map['embedding_json'] as String?,
      createdAt: DateTime.fromMillisecondsSinceEpoch(map['created_at'] as int),
    );
  }
}
