/**
 * Gera uma versão do GestorAuto pronta para publicar no GitHub Releases.
 *
 * Uso:  npm run release -- "O que mudou nesta versão"
 *
 * 1. Aumente "version" no package.json (e em src-tauri/Cargo.toml).
 * 2. Rode o comando acima.
 * 3. Crie um release com a tag vX.Y.Z no GitHub e anexe os 2 arquivos da pasta
 *    release/vX.Y.Z (o instalador .exe e o latest.json).
 *
 * A chave de assinatura fica em %USERPROFILE%\.tauri\gestorauto.key e NUNCA vai
 * para o repositório. Sem ela não é possível publicar atualizações.
 */

import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const REPO = 'nicolsss1/gestorauto-atualizacoes';
const root = process.cwd();
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
/** PowerShell may hand over UTF-8 text decoded as Latin-1 ("automÃ¡tico"). */
function fixEncoding(text) {
  if (!/Ã.|Â./.test(text)) return text;
  const repaired = Buffer.from(text, 'latin1').toString('utf8');
  return repaired.includes('�') ? text : repaired;
}

const notes = fixEncoding(process.argv.slice(2).join(' ').trim()) || `GestorAuto ${version}`;

const keyPath =
  process.env.TAURI_SIGNING_PRIVATE_KEY_PATH || join(homedir(), '.tauri', 'gestorauto.key');
if (!existsSync(keyPath)) {
  console.error(`Chave de assinatura não encontrada em ${keyPath}.`);
  process.exit(1);
}

const cargoToml = readFileSync(join(root, 'src-tauri', 'Cargo.toml'), 'utf8');
if (!cargoToml.includes(`version = "${version}"`)) {
  console.warn(`Aviso: a versão em src-tauri/Cargo.toml não é ${version}. Atualize-a também.`);
}

console.log(`\n> Gerando GestorAuto ${version}…\n`);
execSync('npx tauri build', {
  stdio: 'inherit',
  env: {
    ...process.env,
    TAURI_SIGNING_PRIVATE_KEY: readFileSync(keyPath, 'utf8'),
    TAURI_SIGNING_PRIVATE_KEY_PASSWORD: process.env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD ?? '',
  },
});

const bundleDir = join(root, 'src-tauri', 'target', 'release', 'bundle', 'nsis');
const installer = `GestorAuto_${version}_x64-setup.exe`;
const signature = readFileSync(join(bundleDir, `${installer}.sig`), 'utf8').trim();

const outDir = join(root, 'release', `v${version}`);
mkdirSync(outDir, { recursive: true });
copyFileSync(join(bundleDir, installer), join(outDir, installer));

const latest = {
  version,
  notes,
  pub_date: new Date().toISOString(),
  platforms: {
    'windows-x86_64': {
      signature,
      url: `https://github.com/${REPO}/releases/download/v${version}/${installer}`,
    },
  },
};
writeFileSync(join(outDir, 'latest.json'), JSON.stringify(latest, null, 2));

console.log(`
✔ Versão ${version} pronta em release/v${version}:
    - ${installer}
    - latest.json

Próximo passo: no GitHub, crie um release com a tag v${version}
(https://github.com/${REPO}/releases/new) e anexe esses 2 arquivos.
Os programas instalados vão oferecer a atualização na próxima vez que abrirem.
`);
