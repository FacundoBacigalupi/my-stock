import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:my_stock/l10n/app_localizations.dart';
import 'package:image_picker/image_picker.dart';
import 'dart:convert';
import 'dart:io';

import '../../models/product.dart';
import '../../models/product_image.dart';
import '../../models/stock_movement.dart';
import '../../providers/product_provider.dart';
import 'product_form_screen.dart';

class ProductDetailScreen extends ConsumerWidget {
  final Product product;
  const ProductDetailScreen({super.key, required this.product});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final colorScheme = Theme.of(context).colorScheme;
    final productValue = ref.watch(productsProvider);
    final currentProduct = productValue.maybeWhen(
      data: (products) =>
          products.where((p) => p.id == product.id).firstOrNull ?? product,
      orElse: () => product,
    );
    final movements = ref.watch(productMovementsProvider(product.id));
    final productImages = ref.watch(productImagesProvider(product.id));

    return Scaffold(
      appBar: AppBar(
        title: Text(
          currentProduct.name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.edit),
            onPressed: () => Navigator.pushReplacement(
              context,
              MaterialPageRoute(
                builder: (_) => ProductFormScreen(product: currentProduct),
              ),
            ),
          ),
          IconButton(
            icon: Icon(Icons.delete_outline, color: colorScheme.error),
            onPressed: () => _confirmDelete(context, ref, l10n),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (currentProduct.imagePath != null)
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.file(
                File(currentProduct.imagePath!),
                height: 200,
                width: double.infinity,
                fit: BoxFit.cover,
                errorBuilder: (_, _, _) => const SizedBox.shrink(),
              ),
            ),
          const SizedBox(height: 16),
          _InfoCard(product: currentProduct),
          const SizedBox(height: 16),
          Text(
            l10n.productPhotos,
            style: Theme.of(
              context,
            ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          _ProductPhotosSection(product: currentProduct, images: productImages),
          const SizedBox(height: 16),
          Text(
            l10n.adjustStock,
            style: Theme.of(
              context,
            ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          _StockAdjustRow(product: currentProduct),
          const SizedBox(height: 16),
          Text(
            l10n.stockHistory,
            style: Theme.of(
              context,
            ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          movements.when(
            data: (list) {
              if (list.isEmpty) {
                return Center(
                  child: Text(
                    l10n.noMovements,
                    style: TextStyle(color: colorScheme.onSurfaceVariant),
                  ),
                );
              }
              return Column(
                children: list.map((m) => _MovementRow(movement: m)).toList(),
              );
            },
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => Center(child: Text(e.toString())),
          ),
        ],
      ),
    );
  }

  void _confirmDelete(
    BuildContext context,
    WidgetRef ref,
    AppLocalizations l10n,
  ) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(l10n.deleteProduct),
        content: Text(l10n.areYouSure),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(l10n.cancel),
          ),
          FilledButton(
            onPressed: () async {
              await ref.read(productsProvider.notifier).delete(product.id);
              if (context.mounted) {
                Navigator.pop(ctx);
                Navigator.pop(context);
              }
            },
            style: FilledButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.error,
            ),
            child: Text(l10n.delete),
          ),
        ],
      ),
    );
  }
}

class _InfoCard extends StatelessWidget {
  final Product product;
  const _InfoCard({required this.product});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final colorScheme = Theme.of(context).colorScheme;

    Color stockColor = Colors.green;
    String stockLabel = l10n.inStock;
    if (product.isOutOfStock) {
      stockColor = colorScheme.error;
      stockLabel = l10n.outOfStock;
    } else if (product.isLowStock) {
      stockColor = Colors.orange;
      stockLabel = l10n.lowStock;
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            _Row(
              label: l10n.price,
              value: '\$${product.price.toStringAsFixed(2)}',
            ),
            _Row(
              label: l10n.cost,
              value: '\$${product.cost.toStringAsFixed(2)}',
            ),
            _Row(
              label: l10n.currentStock,
              value: '${product.stock}',
              valueColor: stockColor,
              badge: stockLabel,
            ),
            _Row(label: l10n.minimumStock, value: '${product.minStock}'),
            if (product.barcode != null)
              _Row(label: l10n.barcode, value: product.barcode!),
            if (product.sku != null) _Row(label: l10n.sku, value: product.sku!),
          ],
        ),
      ),
    );
  }
}

class _Row extends StatelessWidget {
  final String label;
  final String value;
  final Color? valueColor;
  final String? badge;

  const _Row({
    required this.label,
    required this.value,
    this.valueColor,
    this.badge,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
          Row(
            children: [
              Text(
                value,
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: valueColor,
                ),
              ),
              if (badge != null) ...[
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 6,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: (valueColor ?? Colors.green).withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    badge!,
                    style: TextStyle(
                      color: valueColor,
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}

class _StockAdjustRow extends ConsumerStatefulWidget {
  final Product product;
  const _StockAdjustRow({required this.product});

  @override
  ConsumerState<_StockAdjustRow> createState() => _StockAdjustRowState();
}

class _StockAdjustRowState extends ConsumerState<_StockAdjustRow> {
  final _ctrl = TextEditingController(text: '0');
  bool _saving = false;

  int get _qty => int.tryParse(_ctrl.text) ?? 0;
  bool get _canAdd => !_saving && _qty > 0;
  bool get _canRemove => !_saving && _qty > 0 && _qty <= widget.product.stock;

  @override
  void initState() {
    super.initState();
    _ctrl.addListener(() => setState(() {}));
  }

  @override
  void didUpdateWidget(covariant _StockAdjustRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.product.id != widget.product.id) {
      _resetQuantity();
    }
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _adjust(int sign, MovementType type) async {
    final qty = _qty;
    if (qty <= 0) return;
    setState(() => _saving = true);
    try {
      await ref
          .read(productsProvider.notifier)
          .adjustStock(widget.product.id, sign * qty, type, null);
      if (!mounted) return;
      ref.invalidate(productMovementsProvider(widget.product.id));
      _resetQuantity();
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _resetQuantity() {
    _ctrl.text = '0';
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          children: [
            Expanded(
              child: TextField(
                controller: _ctrl,
                keyboardType: TextInputType.number,
                decoration: InputDecoration(
                  labelText: l10n.quantity,
                  isDense: true,
                ),
              ),
            ),
            const SizedBox(width: 12),
            IconButton.filled(
              icon: const Icon(Icons.remove),
              style: IconButton.styleFrom(
                backgroundColor: _canRemove ? Colors.red : Colors.grey,
                disabledBackgroundColor: Colors.grey.shade700,
              ),
              onPressed: _canRemove
                  ? () => _adjust(-1, MovementType.stockOut)
                  : null,
            ),
            const SizedBox(width: 8),
            IconButton.filled(
              icon: const Icon(Icons.add),
              style: IconButton.styleFrom(
                backgroundColor: _canAdd ? Colors.green : Colors.grey,
                disabledBackgroundColor: Colors.grey.shade700,
              ),
              onPressed: _canAdd
                  ? () => _adjust(1, MovementType.stockIn)
                  : null,
            ),
          ],
        ),
      ),
    );
  }
}

class _ProductPhotosSection extends ConsumerWidget {
  final Product product;
  final AsyncValue<List<ProductImage>> images;

  const _ProductPhotosSection({required this.product, required this.images});

  Future<void> _addPhoto(
    BuildContext context,
    WidgetRef ref,
    ImageSource source,
  ) async {
    final file = await ImagePicker().pickImage(
      source: source,
      maxWidth: 900,
      imageQuality: 82,
    );
    if (file == null) return;
    String? embeddingJson;
    try {
      final embedding = await ref
          .read(productImageEmbedderProvider)
          .embed(file.path);
      if (embedding.isNotEmpty) embeddingJson = jsonEncode(embedding);
    } catch (_) {
      embeddingJson = null;
    }
    await ref
        .read(productImageRepositoryProvider)
        .insert(product.id, file.path, embeddingJson: embeddingJson);
    ref.invalidate(productImagesProvider(product.id));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final colorScheme = Theme.of(context).colorScheme;
    final paths = <String>[if (product.imagePath != null) product.imagePath!];

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            images.when(
              data: (list) {
                final allPaths = [...paths, ...list.map((image) => image.path)];
                if (allPaths.isEmpty) {
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Text(
                      l10n.noData,
                      style: TextStyle(color: colorScheme.onSurfaceVariant),
                    ),
                  );
                }
                return SizedBox(
                  height: 82,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: allPaths.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 8),
                    itemBuilder: (context, index) => ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: Image.file(
                        File(allPaths[index]),
                        width: 82,
                        height: 82,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => Container(
                          width: 82,
                          height: 82,
                          color: colorScheme.surfaceContainerHighest,
                          child: const Icon(Icons.broken_image_outlined),
                        ),
                      ),
                    ),
                  ),
                );
              },
              loading: () => const LinearProgressIndicator(),
              error: (_, _) => const SizedBox.shrink(),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () =>
                        _addPhoto(context, ref, ImageSource.camera),
                    icon: const Icon(Icons.photo_camera),
                    label: Text(l10n.takePhoto),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () =>
                        _addPhoto(context, ref, ImageSource.gallery),
                    icon: const Icon(Icons.photo_library),
                    label: Text(l10n.chooseFromGallery),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _MovementRow extends StatelessWidget {
  final StockMovement movement;
  const _MovementRow({required this.movement});

  @override
  Widget build(BuildContext context) {
    final isIn = movement.signedQuantity >= 0;
    return Card(
      child: ListTile(
        dense: true,
        leading: Icon(
          isIn ? Icons.arrow_downward : Icons.arrow_upward,
          color: isIn ? Colors.green : Colors.red,
          size: 18,
        ),
        title: Text(movement.type.value, style: const TextStyle(fontSize: 13)),
        subtitle: Text(
          '${movement.createdAt.day}/${movement.createdAt.month}/${movement.createdAt.year}',
          style: const TextStyle(fontSize: 11),
        ),
        trailing: Text(
          '${movement.signedQuantity >= 0 ? '+' : ''}${movement.signedQuantity}',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: isIn ? Colors.green : Colors.red,
          ),
        ),
      ),
    );
  }
}
