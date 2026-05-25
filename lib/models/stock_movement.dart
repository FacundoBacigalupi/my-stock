enum MovementType { stockIn, stockOut, sale, adjustment }

extension MovementTypeX on MovementType {
  String get value {
    switch (this) {
      case MovementType.stockIn:
        return 'IN';
      case MovementType.stockOut:
        return 'OUT';
      case MovementType.sale:
        return 'SALE';
      case MovementType.adjustment:
        return 'ADJUSTMENT';
    }
  }

  static MovementType fromString(String value) {
    switch (value) {
      case 'IN':
        return MovementType.stockIn;
      case 'OUT':
        return MovementType.stockOut;
      case 'SALE':
        return MovementType.sale;
      default:
        return MovementType.adjustment;
    }
  }

  bool get isPositive => this == MovementType.stockIn;
}

class StockMovement {
  final String id;
  final String productId;
  final String? productName;
  final MovementType type;
  final int quantity;
  final String? note;
  final String? saleId;
  final DateTime createdAt;

  const StockMovement({
    required this.id,
    required this.productId,
    this.productName,
    required this.type,
    required this.quantity,
    this.note,
    this.saleId,
    required this.createdAt,
  });

  // Adjustments store a signed quantity; other types are always positive.
  int get signedQuantity {
    if (type == MovementType.adjustment) return quantity;
    return type.isPositive ? quantity : -quantity;
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'product_id': productId,
      'type': type.value,
      'quantity': quantity,
      'note': note,
      'sale_id': saleId,
      'created_at': createdAt.millisecondsSinceEpoch,
    };
  }

  factory StockMovement.fromMap(Map<String, dynamic> map) {
    return StockMovement(
      id: map['id'] as String,
      productId: map['product_id'] as String,
      productName: map['product_name'] as String?,
      type: MovementTypeX.fromString(map['type'] as String),
      quantity: map['quantity'] as int,
      note: map['note'] as String?,
      saleId: map['sale_id'] as String?,
      createdAt: DateTime.fromMillisecondsSinceEpoch(map['created_at'] as int),
    );
  }
}
