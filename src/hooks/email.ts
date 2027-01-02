import {
  emailErrorBody,
  flagEmail,
  getEmail,
  getEmailAccounts,
  getEmailMailboxes,
  getEmailOutbox,
  getEmails,
  moveEmail,
  purgeEmail,
  refreshEmails,
} from "@api/email";
import { queryKeys } from "@constants/query-keys";
import {
  EmailFlagAction,
  EmailList,
  EmailListFilters,
  EmailMessage,
  EmailMoveTarget,
  EmailOutbox,
} from "@myTypes/email";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useCurrentAccount } from "./account";

const LIST_REFRESH_MS = 60_000;
const OUTBOX_POLL_MS = 3_000;
const NO_MAILBOX_RECHECK_MS = 24 * 60 * 60_000;
const NO_MAILBOX_CODES = ["EMAIL_NOT_REGISTERED", "EMAIL_FORBIDDEN"];

/** What the email page opens with. The unread count reads the same list, so they share one request. */
export const INBOX: EmailListFilters = { account: "all", folder: "inbox", page: 1 };

export const isEmailPending = (outbox?: EmailOutbox | null) =>
  outbox?.status === "queued" || outbox?.status === "sending";

export const useEmailAccounts = () =>
  useQuery({ queryKey: queryKeys.email.accounts, queryFn: getEmailAccounts, refetchOnMount: true });

export const useEmailMailboxes = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.email.mailboxes, queryFn: getEmailMailboxes, enabled });

export const useEmails = (filters: EmailListFilters, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.email.list(filters),
    queryFn: () => getEmails(filters),
    enabled,
    placeholderData: keepPreviousData,
    refetchOnMount: true,
    refetchInterval: LIST_REFRESH_MS,
  });

export const useEmail = (id: number) =>
  useQuery({ queryKey: queryKeys.email.message(id), queryFn: () => getEmail(id), refetchOnMount: true });

/**
 * Unread messages in the inboxes of the current user, for the menu. The
 * warehouse logs every request from someone without a mailbox as a failed
 * sign-in, so those people are asked about only once a day; opening the email
 * page checks again right away.
 */
export const useUnreadEmails = () => {
  const userId = useCurrentAccount().data?.data?.id;
  const noMailboxKey = `emailNoMailboxAt:${userId}`;
  const checkedAt = userId ? Number(localStorage.getItem(noMailboxKey)) : 0;
  const { data: accounts, error } = useQuery({
    queryKey: queryKeys.email.accounts,
    queryFn: getEmailAccounts,
    enabled: Boolean(userId) && Date.now() - checkedAt > NO_MAILBOX_RECHECK_MS,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (accounts) localStorage.removeItem(noMailboxKey);
    else if (NO_MAILBOX_CODES.includes(emailErrorBody(error).code ?? "")) {
      localStorage.setItem(noMailboxKey, String(Date.now()));
    }
  }, [accounts, error, noMailboxKey]);

  const { data: inbox } = useEmails(INBOX, Boolean(accounts?.length));
  return inbox?.folders.find(({ key }) => key === INBOX.folder)?.unread ?? 0;
};

/** Follows a sent email until the warehouse knows how it ended. */
export const useEmailOutbox = (sent: EmailOutbox | null) =>
  useQuery({
    queryKey: queryKeys.email.outbox(sent?.id ?? 0),
    queryFn: () => getEmailOutbox(sent!.id),
    enabled: isEmailPending(sent),
    refetchInterval: ({ state }) => (state.data && !isEmailPending(state.data) ? false : OUTBOX_POLL_MS),
  });

export const useRefreshEmails = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refreshEmails,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.email.lists }),
  });
};

export const useFlagEmail = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: EmailFlagAction }) => flagEmail(id, action),
    onSuccess: ({ id, isRead, isStarred }) => {
      queryClient.setQueriesData<EmailList>({ queryKey: queryKeys.email.lists }, (list) =>
        list && {
          ...list,
          messages: list.messages.map((row) => (row.id === id && !row.draft ? { ...row, isRead, isStarred } : row)),
        },
      );
      queryClient.setQueryData<EmailMessage>(
        queryKeys.email.message(id),
        (message) => message && { ...message, isStarred },
      );
      return queryClient.invalidateQueries({ queryKey: queryKeys.email.lists });
    },
  });
};

/** Moves a message, or deletes it for good when there is no target. */
export const useMoveEmail = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, to }: { id: number; to: EmailMoveTarget | null }) => {
      await (to ? moveEmail(id, to) : purgeEmail(id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.email.lists }),
  });
};
