import { deleteEmailDraft, emailErrorBody, emailErrorText, saveEmailDraft, sendEmail } from "@api/email";
import { queryKeys } from "@constants/query-keys";
import { isEmailPending, useEmailOutbox } from "@hooks/email";
import { EmailAccount, EmailOutbox } from "@myTypes/email";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Input, Modal, Select, Tag, Typography, message } from "antd";
import { Paperclip, Send, Trash2 } from "lucide-react";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { v4 as uuid } from "uuid";
import EmailEditor from "./email-editor";
import { ComposerStart, filesError, formatBytes, isEmptyHtml, splitAddresses } from "./email-format";

const AUTOSAVE_MS = 5_000;

type Props = {
  start: ComposerStart;
  /** Accounts the user may send from. */
  accounts: EmailAccount[];
  onClose: () => void;
};

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-start gap-2">
    <Typography.Text type="secondary" className="w-14 shrink-0 pt-1">{label}</Typography.Text>
    <div className="min-w-0 flex-1">{children}</div>
  </div>
);

const AddressInput = ({ label, value, onChange, disabled }: {
  label: string; value: string[]; onChange: (value: string[]) => void; disabled: boolean;
}) => (
  <Select
    mode="tags"
    open={false}
    suffixIcon={null}
    aria-label={label}
    value={value}
    onChange={(next: string[]) => onChange(next.flatMap(splitAddresses))}
    tokenSeparators={[",", ";", " "]}
    placeholder="nama@email.com"
    disabled={disabled}
    className="w-full"
  />
);

/** Writes a new email, a reply or a forward, and saves it as a draft along the way. */
export default function EmailComposer({ start, accounts, onClose }: Props) {
  const queryClient = useQueryClient();
  const [accountId, setAccountId] = useState(start.accountId ?? (accounts.length === 1 ? accounts[0].id : undefined));
  const [to, setTo] = useState(splitAddresses(start.to));
  const [cc, setCc] = useState(splitAddresses(start.cc));
  const [bcc, setBcc] = useState(splitAddresses(start.bcc));
  const [showCopies, setShowCopies] = useState(Boolean(start.cc || start.bcc));
  const [subject, setSubject] = useState(start.subject);
  const [body, setBody] = useState(start.body);
  const [files, setFiles] = useState<File[]>([]);
  const [edits, setEdits] = useState(0);
  const [draftId, setDraftId] = useState(start.draftId);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState<EmailOutbox | null>(null);

  const draftIdRef = useRef(start.draftId);
  const savedEditsRef = useRef(0);
  const savingRef = useRef<Promise<void>>(Promise.resolve());
  const requestKeyRef = useRef(uuid());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const outbox = useEmailOutbox(sent).data ?? sent;
  // "check" means the server may have sent it, so a second try could send it twice.
  const locked = submitting || isEmailPending(outbox) || outbox?.status === "check";
  const isNew = start.kind === "compose";
  const content = {
    accountId, kind: start.kind, mailMessageId: start.messageId,
    to: to.join(", "), cc: cc.join(", "), bcc: bcc.join(", "), subject, body,
  };
  const contentRef = useRef(content);
  contentRef.current = content;

  const edited = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setError("");
    setEdits((count) => count + 1);
  };

  const refreshLists = useCallback(
    () => queryClient.invalidateQueries({ queryKey: queryKeys.email.lists }),
    [queryClient],
  );

  /** Saves run one after another, so two of them never create two drafts. */
  const saveDraft = useCallback((upTo: number, byHand: boolean) => {
    savingRef.current = savingRef.current.then(async () => {
      const { accountId: from, ...rest } = contentRef.current;
      if (!from) {
        if (byHand) setError("Pilih akun pengirim dulu.");
        return;
      }
      try {
        const id = await saveEmailDraft({ ...rest, accountId: from, id: draftIdRef.current });
        draftIdRef.current = id;
        savedEditsRef.current = upTo;
        setDraftId(id);
        setNote(byHand ? "Draft tersimpan." : "Draft tersimpan otomatis.");
        void refreshLists();
      } catch (reason) {
        setNote("");
        if (byHand) setError(emailErrorText(reason, "Draft gagal disimpan."));
      }
    });
    return savingRef.current;
  }, [refreshLists]);

  useEffect(() => {
    if (locked || edits === savedEditsRef.current) return;
    const timer = setTimeout(() => void saveDraft(edits, false), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [edits, locked, saveDraft]);

  const finishedStatus = outbox?.status;
  useEffect(() => {
    if (finishedStatus === "failed") requestKeyRef.current = uuid();
    if (finishedStatus !== "sent") return;
    message.success("Email terkirim.");
    void refreshLists();
    if (start.messageId) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.email.message(start.messageId) });
    }
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the outcome of the send matters
  }, [finishedStatus]);

  const send = async (ignoreWarning = false) => {
    setSubmitting(true);
    setError("");
    setSent(null);
    await savingRef.current;
    try {
      setSent(await sendEmail({
        ...content, accountId: accountId!, files, ignoreWarning,
        draftId: draftIdRef.current, requestKey: requestKeyRef.current,
      }));
      setNote("");
    } catch (reason) {
      const { warning } = emailErrorBody(reason);
      if (warning) {
        Modal.confirm({
          title: "Periksa dulu", content: `${warning} Tetap kirim balasan ini?`,
          okText: "Ya, tetap kirim", cancelText: "Batal", onOk: () => void send(true),
        });
      } else {
        setError(emailErrorText(reason, "Email belum terkirim. Coba lagi sebentar."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const confirmSend = () => {
    const sender = accounts.find((account) => account.id === accountId);
    const problem =
      (!sender && "Pilih akun pengirim dulu.") ||
      (!to.length && "Isi tujuan dulu.") ||
      (isNew && !subject.trim() && "Isi judul dulu.") ||
      (isEmptyHtml(body) && "Isi pesan dulu.") ||
      filesError(files);
    if (problem) {
      setError(problem);
      return;
    }
    Modal.confirm({
      title: "Kirim email?",
      content: (
        <div className="flex flex-col gap-1 break-words">
          <span>Dari: <b>{sender!.email}</b></span>
          <span>Kepada: {to.join(", ")}</span>
          {cc.length > 0 && <span>Cc: {cc.join(", ")}</span>}
          {bcc.length > 0 && <span>Bcc: {bcc.join(", ")}</span>}
          {files.length > 0 && <span>Lampiran: {files.map((file) => file.name).join(", ")}</span>}
        </div>
      ),
      okText: "Ya, kirim",
      cancelText: "Batal",
      onOk: () => void send(),
    });
  };

  const close = () => {
    if (!locked && edits !== savedEditsRef.current) void saveDraft(edits, false);
    onClose();
  };

  const discard = async () => {
    await savingRef.current;
    try {
      if (draftIdRef.current) await deleteEmailDraft(draftIdRef.current);
      void refreshLists();
      onClose();
    } catch (reason) {
      setError(emailErrorText(reason, "Draft gagal dihapus."));
    }
  };

  const addFiles = (picked: File[]) => {
    const next = [...files, ...picked.filter((file) => !files.some((f) => f.name === file.name && f.size === file.size))];
    setFiles(next);
    setError(filesError(next) ?? "");
  };

  return (
    <section aria-label="Tulis email" className="flex flex-col gap-3">
      <Field label="Dari">
        {isNew && accounts.length > 1 ? (
          <Select
            aria-label="Dari"
            value={accountId}
            onChange={edited(setAccountId)}
            options={accounts.map(({ id, email }) => ({ value: id, label: email }))}
            placeholder="Pilih akun pengirim"
            disabled={locked}
            className="w-full"
          />
        ) : (
          <Typography.Text className="block pt-1">{accounts.find(({ id }) => id === accountId)?.email}</Typography.Text>
        )}
      </Field>
      <Field label="Kepada">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1"><AddressInput label="Kepada" value={to} onChange={edited(setTo)} disabled={locked} /></div>
          {!showCopies && <Button type="text" onClick={() => setShowCopies(true)}>Cc/Bcc</Button>}
        </div>
      </Field>
      {showCopies && (
        <>
          <Field label="Cc"><AddressInput label="Cc" value={cc} onChange={edited(setCc)} disabled={locked} /></Field>
          <Field label="Bcc"><AddressInput label="Bcc" value={bcc} onChange={edited(setBcc)} disabled={locked} /></Field>
        </>
      )}
      <Field label="Judul">
        {isNew ? (
          <Input
            aria-label="Judul"
            value={subject}
            maxLength={300}
            onChange={(event) => edited(setSubject)(event.target.value)}
            disabled={locked}
          />
        ) : (
          <Typography.Text className="block pt-1">{subject}</Typography.Text>
        )}
      </Field>
      {start.kind === "forward" && (
        <Typography.Text type="secondary">Lampiran dari email asli tidak ikut diteruskan.</Typography.Text>
      )}
      <EmailEditor
        value={body}
        readOnly={locked}
        onChange={(html, byUser) => (byUser ? edited(setBody) : setBody)(html)}
      />

      {files.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {files.map((file) => (
            <Tag
              key={`${file.name}-${file.size}`}
              closable={!locked}
              onClose={() => {
                const next = files.filter((item) => item !== file);
                setFiles(next);
                setError(filesError(next) ?? "");
              }}
            >
              {file.name} · {formatBytes(file.size)}
            </Tag>
          ))}
        </div>
      )}

      {error && <Alert type="error" showIcon message={error} />}
      {outbox?.status === "failed" && (
        <Alert type="error" showIcon message="Email gagal dikirim" description={outbox.error} />
      )}
      {outbox?.status === "check" && (
        <Alert
          type="warning"
          showIcon
          message="Belum pasti terkirim"
          description="Cek folder Terkirim dulu sebelum mengirim lagi, supaya email tidak terkirim dua kali."
        />
      )}
      {isEmailPending(outbox) && <Alert type="info" showIcon message={outbox?.label} />}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="primary"
          icon={<Send size={16} />}
          loading={submitting || isEmailPending(outbox)}
          disabled={locked}
          onClick={confirmSend}
        >
          Kirim
        </Button>
        <Button icon={<Paperclip size={16} />} disabled={locked} onClick={() => fileInputRef.current?.click()}>
          Lampirkan
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          hidden
          onChange={(event) => {
            addFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
        <Button disabled={locked} onClick={() => void saveDraft(edits, true)}>Simpan draft</Button>
        {draftId && (
          <Button danger icon={<Trash2 size={16} />} disabled={locked} onClick={() => void discard()}>
            Hapus draft
          </Button>
        )}
        <Button type="text" onClick={close}>Tutup</Button>
        {note && <Typography.Text type="secondary" aria-live="polite">{note}</Typography.Text>}
      </div>
    </section>
  );
}
