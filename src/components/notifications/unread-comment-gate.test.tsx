import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useDispatch, useSelector } from "react-redux";
import { getUnreadCount } from "@api/notifications";
import { UnreadCommentGate } from "./unread-comment-gate";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("react-redux", () => ({
  useDispatch: jest.fn(),
  useSelector: jest.fn(),
}));

jest.mock("@api/notifications", () => ({
  getUnreadCount: jest.fn(),
}));

jest.mock("@hooks/account", () => ({
  useCurrentAccount: () => ({ data: { data: { id: "user-1" } } }),
}));

jest.mock("@utils/token-storage", () => ({
  __esModule: true,
  default: { clearTokens: jest.fn() },
}));

jest.mock("antd", () => ({
  Button: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
  Modal: ({ open, title, children }: any) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
      </div>
    ) : null,
}));

describe("UnreadCommentGate", () => {
  const dispatch = jest.fn();
  let state: any;

  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    state = {
      notificationState: {
        commentUnreadCount: 0,
        commentUnreadGroupCount: 0,
        commentGateEnabled: false,
        isReviewingComment: false,
      },
    };
    (useDispatch as unknown as jest.Mock).mockReturnValue(dispatch);
    (useSelector as unknown as jest.Mock).mockImplementation((selector) => selector(state));
  });

  it("locks only when the backend enables the gate and comments remain unread", async () => {
    (getUnreadCount as jest.Mock).mockResolvedValue({
      unreadCount: 2,
      generalUnreadCount: 0,
      commentUnreadCount: 2,
      commentUnreadGroupCount: 1,
      commentGateEnabled: true,
    });
    state.notificationState.commentUnreadCount = 2;
    state.notificationState.commentUnreadGroupCount = 1;
    state.notificationState.commentGateEnabled = true;

    render(<UnreadCommentGate />);

    expect(await screen.findByRole("dialog")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Lihat Comment" }));
    expect(dispatch).toHaveBeenCalledTimes(3);
  });

  it("defers the comment gate while Daily Activity access is locked", async () => {
    state.notificationState.commentUnreadCount = 2;
    state.notificationState.commentUnreadGroupCount = 1;
    state.notificationState.commentGateEnabled = true;
    (getUnreadCount as jest.Mock).mockResolvedValue({
      unreadCount: 2,
      generalUnreadCount: 0,
      commentUnreadCount: 2,
      commentUnreadGroupCount: 1,
      commentGateEnabled: true,
    });

    render(<UnreadCommentGate disabled />);

    await waitFor(() => expect(getUnreadCount).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("suppresses the gate during grace and refetches at expiry", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(Date.parse("2026-08-30T10:00:00.000Z"));
    window.localStorage.setItem(
      "ozzy_comment_review_grace:user-1",
      String(Date.now() + 1000),
    );
    state.notificationState.commentUnreadCount = 2;
    state.notificationState.commentUnreadGroupCount = 1;
    state.notificationState.commentGateEnabled = true;
    (getUnreadCount as jest.Mock).mockResolvedValue({
      unreadCount: 2,
      generalUnreadCount: 0,
      commentUnreadCount: 2,
      commentUnreadGroupCount: 1,
      commentGateEnabled: true,
    });

    render(<UnreadCommentGate />);
    expect((await screen.findAllByText(/Review window/)).length).toBeGreaterThan(0);
    expect(screen.queryByRole("dialog")).toBeNull();

    await act(async () => {
      jest.advanceTimersByTime(1001);
    });
    expect(getUnreadCount).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole("dialog")).not.toBeNull();
    jest.useRealTimers();
  });

  it("keeps the first deferral when gate eligibility temporarily changes", async () => {
    state.notificationState.commentUnreadCount = 2;
    state.notificationState.commentGateEnabled = true;
    (getUnreadCount as jest.Mock).mockResolvedValue({
      commentUnreadCount: 2, commentUnreadGroupCount: 1, commentGateEnabled: true,
    });
    const view = render(<UnreadCommentGate />);
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Tunda 3 menit" }));
    state.notificationState.commentGateEnabled = false;
    view.rerender(<UnreadCommentGate />);
    state.notificationState.commentGateEnabled = true;
    view.rerender(<UnreadCommentGate />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem("ozzy_comment_gate_deferral:user-1")!).count).toBe(1);
  });

  it("allows two deferrals and requires Comment on the third appearance", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(Date.parse("2026-08-31T10:00:00.000Z"));
    state.notificationState.commentUnreadCount = 2;
    state.notificationState.commentUnreadGroupCount = 1;
    state.notificationState.commentGateEnabled = true;
    (getUnreadCount as jest.Mock).mockResolvedValue({
      unreadCount: 2,
      generalUnreadCount: 0,
      commentUnreadCount: 2,
      commentUnreadGroupCount: 1,
      commentGateEnabled: true,
    });

    render(<UnreadCommentGate />);

    expect(await screen.findByText("Sisa tunda: 2 kali.", { exact: false })).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tunda 3 menit" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await act(async () => jest.advanceTimersByTime(180_001));
    expect(await screen.findByText("Sisa tunda: 1 kali.", { exact: false })).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tunda 3 menit" }));

    await act(async () => jest.advanceTimersByTime(180_001));
    expect(await screen.findByText("Batas tunda habis. Buka Comment untuk melanjutkan.")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Tunda 3 menit" })).toBeNull();
    expect(screen.getByRole("button", { name: "Lihat Comment" })).not.toBeNull();
    jest.useRealTimers();
  });

  it("resets the deferral quota after all comments are read", async () => {
    window.localStorage.setItem(
      "ozzy_comment_gate_deferral:user-1",
      JSON.stringify({ count: 2, expiry: 0 }),
    );
    (getUnreadCount as jest.Mock).mockResolvedValue({
      unreadCount: 0,
      generalUnreadCount: 0,
      commentUnreadCount: 0,
      commentUnreadGroupCount: 0,
      commentGateEnabled: true,
    });

    render(<UnreadCommentGate />);

    await waitFor(() => expect(getUnreadCount).toHaveBeenCalled());
    await waitFor(() => expect(
      window.localStorage.getItem("ozzy_comment_gate_deferral:user-1"),
    ).toBeNull());
  });

  it("keeps the gate visible from a known unread count when refresh fails", async () => {
    state.notificationState.commentUnreadCount = 2;
    state.notificationState.commentUnreadGroupCount = 1;
    state.notificationState.commentGateEnabled = true;
    (getUnreadCount as jest.Mock).mockRejectedValue(new Error("offline"));

    render(<UnreadCommentGate />);

    await waitFor(() => expect(getUnreadCount).toHaveBeenCalled());
    expect(await screen.findByRole("dialog")).not.toBeNull();
  });

  it("fails open when a count refresh fails and there is no cached unread count", async () => {
    (getUnreadCount as jest.Mock).mockRejectedValue(new Error("offline"));

    render(<UnreadCommentGate />);

    await waitFor(() => expect(getUnreadCount).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
