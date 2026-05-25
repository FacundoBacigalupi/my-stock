import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:my_stock/l10n/app_localizations.dart';

import '../../models/product.dart';
import '../../providers/product_provider.dart';
import '../scanner/scanner_screen.dart';
import 'product_detail_screen.dart';

class ProductFormScreen extends ConsumerStatefulWidget {
  final Product? product;
  final String? initialBarcode;

  const ProductFormScreen({super.key, this.product, this.initialBarcode});

  @override
  ConsumerState<ProductFormScreen> createState() => _ProductFormScreenState();
}

class _ProductFormScreenState extends ConsumerState<ProductFormScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _name;
  late final TextEditingController _barcode;
  late final TextEditingController _sku;
  late final TextEditingController _price;
  late final TextEditingController _cost;
  late final TextEditingController _stock;
  late final TextEditingController _minStock;

  // All photos: index 0 = primary (imagePath), rest = additional (product_images)
  final List<String> _photos = [];
  // Tracks paths that came from the DB product_images table (edit mode)
  final Set<String> _existingAdditionalPaths = {};
  final Map<String, String> _existingPathToId = {}; // path → DB id
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final p = widget.product;
    _name = TextEditingController(text: p?.name ?? '');
    _barcode = TextEditingController(
        text: p?.barcode ?? widget.initialBarcode ?? '');
    _sku = TextEditingController(text: p?.sku ?? '');
    _price = TextEditingController(text: p != null ? p.price.toString() : '');
    _cost = TextEditingController(text: p != null ? p.cost.toString() : '');
    _stock =
        TextEditingController(text: p != null ? p.stock.toString() : '0');
    _minStock =
        TextEditingController(text: p != null ? p.minStock.toString() : '0');

    if (p?.imagePath != null) _photos.add(p!.imagePath!);

    if (p != null) {
      WidgetsBinding.instance
          .addPostFrameCallback((_) => _loadExtraPhotos());
    }
  }

  Future<void> _loadExtraPhotos() async {
    final product = widget.product;
    if (product == null) return;
    try {
      final images =
          await ref.read(productImagesProvider(product.id).future);
      if (!mounted) return;
      setState(() {
        for (final img in images) {
          _existingAdditionalPaths.add(img.path);
          _existingPathToId[img.path] = img.id;
          if (!_photos.contains(img.path)) _photos.add(img.path);
        }
      });
    } catch (_) {}
  }

  @override
  void dispose() {
    _name.dispose();
    _barcode.dispose();
    _sku.dispose();
    _price.dispose();
    _cost.dispose();
    _stock.dispose();
    _minStock.dispose();
    super.dispose();
  }

  Future<void> _pickPhoto() async {
    final l10n = AppLocalizations.of(context);
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_camera),
              title: Text(l10n.takePhoto),
              onTap: () => Navigator.pop(ctx, ImageSource.camera),
            ),
            ListTile(
              leading: const Icon(Icons.photo_library),
              title: Text(l10n.chooseFromGallery),
              onTap: () => Navigator.pop(ctx, ImageSource.gallery),
            ),
          ],
        ),
      ),
    );
    if (source == null || !mounted) return;
    final file = await ImagePicker()
        .pickImage(source: source, maxWidth: 900, imageQuality: 82);
    if (file != null && mounted) setState(() => _photos.add(file.path));
  }

  Future<void> _scanBarcode() async {
    final result = await Navigator.push<String>(
        context,
        MaterialPageRoute(
            builder: (_) => const ScannerScreen(returnBarcode: true)));
    if (result == null || !mounted) return;

    final repo = ref.read(productRepositoryProvider);
    final existing = await repo.getByBarcode(result);
    if (!mounted) return;

    if (existing != null && existing.id != widget.product?.id) {
      Navigator.pushReplacement(
        context,
        MaterialPageRoute(
            builder: (_) => ProductDetailScreen(product: existing)),
      );
      return;
    }

    _barcode.text = result;
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _saving = true);
    try {
      final primaryPath = _photos.isEmpty ? null : _photos[0];
      final product = Product(
        id: widget.product?.id ?? '',
        name: _name.text.trim(),
        barcode: _barcode.text.trim().isEmpty ? null : _barcode.text.trim(),
        sku: _sku.text.trim().isEmpty ? null : _sku.text.trim(),
        price: double.tryParse(_price.text.replaceAll(',', '.')) ?? 0,
        cost: double.tryParse(_cost.text.replaceAll(',', '.')) ?? 0,
        stock: int.tryParse(_stock.text) ?? 0,
        minStock: int.tryParse(_minStock.text) ?? 0,
        imagePath: primaryPath,
        createdAt: widget.product?.createdAt ?? DateTime.now(),
        updatedAt: DateTime.now(),
      );

      final Product saved;
      if (widget.product == null) {
        saved = await ref.read(productsProvider.notifier).add(product);
      } else {
        await ref.read(productsProvider.notifier).updateProduct(product);
        saved = product;
      }

      await _syncAdditionalPhotos(saved.id);

      if (mounted) Navigator.pop(context);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _syncAdditionalPhotos(String productId) async {
    final imageRepo = ref.read(productImageRepositoryProvider);
    final embedder = ref.read(productImageEmbedderProvider);
    final additionalPaths = _photos.skip(1).toList();

    // Delete any existing additional images that the user removed
    for (final path in _existingAdditionalPaths) {
      if (!additionalPaths.contains(path)) {
        final id = _existingPathToId[path];
        if (id != null) await imageRepo.delete(id);
      }
    }

    // Insert newly added additional images with their hashes
    for (final path in additionalPaths) {
      if (_existingAdditionalPaths.contains(path)) continue;
      String? embeddingJson;
      try {
        final embedding = await embedder.embed(path);
        if (embedding.isNotEmpty) embeddingJson = jsonEncode(embedding);
      } catch (_) {}
      await imageRepo.insert(productId, path, embeddingJson: embeddingJson);
    }

    ref.invalidate(productImagesProvider(productId));
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final isEdit = widget.product != null;
    final colorScheme = Theme.of(context).colorScheme;

    return Scaffold(
      appBar:
          AppBar(title: Text(isEdit ? l10n.editProduct : l10n.addProduct)),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // ── Photos row ──────────────────────────────────────────────
            SizedBox(
              height: 100,
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    ...List.generate(_photos.length, (i) {
                      return Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: Stack(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(12),
                              child: Image.file(
                                File(_photos[i]),
                                width: 90,
                                height: 90,
                                fit: BoxFit.cover,
                                errorBuilder: (_, _, _) => Container(
                                  width: 90,
                                  height: 90,
                                  color: colorScheme.surfaceContainerHighest,
                                  child: const Icon(
                                      Icons.broken_image_outlined),
                                ),
                              ),
                            ),
                            // Primary badge on first photo
                            if (i == 0)
                              Positioned(
                                bottom: 0,
                                left: 0,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 5, vertical: 2),
                                  decoration: const BoxDecoration(
                                    color: Colors.black54,
                                    borderRadius: BorderRadius.only(
                                      bottomLeft: Radius.circular(12),
                                      topRight: Radius.circular(8),
                                    ),
                                  ),
                                  child: const Text('★',
                                      style: TextStyle(
                                          color: Colors.white, fontSize: 10)),
                                ),
                              ),
                            // Remove button
                            Positioned(
                              top: 2,
                              right: 2,
                              child: GestureDetector(
                                onTap: () =>
                                    setState(() => _photos.removeAt(i)),
                                child: Container(
                                  padding: const EdgeInsets.all(2),
                                  decoration: const BoxDecoration(
                                    color: Colors.black54,
                                    shape: BoxShape.circle,
                                  ),
                                  child: const Icon(Icons.close,
                                      size: 14, color: Colors.white),
                                ),
                              ),
                            ),
                          ],
                        ),
                      );
                    }),
                    // Add photo tile (max 5 photos)
                    if (_photos.length < 5)
                      GestureDetector(
                        onTap: _pickPhoto,
                        child: Container(
                          width: 90,
                          height: 90,
                          decoration: BoxDecoration(
                            color: colorScheme.surfaceContainerHighest,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                                color:
                                    colorScheme.outline.withValues(alpha: 0.4)),
                          ),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              const Icon(Icons.add_a_photo, size: 26),
                              const SizedBox(height: 4),
                              Text(l10n.addImage,
                                  style: const TextStyle(fontSize: 10)),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _name,
              decoration: InputDecoration(labelText: l10n.productName),
              textCapitalization: TextCapitalization.sentences,
              validator: (v) =>
                  (v == null || v.trim().isEmpty) ? '' : null,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _barcode,
              decoration: InputDecoration(
                labelText: '${l10n.barcode} ${l10n.optional}',
                suffixIcon: IconButton(
                    icon: const Icon(Icons.qr_code_scanner),
                    onPressed: _scanBarcode),
              ),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _sku,
              decoration: InputDecoration(
                  labelText: '${l10n.sku} ${l10n.optional}'),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _price,
                    decoration: InputDecoration(
                        labelText: l10n.price, prefixText: '\$'),
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    validator: (v) {
                      if (v == null || v.isEmpty) return '';
                      if (double.tryParse(v.replaceAll(',', '.')) == null) {
                        return '';
                      }
                      return null;
                    },
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _cost,
                    decoration: InputDecoration(
                        labelText: '${l10n.cost} ${l10n.optional}',
                        prefixText: '\$'),
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _stock,
                    decoration:
                        InputDecoration(labelText: l10n.currentStock),
                    keyboardType: TextInputType.number,
                    validator: (v) =>
                        (int.tryParse(v ?? '') == null) ? '' : null,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _minStock,
                    decoration:
                        InputDecoration(labelText: l10n.minimumStock),
                    keyboardType: TextInputType.number,
                    validator: (v) =>
                        (int.tryParse(v ?? '') == null) ? '' : null,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 24),
            FilledButton(
              onPressed: _saving ? null : _save,
              child: _saving
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(
                          strokeWidth: 2, color: Colors.white))
                  : Text(l10n.save),
            ),
          ],
        ),
      ),
    );
  }
}
