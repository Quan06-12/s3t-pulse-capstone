import { cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { PACKAGE_ROOT } from '../src/config.js';

// Fresh, disposable copy of the fixture: the agent only ever patches .sandbox/, never fixtures/.
const from = path.join(PACKAGE_ROOT, 'fixtures', 'broken-page');
const to = path.join(PACKAGE_ROOT, '.sandbox', 'broken-page');
await rm(to, { recursive: true, force: true });
await cp(from, to, { recursive: true });
console.log(`[sandbox] copied fixtures/broken-page -> .sandbox/broken-page`);