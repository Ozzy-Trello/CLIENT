import { snapshotFilterItem } from "./snapshot-filter-item";

describe("snapshotFilterItem", () => {
  it("memutus rujukan supaya dua filter tidak saling mengubah", () => {
    const row: any = { type: "card-label", label: "With the <card_label> label" };
    const filters: any[] = [];

    row.card_label = { value: "label-ozzy", label: "Ozzy" };
    filters.push(snapshotFilterItem(row));

    // Baris yang sama dipakai lagi untuk filter kedua.
    row.card_label = { value: "label-steady", label: "Steady" };
    filters.push(snapshotFilterItem(row));

    expect(filters[0].card_label.label).toBe("Ozzy");
    expect(filters[1].card_label.label).toBe("Steady");
  });

  it("menyalin nilai bersarang, bukan hanya lapisan pertama", () => {
    const row: any = { type: "card-label", label: "x", card_label: { value: "a" } };

    const copy = snapshotFilterItem(row);
    row.card_label.value = "b";

    expect(copy.card_label).not.toBe(row.card_label);
    expect((copy.card_label as any).value).toBe("a");
  });
});
