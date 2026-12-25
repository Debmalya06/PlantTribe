export default {
  testDir: "e2e",
  timeout: 90000,
  webServer: process.env.ISOLATED_E2E ? {command:"npm run dev -- --port 5178 --strictPort",url:"http://localhost:5178",reuseExistingServer:false}: undefined,
  use: {
    baseURL: process.env.ISOLATED_E2E ? "http://localhost:5178" : "http://localhost:5173",
    channel: process.env.CHROME_CHANNEL || undefined,
  },
};
