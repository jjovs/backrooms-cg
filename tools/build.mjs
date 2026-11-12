// Gera o JOGAR.html: o jogo inteiro (código + three.js + modelo do cachorro + texturas) num único arquivo,
// que abre com dois cliques, sem servidor.
// Uso: npm install   (só na primeira vez, instala o esbuild)
//      npm run build
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let esbuild;
try {
  esbuild = await import('esbuild');
} catch {
  console.error('esbuild não encontrado. Rode "npm install" na pasta do projeto e depois "npm run build".');
  process.exit(1);
}

// O navegador não deixa o WebGL ler arquivos abertos direto do disco (file://), então o modelo e as
// imagens entram no HTML codificados em base64.
const embutir = {
  name: 'embutir-assets',
  setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(ROOT, 'libs/three.module.js') }));
    b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.join(ROOT, 'libs/addons', a.path.slice('three/addons/'.length)) }));

    b.onLoad({ filter: /dog_asset\.js$/ }, () => {
      const b64 = fs.readFileSync(path.join(ROOT, 'assets/models/cachorro.glb')).toString('base64');
      return {
        loader: 'js',
        contents: `const s = atob('${b64}'); const u = new Uint8Array(s.length);
for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
export const DOG_GLB = u.buffer;`,
      };
    });

    b.onLoad({ filter: /texture_assets\.js$/ }, () => {
      const dir = path.join(ROOT, 'assets/textures');
      const entries = fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort().map((f) => {
        const b64 = fs.readFileSync(path.join(dir, f)).toString('base64');
        return `  ${JSON.stringify(f.replace(/\.png$/, ''))}: 'data:image/png;base64,${b64}'`;
      });
      return { loader: 'js', contents: `export const TEXTURE_URLS = {\n${entries.join(',\n')}\n};` };
    });
  },
};

const out = await esbuild.build({
  entryPoints: [path.join(ROOT, 'src/main.js')],
  bundle: true, format: 'esm', minify: true, write: false, target: 'es2022',
  plugins: [embutir], legalComments: 'none',
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/\s*<!-- three\.js vem junto[\s\S]*?<\/script>/, '');
html = html.replace(/<script type="module" src="\.\/src\/main\.js"><\/script>/,
  () => `<!-- Versão empacotada: three.js r186 (licença MIT, threejs.org) + código do grupo -->\n  <script type="module">${js}</script>`);
if (html.includes('importmap') || html.includes('src="./src/main.js"')) throw new Error('replace falhou');
fs.writeFileSync(path.join(ROOT, 'JOGAR.html'), html);
console.log('ok', (html.length / 1024).toFixed(0), 'KB');
