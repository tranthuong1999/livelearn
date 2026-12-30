// Chạy kiểm thử trình duyệt: MongoDB tạm + API + web build riêng. Cần Google Chrome.
// Dùng: npm run e2e [-- learning realtime work platform]
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const web = at('..');
const api = at('../../api');
const tsx = at('../../../node_modules/tsx/dist/cli.mjs');
const next = at('../../../node_modules/next/dist/bin/next');
const out = at('./output');
const suites = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['learning', 'realtime', 'work', 'platform'];
const secret = 'e2e-secret-e2e-secret-e2e-secret-e2e';

const env = {
  ...process.env,
  NEXT_DIST_DIR: '.next-e2e',
  API_URL: 'http://localhost:4099',
  NEXT_PUBLIC_WS_URL: 'ws://localhost:4099/ws',
  JWT_SECRET: secret,
  JWT_SECRET_WEB: secret,
  PORT: '4099',
  CORS_ORIGIN: 'http://localhost:3111',
  TEACHER_INVITE_CODE: '',
};

// Không dùng spawnSync khi MongoDB tạm đang chạy: nó chặn event loop, log của mongod không
// được đọc, bộ đệm đầy và mongod bị treo.
const exit = (child) => new Promise((r) => child.once('exit', r));
const runNode = (args, options) => exit(spawn(process.execPath, args, { stdio: 'inherit', ...options }));

async function waitFor(url) {
  for (let i = 0; i < 120; i++) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`timeout waiting for ${url}`);
}

mkdirSync(out, { recursive: true });
// next build ghi thêm distDir vào tsconfig.json: khôi phục sau khi build.
const tsconfigPath = at('../tsconfig.json');
const tsconfig = readFileSync(tsconfigPath, 'utf8');
const build = spawnSync(process.execPath, [next, 'build'], { cwd: web, env, encoding: 'utf8' });
writeFileSync(tsconfigPath, tsconfig);
if (build.status !== 0) {
  console.error(build.stdout, build.stderr);
  process.exit(1);
}

const mongo = await MongoMemoryServer.create({ binary: { version: '6.0.14' } });
const server = spawn(process.execPath, [next, 'start', '--port', '3111'], { cwd: web, env, stdio: 'ignore' });
let failed = 0;
try {
  await waitFor('http://localhost:3111/offline.html');
  for (const name of suites) {
    console.log(`--- ${name}`);
    const suiteEnv = { ...env, MONGO_URI: mongo.getUri(name) };
    const seeded = await runNode([tsx, 'src/db/seed.ts'], { cwd: api, env: suiteEnv });
    if (seeded !== 0) throw new Error(`seed failed for suite ${name}`);
    const backend = spawn(process.execPath, [tsx, 'src/server.ts'], { cwd: api, env: suiteEnv, stdio: 'inherit' });
    try {
      await waitFor('http://localhost:4099/api/health');
      if ((await runNode([at(`./${name}.mjs`), out], { env: suiteEnv })) !== 0) failed++;
    } finally {
      const closed = exit(backend);
      backend.kill();
      await closed;
    }
  }
} finally {
  server.kill();
  await mongo.stop();
}
console.log(failed ? `${failed} suite(s) failed` : 'All suites passed');
process.exit(failed ? 1 : 0);
