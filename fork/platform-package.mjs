// Assemble the platform package (@keri-ts/lmdb-js-<platform>-<arch>) for this machine.
//
// Usage: node fork/platform-package.mjs <out-dir>
//
// Copies build/Release/lmdb.node under the N-API file name the loader
// (node-gyp-build-optional-packages) selects, writes the package.json, and adds
// the licenses of everything compiled into the binary: lmdb-js (MIT), LMDB
// (OpenLDAP Public License) and lz4's lib/ (BSD 2-Clause).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const outDir = process.argv[2];
if (!outDir) throw new Error('usage: node fork/platform-package.mjs <out-dir>');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const main = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const platform = os.platform();
const arch = os.arch();
const tuple = `${platform}-${arch}`;

// 1. The name the loader resolves: a scoped main package is not re-scoped.
const scope = main.name[0] === '@' ? '' : `@${main.name}/`;
const name = `${scope}${main.name}-${tuple}`;
if (main.optionalDependencies?.[name] !== main.version) {
	throw new Error(`package.json optionalDependencies must list ${name}@${main.version}`);
}

// 2. Linux binaries are glibc builds; tag them so a musl system falls back to source.
if (platform === 'linux' && process.report?.getReport().header.glibcVersionRuntime === undefined) {
	throw new Error('platform packages are built for glibc only');
}
const addonFile = platform === 'linux' ? 'node.napi.glibc.node' : 'node.napi.node';

const dir = path.join(outDir, tuple);
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
fs.copyFileSync(path.join(root, 'build/Release/lmdb.node'), path.join(dir, addonFile));

// 3. Licenses of the code compiled into the binary.
const licenses = {
	LICENSE: 'LICENSE',
	'LICENSE.OpenLDAP': 'dependencies/lmdb-data-v1/libraries/liblmdb/LICENSE',
	'COPYRIGHT.OpenLDAP': 'dependencies/lmdb-data-v1/libraries/liblmdb/COPYRIGHT',
	'LICENSE.lz4': 'dependencies/lz4/lib/LICENSE',
};
for (const [target, source] of Object.entries(licenses)) {
	fs.copyFileSync(path.join(root, source), path.join(dir, target));
}

// 4. package.json, an empty entry point (the loader resolves the package by it) and a README.
const description = `Prebuilt data-v1 (LMDB 0.9.29) N-API binary of ${main.name} for ${tuple}`;
const pkg = {
	name,
	version: main.version,
	description,
	os: [platform],
	cpu: [arch],
	...(platform === 'linux' ? { libc: ['glibc'] } : {}),
	main: 'index.js',
	files: ['index.js', addonFile, ...Object.keys(licenses), 'README.md'],
	license: 'MIT AND OLDAP-2.8 AND BSD-2-Clause',
	author: main.author,
	repository: main.repository,
	bugs: main.bugs,
	homepage: main.homepage,
};
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
fs.writeFileSync(path.join(dir, 'index.js'), '');
fs.writeFileSync(
	path.join(dir, 'README.md'),
	`# ${name}\n\n${description}.\n\nInstall ${main.name}, not this package; it selects this binary itself.\n` +
		`The binary contains lmdb-js (MIT, LICENSE), LMDB 0.9.29 (OpenLDAP Public License,\n` +
		`LICENSE.OpenLDAP and COPYRIGHT.OpenLDAP) and lz4 (BSD 2-Clause, LICENSE.lz4).\n`,
);
console.log(`[platform-package] ${name}@${main.version} in ${dir}`);
