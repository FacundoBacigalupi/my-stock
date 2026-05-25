import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:my_stock/l10n/app_localizations.dart';

import '../../core/reports/report_exporter.dart';
import '../../core/reports/report_options_sheet.dart';
import '../../models/stock_movement.dart';
import '../../providers/product_provider.dart';

class MovementsScreen extends ConsumerWidget {
  const MovementsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final movements = ref.watch(movementsProvider);
    final colorScheme = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.stockMovements),
        actions: [
          IconButton(
            icon: const Icon(Icons.file_download_outlined),
            tooltip: l10n.generateReport,
            onPressed: () => _generateReport(context, ref),
          ),
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => ref.invalidate(movementsProvider),
          ),
        ],
      ),
      body: movements.when(
        data: (list) {
          if (list.isEmpty) {
            return Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.swap_vert,
                    size: 64,
                    color: colorScheme.onSurfaceVariant,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    l10n.noMovements,
                    style: TextStyle(color: colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(movementsProvider),
            child: ListView.builder(
              padding: const EdgeInsets.all(8),
              itemCount: list.length,
              itemBuilder: (context, i) => _MovementCard(movement: list[i]),
            ),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text(e.toString())),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () => _showAddMovementSheet(context, ref, l10n),
        child: const Icon(Icons.add),
      ),
    );
  }

  Future<void> _generateReport(BuildContext context, WidgetRef ref) async {
    final l10n = AppLocalizations.of(context);
    final selection = await showReportOptionsSheet(context);
    if (selection == null) return;
    try {
      final movements = await ref
          .read(movementRepositoryProvider)
          .getBetween(selection.start, selection.end);
      await ReportExporter.shareMovements(
        l10n: l10n,
        movements: movements,
        start: selection.start,
        end: selection.end,
        format: selection.format,
      );
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(l10n.reportGenerationError),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  void _showAddMovementSheet(
    BuildContext context,
    WidgetRef ref,
    AppLocalizations l10n,
  ) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => _AddMovementSheet(),
    );
  }
}

class _MovementCard extends StatelessWidget {
  final StockMovement movement;
  const _MovementCard({required this.movement});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final colorScheme = Theme.of(context).colorScheme;
    final isIn = movement.signedQuantity >= 0;

    String typeLabel;
    switch (movement.type) {
      case MovementType.stockIn:
        typeLabel = l10n.movementIn;
        break;
      case MovementType.stockOut:
        typeLabel = l10n.movementOut;
        break;
      case MovementType.sale:
        typeLabel = l10n.movementSale;
        break;
      case MovementType.adjustment:
        typeLabel = l10n.movementAdjustment;
        break;
    }

    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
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
          movement.productName ?? l10n.unknownProduct,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              typeLabel,
              style: TextStyle(
                fontSize: 12,
                color: colorScheme.onSurfaceVariant,
              ),
            ),
            if (movement.note != null && movement.note!.isNotEmpty)
              Text(
                movement.note!,
                style: TextStyle(
                  fontSize: 12,
                  color: colorScheme.onSurfaceVariant,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            Text(
              '${movement.createdAt.day}/${movement.createdAt.month}/${movement.createdAt.year} ${movement.createdAt.hour}:${movement.createdAt.minute.toString().padLeft(2, '0')}',
              style: TextStyle(
                fontSize: 11,
                color: colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
        trailing: Text(
          '${movement.signedQuantity >= 0 ? '+' : ''}${movement.signedQuantity}',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: isIn ? Colors.green : Colors.red,
            fontSize: 16,
          ),
        ),
        isThreeLine: true,
      ),
    );
  }
}

class _AddMovementSheet extends ConsumerStatefulWidget {
  @override
  ConsumerState<_AddMovementSheet> createState() => _AddMovementSheetState();
}

class _AddMovementSheetState extends ConsumerState<_AddMovementSheet> {
  MovementType _type = MovementType.stockIn;
  bool _adjustUp = true;
  final _qtyCtrl = TextEditingController(text: '1');
  final _noteCtrl = TextEditingController();
  String? _selectedProductId;
  bool _saving = false;

  @override
  void dispose() {
    _qtyCtrl.dispose();
    _noteCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_selectedProductId == null) return;
    final qty = int.tryParse(_qtyCtrl.text) ?? 0;
    if (qty <= 0) return;

    // Validate sufficient stock for outgoing movements
    final isOutgoing = _type == MovementType.stockOut ||
        (_type == MovementType.adjustment && !_adjustUp);
    if (isOutgoing) {
      final products = ref.read(productsProvider).value ?? [];
      final product =
          products.where((p) => p.id == _selectedProductId).firstOrNull;
      if (product != null && qty > product.stock) {
        final l10n = AppLocalizations.of(context);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l10n.insufficientStock)),
        );
        return;
      }
    }

    setState(() => _saving = true);
    final int delta;
    if (_type == MovementType.stockIn) {
      delta = qty;
    } else if (_type == MovementType.adjustment) {
      delta = _adjustUp ? qty : -qty;
    } else {
      delta = -qty;
    }
    await ref
        .read(productsProvider.notifier)
        .adjustStock(
          _selectedProductId!,
          delta,
          _type,
          _noteCtrl.text.trim().isEmpty ? null : _noteCtrl.text.trim(),
        );
    ref.invalidate(movementsProvider);
    if (mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final products = ref.watch(productsProvider);

    return SingleChildScrollView(
      padding: EdgeInsets.only(
        left: 16,
        right: 16,
        top: 24,
        bottom: MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(l10n.addMovement, style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 16),
          products.when(
            data: (list) => DropdownButtonFormField<String>(
              initialValue: _selectedProductId,
              decoration: InputDecoration(labelText: l10n.selectProduct),
              items: list
                  .map(
                    (p) => DropdownMenuItem(
                      value: p.id,
                      child: Text(p.name, overflow: TextOverflow.ellipsis),
                    ),
                  )
                  .toList(),
              onChanged: (v) {
                _selectedProductId = v;
              },
            ),
            loading: () => const LinearProgressIndicator(),
            error: (_, _) => const SizedBox.shrink(),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<MovementType>(
            initialValue: _type,
            decoration: InputDecoration(labelText: l10n.movementType),
            items: [
              DropdownMenuItem(
                value: MovementType.stockIn,
                child: Text(l10n.movementIn),
              ),
              DropdownMenuItem(
                value: MovementType.stockOut,
                child: Text(l10n.movementOut),
              ),
              DropdownMenuItem(
                value: MovementType.adjustment,
                child: Text(l10n.movementAdjustment),
              ),
            ],
            onChanged: (v) => setState(() => _type = v!),
          ),
          if (_type == MovementType.adjustment) ...[
            const SizedBox(height: 12),
            SegmentedButton<bool>(
              segments: [
                ButtonSegment(
                  value: true,
                  label: Text(l10n.movementIn),
                  icon: const Icon(Icons.add),
                ),
                ButtonSegment(
                  value: false,
                  label: Text(l10n.movementOut),
                  icon: const Icon(Icons.remove),
                ),
              ],
              selected: {_adjustUp},
              onSelectionChanged: (s) =>
                  setState(() => _adjustUp = s.first),
            ),
          ],
          const SizedBox(height: 12),
          TextField(
            controller: _qtyCtrl,
            decoration: InputDecoration(labelText: l10n.quantity),
            keyboardType: TextInputType.number,
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _noteCtrl,
            decoration: InputDecoration(
              labelText: '${l10n.note} ${l10n.optional}',
            ),
            maxLines: 2,
          ),
          const SizedBox(height: 20),
          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: _saving || _selectedProductId == null ? null : _save,
              child: _saving
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : Text(l10n.save),
            ),
          ),
        ],
      ),
    );
  }
}
