import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { getDb } from './db';
import { dateTime, money } from './format';
import { movementLabel, type T } from './i18n';
import * as repo from './repo';

export type ReportKind = 'sales' | 'movements';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export async function shareReport(kind: ReportKind, format: 'pdf' | 'xls', range: repo.Range, t: T) {
  const db = await getDb();
  let title: string;
  let summary: string[];
  let rows: string[][];
  if (kind === 'sales') {
    const sales = (await repo.listSales(db, range)).filter((s) => !s.voided_at);
    title = t('salesReportTitle');
    summary = [`${t('sales')}: ${sales.length}`, `${t('total')}: ${money(sales.reduce((a, s) => a + s.total, 0))}`];
    rows = [
      [t('date'), t('sale'), t('productName'), t('quantity'), t('unitPrice'), t('subtotal'), t('saleTotal')],
      ...sales.flatMap((s) =>
        s.items.map((i) => [
          dateTime(s.created_at), s.id.slice(0, 8), i.product_name, String(i.quantity),
          money(i.unit_price), money(i.quantity * i.unit_price), money(s.total),
        ]),
      ),
    ];
  } else {
    const movements = await repo.listMovements(db, { range });
    title = t('stockMovementsReportTitle');
    summary = [`${t('stockMovements')}: ${movements.length}`];
    rows = [
      [t('date'), t('productName'), t('movementType'), t('quantity'), t('note')],
      ...movements.map((m) => {
        const q = repo.signedQuantity(m);
        return [
          dateTime(m.created_at), m.product_name ?? t('unknownProduct'), movementLabel(t, m.type),
          `${q > 0 ? '+' : ''}${q}`, m.note ?? '',
        ];
      }),
    ];
  }

  const row = (cells: string[], tag: string) => `<tr>${cells.map((c) => `<${tag}>${esc(c)}</${tag}>`).join('')}</tr>`;
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const html = `<html><head><meta charset="UTF-8"><style>
    body{font-family:sans-serif;font-size:11px;margin:24px}table{border-collapse:collapse;width:100%}
    th,td{border:1px solid #999;padding:4px 6px;text-align:start}th{background:#eee}</style></head><body>
    <h2>${esc(title)}</h2>${range.start > 0 ? `<p>${day(range.start)} – ${day(range.end)}</p>` : ''}
    ${summary.map((s) => `<p><b>${esc(s)}</b></p>`).join('')}
    <table border="1">${row(rows[0], 'th')}${rows.slice(1).map((r) => row(r, 'td')).join('')}</table></body></html>`;

  const name = `${kind}_${day(Date.now())}.${format}`;
  const out = new File(Paths.cache, name);
  if (format === 'xls') {
    await out.write(html);
  } else {
    const { uri } = await Print.printToFileAsync({ html });
    if (out.exists) out.delete();
    await new File(uri).move(out);
  }
  await Sharing.shareAsync(out.uri, {
    mimeType: format === 'pdf' ? 'application/pdf' : 'application/vnd.ms-excel',
  });
}
