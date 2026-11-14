let fs = require('fs');
packageData = JSON.parse(fs.readFileSync('package.json'));
let prebuilds = fs.readdirSync('prebuilds');
let platformDeps = packageData.optionalDependencies = {};
let packageName = packageData.name;
let version = packageData.version;
for (let prebuild of prebuilds) {
	// a scoped name (@scope/name) is already scoped, as the loader and prebuildify expect
	let scope = packageName[0] === '@' ? '' : '@' + packageName + '/';
	platformDeps[scope + packageName + '-' + prebuild] = version;
}
/*if (version.endsWith('-v1')) {
	packageData.version = version.slice(0, -3);
	packageData.name = packageName + '-v1';
}*/
fs.writeFileSync('package.json', JSON.stringify(packageData, null, 2));
