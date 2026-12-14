import { CardTriggerFilterItem } from "@myTypes/type";

/**
 * Baris pilihan filter dipakai ulang setiap kali tombol + ditekan, jadi isinya
 * harus dibekukan saat ditambahkan. Tanpa ini dua filter menunjuk objek yang
 * sama, sehingga mengganti label pada filter kedua ikut mengubah yang pertama.
 */
export const snapshotFilterItem = (
  item: CardTriggerFilterItem
): CardTriggerFilterItem => JSON.parse(JSON.stringify(item));
