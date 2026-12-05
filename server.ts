// ============================================================
// server.ts
// Production server entry point starting Express 5 gateway
// ============================================================

import { createApp } from './server/app';

const PORT = Number(process.env.PORT) || 3001;
const app = createApp();

app.listen(PORT, () => {
  console.log(`[MedBridge AI] Secure gateway listening on http://localhost:${PORT}`);
});
