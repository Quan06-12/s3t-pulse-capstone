import { z } from 'zod';

// Imported FIRST by main.tsx, before any module that defines a schema. Our CSP has no
// 'unsafe-eval' (vercel.json); Zod 4 would otherwise probe `new Function('')` while building
// schemas to decide whether to compile them. Jitless mode skips the probe, so the browser never
// logs a CSP violation (Lighthouse "Best practices" counts it as an issue).
z.config({ jitless: true });
