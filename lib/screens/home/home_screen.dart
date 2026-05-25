import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:my_stock/l10n/app_localizations.dart';

import '../../core/image/product_image_matcher.dart';
import '../../providers/product_provider.dart';
import '../../models/stock_movement.dart';
import '../scanner/scanner_screen.dart';
import '../products/product_detail_screen.dart';
import '../products/product_form_screen.dart';
import '../sales/new_sale_screen.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final stats = ref.watch(dashboardStatsProvider);
    final recentMovements = ref.watch(recentMovementsProvider);
    final colorScheme = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          l10n.appTitle,
          style: const TextStyle(fontWeight: FontWeight.bold),
        ),
        backgroundColor: colorScheme.primaryContainer,
        foregroundColor: colorScheme.onPrimaryContainer,
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(dashboardStatsProvider);
          ref.invalidate(recentMovementsProvider);
        },
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            stats.when(
              data: (data) => _StatsGrid(stats: data),
              loading: () => const SizedBox(
                height: 140,
                child: Center(child: CircularProgressIndicator()),
              ),
              error: (_, _) => const SizedBox.shrink(),
            ),
            const SizedBox(height: 20),
            Text(
              l10n.quickActions,
              style: Theme.of(
                context,
              ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 12),
            LayoutBuilder(
              builder: (context, constraints) {
                final columns = constraints.maxWidth >= 680 ? 4 : 2;
                return GridView.count(
                  crossAxisCount: columns,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  crossAxisSpacing: 12,
                  mainAxisSpacing: 12,
                  childAspectRatio: columns == 4 ? 1.55 : 1.9,
                  children: [
                    _QuickActionCard(
                      icon: Icons.qr_code_scanner,
                      label: l10n.barcodeScanner,
                      color: colorScheme.primaryContainer,
                      onTap: () => Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => const ScannerScreen(),
                        ),
                      ),
                    ),
                    _QuickActionCard(
                      icon: Icons.photo_camera,
                      label: l10n.searchProduct,
                      color: colorScheme.secondaryContainer,
                      onTap: () => _findProductWithCamera(context, ref),
                    ),
                    _QuickActionCard(
                      icon: Icons.add_box,
                      label: l10n.addProduct,
                      color: colorScheme.tertiaryContainer,
                      onTap: () => Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => const ProductFormScreen(),
                        ),
                      ),
                    ),
                    _QuickActionCard(
                      icon: Icons.point_of_sale,
                      label: l10n.newSale,
                      color: colorScheme.surfaceContainerHighest,
                      onTap: () => Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => const NewSaleScreen(),
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
            const SizedBox(height: 20),
            Text(
              l10n.recentMovements,
              style: Theme.of(
                context,
              ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            recentMovements.when(
              data: (movements) => movements.isEmpty
                  ? Center(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Text(
                          l10n.noMovements,
                          style: TextStyle(color: colorScheme.onSurfaceVariant),
                        ),
                      ),
                    )
                  : Column(
                      children: movements
                          .map((m) => _MovementTile(movement: m))
                          .toList(),
                    ),
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (_, _) => const SizedBox.shrink(),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _findProductWithCamera(
    BuildContext context,
    WidgetRef ref,
  ) async {
    final photo = await ImagePicker().pickImage(
      source: ImageSource.camera,
      maxWidth: 900,
      imageQuality: 82,
    );
    if (photo == null) return;

    ProductImageMatch? match;
    try {
      final products = await ref.read(productsProvider.future);
      final matcher = ProductImageMatcher(
        imageRepository: ref.read(productImageRepositoryProvider),
        embedder: ref.read(productImageEmbedderProvider),
      );
      match = await matcher.findBest(imagePath: photo.path, products: products);
    } finally {
      await _deleteTemporaryPhoto(photo.path);
    }

    if (!context.mounted) return;
    if (match == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(AppLocalizations.of(context).productSearchNoMatch),
        ),
      );
      return;
    }
    final found = match;

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ProductDetailScreen(product: found.product),
      ),
    );
  }

  Future<void> _deleteTemporaryPhoto(String path) async {
    try {
      final file = File(path);
      if (await file.exists()) {
        await file.delete();
      }
    } catch (_) {
      // Best-effort cleanup for the temporary search photo.
    }
  }
}

class _StatsGrid extends ConsumerWidget {
  final DashboardStats stats;
  const _StatsGrid({required this.stats});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final colorScheme = Theme.of(context).colorScheme;
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisSpacing: 12,
      mainAxisSpacing: 12,
      childAspectRatio: 1.6,
      children: [
        _StatCard(
          label: l10n.totalProducts,
          value: '${stats.totalProducts}',
          icon: Icons.inventory_2,
          color: colorScheme.primaryContainer,
        ),
        _StatCard(
          label: l10n.lowStockAlert,
          value: '${stats.lowStockCount}',
          icon: Icons.warning_amber,
          color: stats.lowStockCount > 0
              ? colorScheme.errorContainer
              : colorScheme.surfaceContainerHighest,
          onTap: stats.lowStockCount > 0
              ? () {
                  ref.read(lowStockFilterProvider.notifier).state = true;
                  ref.read(currentTabProvider.notifier).state = 1;
                }
              : null,
        ),
        _StatCard(
          label: l10n.todaySales,
          value: stats.todaySalesTotal.toStringAsFixed(2),
          icon: Icons.attach_money,
          color: colorScheme.secondaryContainer,
        ),
        _StatCard(
          label: l10n.stockValue,
          value: stats.stockValue.toStringAsFixed(2),
          icon: Icons.account_balance_wallet,
          color: colorScheme.tertiaryContainer,
        ),
      ],
    );
  }
}

class _StatCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color color;
  final VoidCallback? onTap;

  const _StatCard({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      color: color,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Icon(icon, size: 20),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    value,
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  Text(
                    label,
                    style: Theme.of(context).textTheme.bodySmall,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _QuickActionCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;

  const _QuickActionCard({
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      color: color,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 24),
              const SizedBox(height: 6),
              Text(
                label,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.labelSmall,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _MovementTile extends StatelessWidget {
  final StockMovement movement;
  const _MovementTile({required this.movement});

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final isIn = movement.type.isPositive;
    return Card(
      child: ListTile(
        leading: CircleAvatar(
          backgroundColor: isIn
              ? Colors.green.withValues(alpha: 0.15)
              : Colors.red.withValues(alpha: 0.15),
          child: Icon(
            isIn ? Icons.arrow_downward : Icons.arrow_upward,
            color: isIn ? Colors.green : Colors.red,
            size: 18,
          ),
        ),
        title: Text(
          movement.productName ?? '',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        subtitle: Text(
          '${movement.createdAt.day}/${movement.createdAt.month}/${movement.createdAt.year}',
          style: TextStyle(color: colorScheme.onSurfaceVariant, fontSize: 12),
        ),
        trailing: Text(
          '${isIn ? '+' : '-'}${movement.quantity}',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: isIn ? Colors.green : Colors.red,
            fontSize: 16,
          ),
        ),
      ),
    );
  }
}
