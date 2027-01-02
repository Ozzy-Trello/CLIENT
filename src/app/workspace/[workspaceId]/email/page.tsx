"use client";

import { emailErrorText, getEmailDraft } from "@api/email";
import EmailComposer from "@components/email/email-composer";
import EmailFilters from "@components/email/email-filters";
import EmailFolders from "@components/email/email-folders";
import { ComposerStart, NEW_EMAIL } from "@components/email/email-format";
import EmailList from "@components/email/email-list";
import EmailMessage from "@components/email/email-message";
import EmailNoAccess from "@components/email/email-no-access";
import { useCurrentAccount } from "@hooks/account";
import { useEmailAccounts, useEmails, useFlagEmail, useRefreshEmails } from "@hooks/email";
import { EmailDraft, EmailListFilters, EmailRow } from "@myTypes/email";
import { Alert, Button, Select, Skeleton, Typography, message } from "antd";
import { PenLine, RefreshCcw } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

const FIRST_VIEW: EmailListFilters = { account: "all", folder: "inbox", page: 1 };

export default function EmailPage() {
  const router = useRouter();
  const pathname = usePathname();
  // The open message lives in the URL, so the browser's back button returns to the list.
  const messageId = Number(useSearchParams().get("message")) || null;
  const [filters, setFilters] = useState(FIRST_VIEW);
  const [composer, setComposer] = useState<ComposerStart | null>(null);
  const [replyDraft, setReplyDraft] = useState<EmailDraft>();

  const isSuperAdmin = useCurrentAccount().data?.data?.role?.name === "Super Admin";
  const accountsQuery = useEmailAccounts();
  const accounts = accountsQuery.data ?? [];
  const list = useEmails(filters, accounts.length > 0);
  const refresh = useRefreshEmails();
  const flag = useFlagEmail();

  if (accountsQuery.isPending) return <Skeleton active className="p-6" />;
  if (!accounts.length) {
    return (
      <EmailNoAccess
        error={accountsQuery.error}
        isSuperAdmin={isSuperAdmin}
        onRetry={() => accountsQuery.refetch()}
        retrying={accountsQuery.isFetching}
      />
    );
  }

  const senders = accounts.filter(({ canSend }) => canSend);
  const canWrite = (accountId?: number) => senders.some(({ id }) => id === accountId);
  const { sync } = list.data ?? {};

  const showList = () => {
    setComposer(null);
    setReplyDraft(undefined);
    if (messageId) router.push(pathname);
  };
  const filter = (changes: Partial<EmailListFilters>) => {
    setFilters((current) => ({ ...current, page: 1, ...changes }));
    showList();
  };
  /** Another folder starts without the search and filters of the last one. */
  const openFolder = (folder: string) => {
    setFilters(({ account }) => ({ account, folder, page: 1 }));
    showList();
  };
  const compose = () => {
    showList();
    setComposer({ ...NEW_EMAIL, accountId: senders.find(({ id }) => id === filters.account)?.id });
  };

  const openDraft = async (id: number) => {
    try {
      const draft = await getEmailDraft(id);
      if (draft.kind === "compose") {
        setComposer({ ...draft, draftId: draft.id, messageId: null });
      } else if (draft.mailMessageId) {
        setReplyDraft(draft);
        router.push(`${pathname}?message=${draft.mailMessageId}`);
      } else {
        message.error("Email asal draft ini sudah tidak ada.");
      }
    } catch (error) {
      message.error(emailErrorText(error, "Draft tidak bisa dibuka."));
    }
  };
  const open = (row: EmailRow) => {
    if (row.draft) return void openDraft(row.id);
    setReplyDraft(undefined);
    router.push(`${pathname}?message=${row.id}`);
  };

  const refreshNow = () =>
    refresh.mutate(filters.account, {
      onSuccess: ({ failed, synced }) => {
        if (failed) message.warning("Sebagian akun gagal disinkronkan.");
        else if (!synced) message.info("Baru saja disinkronkan. Coba lagi sebentar.");
      },
      onError: (error) => message.error(emailErrorText(error)),
    });

  return (
    <div className="flex min-w-0 flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Typography.Title level={2} className="!m-0">Email</Typography.Title>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Select
            aria-label="Akun email"
            value={filters.account}
            onChange={(account) => filter({ account })}
            options={[
              { value: "all" as const, label: "Semua akun" },
              ...accounts.map(({ id, email }) => ({ value: id, label: email })),
            ]}
            className="min-w-0 flex-1 sm:!w-64 sm:flex-none"
          />
          <Button icon={<RefreshCcw size={16} />} loading={refresh.isPending} onClick={refreshNow}>Refresh</Button>
          {senders.length > 0 && (
            <Button
              type="primary"
              icon={<PenLine size={16} />}
              disabled={filters.account !== "all" && !canWrite(filters.account)}
              onClick={compose}
            >
              Tulis
            </Button>
          )}
        </div>
      </div>

      {sync?.error && (
        <Alert type="warning" showIcon message="Sinkronisasi email sedang bermasalah. Pesan yang tampil bisa belum terbaru." />
      )}
      {sync?.incomplete && (
        <Alert
          type="info"
          showIcon
          message={`Riwayat belum lengkap: ${sync.incomplete.synced} dari ${sync.incomplete.total} pesan sudah ditarik.`}
        />
      )}

      <div className="grid gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <EmailFolders
            folders={list.data?.folders ?? []}
            selected={filters.folder}
            onSelect={openFolder}
          />
          {sync && (
            <Typography.Text type="secondary" className="px-1 text-xs">
              {sync.last ? `Diperbarui ${sync.last}` : "Belum pernah disinkronkan"}
            </Typography.Text>
          )}
        </div>

        <div className="min-w-0 rounded-lg border border-solid border-gray-200 bg-white">
          {composer ? (
            <div className="p-4">
              <Typography.Title level={4} className="!mt-0">Email baru</Typography.Title>
              <EmailComposer
                key={composer.draftId ?? "new"}
                start={composer}
                accounts={senders}
                onClose={() => setComposer(null)}
              />
            </div>
          ) : messageId ? (
            <EmailMessage key={messageId} id={messageId} accounts={accounts} draft={replyDraft} onBack={showList} />
          ) : (
            <>
              <EmailFilters value={filters} onChange={filter} />
              {list.isError ? (
                <Alert
                  type="error"
                  showIcon
                  message={emailErrorText(list.error, "Gagal memuat pesan.")}
                  action={<Button onClick={() => list.refetch()}>Coba lagi</Button>}
                  className="!m-3"
                />
              ) : (
                <EmailList
                  data={list.data}
                  loading={list.isPending}
                  showAccount={filters.account === "all" && accounts.length > 1}
                  canStar={(row) => canWrite(row.accountId)}
                  onOpen={open}
                  onStar={(row) =>
                    flag.mutate(
                      { id: row.id, action: row.isStarred ? "unstar" : "star" },
                      { onError: (error) => void message.error(emailErrorText(error)) },
                    )
                  }
                  onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
