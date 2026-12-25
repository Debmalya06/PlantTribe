import { test, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Form, money } from "./ui";
test("rejects incomplete registration before submission", async () => {
  const submit = vi.fn();
  render(
    <Form
      fields={{ username: "text", password: "password" }}
      onSave={submit}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByText(/10 characters/);
  expect(submit).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Username/), {
    target: { value: "sprout" },
  });
  fireEvent.change(screen.getByLabelText(/Password/), {
    target: { value: "long-test-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
});
test("Indian grouping", () => expect(money(123456)).toContain("1,23,456"));
test("password toggles keep values and never submit the form", () => {
  const submit = vi.fn();
  const view = render(
    <Form
      fields={{ current: "login", password: "password" }}
      onSave={submit}
    />,
  );
  const input = view.getByLabelText("Current password");
  const other = view.getByLabelText("New password");
  fireEvent.change(input, { target: { value: "test value" } });
  expect(input.type).toBe("password");
  fireEvent.click(view.getByRole("button", { name: "Show current password" }));
  expect(input.type).toBe("text");
  expect(other.type).toBe("password");
  fireEvent.click(view.getByRole("button", { name: "Hide current password" }));
  expect(input.type).toBe("password");
  expect(input.value).toBe("test value");
  expect(submit).not.toHaveBeenCalled();
});
