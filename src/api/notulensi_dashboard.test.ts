import { getNotulensiDashboard, getNotulensiDashboardSettings, updateNotulensiDashboardSettings } from "./notulensi";
import { api } from ".";

jest.mock(".", () => ({
  api: { get: jest.fn(), put: jest.fn() },
}));

const mockApi = api as jest.Mocked<typeof api>;

describe("Notulensi dashboard API", () => {
  beforeEach(() => jest.clearAllMocks());

  it("sends the selected date range and optional division", async () => {
    mockApi.get.mockResolvedValue({ data: { data: {} } });
    await getNotulensiDashboard("workspace-1", { from: "2026-11-01", to: "2026-11-30", divisionId: "division-1" });
    expect(mockApi.get).toHaveBeenCalledWith("/workspace/workspace-1/notulensi/dashboard", {
      params: { from: "2026-11-01", to: "2026-11-30", division_id: "division-1" },
    });
  });

  it("loads settings and sends admin setting updates", async () => {
    mockApi.get.mockResolvedValue({ data: { settings: {}, canEdit: true } });
    mockApi.put.mockResolvedValue({ data: { settings: {} } });
    await getNotulensiDashboardSettings("workspace-1");
    await updateNotulensiDashboardSettings("workspace-1", { idleDays: 3, saturdayIsWorking: true });
    expect(mockApi.get).toHaveBeenCalledWith("/workspace/workspace-1/notulensi/dashboard/settings");
    expect(mockApi.put).toHaveBeenCalledWith("/workspace/workspace-1/notulensi/dashboard/settings", { idleDays: 3, saturdayIsWorking: true });
  });
});
