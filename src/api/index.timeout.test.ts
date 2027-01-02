import { api } from "./index";

jest.mock("camelcase-keys", () => ({ __esModule: true, default: (value: unknown) => value }));
jest.mock("snakecase-keys", () => ({ __esModule: true, default: (value: unknown) => value }));

const timeoutOf = async (data: unknown, timeout?: number) => {
  let used: number | undefined;
  await api.post("/file", data, {
    ...(timeout === undefined ? {} : { timeout }),
    adapter: async (config) => {
      used = config.timeout;
      return { data: {}, status: 200, statusText: "OK", headers: {}, config };
    },
  });
  return used;
};

describe("request timeout", () => {
  it("gives uploads ten minutes and keeps other requests at 30 seconds", async () => {
    expect(await timeoutOf(new FormData())).toBe(600_000);
    expect(await timeoutOf({ name: "x" })).toBe(30_000);
  });

  it("keeps a timeout the caller chose", async () => {
    expect(await timeoutOf(new FormData(), 90_000)).toBe(90_000);
  });
});
