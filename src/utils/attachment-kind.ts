/**
 * Pilihan jenis attachment bisa sampai dalam beberapa bentuk: objek opsi dari
 * Select ({ value: { value, label } }), objek nilai saja, atau string mentah
 * saat aturan lama dimuat ulang. Backend memperlakukan nilai kosong sebagai
 * "semua jenis", jadi bentuk yang tidak terbaca harus menghasilkan undefined
 * dan bukan nilai setengah jadi.
 */
export const resolveAttachmentKind = (raw: unknown): string | undefined => {
  const candidates = [
    (raw as any)?.value?.value,
    (raw as any)?.value,
    raw,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim().toLowerCase();
    }
  }

  return undefined;
};
