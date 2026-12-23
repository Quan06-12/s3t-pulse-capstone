import { loadConfig } from '../src/config.js';
import { scanEnvSecrets } from '../src/tools/scanEnvSecrets.js';

// Same scan as the MCP tool, without MCP, for quick checks and CI: npm run scan -- client/src client/dist
// Exit code 1 if any critical/high finding (medium = secret in a git-ignored local file,
// info = key allow-listed in secret-allowlist.json after review).
const { scanRoot, allowlist } = loadConfig();
const dirs = process.argv.slice(2).length ? process.argv.slice(2) : ['.'];

let blocking = 0;
for (const dir of dirs) {
  const result = await scanEnvSecrets(scanRoot, dir, allowlist);
  console.log(`${dir}: ${result.count} finding(s) in ${result.filesScanned} file(s)`);
  for (const f of result.findings) {
    console.log(`  ${f.severity.padEnd(8)} ${f.file}:${f.line} [${f.rule}] ${f.detail}`);
    if (f.severity === 'critical' || f.severity === 'high') blocking++;
  }
}
process.exitCode = blocking === 0 ? 0 : 1;