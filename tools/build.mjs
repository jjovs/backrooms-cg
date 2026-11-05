// Gera o JOGAR.html: o jogo inteiro (código + three.js + modelo do cachorro) num único arquivo.
// Funciona com `esbuild` (se instalado via `npm install`) ou com o empacotador nativo em Node.js (zero dependências).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function getDogInlineCode() {
  const b64 = fs.readFileSync(path.join(ROOT, 'assets/models/cachorro.glb')).toString('base64');
  return `const _dogStr = atob('${b64}'); const _dogBytes = new Uint8Array(_dogStr.length);
for (let i = 0; i < _dogStr.length; i++) _dogBytes[i] = _dogStr.charCodeAt(i);
const DOG_GLB = _dogBytes.buffer;`;
}

async function buildJsBundle() {
  try {
    const esbuild = await import('esbuild');
    const resolveThree = {
      name: 'three-local',
      setup(b) {
        b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(ROOT, 'libs/three.module.js') }));
        b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.join(ROOT, 'libs/addons', a.path.slice('three/addons/'.length)) }));
        b.onLoad({ filter: /dog_asset\.js$/ }, () => ({ loader: 'js', contents: `export ${getDogInlineCode()}` }));
      },
    };
    const out = await esbuild.build({
      entryPoints: [path.join(ROOT, 'src/main.js')],
      bundle: true, format: 'esm', minify: true, write: false, target: 'es2022',
      plugins: [resolveThree], legalComments: 'none',
    });
    return out.outputFiles[0].text;
  } catch {
    // Fallback zero-dependências: preserva o bundle minificado do Three.js/addons já presente em JOGAR.html
    // e empacota cada módulo de src/ em seu próprio escopo isolado (IIFE) para evitar colisão de nomes.
    const existingHtml = fs.readFileSync(path.join(ROOT, 'JOGAR.html'), 'utf8');
    const scriptStart = existingHtml.indexOf('<script type="module">');
    let worldStart = existingHtml.indexOf('\n// --- Aliases Three.js e Addons ---\n', scriptStart);
    if (worldStart < 0) worldStart = existingHtml.indexOf('var Lt=3,Ln=3,El=', scriptStart);
    if (scriptStart < 0 || worldStart < 0) throw new Error('Prefixo Three.js não encontrado em JOGAR.html');
    const threePrefix = existingHtml.slice(scriptStart + '<script type="module">'.length, worldStart);

    const modules = [
      'libs/addons/controls/PointerLockControls.js',
      'src/world/map.js',
      'src/world/textures.js',
      'src/world/props.js',
      'src/world/backrooms.js',
      'src/characters/parts.js',
      'src/characters/stalker.js',
      'src/characters/dog.js',
      'src/chaser.js',
      'src/characters/mannequin.js',
      'src/player.js',
      'src/audio.js',
      'src/materials.js',
    ];

    const wrapModule = (code) => {
      const exported = [];
      let body = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
      body = body.replace(/^\s*export\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z0-9_$]+)/gm, (m, name) => {
        exported.push(name);
        return m.replace(/^\s*export\s+/, '');
      });
      body = body.replace(/^\s*export\s*\{\s*([^}]+)\s*\};?\s*$/gm, (_, list) => {
        list.split(',').map((s) => s.trim()).filter(Boolean).forEach((n) => exported.push(n));
        return '';
      });
      return `const { ${exported.join(', ')} } = (() => {\n${body}\nreturn { ${exported.join(', ')} };\n})();`;
    };

    const stripMain = (code) => code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');

    const parts = [
      threePrefix,
      '\n// --- Aliases Three.js e Addons ---\n',
      'await (async () => {\n',
      'const THREE = Nn;\nconst { Controls, Euler, EventDispatcher, Vector3 } = THREE;\nconst OrbitControls = Vu;\nconst GLTFLoader = Ku;\n',
      getDogInlineCode(),
    ];

    for (const relPath of modules) {
      const raw = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
      parts.push(`\n// --- ${relPath} ---\n` + wrapModule(raw));
    }

    const mainRaw = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
    parts.push('\n// --- src/main.js ---\n' + stripMain(mainRaw));
    parts.push('\n})();\n');

    return parts.join('\n');
  }
}

let js = (await buildJsBundle()).replace(/<\/script/gi, '<\\/script');

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/\s*<!-- three\.js vem junto[\s\S]*?<\/script>/, '');
html = html.replace(/<script type="module" src="\.\/src\/main\.js"><\/script>/,
  () => `<!-- Versão empacotada: three.js r186 (licença MIT, threejs.org) + código do grupo -->\n  <script type="module">${js}</script>`);
if (html.includes('importmap') || html.includes('src="./src/main.js"')) throw new Error('replace falhou');
fs.writeFileSync(path.join(ROOT, 'JOGAR.html'), html);
console.log('ok', (html.length / 1024).toFixed(0), 'KB');
