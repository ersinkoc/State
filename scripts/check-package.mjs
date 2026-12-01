// Verifies the packed npm archive the way consumers use it:
// installs it into a scratch project, imports every export with ESM and
// CommonJS, and type-checks both resolutions with `moduleResolution: NodeNext`.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const project = mkdtempSync(join(tmpdir(), 'oxog-package-'));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
// Drop npm settings inherited from the outer command: `allow-scripts` is rejected by
// project installs, and `dry-run` (from `npm publish --dry-run`) would skip packing.
const inherited = new Set(['npm_config_allow_scripts', 'npm_config_dry_run']);
const env = Object.fromEntries(
  Object.entries({ ...process.env, HUSKY: '0' }).filter(([name]) => !inherited.has(name.toLowerCase()))
);
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit', env });

const subpaths = Object.keys(manifest.exports).filter(key => key !== './package.json');
const specifiers = subpaths.map(key => (key === '.' ? manifest.name : `${manifest.name}/${key.slice(2)}`));

try {
  run(npm, ['pack', '--ignore-scripts', '--pack-destination', project], root);
  const archive = readdirSync(project).find(name => name.endsWith('.tgz'));
  if (!archive) throw new Error('npm pack produced no archive');

  writeFileSync(join(project, 'package.json'), '{"private":true}');
  // Optional peers (e.g. framework adapters) are installed so every entry point can load.
  const peers = Object.keys(manifest.peerDependencies ?? {}).map(name => `${name}@${manifest.peerDependencies[name]}`);
  run(npm, ['install', '--prefer-offline', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock', join(project, archive), ...peers], project);

  const esm = specifiers.map((s, i) => `import * as m${i} from '${s}';`).join('\n');
  const esmCheck = specifiers.map((s, i) => `if (Object.keys(m${i}).length === 0) throw new Error('${s}: no ESM exports');`).join('\n');
  writeFileSync(join(project, 'check.mjs'), `${esm}\n${esmCheck}\nconsole.log('ESM ok');\n`);
  writeFileSync(
    join(project, 'check.cjs'),
    `${specifiers.map(s => `if (Object.keys(require('${s}')).length === 0) throw new Error('${s}: no CJS exports');`).join('\n')}\nconsole.log('CJS ok');\n`
  );
  run(process.execPath, ['check.mjs'], project);
  run(process.execPath, ['check.cjs'], project);

  writeFileSync(join(project, 'types.mts'), `${specifiers.map((s, i) => `import * as t${i} from '${s}';`).join('\n')}\nexport { ${specifiers.map((_, i) => `t${i}`).join(', ')} };\n`);
  writeFileSync(join(project, 'types.cts'), `${specifiers.map((s, i) => `import t${i} = require('${s}');`).join('\n')}\nexport { ${specifiers.map((_, i) => `t${i}`).join(', ')} };\n`);
  run(process.execPath, [
    join(root, 'node_modules/typescript/bin/tsc'),
    '--noEmit', '--strict', '--module', 'NodeNext', '--moduleResolution', 'NodeNext',
    '--types', 'node', '--typeRoots', join(root, 'node_modules/@types'),
    'types.mts', 'types.cts',
  ], project);
  // Package-specific smoke tests run against the installed archive.
  const smokeDir = join(root, 'tests/package');
  const smokeTests = existsSync(smokeDir) ? readdirSync(smokeDir).filter(name => /\.(mjs|cjs)$/.test(name)) : [];
  for (const name of smokeTests) {
    copyFileSync(join(smokeDir, name), join(project, name));
    run(process.execPath, [name], project);
  }
  // `@oxog/state/vanilla` must work without the optional `react` peer:
  // install the archive alone and load the entry with ESM, CommonJS and a bundler.
  const bare = join(project, 'without-react');
  mkdirSync(bare);
  writeFileSync(join(bare, 'package.json'), '{"private":true}');
  run(npm, ['install', '--prefer-offline', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock', '--legacy-peer-deps', join(project, archive)], bare);
  if (existsSync(join(bare, 'node_modules/react'))) throw new Error('react was installed; the no-react check would prove nothing');
  const vanillaUse = `s = m.createStore({ n: 0 }, { inc: (state) => ({ n: state.n + 1 }) }); s.getState().inc(); if (s.getState().n !== 1 || 'useStore' in m) throw new Error('vanilla entry broken');`;
  writeFileSync(join(bare, 'vanilla.mjs'), `import * as m from '${manifest.name}/vanilla';\nlet s; ${vanillaUse}\nconsole.log('vanilla ESM without react ok');\n`);
  writeFileSync(join(bare, 'vanilla.cjs'), `const m = require('${manifest.name}/vanilla');\nlet s; ${vanillaUse}\nconsole.log('vanilla CJS without react ok');\n`);
  run(process.execPath, ['vanilla.mjs'], bare);
  run(process.execPath, ['vanilla.cjs'], bare);
  const { build } = await import('esbuild');
  await build({ absWorkingDir: bare, entryPoints: ['vanilla.mjs'], bundle: true, platform: 'browser', format: 'esm', write: false, logLevel: 'warning' });
  console.log('vanilla bundle without react ok');

  console.log(`Package ${manifest.name}@${manifest.version} verified (${specifiers.length} entry points, ${smokeTests.length} smoke tests)`);
} finally {
  rmSync(project, { recursive: true, force: true });
}
