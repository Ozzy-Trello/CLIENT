import { message } from "antd";
import { showAutomationToast } from "./automation-toast";

jest.mock("antd", () => ({ message: { info: jest.fn() } }));

it("suppresses duplicate deliveries but allows a different destination and later moves", () => {
  const now = jest.spyOn(Date, "now").mockReturnValue(10000);
  const config = { cardId: "card-1", eventKey: "move:card-1:list-2" };
  showAutomationToast(config);
  showAutomationToast(config);
  expect(message.info).toHaveBeenCalledTimes(1);
  showAutomationToast({ ...config, eventKey: "move:card-1:list-3" });
  expect(message.info).toHaveBeenCalledTimes(2);
  now.mockReturnValue(13000);
  showAutomationToast(config);
  expect(message.info).toHaveBeenCalledTimes(3);
  now.mockRestore();
});
