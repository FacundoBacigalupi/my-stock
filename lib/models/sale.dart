import 'sale_item.dart';

class Sale {
  final String id;
  final double total;
  final DateTime createdAt;
  final List<SaleItem> items;

  const Sale({
    required this.id,
    required this.total,
    required this.createdAt,
    this.items = const [],
  });

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'total': total,
      'created_at': createdAt.millisecondsSinceEpoch,
    };
  }

  factory Sale.fromMap(
    Map<String, dynamic> map, {
    List<SaleItem> items = const [],
  }) {
    return Sale(
      id: map['id'] as String,
      total: (map['total'] as num).toDouble(),
      createdAt: DateTime.fromMillisecondsSinceEpoch(map['created_at'] as int),
      items: items,
    );
  }
}
