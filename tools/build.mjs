// Gera o JOGAR.html: o jogo inteiro (código + three.js + modelo do cachorro) num único arquivo.
// Uso: npm install && npm run build
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// raiz do repositório (a pasta acima de tools/)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resolveThree = {
  name: 'three-local',
  setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(ROOT, 'libs/three.module.js') }));
    b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.join(ROOT, 'libs/addons', a.path.slice('three/addons/'.length)) }));
    // o .glb do cachorro vai embutido como base64 (assim o JOGAR.html funciona sem servidor)
    b.onLoad({ filter: /dog_asset\.js$/ }, () => {
      const b64 = fs.readFileSync(path.join(ROOT, 'assets/models/cachorro.glb')).toString('base64');
      return { loader: 'js', contents: `const s = atob('${b64}'); const u = new Uint8Array(s.length);
for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
export const DOG_GLB = u.buffer;` };
    });
  },
};

const out = await esbuild.build({
  entryPoints: [path.join(ROOT, 'src/main.js')],
  bundle: true, format: 'esm', minify: true, write: false, target: 'es2022',
  plugins: [resolveThree], legalComments: 'none',
});
let js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/\s*<!-- three\.js vem junto[\s\S]*?<\/script>/, '');
html = html.replace(/<script type="module" src="\.\/src\/main\.js"><\/script>/,
  () => `<!-- Versão empacotada: three.js r186 (licença MIT, threejs.org) + código do grupo -->\n  <script type="module">${js}</script>`);
if (html.includes('importmap') || html.includes('src="./src/main.js"')) throw new Error('replace falhou');
fs.writeFileSync(path.join(ROOT, 'JOGAR.html'), html);
console.log('ok', (html.length / 1024).toFixed(0), 'KB');
