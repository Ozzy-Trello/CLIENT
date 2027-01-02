import { emailErrorText } from "@api/email";
import { useEmail, useFlagEmail, useMoveEmail } from "@hooks/email";
import { EmailAccount, EmailDraft, EmailFlagAction, EmailMessage as Message, EmailMoveTarget } from "@myTypes/email";
import { Alert, Button, Popconfirm, Skeleton, Tooltip, Typography, message as toast } from "antd";
import {
  Archive, ArrowLeft, Forward, Inbox, LucideIcon, MailOpen, OctagonAlert, Reply, ReplyAll, Star, Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import EmailAttachments from "./email-attachments";
import EmailBodyFrame from "./email-body-frame";
import EmailComposer from "./email-composer";
import { ComposerStart, replySubject, splitAddresses, startReply } from "./email-format";

const MOVES: { to: EmailMoveTarget; label: string; icon: LucideIcon; from: (role: string | null) => boolean }[] = [
  { to: "inbox", label: "Ke Kotak Masuk", icon: Inbox, from: (role) => ["archive", "spam", "trash"].includes(role ?? "") },
  { to: "archive", label: "Arsipkan", icon: Archive, from: (role) => role !== "archive" && role !== "trash" },
  { to: "spam", label: "Spam", icon: OctagonAlert, from: (role) => role === "inbox" },
  { to: "trash", label: "Buang ke Sampah", icon: Trash2, from: (role) => role !== "trash" },
];

type Props = {
  id: number;
  accounts: EmailAccount[];
  /** A saved reply or forward to continue. */
  draft?: EmailDraft;
  onBack: () => void;
};

const draftStart = (draft: EmailDraft, message: Message): ComposerStart => ({
  ...draft,
  draftId: draft.id,
  messageId: message.id,
  subject: replySubject(draft.kind, message.subject),
});

export default function EmailMessage({ id, accounts, draft, onBack }: Props) {
  const { data: message, isPending, error, refetch, isFetching } = useEmail(id);
  const flag = useFlagEmail();
  const move = useMoveEmail();
  const [composer, setComposer] = useState<ComposerStart | null>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const preparedRef = useRef(false);

  const showError = (reason: unknown) => void toast.error(emailErrorText(reason));
  const mark = (action: EmailFlagAction, done?: () => void) =>
    flag.mutate({ id, action }, { onSuccess: done, onError: showError });

  useEffect(() => {
    if (!message || preparedRef.current) return;
    preparedRef.current = true;
    // The warehouse leaves a message unread when it is opened through its API.
    if (message.canWrite) flag.mutate({ id, action: "read" });
    if (draft) setComposer(draftStart(draft, message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opened message
  }, [message]);

  useEffect(() => {
    if (composer) composerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [composer]);

  const back = <Button type="text" icon={<ArrowLeft size={16} />} onClick={onBack}>Kembali</Button>;

  if (isPending) return <div className="p-4">{back}<Skeleton active className="mt-4" /></div>;
  if (!message) {
    return (
      <div className="flex flex-col items-start gap-4 p-4">
        {back}
        <Alert
          type="error"
          showIcon
          message={emailErrorText(error, "Pesan tidak bisa dibuka.")}
          action={<Button loading={isFetching} onClick={() => refetch()}>Coba lagi</Button>}
          className="w-full"
        />
      </div>
    );
  }

  const moveTo = (to: EmailMoveTarget | null, done: string) =>
    move.mutate({ id, to }, { onSuccess: () => { toast.success(done); onBack(); }, onError: showError });
  const manyRecipients = splitAddresses(message.replyAll.to).length > 1 || Boolean(message.replyAll.cc);

  return (
    <article className="flex min-w-0 flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {back}
        {message.canWrite && (
          <div className="flex flex-wrap items-center gap-1">
            <Tooltip title={message.isStarred ? "Hapus bintang" : "Beri bintang"}>
              <Button
                type="text"
                aria-label={message.isStarred ? "Hapus bintang" : "Beri bintang"}
                icon={<Star size={16} className={message.isStarred ? "fill-amber-400 text-amber-400" : ""} />}
                onClick={() => mark(message.isStarred ? "unstar" : "star")}
              />
            </Tooltip>
            <Tooltip title="Tandai belum dibaca">
              <Button
                type="text"
                aria-label="Tandai belum dibaca"
                icon={<MailOpen size={16} />}
                onClick={() => mark("unread", onBack)}
              />
            </Tooltip>
            {MOVES.filter(({ from }) => from(message.folderRole)).map(({ to, label, icon: Icon }) => (
              <Tooltip key={to} title={label}>
                <Button
                  type="text"
                  aria-label={label}
                  icon={<Icon size={16} />}
                  disabled={move.isPending}
                  onClick={() => moveTo(to, "Pesan dipindah. Muncul di folder tujuan setelah sinkron berikutnya.")}
                />
              </Tooltip>
            ))}
            {message.folderRole === "trash" && (
              <Popconfirm
                title="Hapus permanen?"
                description="Pesan tidak bisa dikembalikan."
                okText="Hapus"
                okButtonProps={{ danger: true }}
                cancelText="Batal"
                onConfirm={() => moveTo(null, "Pesan dihapus permanen.")}
              >
                <Button danger type="text" icon={<Trash2 size={16} />} loading={move.isPending}>Hapus permanen</Button>
              </Popconfirm>
            )}
          </div>
        )}
      </div>

      <header className="flex flex-col gap-1">
        <Typography.Title level={4} className="!m-0 break-words">{message.subject}</Typography.Title>
        <Typography.Text className="break-words">Dari: {message.from}</Typography.Text>
        <Typography.Text type="secondary" className="break-words">Kepada: {message.to || "-"}</Typography.Text>
        <Typography.Text type="secondary">{message.date ?? "-"} · {message.account}</Typography.Text>
      </header>

      {message.html !== null ? (
        <EmailBodyFrame html={message.html} />
      ) : (
        <div className="whitespace-pre-wrap break-words rounded-lg border border-solid border-gray-200 p-4">{message.text}</div>
      )}

      <EmailAttachments messageId={message.id} files={message.attachments} />

      {message.replies.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {message.replies.map((reply, index) => (
            <li key={index}><Typography.Text type="secondary">{reply}</Typography.Text></li>
          ))}
        </ul>
      )}

      {!message.canWrite ? (
        <Alert type="info" showIcon message="Akun ini hanya bisa dibaca. Membalas dan meneruskan tidak tersedia." />
      ) : composer ? (
        <div ref={composerRef} className="border-0 border-t border-solid border-gray-200 pt-4">
          <EmailComposer
            key={`${composer.kind}-${composer.draftId ?? "new"}`}
            start={composer}
            accounts={accounts.filter(({ id: accountId }) => accountId === message.accountId)}
            onClose={() => setComposer(null)}
          />
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button type="primary" icon={<Reply size={16} />} onClick={() => setComposer(startReply(message, "reply"))}>Balas</Button>
          {manyRecipients && (
            <Button icon={<ReplyAll size={16} />} onClick={() => setComposer(startReply(message, "reply_all"))}>Balas semua</Button>
          )}
          <Button icon={<Forward size={16} />} onClick={() => setComposer(startReply(message, "forward"))}>Teruskan</Button>
        </div>
      )}
    </article>
  );
}
