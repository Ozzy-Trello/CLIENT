import {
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

const LIST_REFRESH_MS = 60_000;
const OUTBOX_POLL_MS = 3_000;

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
