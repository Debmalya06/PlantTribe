import { expect, test, vi } from "vitest";

const storage = vi.hoisted(() => ({}));
vi.mock("@capacitor/core", () => ({
  Capacitor: {getPlatform: () => "android"},
  registerPlugin: () => ({
    write: async ({value}) => { storage.value = value; },
    read: async () => ({value: storage.value}),
  }),
}));

test("Android restores members after restart and stays signed out after logout", async () => {
  const first = await import("./ui");
  const user = {role:"GARDENER", username:"gardener", token:"fixture",refreshToken:"fixture"};
  first.save(user);
  vi.resetModules();
  const second = await import("./ui");
  await second.restoreSession();
  expect(second.session()).toEqual(user);
  second.save(null);
  await second.restoreSession();
  expect(second.session()).toBeNull();
  second.save({...user,role:"ADMIN"});
  expect(storage.value).toBeUndefined();
  second.save(null);
});
