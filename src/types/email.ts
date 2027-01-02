export type EmailAccount = {
  id: number;
  email: string;
  name: string;
  canSend: boolean;
};

export type EmailMailbox = Pick<EmailAccount, "id" | "email" | "name">;

export type EmailFolder = {
  /** inbox, starred, sent, drafts, archive, spam, trash, or `f<id>` for any other folder. */
  key: string;
  label: string;
  total: number;
  unread: number;
};

export type EmailRow = {
  id: number;
  /** Set on the rows of the draft folder, whose id is a draft id. */
  draft?: boolean;
  accountId?: number;
  accountEmail: string;
  from: string;
  fromEmail: string | null;
  subject: string;
  time: string;
  isRead: boolean;
  isStarred: boolean;
  hasAttachment: boolean;
};

export type EmailSync = {
  last: string | null;
  stale: boolean;
  error: boolean;
  incomplete: { synced: number; total: number } | null;
};

export type EmailList = {
  folders: EmailFolder[];
  messages: EmailRow[];
  page: number;
  pages: number;
  total: number;
  sync: EmailSync | null;
};

export type EmailListFilters = {
  account: "all" | number;
  folder: string;
  page: number;
  q?: string;
  fromDate?: string;
  toDate?: string;
  unread?: boolean;
  attach?: boolean;
};

export type EmailAttachment = {
  name: string;
  size: number;
  /** Why the file cannot be downloaded. */
  blocked: string | null;
  /** MIME type when the file can be shown in the browser. */
  preview: string | null;
};

export type EmailMessage = {
  id: number;
  accountId: number;
  account: string;
  canWrite: boolean;
  folderRole: string | null;
  isStarred: boolean;
  shared: boolean;
  subject: string;
  from: string;
  to: string | null;
  date: string | null;
  html: string | null;
  text: string | null;
  attachments: EmailAttachment[];
  opened: string;
  replies: string[];
  replyTo: string;
  replyAll: { to: string; cc: string };
  /** The message as plain text, for quoting in a forward. */
  quote: string;
};

export type EmailFlagAction = "read" | "unread" | "star" | "unstar";
export type EmailMoveTarget = "inbox" | "archive" | "spam" | "trash";
export type EmailKind = "compose" | "reply" | "reply_all" | "forward";

export type EmailDraft = {
  id: number;
  accountId: number;
  kind: EmailKind;
  mailMessageId: number | null;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
};

export type EmailDraftPayload = Omit<EmailDraft, "id"> & { id?: number };

export type EmailSendPayload = Omit<EmailDraftPayload, "id"> & {
  draftId?: number;
  /** Repeating a send with the same key never sends the email twice. */
  requestKey: string;
  ignoreWarning?: boolean;
  files: File[];
};

export type EmailOutbox = {
  id: number;
  status: "queued" | "sending" | "sent" | "failed" | "check";
  label: string;
  error: string | null;
};

export type EmailRefreshResult = { synced: number; failed: number; waiting: number };
