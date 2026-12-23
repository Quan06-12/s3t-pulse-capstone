import { loadConfig } from '../src/config.js';
import { auditWcagRoute } from '../src/tools/auditWcagRoute.js';

// Same audit as the MCP tool, without MCP: npm run audit:route -- http://127.0.0.1:5180/
// Exit code 1 if the route has any violation.
const config = loadConfig();
const url = process.argv[2] ?? 'http://127.0.0.1:5180/';

const result = await auditWcagRoute(url, { allowedOrigins: config.allowedOrigins, chromePath: config.chromePath });
console.log(`${result.url}: ${result.violationCount} violation(s)`);
for (const v of result.violations) {
  console.log(`  ${v.impact.padEnd(9)} [${v.source}] ${v.id}: ${v.help}${v.targets.length ? ` -> ${v.targets.join(', ')}` : ''}`);
}
process.exitCode = result.violationCount === 0 ? 0 : 1;