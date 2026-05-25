import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:my_stock/l10n/app_localizations.dart';

import '../../core/reports/report_exporter.dart';
import '../../core/reports/report_options_sheet.dart';
import '../../providers/product_provider.dart';
import '../../providers/sale_provider.dart';
import '../../models/sale.dart';
import 'new_sale_screen.dart';

class SalesScreen extends ConsumerWidget {
  const SalesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final sales = ref.watch(salesProvider);
    final colorScheme = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.sales),
        actions: [
          IconButton(
            icon: const Icon(Icons.file_download_outlined),
            tooltip: l10n.generateReport,
            onPressed: () => _generateReport(context, ref),
          ),
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => ref.invalidate(salesProvider),
          ),
        ],
      ),
      body: sales.when(
        data: (list) {
          if (list.isEmpty) {
            return Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.point_of_sale,
                    size: 64,
                    color: colorScheme.onSurfaceVariant,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    l10n.noSales,
                    style: TextStyle(color: colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(salesProvider),
            child: ListView.builder(
              padding: const EdgeInsets.all(8),
              itemCount: list.length,
              itemBuilder: (context, i) => _SaleCard(sale: list[i]),
            ),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text(e.toString())),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () => Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => const NewSaleScreen()),
        ),
        child: const Icon(Icons.add),
      ),
    );
  }

  Future<void> _generateReport(BuildContext context, WidgetRef ref) async {
    final l10n = AppLocalizations.of(context);
    final selection = await showReportOptionsSheet(context);
    if (selection == null) return;
    try {
      final sales = await ref
          .read(saleRepositoryProvider)
          .getBetween(selection.start, selection.end);
      await ReportExporter.shareSales(
        l10n: l10n,
        sales: sales,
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
}

class _SaleCard extends ConsumerWidget {
  final Sale sale;
  const _SaleCard({required this.sale});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final colorScheme = Theme.of(context).colorScheme;

    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      child: ExpansionTile(
        leading: CircleAvatar(
          backgroundColor: colorScheme.primaryContainer,
          child: const Icon(Icons.receipt_long),
        ),
        title: Text(
          '\$${sale.total.toStringAsFixed(2)}',
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
        ),
        subtitle: Text(
          '${sale.createdAt.day}/${sale.createdAt.month}/${sale.createdAt.year} ${sale.createdAt.hour}:${sale.createdAt.minute.toString().padLeft(2, '0')}  •  ${sale.items.length} ${l10n.saleItems}',
          style: TextStyle(color: colorScheme.onSurfaceVariant, fontSize: 12),
        ),
        children: [
          ...sale.items.map(
            (item) => ListTile(
              dense: true,
              title: Text(
                item.productName,
                style: const TextStyle(fontSize: 14),
              ),
              subtitle: Text(
                '${item.quantity} × \$${item.unitPrice.toStringAsFixed(2)}',
                style: const TextStyle(fontSize: 12),
              ),
              trailing: Text(
                '\$${item.subtotal.toStringAsFixed(2)}',
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ),
          const Divider(height: 1),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  l10n.total,
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
                Text(
                  '\$${sale.total.toStringAsFixed(2)}',
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
