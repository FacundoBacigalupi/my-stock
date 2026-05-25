import 'package:flutter/material.dart';
import 'package:my_stock/l10n/app_localizations.dart';

import 'report_exporter.dart';

class ReportSelection {
  final DateTime start;
  final DateTime end;
  final ReportFormat format;

  const ReportSelection({
    required this.start,
    required this.end,
    required this.format,
  });
}

Future<ReportSelection?> showReportOptionsSheet(BuildContext context) {
  return showModalBottomSheet<ReportSelection>(
    context: context,
    isScrollControlled: true,
    builder: (_) => const _ReportOptionsSheet(),
  );
}

class _ReportOptionsSheet extends StatefulWidget {
  const _ReportOptionsSheet();

  @override
  State<_ReportOptionsSheet> createState() => _ReportOptionsSheetState();
}

class _ReportOptionsSheetState extends State<_ReportOptionsSheet> {
  late DateTime _start;
  late DateTime _end;
  ReportFormat _format = ReportFormat.excel;

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    _end = DateTime(now.year, now.month, now.day);
    _start = _end.subtract(const Duration(days: 7));
  }

  Future<void> _pickStart() async {
    final date = await _pickDate(_start);
    if (date == null) return;
    setState(() {
      _start = date;
      if (_end.isBefore(_start)) _end = _start;
    });
  }

  Future<void> _pickEnd() async {
    final date = await _pickDate(_end);
    if (date == null) return;
    setState(() {
      _end = date;
      if (_start.isAfter(_end)) _start = _end;
    });
  }

  Future<DateTime?> _pickDate(DateTime initial) {
    return showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
  }

  void _submit() {
    Navigator.pop(
      context,
      ReportSelection(
        start: DateTime(_start.year, _start.month, _start.day),
        end: DateTime(_end.year, _end.month, _end.day, 23, 59, 59, 999),
        format: _format,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final colorScheme = Theme.of(context).colorScheme;
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.only(
          left: 16,
          right: 16,
          top: 20,
          bottom: MediaQuery.of(context).viewInsets.bottom + 16,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              l10n.generateReport,
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: _DateButton(
                    icon: Icons.event,
                    label: l10n.startDate,
                    value: _formatDate(_start),
                    onTap: _pickStart,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _DateButton(
                    icon: Icons.event_available,
                    label: l10n.endDate,
                    value: _formatDate(_end),
                    onTap: _pickEnd,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            SegmentedButton<ReportFormat>(
              segments: const [
                ButtonSegment(
                  value: ReportFormat.excel,
                  icon: Icon(Icons.table_chart),
                  label: Text('Excel'),
                ),
                ButtonSegment(
                  value: ReportFormat.pdf,
                  icon: Icon(Icons.picture_as_pdf),
                  label: Text('PDF'),
                ),
              ],
              selected: {_format},
              onSelectionChanged: (value) =>
                  setState(() => _format = value.first),
            ),
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: _submit,
                icon: const Icon(Icons.file_download),
                label: Text(l10n.generate),
              ),
            ),
            const SizedBox(height: 4),
            Text(
              l10n.reportExportHint,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
      ),
    );
  }

  static String _formatDate(DateTime date) {
    return '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}';
  }
}

class _DateButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final VoidCallback onTap;

  const _DateButton({
    required this.icon,
    required this.label,
    required this.value,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return OutlinedButton.icon(
      onPressed: onTap,
      icon: Icon(icon),
      label: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: Theme.of(context).textTheme.labelSmall),
          Text(value, overflow: TextOverflow.ellipsis),
        ],
      ),
      style: OutlinedButton.styleFrom(
        alignment: Alignment.centerLeft,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      ),
    );
  }
}
