import { test, vi, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import PlantIdSettings from "./PlantIdSettings";
import { api } from "./ui";
vi.mock("./ui", () => ({
  api: vi.fn(),
  cache: { invalidateQueries: vi.fn() },
}));
test("shows usage and clears the submitted key before displaying its suffix", async () => {
  const current = {
    configured: true,
    editable: true,
    active: true,
    used: 6,
    remaining: 94,
    credit_limits: 100,
    suffix: "1234",
  };
  api
    .mockResolvedValueOnce({ data: current })
    .mockResolvedValueOnce({ data: { ...current, suffix: "9876" } })
    .mockResolvedValueOnce({ data: { configured: false, editable: true } });
  render(<PlantIdSettings />);
  await screen.findByText("94");
  fireEvent.click(screen.getByText("Replace key"));
  const field = screen.getByLabelText("New Plant.id API key");
  expect(field.type).toBe("password");
  fireEvent.change(field, { target: { value: "fixture-9876" } });
  fireEvent.click(screen.getByText("Verify and activate"));
  await screen.findByText(/•••• 9876/);
  expect(field.value).toBe("");
  expect(document.body.innerHTML).not.toContain("fixture-9876");
  const confirm = vi
    .spyOn(window, "confirm")
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true);
  fireEvent.click(screen.getByText("Remove key"));
  expect(api).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText("Remove key"));
  await screen.findByText("Add key");
  confirm.mockRestore();
});

test("explains an outdated backend and lets the admin refresh", async () => {
  api.mockRejectedValueOnce({ response: { status: 404 } })
     .mockResolvedValueOnce({ data: { configured: true, active: true, remaining: 94, suffix: "1234" } });
  const view = render(<PlantIdSettings />);
  await view.findByText(/Restart the updated Spring Boot server/);
  fireEvent.click(view.container.querySelector("button"));
  await view.findByText("94");
  expect(view.queryByText(/Restart the updated/)).toBeNull();
});
