import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/sale.dart';
import '../models/sale_item.dart';
import '../models/product.dart';
import '../models/stock_movement.dart';
import 'product_provider.dart';

final salesProvider = FutureProvider<List<Sale>>((ref) async {
  final repo = ref.read(saleRepositoryProvider);
  return repo.getAll();
});

class CartItem {
  final Product product;
  final int quantity;

  const CartItem({required this.product, required this.quantity});

  double get subtotal => product.price * quantity;

  CartItem copyWith({Product? product, int? quantity}) {
    return CartItem(
      product: product ?? this.product,
      quantity: quantity ?? this.quantity,
    );
  }
}

class CartNotifier extends Notifier<List<CartItem>> {
  @override
  List<CartItem> build() => [];

  void addProduct(Product product) {
    final index = state.indexWhere((i) => i.product.id == product.id);
    if (index >= 0) {
      final updated = [...state];
      updated[index] = updated[index].copyWith(
        quantity: updated[index].quantity + 1,
      );
      state = updated;
    } else {
      state = [...state, CartItem(product: product, quantity: 1)];
    }
  }

  void removeProduct(String productId) {
    state = state.where((i) => i.product.id != productId).toList();
  }

  void updateQuantity(String productId, int quantity) {
    if (quantity <= 0) {
      removeProduct(productId);
      return;
    }
    state = state
        .map(
          (i) => i.product.id == productId ? i.copyWith(quantity: quantity) : i,
        )
        .toList();
  }

  void clear() => state = [];

  double get total => state.fold(0.0, (sum, i) => sum + i.subtotal);

  Future<Sale> completeSale() async {
    final saleRepo = ref.read(saleRepositoryProvider);
    final productRepo = ref.read(productRepositoryProvider);
    final movRepo = ref.read(movementRepositoryProvider);

    final items = state
        .map(
          (i) => SaleItem(
            id: '',
            saleId: '',
            productId: i.product.id,
            productName: i.product.name,
            quantity: i.quantity,
            unitPrice: i.product.price,
          ),
        )
        .toList();

    final sale = await saleRepo.insertWithItems(items);

    for (final item in state) {
      final newStock = (item.product.stock - item.quantity).clamp(0, 999999);
      await productRepo.updateStock(item.product.id, newStock);
      await movRepo.insert(
        StockMovement(
          id: '',
          productId: item.product.id,
          productName: item.product.name,
          type: MovementType.sale,
          quantity: item.quantity,
          note: null,
          saleId: sale.id,
          createdAt: DateTime.now(),
        ),
      );
    }

    clear();
    ref.invalidate(productsProvider);
    ref.invalidate(salesProvider);
    ref.invalidate(movementsProvider);
    ref.invalidate(dashboardStatsProvider);

    return sale;
  }
}

final cartProvider = NotifierProvider<CartNotifier, List<CartItem>>(
  CartNotifier.new,
);
