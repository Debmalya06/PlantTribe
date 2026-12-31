import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Doctor } from "./Garden";
import { doctorNames } from "./catalog";
import { MemoryRouter } from "react-router-dom";
import { act, useData } from "./ui";
afterEach(cleanup);

test("shows Bengali and familiar names when a match exists", () => {
  const lily = doctorNames({scientific:"Spathiphyllum wallisii"});
  expect(lily.local).toContain("পিস লিলি");
  expect(lily.common.toLowerCase()).toContain("peace lily");
  expect(doctorNames({scientific:"Unknown plant",common:"Custom name"}).common).toBe("Custom name");
});

vi.mock("./ui", async (original) => ({
  ...(await original()),
  useData: vi.fn((url) => url === "/doctor/status" ? { available: false, plantId: true } : []),
  act: vi.fn(async (_url, _data, _method, done) => done({ details: "Possible Jade plant" })),
}));

test("explains automatic checks when only manual crops are available", () => {
  URL.createObjectURL = vi.fn(() => "blob:test");
  URL.revokeObjectURL = vi.fn();
  useData.mockImplementation((url) => url === "/doctor/status"
    ? {available:true, speciesReady:false, plantId:false, crops:["Tomato"]} : []);
  const view = render(<Doctor />);
  const camera = screen.getByLabelText(/Use camera/);
  expect(camera.accept).toBe("image/*");
  expect(camera.getAttribute("capture")).toBe("environment");
  expect(screen.getByLabelText(/Choose a JPEG/).hasAttribute("capture")).toBe(false);
  fireEvent.change(screen.getByLabelText(/Choose a JPEG/), {
    target: {files:[new File(["fixture"], "jade.jpg")]},
  });
  expect(screen.getByText("Analyse plant").disabled).toBe(true);
  expect(screen.getByText(/Only known crops/).textContent).toContain("jade");
  view.unmount();
  useData.mockReset();
});

test("Plant.id requires fresh consent even when the local model is offline", async () => {
  URL.createObjectURL = vi.fn(() => "blob:test");
  URL.revokeObjectURL = vi.fn();
  render(<Doctor />);
  fireEvent.change(screen.getByLabelText(/Choose a JPEG/), {
    target: { files: [new File(["fixture"], "test.jpg")] },
  });
  const button = screen.getByText("Analyse plant");
  expect(button.disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.change(screen.getByLabelText(/Affected leaf/), {
    target: { files: [new File(["detail"], "leaf.jpg")] },
  });
  expect(button.disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(button);
  await waitFor(() => expect(act).toHaveBeenCalledOnce());
  expect(act.mock.calls[0][0]).toBe("/diagnose-plant");
  expect(act.mock.calls[0][1].get("consent")).toBe("true");
  expect(screen.getByRole("checkbox").checked).toBe(false);
  expect(button.disabled).toBe(true);
});

test.each([["legacy string","[]"],["empty array",[]],["missing",undefined]])(
  "keeps Plant Doctor usable after an uncertain orchid result with %s", async (_,candidates) => {
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
    useData.mockImplementation(url => url === "/doctor/status" ? {speciesReady:true} : []);
    act.mockImplementationOnce(async (_,data,method,done) => done({
      candidates, cloud:"cached", details:"No reliable match found.", limitations:"Try another photo."
    }));
    render(<Doctor />);
    fireEvent.change(screen.getByLabelText(/Choose a JPEG/), {target:{files:[new File(["test"],"orchid.jpg")]}});
    fireEvent.click(screen.getByText("Analyse plant"));
    await screen.findByText("No reliable match found.");
    expect(screen.getByText("Try another photo.")).toBeTruthy();
    expect(screen.queryByText("Confirm plant")).toBeNull();
    expect(screen.getByText("Analyse plant").disabled).toBe(false);
  }
);

test("photo confirmation sends only the chosen index and token", async () => {
  URL.createObjectURL = vi.fn(() => "blob:test");
  URL.revokeObjectURL = vi.fn();
  useData.mockImplementation(url => url === "/doctor/status" ? { speciesReady:true } : []);
  act.mockClear();
  act.mockImplementationOnce(async (_,data,method,done) => done({
    source:"Plant.id", reliable:true, token:"fixture",
    candidates:[{common:"Dwarf jade",scientific:"Portulacaria afra",score:.91},
      {common:"Jade plant",scientific:"Crassula ovata",score:.06}]
  })).mockImplementationOnce(async (_,data,method,done) => done({details:"Confirmed selection"}));
  render(<MemoryRouter><Doctor /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText(/Choose a JPEG/), {target:{files:[new File(["test"],"leaf.jpg")]}});
  fireEvent.click(screen.getByText("Analyse plant"));
  const button=await screen.findByText("Confirm plant");
  expect(button.disabled).toBe(true);
  expect(screen.getByText("91.0%")).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/Crassula ovata/));
  fireEvent.click(button);
  await screen.findByText("Confirmed selection");
  fireEvent.change(screen.getByLabelText(/What do you see/), {target:{value:"Yellow or brown leaves"}});
  expect(screen.getByText(/moisture stress/)).toBeTruthy();
  expect(act).toHaveBeenCalledTimes(2);
  expect(screen.getByText("View plant guide").getAttribute("href")).toBe("/explore?guide=jade");
  expect(screen.getByText("Add to My Garden").getAttribute("href")).toBe("/plants/new?guide=jade");
  expect(act.mock.calls[1].slice(0,2)).toEqual(["/diagnose-plant/confirm",{token:"fixture",index:1}]);
});
