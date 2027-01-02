import { api } from "@api/index";
import {
  EmailAccount,
  EmailDraft,
  EmailDraftPayload,
  EmailFlagAction,
  EmailList,
  EmailListFilters,
  EmailMailbox,
  EmailMessage,
  EmailMoveTarget,
  EmailOutbox,
  EmailRefreshResult,
  EmailSendPayload,
} from "@myTypes/email";
import axios from "axios";

/** These wait for the mail server itself, which can take longer than our usual 30 seconds. */
const MAIL_SERVER = { timeout: 60_000 };
const UPLOAD = { timeout: 90_000 };

const dataOf = <T>(response: { data: { data: T } }): T => response.data.data;

export const getEmailAccounts = async () =>
  dataOf<{ accounts: EmailAccount[] }>(await api.get("/email/accounts")).accounts;

/** Every mailbox registered in the warehouse app. Super Admin only. */
export const getEmailMailboxes = async () =>
  dataOf<{ mailboxes: EmailMailbox[] }>(await api.get("/email/mailboxes")).mailboxes;

export const toEmailListParams = (filters: EmailListFilters) => ({
  account: filters.account,
  folder: filters.folder,
  page: filters.page,
  q: filters.q || undefined,
  from_date: filters.fromDate,
  to_date: filters.toDate,
  unread: filters.unread ? 1 : undefined,
  attach: filters.attach ? 1 : undefined,
});

export const getEmails = async (filters: EmailListFilters) =>
  dataOf<EmailList>(await api.get("/email/messages", { params: toEmailListParams(filters) }));

export const getEmail = async (id: number) =>
  dataOf<EmailMessage>(await api.get(`/email/messages/${id}`, MAIL_SERVER));

export const getEmailAttachment = async (messageId: number, index: number, preview = false) =>
  (
    await api.get<Blob>(`/email/messages/${messageId}/attachments/${index}`, {
      ...MAIL_SERVER,
      params: preview ? { preview: 1 } : undefined,
      responseType: "blob",
    })
  ).data;

export const refreshEmails = async (account: EmailListFilters["account"]) =>
  dataOf<EmailRefreshResult>(await api.post("/email/refresh", { account }, MAIL_SERVER));

export const flagEmail = async (id: number, action: EmailFlagAction) =>
  dataOf<{ id: number; isRead: boolean; isStarred: boolean }>(
    await api.post(`/email/messages/${id}/flag`, { action }, MAIL_SERVER),
  );

export const moveEmail = async (id: number, to: EmailMoveTarget) =>
  dataOf<{ id: number; movedTo: string }>(await api.post(`/email/messages/${id}/move`, { to }, MAIL_SERVER));

export const purgeEmail = async (id: number) =>
  dataOf<{ id: number }>(await api.post(`/email/messages/${id}/purge`, {}, MAIL_SERVER));

export const getEmailDraft = async (id: number) =>
  dataOf<EmailDraft>(await api.get(`/email/drafts/${id}`));

export const saveEmailDraft = async (draft: EmailDraftPayload) =>
  dataOf<{ id: number }>(await api.post("/email/drafts", draft)).id;

export const deleteEmailDraft = async (id: number) => {
  await api.delete(`/email/drafts/${id}`);
};

export function toEmailForm(payload: EmailSendPayload): FormData {
  const form = new FormData();
  const fields: Record<string, string | number | undefined> = {
    to: payload.to,
    cc: payload.cc || undefined,
    bcc: payload.bcc || undefined,
    body: payload.body,
    request_key: payload.requestKey,
    draft_id: payload.draftId,
    ...(payload.kind === "compose"
      ? { account_id: payload.accountId, subject: payload.subject }
      : { kind: payload.kind, ignore_warning: payload.ignoreWarning ? 1 : undefined }),
  };
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined) form.append(key, String(value));
  });
  payload.files.forEach((file) => form.append("files", file));
  return form;
}

export const sendEmail = async (payload: EmailSendPayload) =>
  dataOf<EmailOutbox>(
    await api.post(
      payload.kind === "compose" ? "/email/compose" : `/email/messages/${payload.mailMessageId}/reply`,
      toEmailForm(payload),
      UPLOAD,
    ),
  );

export const getEmailOutbox = async (id: number) =>
  dataOf<EmailOutbox>(await api.get(`/email/outbox/${id}`));

type EmailErrorBody = {
  message?: string;
  code?: string;
  warning?: string;
  errors?: Record<string, string[]>;
};

export const emailErrorBody = (error: unknown): EmailErrorBody =>
  (axios.isAxiosError(error) && (error.response?.data as EmailErrorBody)) || {};

export function emailErrorText(error: unknown, fallback = "Terjadi masalah. Coba lagi sebentar."): string {
  const { errors, message } = emailErrorBody(error);
  return errors ? Object.values(errors).flat().join(" ") : message || fallback;
}
