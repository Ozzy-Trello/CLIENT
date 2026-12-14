import { renderType } from "./automation-rule";

describe("renderType attachment kind", () => {
  const pattern = "when-an-attachment-of-kind-<attachment_kind>-<text_comparison>-is-<action>-a-card-<filter>-<by>";
  const condition = {
    text_comparison: { label: "starting with" },
    action: { label: "added to" },
    by: { label: "by anyone" },
  };

  it("prints the selected attachment kind", () => {
    expect(renderType(pattern, { ...condition, attachment_kind: { value: { value: "card", label: "card attachment" } } })).toContain("of kind card attachment");
  });

  it("renders a clean sentence when the optional kind is absent", () => {
    const result = renderType(pattern, condition);
    expect(result).toContain("of kind any");
    expect(result).not.toContain("<attachment_kind>");
  });
});
