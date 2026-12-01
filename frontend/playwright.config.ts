import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const API_PORT = 8001
const WEB_PORT = 4174
const python = process.env.PYTHON ?? (existsSync('../backend/.venv/bin/python') ? '.venv/bin/python' : 'python')

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `rm -f e2e.db && ${python} -m uvicorn main:app --port ${API_PORT}`,
      cwd: '../backend',
      url: `http://localhost:${API_PORT}/health`,
      env: { SECRET_KEY: 'e2e-only', DATABASE_URL: 'sqlite:///./e2e.db', CORS_ORIGINS: `http://localhost:${WEB_PORT}` },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      env: { VITE_API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})

export { API_PORT }
