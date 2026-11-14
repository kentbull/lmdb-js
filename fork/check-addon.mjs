// Check the installed @keri-ts/lmdb-js from a consumer project, under Node or Deno.
//
// Usage (from the consumer project directory that installed the tarballs):
//   node check-addon.mjs
//   deno run -A --node-modules-dir=manual check-addon.mjs
//
// Checks that the addon loads from the platform package (not a build/ directory),
// reports LMDB 0.9.29, writes LMDB data format version 1, and that 60
// open/close cycles leave the descriptor count flat.
import { open, version } from '@keri-ts/lmdb-js';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const CYCLES = 60;
const runtime = globalThis.Deno ? `deno ${globalThis.Deno.version.deno}` : `node ${process.version}`;
const failures = [];
const check = (ok, message) => {
	console.log(`[check-addon] ${ok ? 'ok  ' : 'FAIL'} ${message}`);
	if (!ok) failures.push(message);
};

// 1. Which addon file was loaded: the loader requires it through the CommonJS cache.
const require = createRequire(import.meta.url);
// Other addons (msgpackr-extract) may load too; select the files of this package.
const addons = Object.keys(require.cache).filter(
	(file) => file.endsWith('.node') && /node_modules[\\/]@keri-ts[\\/]lmdb-js/.test(file),
);
check(addons.length === 1, `one LMDB addon loaded (${runtime}): ${JSON.stringify(addons)}`);
const addon = addons[0] ?? '';
check(/node_modules[\\/]@keri-ts[\\/]lmdb-js-[a-z0-9]+-[a-z0-9]+[\\/]/.test(addon), 'addon comes from the platform package');
// On Linux the loader must pick the build for the running libc out of the two the package carries.
if (os.platform() === 'linux') {
	const glibc = process.report?.getReport().header.glibcVersionRuntime !== undefined;
	const flavour = glibc ? 'node.napi.glibc.node' : 'node.napi.musl.node';
	check(addon.endsWith(flavour), `${glibc ? 'glibc' : 'musl'} runtime loads ${flavour}`);
}
check(!fs.existsSync('node_modules/@keri-ts/lmdb-js/build'), 'the main package has no build/ directory');
check(version && !('nodeCompiledVersion' in version), 'N-API build without the V8 API (no nodeCompiledVersion)');

// 2. LMDB version.
check(version?.major === 0 && version?.minor === 9 && version?.patch === 29, `LMDB version: ${version?.versionString}`);

// 3. Written data format: first meta page = page header, magic, then the uint32 version.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lmdb-fork-check-'));
const openFds = () => fs.readdirSync('/dev/fd').length;
let afterFirst = 0;
let peak = 0;
for (let cycle = 1; cycle <= CYCLES; cycle++) {
	const db = open({ path: dir, encoding: 'binary' });
	db.putSync('cycle', new Uint8Array([cycle]));
	if (db.get('cycle')[0] !== cycle) throw new Error(`read back failed in cycle ${cycle}`);
	await db.close();
	const fds = openFds();
	if (cycle === 1) afterFirst = fds;
	peak = Math.max(peak, fds);
}
const afterLast = openFds();
const file = fs.readFileSync(path.join(dir, 'data.mdb'));
const headerBytes = ['x64', 'arm64'].includes(os.arch()) ? 16 : 12;
const dataVersion = file.readUInt32LE(headerBytes + 4);
fs.rmSync(dir, { recursive: true, force: true });
check(dataVersion === 1, `written LMDB data version: ${dataVersion}`);

// 4. A value above lmdb-js's 16 MiB shared-buffer threshold: V8-linked builds have
// terminated Deno on such reads, so read one back through a fresh environment.
const bigDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lmdb-fork-big-'));
const big = new Uint8Array(20 * 1024 * 1024).map((_, i) => i % 251);
const bigDb = open({ path: bigDir, encoding: 'binary' });
bigDb.putSync('big', big);
const readBack = bigDb.get('big');
const bigOk = readBack?.length === big.length && readBack[12345] === big[12345] && readBack[big.length - 1] === big[big.length - 1];
await bigDb.close();
fs.rmSync(bigDir, { recursive: true, force: true });
check(bigOk, `20 MiB value round trip (${readBack?.length} bytes read)`);

// 5. Descriptors: flat from the first cycle to the last.
check(afterLast === afterFirst && peak === afterFirst, `fds over ${CYCLES} open/close cycles: after 1st ${afterFirst}, after last ${afterLast}, peak ${peak}`);

console.log(`[check-addon] ${failures.length ? 'FAIL' : 'PASS'} (${runtime}, ${addon})`);
process.exit(failures.length ? 1 : 0);
