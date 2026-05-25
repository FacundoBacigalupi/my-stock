import 'dart:convert';
import 'dart:io';

import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../../l10n/app_localizations.dart';
import '../../models/sale.dart';
import '../../models/stock_movement.dart';

enum ReportFormat { excel, pdf }

class ReportExporter {
  static Future<void> shareSales({
    required AppLocalizations l10n,
    required List<Sale> sales,
    required DateTime start,
    required DateTime end,
    required ReportFormat format,
  }) async {
    final rows = <List<String>>[
      [
        l10n.date,
        l10n.sale,
        l10n.productName,
        l10n.quantity,
        l10n.unitPrice,
        l10n.subtotal,
        l10n.saleTotal,
      ],
      for (final sale in sales)
        if (sale.items.isEmpty)
          [
            _formatDateTime(sale.createdAt),
            _shortId(sale.id),
            '',
            '',
            '',
            '',
            _money(sale.total),
          ]
        else
          for (final item in sale.items)
            [
              _formatDateTime(sale.createdAt),
              _shortId(sale.id),
              item.productName,
              '${item.quantity}',
              _money(item.unitPrice),
              _money(item.subtotal),
              _money(sale.total),
            ],
    ];
    final total = sales.fold<double>(0, (sum, sale) => sum + sale.total);
    await _share(
      l10n: l10n,
      title: l10n.salesReportTitle,
      fileBaseName: 'sales_report',
      start: start,
      end: end,
      format: format,
      rows: rows,
      summary: [
        '${l10n.sales}: ${sales.length}',
        '${l10n.total}: ${_money(total)}',
      ],
    );
  }

  static Future<void> shareMovements({
    required AppLocalizations l10n,
    required List<StockMovement> movements,
    required DateTime start,
    required DateTime end,
    required ReportFormat format,
  }) async {
    final rows = <List<String>>[
      [
        l10n.date,
        l10n.productName,
        l10n.movementType,
        l10n.quantity,
        l10n.note,
      ],
      for (final movement in movements)
        [
          _formatDateTime(movement.createdAt),
          movement.productName ?? l10n.unknownProduct,
          _movementTypeLabel(l10n, movement.type),
          '${movement.signedQuantity >= 0 ? '+' : ''}${movement.signedQuantity}',
          movement.note ?? '',
        ],
    ];
    await _share(
      l10n: l10n,
      title: l10n.stockMovementsReportTitle,
      fileBaseName: 'stock_movements_report',
      start: start,
      end: end,
      format: format,
      rows: rows,
      summary: ['${l10n.stockMovements}: ${movements.length}'],
    );
  }

  static Future<void> _share({
    required AppLocalizations l10n,
    required String title,
    required String fileBaseName,
    required DateTime start,
    required DateTime end,
    required ReportFormat format,
    required List<List<String>> rows,
    required List<String> summary,
  }) async {
    final dir = await getTemporaryDirectory();
    final stamp = '${_formatDateForFile(start)}_${_formatDateForFile(end)}';
    final extension = format == ReportFormat.excel ? 'xls' : 'pdf';
    final file = File('${dir.path}/${fileBaseName}_$stamp.$extension');

    if (format == ReportFormat.excel) {
      await file.writeAsString(
        _buildExcelHtml(
          title: title,
          start: start,
          end: end,
          rows: rows,
          summary: summary,
        ),
        encoding: utf8,
      );
    } else {
      await file.writeAsBytes(
        _buildPdf(
          title: title,
          start: start,
          end: end,
          rows: rows,
          summary: summary,
          noDataLabel: l10n.noData,
        ),
      );
    }

    await SharePlus.instance.share(
      ShareParams(files: [XFile(file.path)], subject: title),
    );
  }

  static String _buildExcelHtml({
    required String title,
    required DateTime start,
    required DateTime end,
    required List<List<String>> rows,
    required List<String> summary,
  }) {
    final escape = const HtmlEscape().convert;
    final buffer = StringBuffer()
      ..writeln('<html><head><meta charset="UTF-8"></head><body>')
      ..writeln('<h2>${escape(title)}</h2>')
      ..writeln(
        '<p>${escape(_formatDate(start))} - ${escape(_formatDate(end))}</p>',
      );
    for (final item in summary) {
      buffer.writeln('<p><strong>${escape(item)}</strong></p>');
    }
    buffer.writeln('<table border="1"><tbody>');
    for (var i = 0; i < rows.length; i++) {
      buffer.write('<tr>');
      for (final cell in rows[i]) {
        final tag = i == 0 ? 'th' : 'td';
        buffer.write('<$tag>${escape(cell)}</$tag>');
      }
      buffer.writeln('</tr>');
    }
    buffer.writeln('</tbody></table></body></html>');
    return buffer.toString();
  }

  static List<int> _buildPdf({
    required String title,
    required DateTime start,
    required DateTime end,
    required List<List<String>> rows,
    required List<String> summary,
    required String noDataLabel,
  }) {
    final header = rows.isEmpty ? <String>[] : rows.first;
    final body = rows.length <= 1 ? <List<String>>[] : rows.skip(1).toList();
    final columns = _pdfColumns(header);
    final streams = <String>[];
    const pageWidth = 595.0;
    const pageHeight = 842.0;
    const margin = 32.0;
    const tableWidth = pageWidth - margin * 2;
    const bottomMargin = 36.0;
    const lineHeight = 11.0;
    const headerHeight = 28.0;
    var y = pageHeight - margin;
    var content = StringBuffer();

    void drawText(
      String text,
      double x,
      double baseline,
      double size, {
      bool bold = false,
    }) {
      content.writeln('0 g'); // reset fill color to black before every text op
      content.writeln('BT');
      content.writeln('/${bold ? 'F2' : 'F1'} ${size.toStringAsFixed(1)} Tf');
      content.writeln(
        '${x.toStringAsFixed(1)} ${baseline.toStringAsFixed(1)} Td',
      );
      content.writeln('(${_pdfText(text)}) Tj');
      content.writeln('ET');
    }

    void drawCellText(
      String text,
      double x,
      double top,
      double width,
      double cellHeight,
      double fontSize, {
      bool bold = false,
    }) {
      final lines = _wrapCell(text, width, fontSize);
      // Vertically center the text block within the cell.
      // firstBaseline = center of cell + half the block height - cap-height offset.
      final firstBaseline = top -
          cellHeight / 2 +
          (lines.length - 1) * lineHeight / 2 -
          fontSize * 0.25;
      for (var i = 0; i < lines.length; i++) {
        drawText(
          lines[i],
          x + 4,
          firstBaseline - i * lineHeight,
          fontSize,
          bold: bold,
        );
      }
    }

    void drawTableFrame(double left, double top, double height) {
      content.writeln('0 G');
      content.writeln('0.5 w');
      content.writeln(
        '${left.toStringAsFixed(1)} ${(top - height).toStringAsFixed(1)} ${tableWidth.toStringAsFixed(1)} ${height.toStringAsFixed(1)} re S',
      );
      var x = left;
      for (final column in columns.take(columns.length - 1)) {
        x += column.width;
        content.writeln(
          '${x.toStringAsFixed(1)} ${top.toStringAsFixed(1)} m ${x.toStringAsFixed(1)} ${(top - height).toStringAsFixed(1)} l S',
        );
      }
    }

    void drawTableHeader() {
      // Compute height from the tallest wrapped header cell.
      var maxHeaderLines = 1;
      for (var i = 0; i < columns.length; i++) {
        final cell = i < header.length ? header[i] : '';
        final n = _wrapCell(cell, columns[i].width, 8.5).length;
        if (n > maxHeaderLines) maxHeaderLines = n;
      }
      final actualHeaderHeight =
          (maxHeaderLines * lineHeight + 12.0).clamp(headerHeight, 60.0);

      content.writeln('0.92 g');
      content.writeln(
        '${margin.toStringAsFixed(1)} ${(y - actualHeaderHeight).toStringAsFixed(1)} ${tableWidth.toStringAsFixed(1)} ${actualHeaderHeight.toStringAsFixed(1)} re f',
      );
      content.writeln('0 G');
      drawTableFrame(margin, y, actualHeaderHeight);
      var x = margin;
      for (var i = 0; i < columns.length; i++) {
        drawCellText(
          i < header.length ? header[i] : '',
          x,
          y,
          columns[i].width,
          actualHeaderHeight,
          8.5,
          bold: true,
        );
        x += columns[i].width;
      }
      y -= actualHeaderHeight;
    }

    void startPage() {
      content = StringBuffer();
      y = pageHeight - margin;
      drawText(title, margin, y, 16, bold: true);
      y -= 22;
      drawText('${_formatDate(start)} - ${_formatDate(end)}', margin, y, 10);
      y -= 16;
      for (final item in summary) {
        drawText(item, margin, y, 10, bold: true);
        y -= 14;
      }
      y -= 8;
      if (columns.isNotEmpty) drawTableHeader();
    }

    void finishPage() {
      streams.add(content.toString());
    }

    startPage();
    if (columns.isEmpty) {
      drawText(noDataLabel, margin, y - 12, 10);
    } else if (body.isEmpty) {
      const emptyHeight = 28.0;
      drawTableFrame(margin, y, emptyHeight);
      drawText(noDataLabel, margin + 4, y - emptyHeight / 2 - 9 * 0.25, 9);
    } else {
      for (final row in body) {
        var maxLines = 1;
        for (var i = 0; i < columns.length; i++) {
          final cell = i < row.length ? row[i] : '';
          final lineCount = _wrapCell(cell, columns[i].width, 8.5).length;
          maxLines = maxLines > lineCount ? maxLines : lineCount;
        }
        final rowHeight = (maxLines * lineHeight + 14)
            .clamp(26.0, 60.0)
            .toDouble();
        if (y - rowHeight < bottomMargin) {
          finishPage();
          startPage();
        }
        drawTableFrame(margin, y, rowHeight);
        var x = margin;
        for (var i = 0; i < columns.length; i++) {
          drawCellText(
            i < row.length ? row[i] : '',
            x,
            y,
            columns[i].width,
            rowHeight,
            8.5,
          );
          x += columns[i].width;
        }
        y -= rowHeight;
      }
    }
    finishPage();

    final objects = <String>[];
    final pageRefs = <String>[];
    objects.add('<< /Type /Catalog /Pages 2 0 R >>');
    objects.add('');
    objects.add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    objects.add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

    for (final stream in streams) {
      final pageObject = objects.length + 1;
      final contentObject = objects.length + 2;
      pageRefs.add('$pageObject 0 R');
      objects.add(
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents $contentObject 0 R >>',
      );
      objects.add(
        '<< /Length ${latin1.encode(stream).length} >>\nstream\n$stream\nendstream',
      );
    }

    objects[1] =
        '<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${streams.length} >>';

    final output = StringBuffer()..write('%PDF-1.4\n');
    final offsets = <int>[];
    var byteLength = latin1.encode(output.toString()).length;
    for (var i = 0; i < objects.length; i++) {
      offsets.add(byteLength);
      final object = '${i + 1} 0 obj\n${objects[i]}\nendobj\n';
      output.write(object);
      byteLength += latin1.encode(object).length;
    }
    final xrefOffset = byteLength;
    output
      ..write('xref\n0 ${objects.length + 1}\n')
      ..write('0000000000 65535 f \n');
    for (final offset in offsets) {
      output.write('${offset.toString().padLeft(10, '0')} 00000 n \n');
    }
    output
      ..write('trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n')
      ..write('startxref\n$xrefOffset\n%%EOF');
    return latin1.encode(output.toString());
  }

  static List<_PdfColumn> _pdfColumns(List<String> header) {
    if (header.length == 5) {
      return const [
        _PdfColumn(86),
        _PdfColumn(160),
        _PdfColumn(70),
        _PdfColumn(65),
        _PdfColumn(150),
      ];
    }
    if (header.length == 7) {
      return const [
        _PdfColumn(78),
        _PdfColumn(52),
        _PdfColumn(132),
        _PdfColumn(52),
        _PdfColumn(76),
        _PdfColumn(70),
        _PdfColumn(71),
      ];
    }
    if (header.isEmpty) return const [];
    final width = 531.0 / header.length;
    return List.generate(header.length, (_) => _PdfColumn(width));
  }

  static List<String> _wrapCell(String text, double width, double fontSize) {
    final maxChars = (width / (fontSize * 0.52)).floor().clamp(4, 60).toInt();
    final words = text.trim().isEmpty
        ? ['']
        : text.trim().split(RegExp(r'\s+'));
    final lines = <String>[];
    var current = '';
    for (final word in words) {
      if (word.length > maxChars) {
        if (current.isNotEmpty) {
          lines.add(current);
          current = '';
        }
        var rest = word;
        while (rest.length > maxChars) {
          lines.add(rest.substring(0, maxChars));
          rest = rest.substring(maxChars);
        }
        current = rest;
        continue;
      }
      final candidate = current.isEmpty ? word : '$current $word';
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        lines.add(current);
        current = word;
      }
    }
    if (current.isNotEmpty || lines.isEmpty) lines.add(current);
    if (lines.length <= 4) return lines;
    final cut = lines[3].length.clamp(0, maxChars - 3).toInt();
    return [...lines.take(3), '${lines[3].substring(0, cut)}...'];
  }

  static String _pdfText(String text) {
    final sanitized = text.codeUnits
        .map((unit) => unit <= 255 ? String.fromCharCode(unit) : '?')
        .join();
    return sanitized
        .replaceAll('\\', '\\\\')
        .replaceAll('(', '\\(')
        .replaceAll(')', '\\)');
  }

  static String _movementTypeLabel(AppLocalizations l10n, MovementType type) {
    switch (type) {
      case MovementType.stockIn:
        return l10n.movementIn;
      case MovementType.stockOut:
        return l10n.movementOut;
      case MovementType.sale:
        return l10n.movementSale;
      case MovementType.adjustment:
        return l10n.movementAdjustment;
    }
  }

  static String _formatDateTime(DateTime value) {
    return '${_formatDate(value)} ${value.hour.toString().padLeft(2, '0')}:${value.minute.toString().padLeft(2, '0')}';
  }

  static String _formatDate(DateTime value) {
    return '${value.day.toString().padLeft(2, '0')}/${value.month.toString().padLeft(2, '0')}/${value.year}';
  }

  static String _formatDateForFile(DateTime value) {
    return '${value.year}${value.month.toString().padLeft(2, '0')}${value.day.toString().padLeft(2, '0')}';
  }

  static String _money(double value) => '\$${value.toStringAsFixed(2)}';

  static String _shortId(String id) => id.length <= 8 ? id : id.substring(0, 8);
}

class _PdfColumn {
  final double width;

  const _PdfColumn(this.width);
}
