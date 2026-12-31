import { test, expect, vi, afterEach } from "vitest";
import axios from "axios";
import { api, session, save, restoreSession } from "./ui";

afterEach(() => {
  save(null);
  vi.restoreAllMocks();
});

const expired = config => Promise.reject({config, response:{status:401}});
const fixture = {username:"user", token:"old", refreshToken:"refresh"};

test("a refresh network failure keeps the session, a rejected refresh clears it", async () => {
  save(fixture);
  const refresh = vi.spyOn(axios,"post").mockRejectedValueOnce(new Error("offline"));
  await expect(api.get("/plants",{adapter:expired})).rejects.toThrow("offline");
  expect(session()).toEqual(fixture);
  refresh.mockRejectedValueOnce({response:{status:403}});
  await expect(api.get("/plants",{adapter:expired})).rejects.toBeTruthy();
  expect(session()).toBeNull();
});

test("one rotation handles two simultaneous requests", async () => {
  save(fixture);
  const refresh = vi.spyOn(axios,"post").mockResolvedValue({data:{...fixture,token:"new",refreshToken:"next"}});
  const adapter = c => c.headers.Authorization === "Bearer new" ? Promise.resolve({config:c,status:200}) : expired(c);
  await Promise.all([api.get("/plants",{adapter}), api.get("/me",{adapter})]);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(session().refreshToken).toBe("next");
});

test("expired sessions are removed on startup", async () => {
  save({...fixture,sessionExpiresAt:Date.now()-100});
  await restoreSession();
  expect(session()).toBeNull();
});
