import { getEmailAccounts, getEmails } from "@api/email";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { ReactNode } from "react";
import { useUnreadEmails } from "./email";

jest.mock("@api/email", () => ({
  getEmailAccounts: jest.fn(),
  getEmails: jest.fn(),
  emailErrorBody: (error: { code?: string } | null) => ({ code: error?.code }),
}));
jest.mock("./account", () => ({ useCurrentAccount: () => ({ data: { data: { id: "u1" } } }) }));

const render = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useUnreadEmails(), { wrapper });
};

describe("useUnreadEmails", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
  });

  it("counts the unread messages in the inbox", async () => {
    (getEmailAccounts as jest.Mock).mockResolvedValue([{ id: 8 }]);
    (getEmails as jest.Mock).mockResolvedValue({ folders: [{ key: "inbox", unread: 7 }, { key: "trash", unread: 2 }] });
    const { result } = render();
    await waitFor(() => expect(result.current).toBe(7));
  });

  it("asks about someone without a mailbox once a day", async () => {
    (getEmailAccounts as jest.Mock).mockRejectedValue({ code: "EMAIL_NOT_REGISTERED" });
    render();
    await waitFor(() => expect(localStorage.getItem("emailNoMailboxAt:u1")).not.toBeNull());
    render();
    expect(getEmailAccounts).toHaveBeenCalledTimes(1);

    localStorage.setItem("emailNoMailboxAt:u1", String(Date.now() - 25 * 60 * 60_000));
    render();
    await waitFor(() => expect(getEmailAccounts).toHaveBeenCalledTimes(2));
    expect(getEmails).not.toHaveBeenCalled();
  });

  it("keeps asking after an ordinary failure", async () => {
    (getEmailAccounts as jest.Mock).mockRejectedValue({ code: undefined });
    const { result } = render();
    await waitFor(() => expect(getEmailAccounts).toHaveBeenCalled());
    expect(result.current).toBe(0);
    expect(localStorage.getItem("emailNoMailboxAt:u1")).toBeNull();
  });
});
