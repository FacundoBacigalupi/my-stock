import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../core/image/product_image_embedder.dart';
import '../models/product.dart';
import '../models/stock_movement.dart';
import '../repositories/product_repository.dart';
import '../repositories/product_image_repository.dart';
import '../repositories/stock_movement_repository.dart';
import '../repositories/sale_repository.dart';

final productRepositoryProvider = Provider((_) => ProductRepository());
final productImageRepositoryProvider = Provider(
  (_) => ProductImageRepository(),
);
final productImageEmbedderProvider = Provider((_) => ProductImageEmbedder());
final movementRepositoryProvider = Provider((_) => StockMovementRepository());
final saleRepositoryProvider = Provider((_) => SaleRepository());

class ProductsNotifier extends AsyncNotifier<List<Product>> {
  ProductRepository get _repo => ref.read(productRepositoryProvider);

  @override
  Future<List<Product>> build() => _repo.getAll();

  Future<void> refresh() async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(() => _repo.getAll());
  }

  Future<Product> add(Product product) async {
    final created = await _repo.insert(product);
    await refresh();
    return created;
  }

  Future<void> updateProduct(Product product) async {
    await _repo.update(product);
    await refresh();
  }

  Future<void> delete(String id) async {
    final product = await _repo.getById(id);
    if (product != null) {
      final movRepo = ref.read(movementRepositoryProvider);
      await movRepo.stampProductNameBeforeDelete(id, product.name);
    }
    await _repo.delete(id);
    await refresh();
  }

  Future<void> adjustStock(
    String productId,
    int delta,
    MovementType type,
    String? note,
  ) async {
    final product = await _repo.getById(productId);
    if (product == null) return;

    final newStock = (product.stock + delta).clamp(0, 999999);
    await _repo.updateStock(productId, newStock);

    final movRepo = ref.read(movementRepositoryProvider);
    await movRepo.insert(
      StockMovement(
        id: '',
        productId: productId,
        productName: product.name,
        type: type,
        quantity: type == MovementType.adjustment ? delta : delta.abs(),
        note: note,
        createdAt: DateTime.now(),
      ),
    );

    await refresh();
    ref.invalidate(movementsProvider);
    ref.invalidate(productMovementsProvider(productId));
    ref.invalidate(recentMovementsProvider);
    ref.invalidate(dashboardStatsProvider);
  }
}

final productsProvider = AsyncNotifierProvider<ProductsNotifier, List<Product>>(
  ProductsNotifier.new,
);

final productSearchProvider = StateProvider<String>((_) => '');
final lowStockFilterProvider = StateProvider<bool>((_) => false);
final currentTabProvider = StateProvider<int>((_) => 0);

final filteredProductsProvider = Provider<AsyncValue<List<Product>>>((ref) {
  final query = ref.watch(productSearchProvider);
  final lowStockOnly = ref.watch(lowStockFilterProvider);
  final products = ref.watch(productsProvider);
  return products.whenData((list) {
    var result = list;
    if (lowStockOnly) {
      result = result.where((p) => p.isLowStock || p.isOutOfStock).toList();
    }
    if (query.isNotEmpty) {
      result = result
          .where(
            (p) =>
                p.name.toLowerCase().contains(query.toLowerCase()) ||
                (p.barcode?.contains(query) ?? false) ||
                (p.sku?.toLowerCase().contains(query.toLowerCase()) ?? false),
          )
          .toList();
    }
    return result;
  });
});

class DashboardStats {
  final int totalProducts;
  final int lowStockCount;
  final double stockValue;
  final double todaySalesTotal;

  const DashboardStats({
    required this.totalProducts,
    required this.lowStockCount,
    required this.stockValue,
    required this.todaySalesTotal,
  });
}

final dashboardStatsProvider = FutureProvider<DashboardStats>((ref) async {
  ref.watch(productsProvider);
  final productRepo = ref.read(productRepositoryProvider);
  final saleRepo = ref.read(saleRepositoryProvider);
  final count = await productRepo.count();
  final lowStock = await productRepo.getLowStock();
  final stockValue = await productRepo.totalStockValue();
  final todaySales = await saleRepo.todayTotal();
  return DashboardStats(
    totalProducts: count,
    lowStockCount: lowStock.length,
    stockValue: stockValue,
    todaySalesTotal: todaySales,
  );
});

final movementsProvider = FutureProvider<List<StockMovement>>((ref) async {
  final repo = ref.read(movementRepositoryProvider);
  return repo.getAll(limit: 100);
});

final productMovementsProvider =
    FutureProvider.family<List<StockMovement>, String>((ref, productId) async {
      final repo = ref.read(movementRepositoryProvider);
      return repo.getByProduct(productId);
    });

final productImagesProvider = FutureProvider.family((
  ref,
  String productId,
) async {
  final repo = ref.read(productImageRepositoryProvider);
  return repo.getByProduct(productId);
});

final recentMovementsProvider = FutureProvider<List<StockMovement>>((
  ref,
) async {
  final repo = ref.read(movementRepositoryProvider);
  return repo.getRecent(5);
});
