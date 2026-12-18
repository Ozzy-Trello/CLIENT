import type { ListNama } from "../../api/card-list-nama";

export const UKURAN_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "XXXXL", "XXXXXL", "Custom"];

export const escapeHtml = (value: string | null | undefined) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

// Urutan ukuran mengikuti UKURAN_OPTIONS; ukuran custom di belakang, urut abjad.
export const compareUkuran = (a: string, b: string) => {
  const ia = UKURAN_OPTIONS.indexOf(a.toUpperCase());
  const ib = UKURAN_OPTIONS.indexOf(b.toUpperCase());
  const ra = ia === -1 ? UKURAN_OPTIONS.length : ia;
  const rb = ib === -1 ? UKURAN_OPTIONS.length : ib;
  return ra !== rb ? ra - rb : a.localeCompare(b);
};

type ChecklistItem = Pick<ListNama, "nama" | "ukuran" | "jenisLengan" | "catatan">;

/**
 * HTML checklist A4: rekap (jenis lengan x ukuran) + list nama per grup.
 * autoPrint=false dipakai script preview supaya dialog print tidak langsung muncul.
 */
export const buildChecklistHtml = (
  listNama: ChecklistItem[],
  cardName: string | null | undefined,
  { autoPrint = true }: { autoPrint?: boolean } = {}
): string => {
  const UMUM = "UMUM";
  const lenganOf = (item: ChecklistItem) => (item.jenisLengan ?? "").trim().toUpperCase() || UMUM;
  const ukuranOf = (item: ChecklistItem) => item.ukuran.trim().toUpperCase();

  // Kelompokkan: jenis lengan -> ukuran -> daftar nama (urutan input dipertahankan)
  const groups = new Map<string, Map<string, ChecklistItem[]>>();
  listNama.forEach((item) => {
    const lengan = lenganOf(item);
    const ukuran = ukuranOf(item);
    if (!groups.has(lengan)) groups.set(lengan, new Map());
    const bySize = groups.get(lengan)!;
    if (!bySize.has(ukuran)) bySize.set(ukuran, []);
    bySize.get(ukuran)!.push(item);
  });

  const lenganKeys = Array.from(groups.keys()).sort((a, b) =>
    a === UMUM ? 1 : b === UMUM ? -1 : a.localeCompare(b)
  );
  const allSizes = Array.from(new Set(listNama.map(ukuranOf))).sort(compareUkuran);

  // Rekap: baris = jenis lengan, kolom = ukuran
  const rekapHead = allSizes.map((s) => `<th>${escapeHtml(s)}</th>`).join("");
  const rekapBody = lenganKeys
    .map((lengan) => {
      const bySize = groups.get(lengan)!;
      const total = Array.from(bySize.values()).reduce((acc, list) => acc + list.length, 0);
      const cells = allSizes
        .map((s) => `<td>${bySize.get(s)?.length ?? "-"}</td>`)
        .join("");
      return `<tr><td class="rekap-lengan">${escapeHtml(lengan)}</td>${cells}<td class="rekap-total">${total}</td></tr>`;
    })
    .join("");
  const sizeTotals = allSizes
    .map((s) => `<td>${listNama.filter((i) => ukuranOf(i) === s).length}</td>`)
    .join("");

  // Daftar checklist per grup
  const listBody = lenganKeys
    .map((lengan) => {
      const bySize = groups.get(lengan)!;
      return Array.from(bySize.keys())
        .sort(compareUkuran)
        .map((ukuran) => {
          const items = bySize.get(ukuran)!;
          const header = `
            <tr class="group">
              <td colspan="4">${escapeHtml(lengan)} &mdash; ${escapeHtml(ukuran)} <span class="group-count">(${items.length})</span></td>
            </tr>`;
          const itemRows = items
            .map(
              (item, idx) => `
                <tr class="item">
                  <td class="col-check"><span class="box"></span></td>
                  <td class="col-no">${idx + 1}</td>
                  <td class="col-nama">${escapeHtml(item.nama).toUpperCase()}</td>
                  <td class="col-catatan">${escapeHtml(item.catatan)}</td>
                </tr>`
            )
            .join("");
          return header + itemRows;
        })
        .join("");
    })
    .join("");

  const printScript = autoPrint
    ? `<script>
          window.onload = function () {
            window.print();
            window.onafterprint = function () { window.close(); };
          };
        </script>`
    : "";

  return `<!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Checklist List Nama - ${escapeHtml(cardName)}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 10mm 10mm 12mm;
            @bottom-right {
              content: "Hal " counter(page) " / " counter(pages);
              font: 8pt Arial, sans-serif;
            }
          }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            font-family: Arial, sans-serif;
            font-size: 10pt;
            color: #000;
          }
          .header {
            border-bottom: 2px solid #000;
            padding-bottom: 3mm;
            margin-bottom: 3mm;
          }
          .title {
            font-size: 14pt;
            font-weight: 900;
            text-transform: uppercase;
          }
          table { width: 100%; border-collapse: collapse; }
          .rekap { margin-bottom: 4mm; font-size: 9pt; }
          .rekap th, .rekap td {
            border: 1px solid #000;
            padding: 1mm 1.5mm;
            text-align: center;
          }
          .rekap th { background: #e6e6e6; }
          .rekap .rekap-lengan { text-align: left; font-weight: 700; }
          .rekap .rekap-total, .rekap tfoot td { font-weight: 900; }
          .list thead th {
            border: 1px solid #000;
            background: #e6e6e6;
            padding: 1.2mm 1.5mm;
            font-size: 9pt;
            text-align: left;
          }
          .list thead { display: table-header-group; }
          .list tr { break-inside: avoid; page-break-inside: avoid; }
          .list td { border: 1px solid #000; padding: 0 1.5mm; height: 7.5mm; }
          .group td {
            background: #d0d0d0;
            font-weight: 900;
            text-transform: uppercase;
            height: 7mm;
            break-after: avoid;
            page-break-after: avoid;
          }
          .group-count { font-weight: 700; }
          .col-check { width: 10mm; text-align: center; }
          .col-no { width: 10mm; text-align: center; }
          .col-nama { font-weight: 700; }
          .col-catatan { width: 55mm; font-size: 9pt; }
          .box {
            display: inline-block;
            width: 4.5mm;
            height: 4.5mm;
            border: 1.5px solid #000;
            vertical-align: middle;
          }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">${escapeHtml(cardName)}</div>
        </div>

        <table class="rekap">
          <thead><tr><th>Lengan</th>${rekapHead}<th>Total</th></tr></thead>
          <tbody>${rekapBody}</tbody>
          <tfoot><tr><td class="rekap-lengan">TOTAL</td>${sizeTotals}<td>${listNama.length}</td></tr></tfoot>
        </table>

        <table class="list">
          <thead>
            <tr>
              <th class="col-check">&#10003;</th>
              <th class="col-no">No</th>
              <th>Nama</th>
              <th class="col-catatan">Catatan</th>
            </tr>
          </thead>
          <tbody>${listBody}</tbody>
        </table>

        ${printScript}
      </body>
    </html>`;
};
