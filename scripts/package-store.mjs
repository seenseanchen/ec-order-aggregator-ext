import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const rootDir = process.cwd();
const packageJsonPath = resolve(rootDir, 'package.json');
const distDir = resolve(rootDir, 'dist');
const artifactsDir = resolve(rootDir, 'artifacts');

if (!existsSync(distDir)) {
  throw new Error('dist directory not found. Run the build step before packaging.');
}

const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
const version = String(packageJson.version ?? '').trim();

if (!version) {
  throw new Error('package.json version is missing.');
}

mkdirSync(artifactsDir, { recursive: true });

const outputPath = resolve(artifactsDir, `ec-order-aggregator-${version}.zip`);

if (existsSync(outputPath)) {
  rmSync(outputPath);
}

console.log(`Packaging Chrome Web Store zip to ${outputPath}`);

execFileSync('zip', ['-r', outputPath, '.', '-x', '.DS_Store', '*/.DS_Store', '__MACOSX/*'], {
  cwd: distDir,
  stdio: 'inherit',
});
