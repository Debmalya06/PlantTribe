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
  fireEvent.click(screen.getByRole("button"));
  await screen.findByText(/10 characters/);
  expect(submit).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Username/), {
    target: { value: "sprout" },
  });
  fireEvent.change(screen.getByLabelText(/Password/), {
    target: { value: "long-test-password" },
  });
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
});
test("Indian grouping", () => expect(money(123456)).toContain("1,23,456"));
