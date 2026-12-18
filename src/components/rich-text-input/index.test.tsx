import { fireEvent, render, screen } from "@testing-library/react";
import RichTextEditor from "@components/rich-text-editor";
import RichTextInput from "./index";

jest.mock("next/navigation", () => ({
  useParams: () => ({ workspaceId: "workspace-1", boardId: "board-1" }),
}));

jest.mock("lucide-react", () => ({ Edit3: () => null }));

jest.mock("@components/rich-text-editor", () => jest.fn(() => null));

describe("RichTextInput mentions", () => {
  const users = [{ id: "user-1", username: "alice" }];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("forwards mention users when provided", () => {
    render(<RichTextInput value="Comment" onChange={jest.fn()} mentionUsers={users} />);

    fireEvent.click(screen.getByText("Comment"));

    expect(RichTextEditor).toHaveBeenCalledWith(
      expect.objectContaining({ mentionUsers: users }),
      expect.anything()
    );
  });

  it("keeps mention users absent when not provided", () => {
    render(<RichTextInput value="Comment" onChange={jest.fn()} />);

    fireEvent.click(screen.getByText("Comment"));

    expect(RichTextEditor).toHaveBeenCalledWith(
      expect.objectContaining({ mentionUsers: undefined }),
      expect.anything()
    );
  });
});
