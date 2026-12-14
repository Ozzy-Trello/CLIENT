import { resolveAttachmentKind } from "./attachment-kind";

describe("resolveAttachmentKind", () => {
  it("membaca bentuk opsi dari Select", () => {
    expect(
      resolveAttachmentKind({ value: { value: "card", label: "card attachment" } })
    ).toBe("card");
  });

  it("membaca bentuk objek nilai saja", () => {
    expect(resolveAttachmentKind({ value: "file" })).toBe("file");
  });

  it("membaca string mentah", () => {
    expect(resolveAttachmentKind("link")).toBe("link");
  });

  it("menormalkan spasi dan huruf besar", () => {
    expect(resolveAttachmentKind("  Card ")).toBe("card");
  });

  it("mengembalikan undefined untuk bentuk yang tidak terbaca", () => {
    expect(resolveAttachmentKind(undefined)).toBeUndefined();
    expect(resolveAttachmentKind(null)).toBeUndefined();
    expect(resolveAttachmentKind({})).toBeUndefined();
    expect(resolveAttachmentKind({ value: {} })).toBeUndefined();
    expect(resolveAttachmentKind("")).toBeUndefined();
  });
});
