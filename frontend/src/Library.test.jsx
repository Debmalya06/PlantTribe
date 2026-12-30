import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Explore } from "./Library";
import { library, profile, gardenDefaults, findGuide } from "./catalog";
import photos from "./plantPhotos.json";
afterEach(cleanup);

test("explores guides in place and preserves the category and search", () => {
  HTMLDialogElement.prototype.showModal = vi.fn(function () { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function () { this.open = false; });
  render(<MemoryRouter><Explore /></MemoryRouter>);
  expect(screen.getByText("50 plants")).toBeTruthy();
  fireEvent.click(screen.getByText("Indoor plants", {selector:"button"}));
  expect(screen.getByText("17 plants")).toBeTruthy();
  const search = screen.getByRole("searchbox");
  fireEvent.change(search,{target:{value:"money plant"}});
  fireEvent.click(screen.getByRole("button",{name:/Open Money plant/}));
  const first = screen.getByRole("dialog").querySelector("img").src;
  fireEvent.click(screen.getByLabelText("Next photo"));
  expect(screen.getByRole("dialog").querySelector("img").src).not.toBe(first);
  expect(screen.getByText("Feeding")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Close plant guide"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(search.value).toBe("money plant");
  expect(screen.getByText("1 plant")).toBeTruthy();
});

test("shared searches and care filters combine without mixing category and query", () => {
  render(<MemoryRouter initialEntries={["/explore?q=rose"]}><Explore /></MemoryRouter>);
  expect(screen.getByRole("button",{name:/Open Rose/})).toBeTruthy();
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:"তুলসী"}});
  expect(screen.getByRole("button",{name:/Open Tulsi/})).toBeTruthy();
  fireEvent.change(screen.getByLabelText(/Water needs/),{target:{value:"Low"}});
  expect(screen.getByText(/No matches/)).toBeTruthy();
  fireEvent.click(screen.getByText("Clear filters"));
  expect(screen.getByText("50 plants")).toBeTruthy();
});

test("catalogue links and prefill preserve species and coverage", () => {
  expect(new Set(library.map(p=>p[1])).size).toBe(50);
  for (const p of library) {
    expect(photos[p[1]].length).toBe(/^\d+$/.test(p[1]) ? 1 : 2);
    expect(gardenDefaults(p).fertilizerSchedule.length).toBeLessThanOrEqual(200);
    expect(gardenDefaults(p).plantingDate).toBeUndefined();
  }
  expect(findGuide({scientific:"Portulacaria afra"})[1]).toBe("dwarf");
  expect(findGuide({scientific:"Crassula ovata"})[1]).toBe("jade");
  expect(profile(findGuide({scientific:"Portulacaria afra"})).pilot).toBeUndefined();
  expect(profile(findGuide({common:"Rose"})).pilot).toContain("rose mosaic virus");
  expect(gardenDefaults(findGuide({common:"Tulsi"})).plantType).toBe("HERB");
});
