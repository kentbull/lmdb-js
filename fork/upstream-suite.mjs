// Run the upstream lmdb-js mocha suite (the files `npm test` runs) against the data-v1 build.
//
// Usage: node --expose-gc fork/upstream-suite.mjs
//
// Data-v1 builds compile LMDB 0.9.29, which lacks the LMDB 0.9.90 features
// some upstream tests exercise. Those tests are named here, not silently skipped:
//
// - CRASHES are excluded (marked pending) because they terminate the process
//   with SIGSEGV. They reach the per-environment ExtendedEnv through
//   getUserSharedBuffer, notifyUserCallbacks, attemptLock or unlock; only
//   LMDB 0.9.90 builds create that object, so data-v1 dereferences null.
// - EXPECTED_FAILURES run and must fail. The run fails if one of them passes,
//   so a fixed feature is noticed and removed from the list.
//
// Any other failure fails the run. Every listed title must exist in the suite.
// Titles are mocha fullTitle() strings, measured on Linux with Node 24.
import Mocha from 'mocha';
import fs from 'node:fs';
import path from 'node:path';

const getUserSharedBuffer = 'getUserSharedBuffer dereferences the missing ExtendedEnv';
const committedEvent = "on('committed') calls getUserSharedBuffer";
const lockUnlock = 'attemptLock/unlock dereference the missing ExtendedEnv';

const CRASHES = {
	'argument types rejects a non-ArrayBuffer default buffer': getUserSharedBuffer,
	'lmdb-js User shared buffers on a closed database getUserSharedBuffer throws instead of faulting':
		getUserSharedBuffer,
	'lmdb-js User shared buffers on a closed database notify on a buffer that outlived its env throws instead of faulting':
		'notifyUserCallbacks dereferences the missing ExtendedEnv',
};
// The same five tests crash in each of the four "Basic use" variants.
for (const variant of ['', ' with overlapping sync', ' with JSON', ' with caching']) {
	const prefix = `lmdb-js Basic use${variant}`;
	CRASHES[`${prefix} getUserSharedBuffer`] = getUserSharedBuffer;
	CRASHES[`${prefix} getUserSharedBuffer with callbacks`] = getUserSharedBuffer;
	CRASHES[`${prefix} committed event`] = committedEvent;
	CRASHES[`${prefix} lock/unlock notifications`] = lockUnlock;
	CRASHES[`${prefix} lock/unlock with worker`] = lockUnlock;
}

const EXPECTED_FAILURES = {
	'argument types accepts a Buffer encryptionKey with the same bytes as a string key':
		'LMDB 0.9.29 has no encryption: open() throws "Encryption not supported with data format version 1"',
	'lmdb-js Basic use with overlapping sync track metrics': 'write metrics need LMDB 0.9.90',
	'lmdb-js Parked cursor lifetime closes a parked cursor across a read txn reset when remapping':
		'remapping (MDB_REMAP_CHUNKS) needs LMDB 0.9.90',
	'lmdb-js Parked cursor lifetime follows the remapping of an env it attaches to, not its own options':
		'remapping (MDB_REMAP_CHUNKS) needs LMDB 0.9.90',
};
for (const variant of ['', ' with overlapping sync', ' with JSON', ' with caching']) {
	const prefix = `lmdb-js Basic use${variant}`;
	EXPECTED_FAILURES[`${prefix} assign timestamps`] = 'timestamp assignment needs MDB_OVERLAPPINGSYNC (LMDB 0.9.90)';
	EXPECTED_FAILURES[`${prefix} direct write`] = 'in-place direct writes need LMDB 0.9.90';
}

// 1. The files `npm test` runs: mocha test/**.test.js, which the shell expands to test/*.test.js.
const files = fs
	.readdirSync('test')
	.filter((file) => file.endsWith('.test.js'))
	.sort()
	.map((file) => path.resolve('test', file));
const mocha = new Mocha({ reporter: 'spec' });
for (const file of files) mocha.addFile(file);
await mocha.loadFilesAsync();

// 2. Mark the crashing tests pending, and require every listed title to exist.
const found = new Set();
(function walk(suite) {
	for (const test of suite.tests) {
		const title = test.fullTitle();
		found.add(title);
		if (title in CRASHES) test.pending = true;
	}
	for (const child of suite.suites) walk(child);
})(mocha.suite);
const missing = [...Object.keys(CRASHES), ...Object.keys(EXPECTED_FAILURES)].filter((title) => !found.has(title));
if (missing.length) {
	console.error(`Listed tests not found in the suite:\n  ${missing.join('\n  ')}`);
	process.exit(1);
}

// 3. Run, then compare the failures against the expected list.
const failed = new Set();
const runner = mocha.run(() => {
	const unexpected = [...failed].filter((title) => !(title in EXPECTED_FAILURES));
	const nowPassing = Object.keys(EXPECTED_FAILURES).filter((title) => !failed.has(title));
	console.log(`\n[upstream-suite] excluded (crash): ${Object.keys(CRASHES).length}`);
	for (const [title, reason] of Object.entries(CRASHES)) console.log(`  - ${title}: ${reason}`);
	console.log(`[upstream-suite] expected failures: ${Object.keys(EXPECTED_FAILURES).length}`);
	for (const [title, reason] of Object.entries(EXPECTED_FAILURES)) {
		console.log(`  - ${title}: ${reason}${failed.has(title) ? '' : '  (DID NOT FAIL)'}`);
	}
	if (unexpected.length) console.error(`[upstream-suite] unexpected failures:\n  ${unexpected.join('\n  ')}`);
	if (nowPassing.length) console.error(`[upstream-suite] expected failures that passed:\n  ${nowPassing.join('\n  ')}`);
	const ok = unexpected.length === 0 && nowPassing.length === 0;
	console.log(`[upstream-suite] ${ok ? 'PASS' : 'FAIL'}`);
	// Like mocha --exit: do not wait on handles a failed test may have left open.
	process.exit(ok ? 0 : 1);
});
runner.on('fail', (test) => failed.add(test.fullTitle()));
