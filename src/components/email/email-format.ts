import { EmailKind, EmailMessage } from "@myTypes/email";

/** The warehouse's limits, checked before uploading. */
export const MAX_FILES = 10;
export const MAX_TOTAL_BYTES = 18 * 1024 * 1024;
const BLOCKED_EXTENSIONS = new Set(
  "apk app bat cmd com cpl dll exe hta img iso jar js jse lnk msi msp ps1 reg scr sh vb vbe vbs wsf wsh".split(" "),
);

export const formatBytes = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Why these files cannot be sent, or null when they can. */
export function filesError(files: Pick<File, "name" | "size">[]): string | null {
  if (files.length > MAX_FILES) return `Lampiran maksimal ${MAX_FILES} file.`;
  const blocked = files.find(({ name }) =>
    name.toLowerCase().split(".").slice(1).some((part) => BLOCKED_EXTENSIONS.has(part)),
  );
  if (blocked) return `${blocked.name}: jenis file diblokir demi keamanan.`;
  if (files.reduce((total, file) => total + file.size, 0) > MAX_TOTAL_BYTES) {
    return `Total lampiran maksimal ${formatBytes(MAX_TOTAL_BYTES)}.`;
  }
  return null;
}

export const splitAddresses = (list?: string | null) =>
  (list ?? "").split(/[,;\s]+/).filter(Boolean);

export const isEmptyHtml = (html: string) =>
  html.replace(/<[^>]*>/g, "").replace(/&nbsp;|\u00a0/g, " ").trim() === "";

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const toParagraphs = (text: string) =>
  text.split("\n").map((line) => `<p>${escapeHtml(line) || "<br>"}</p>`).join("");

export type ComposerStart = {
  kind: EmailKind;
  /** The message being answered or forwarded. */
  messageId: number | null;
  accountId?: number;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  draftId?: number;
};

export const NEW_EMAIL: ComposerStart = {
  kind: "compose", messageId: null, to: "", cc: "", bcc: "", subject: "", body: "",
};

/** The subject the warehouse gives a reply or a forward. It is not ours to change. */
export const replySubject = (kind: EmailKind, subject: string) => {
  if (kind === "forward") return /^(fwd?|fw):/i.test(subject) ? subject : `Fwd: ${subject}`;
  return /^re:/i.test(subject) ? subject : `Re: ${subject}`;
};

export function startReply(message: EmailMessage, kind: Exclude<EmailKind, "compose">): ComposerStart {
  const start = {
    ...NEW_EMAIL,
    kind,
    messageId: message.id,
    accountId: message.accountId,
    subject: replySubject(kind, message.subject),
  };
  if (kind === "reply") return { ...start, to: message.replyTo };
  if (kind === "reply_all") return { ...start, to: message.replyAll.to, cc: message.replyAll.cc };
  return {
    ...start,
    body: toParagraphs(
      [
        "", "", "---------- Pesan diteruskan ----------",
        `Dari: ${message.from}`, `Tanggal: ${message.date ?? "-"}`,
        `Judul: ${message.subject}`, `Kepada: ${message.to ?? "-"}`, "", message.quote,
      ].join("\n"),
    ),
  };
}
