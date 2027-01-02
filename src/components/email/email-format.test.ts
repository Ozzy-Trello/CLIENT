jest.mock("@api/index", () => ({ api: {} }));

import { toEmailForm, toEmailListParams } from "@api/email";
import { EmailMessage } from "@myTypes/email";
import { filesError, isEmptyHtml, splitAddresses, startReply } from "./email-format";

const message = {
  id: 90, accountId: 8, subject: "Tanya harga", from: "Budi <budi@contoh.test>", to: "cs@ozzy.test",
  date: "31/12/2026 14.08", replyTo: "order@contoh.test", quote: "Halo <b>\nbaris dua",
  replyAll: { to: "order@contoh.test", cc: "siti@contoh.test, andi@contoh.test" },
} as EmailMessage;

describe("email composer", () => {
  it("starts a reply at the reply-to address and does not repeat Re:", () => {
    expect(startReply(message, "reply")).toMatchObject({ to: "order@contoh.test", cc: "", subject: "Re: Tanya harga", messageId: 90 });
    expect(startReply({ ...message, subject: "RE: Tanya" }, "reply").subject).toBe("RE: Tanya");
    expect(startReply(message, "reply_all").cc).toBe("siti@contoh.test, andi@contoh.test");
  });

  it("quotes a forwarded message as text, never as markup", () => {
    const { body, to, subject } = startReply(message, "forward");
    expect(to).toBe("");
    expect(subject).toBe("Fwd: Tanya harga");
    expect(body).toContain("<p>Halo &lt;b&gt;</p><p>baris dua</p>");
    expect(body).toContain("Dari: Budi &lt;budi@contoh.test&gt;");
  });

  it("splits pasted address lists", () => {
    expect(splitAddresses("a@x.test, b@x.test;c@x.test\nd@x.test")).toHaveLength(4);
    expect(splitAddresses(null)).toEqual([]);
  });

  it("knows an empty editor", () => {
    expect(isEmptyHtml("<p><br></p>")).toBe(true);
    expect(isEmptyHtml("<p>&nbsp;</p>")).toBe(true);
    expect(isEmptyHtml("<p>a</p>")).toBe(false);
  });

  it("refuses files the warehouse would refuse", () => {
    expect(filesError([{ name: "a.pdf", size: 10 }])).toBeNull();
    expect(filesError([{ name: "a.exe.pdf", size: 10 }])).toContain("diblokir");
    expect(filesError([{ name: "a.pdf", size: 19 * 1024 * 1024 }])).toContain("18.0 MB");
    expect(filesError(Array(11).fill({ name: "a.pdf", size: 1 }))).toContain("10 file");
  });
});

describe("email requests", () => {
  const payload = {
    accountId: 8, mailMessageId: 90, to: "a@x.test", cc: "", bcc: "", subject: "Re: x", body: "<p>x</p>",
    requestKey: "key", files: [],
  };

  it("sends a reply without the fields only a new email has, and the other way around", () => {
    const reply = toEmailForm({ ...payload, kind: "reply", ignoreWarning: true });
    expect([reply.get("kind"), reply.get("ignore_warning"), reply.has("account_id"), reply.has("cc")]).toEqual(["reply", "1", false, false]);
    const fresh = toEmailForm({ ...payload, kind: "compose" });
    expect([fresh.get("account_id"), fresh.get("subject"), fresh.has("kind")]).toEqual(["8", "Re: x", false]);
  });

  it("leaves unused filters out", () => {
    expect(toEmailListParams({ account: "all", folder: "inbox", page: 1, unread: false, q: "" })).toEqual({
      account: "all", folder: "inbox", page: 1,
      q: undefined, from_date: undefined, to_date: undefined, unread: undefined, attach: undefined,
    });
  });
});
