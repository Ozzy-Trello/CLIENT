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
 * HTML checklist A4: list nama per grup (jenis lengan -> ukuran).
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

  // Kelompokkan: jenis lengan -> ukuran -> daftar nama (nama diurutkan A-Z per ukuran)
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
  // Daftar checklist per grup
  const listBody = lenganKeys
    .map((lengan) => {
      const bySize = groups.get(lengan)!;
      return Array.from(bySize.keys())
        .sort(compareUkuran)
        .map((ukuran) => {
          // Urutkan nama A-Z (case-insensitive, angka natural: "Budi 2" < "Budi 10")
          const items = bySize
            .get(ukuran)!
            .slice()
            .sort((a, b) =>
              (a.nama ?? "").trim().localeCompare((b.nama ?? "").trim(), "id", {
                sensitivity: "base",
                numeric: true,
              })
            );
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
            margin: 8mm 8mm 10mm;
            @bottom-right {
              content: "Hal " counter(page) " / " counter(pages);
              font: 7pt Arial, sans-serif;
            }
          }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            font-family: Arial, sans-serif;
            font-size: 8pt;
            color: #000;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: baseline;
            border-bottom: 1.5px solid #000;
            padding-bottom: 1.5mm;
            margin-bottom: 2mm;
          }
          .title {
            font-size: 11pt;
            font-weight: 900;
            text-transform: uppercase;
          }
          .total { font-size: 8pt; font-weight: 700; white-space: nowrap; }
          table { width: 100%; border-collapse: collapse; }
          .list thead th {
            border: 1px solid #000;
            background: #e6e6e6;
            padding: 0.8mm 1.2mm;
            font-size: 7.5pt;
            text-align: left;
          }
          .list thead { display: table-header-group; }
          .list tr { break-inside: avoid; page-break-inside: avoid; }
          .list td { border: 1px solid #000; padding: 0 1.2mm; height: 5.2mm; }
          .group td {
            background: #d0d0d0;
            font-weight: 900;
            text-transform: uppercase;
            height: 5mm;
            break-after: avoid;
            page-break-after: avoid;
          }
          .group-count { font-weight: 700; }
          .col-check { width: 7mm; text-align: center; }
          .col-no { width: 8mm; text-align: center; }
          .col-nama { font-weight: 700; }
          .col-catatan { width: 55mm; font-size: 7.5pt; }
          .box {
            display: inline-block;
            width: 3.2mm;
            height: 3.2mm;
            border: 1.2px solid #000;
            vertical-align: middle;
          }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">${escapeHtml(cardName)}</div>
          <div class="total">Total: ${listNama.length} pcs</div>
        </div>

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
