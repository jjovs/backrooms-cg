# Backrooms: jogo 3D de terror (Computação Gráfica, UNIFESP)

Jogo de terror em primeira pessoa inspirado nas *Backrooms*, feito em **Three.js r186 (WebGL2)** para a disciplina de Computação Gráfica (Turma I).

**Grupo:** Douglas Vinícius Farias Rosa, Felipe do Carmo Alvarenga, Gabriel Fraga de Souza Ribeiro, João Pedro Uezu e Leonardo José de Castro.

> **Situação:** esta branch (`entrega-4-texturas`) tem a **Entrega 4 (texturas e materiais)**, construída sobre a cena estática da Entrega 3 (`entrega-3-simples`: duas câmeras e duas fontes de luz). A jogabilidade da Entrega 1 (perseguição, andar pelo labirinto) está desligada nesta versão, para cada mudança na imagem vir só da câmera, da luz ou da textura.

---

## Rodar o jogo

**Jeito mais fácil:** baixe o repositório e dê dois cliques em **`JOGAR.html`**. Ele tem o jogo inteiro num arquivo só (código, three.js, o modelo do cachorro e as texturas) e abre direto no Chrome, Edge ou Firefox, sem instalar nada.

**Para desenvolver** (editar o código em `src/` e ver a mudança na hora), rode um servidor local na pasta do projeto:

```bash
python servidor.py          # abre http://localhost:8000
```

ou use a extensão **Live Server** do VS Code (botão direito no `index.html` → *Open with Live Server*). Abrir o `index.html` com dois cliques **não funciona**: o navegador bloqueia módulos ES pelo `file://`.

> No Windows, o `iniciar.bat` faz o mesmo que o `servidor.py`, mas o controle de aplicativos do Windows pode bloquear `.bat`. Se acontecer, use o terminal ou o Live Server.

### Controles

| Tecla | Ação |
|---|---|
| C ou 1 / 2 | alterna Câmera 1 (1ª pessoa) e Câmera 2 (externa) |
| V | câmera livre: arrastar gira, scroll aproxima |
| F | liga/desliga a fonte de luz 1 (lanterna) |
| L | liga/desliga a fonte de luz 2 (luminárias do teto) |
| T | liga/desliga as texturas |
| U | troca as texturas pela grade de teste UV |
| G | painel com o mapa UV de cada modelo (aperte de novo para o próximo) |
| H | grade do mapa, eixos locais e caixas delimitadoras |
| P | salva captura de tela (.png) |
| Esc | menu |

---

## Fluxo de trabalho

1. Edite os arquivos em `src/` (ou `index.html`).
2. Teste com `python servidor.py` (ou Live Server). Recarregue a página a cada mudança.
3. **Antes de entregar**, gere de novo o `JOGAR.html`, senão ele fica com a versão antiga:

   ```bash
   npm install       # só na primeira vez (instala o esbuild)
   npm run build     # recria o JOGAR.html a partir do src/
   ```

4. Faça commit do código **e** do `JOGAR.html` novo.

**Trabalhando em grupo no Git:** cada um cria uma branch para a sua parte (`git checkout -b coleta-de-itens`), faz commits pequenos e abre um Pull Request para a `main`. Assim dois não editam o mesmo arquivo ao mesmo tempo sem perceber. Combinem quem mexe em qual arquivo: o `src/main.js` é o que mais dá conflito.

**Depurar pelo console:** o jogo expõe tudo em `window.app` (F12 → Console). Exemplos: `app.dog.position`, `app.chaser.awake`, `app.player.spawn(...)`, `app.setHelpers(true)`.

---

## Estrutura

```
JOGAR.html                  versão em arquivo único (GERADA pelo npm run build, não edite à mão)
index.html                  página, HUD, menu, CSS e importmap
src/main.js                 ponto de entrada: renderizador, luzes, personagens, modos de câmera, HUD, loop
src/player.js               câmera em 1ª pessoa, WASD, corrida e colisão
src/chaser.js               IA de perseguição (busca em largura na grade do mapa)
src/audio.js                zumbido ambiente (Web Audio, sem arquivos de som)
src/world/map.js            PLANTA DO NÍVEL (matriz de caracteres, 1 célula = 3 m)
src/world/backrooms.js      monta chão, teto, paredes, luminárias, luzes e obstáculos a partir da planta
src/world/props.js          cadeira, caixas, placa de piso molhado, garrafa (item)
src/world/textures.js       texturas geradas em canvas
src/characters/dog.js       Cachorro: carrega o .glb e anima por código
src/characters/dog_asset.js caminho do .glb (o build troca pelo arquivo embutido)
src/characters/stalker.js   Espreitador, montado com primitivas
src/characters/parts.js     peças de membros articulados (limb, etc.)
src/characters/mannequin.js manequim de 1,75 m do modo inspeção
assets/models/cachorro.glb  modelo do cachorro (feito no Blender)
libs/                       three.js + OrbitControls, PointerLockControls, GLTFLoader (licença MIT)
tools/build.mjs             script que gera o JOGAR.html
docs/                       material da Entrega 1 (relatório, vídeo, prints)
```

---

## Como as coisas funcionam

### Mapa
O nível inteiro sai de `MAP` em `src/world/map.js`. Cada caractere é uma célula de 3 × 3 m:

| Caractere | O que é |
|---|---|
| `#` | parede |
| `.` | chão livre |
| `P` | início do jogador |
| `D` | onde o Cachorro nasce |
| `B` | Espreitador (inimigo final) |
| `I` | item (água de amêndoa) |
| `C` | pilar |
| `o` | cadeira de escritório |
| `x` | pilha de caixas |
| `w` | placa "piso molhado" |

Para mudar o labirinto, basta editar as linhas (todas precisam ter o mesmo tamanho). As células com luz de verdade ficam em `LIGHT_CELLS`, no topo de `src/world/backrooms.js`; se você mudar o mapa, confira se elas continuam em células livres.

### Personagens
- **Cachorro (inimigo perseguidor):** modelo `.glb` do Blender, sem esqueleto. O galope, as orelhas e a língua são animados em `dog.js` (função `update`).
- **Espreitador (inimigo final):** humanoide montado em código com ~120 malhas em hierarquia (`stalker.js`). Por enquanto fica parado no salão do canto do mapa e só vira a cabeça para o jogador.

### Perseguição
`src/chaser.js`: o Cachorro dorme até o jogador chegar a menos de `wakeDistance` (14 m). Depois recalcula o caminho a cada 0,25 s com BFS na grade do mapa e anda até o jogador. Os parâmetros ficam em `src/main.js`:

```js
const chaser = new Chaser(dog, { speed: 2.3, wakeDistance: 14, catchDistance: 1.1 });
```

Quando ele alcança o jogador, a função `caught()` (em `main.js`) mostra a tela vermelha e volta os dois ao início. É aí que entra um game over de verdade.

O jogador anda a 2,6 m/s e corre a 4,6 m/s (`walkSpeed` e `runSpeed` em `src/player.js`).

### Escala
1 unidade do Three.js = 1 metro. Pé-direito de 3 m, olhos do jogador a 1,65 m. Mantenham isso ao adicionar modelos: o modo inspeção (teclas 1/2/3) mostra as dimensões reais e ajuda a conferir.

---

## Receitas rápidas

**Trocar ou adicionar um modelo `.glb`** (exportado do Blender em *File → Export → glTF 2.0*, formato `.glb`):
1. Coloque o arquivo em `assets/models/`.
2. Carregue com o `GLTFLoader`, como em `src/characters/dog.js`: `const gltf = await new GLTFLoader().loadAsync('assets/models/arquivo.glb'); scene.add(gltf.scene);`
3. Para ele funcionar no `JOGAR.html`, o arquivo precisa ir embutido: copie o esquema do `dog_asset.js` (um módulo que exporta o caminho) e adicione uma regra igual no `tools/build.mjs`.

**Usar a animação de um modelo** (se ele vier com esqueleto/animações): use `THREE.AnimationMixer(gltf.scene)` e `mixer.clipAction(gltf.animations[0]).play()`, chamando `mixer.update(dt)` no loop (`frame` em `main.js`).

**Fazer outro inimigo perseguir:** `new Chaser(objeto, { speed, wakeDistance, catchDistance })` e chame `chaser.update(dt, camera.position)` dentro de `frame()`; ele retorna `true` quando pega o jogador.

**Coletar itens:** o item já existe (`level.item` no `main.js`, célula `I` do mapa). Falta checar a distância até o jogador no `frame()`, esconder o item, somar num contador e mostrar no HUD (`index.html`).

---

## O que falta (pendências levantadas na Entrega 1)

Confiram o enunciado da próxima entrega para saber o que é obrigatório; esta é a lista do que o projeto ainda não tem:

- [ ] Coleta de itens, inventário no HUD e condição de vitória (sair do nível)
- [ ] Telas de início, game over e vitória (hoje, ser pego só reinicia a posição)
- [ ] Comportamento do Espreitador na batalha final e animação de ataque
- [ ] Esqueleto (rig) e animação de corrida no Cachorro, no lugar do galope feito por código
- [ ] Sons posicionais 3D: latidos, passos e respiração
- [ ] Mais salas e variedade no nível (por exemplo, geração procedural da planta)
- [ ] Otimização: unir as geometrias estáticas do Espreitador para reduzir as chamadas de desenho

---

## Entrega 4: texturas e materiais

Todas as texturas são imagens PNG em [`assets/textures/`](assets/textures/), geradas pelo script do grupo:

```bash
pip install pillow numpy
python tools/gerar_texturas.py      # recria as 13 imagens
npm run build                       # embute as imagens novas no JOGAR.html
```

| Imagem | Onde é usada | Mapeamento |
|---|---|---|
| `papel_parede.png` | paredes e pilares | caixa, 1 repetição a cada 1,5 m |
| `carpete.png` | chão | plano, 1 repetição a cada 2 m (+ relevo) |
| `forro_teto.png` | teto | plano, 1 placa a cada 0,6 m |
| `papelao.png` | pilhas de caixas | cada face recebe a imagem inteira |
| `placa_piso_molhado.png` | placa de aviso | plano, imagem inteira |
| `rotulo_agua.png` | rótulo da garrafa | cilindro: u = volta, v = altura |
| `brilho.png` | halo do item | sprite |
| `pele_espreitador.png` | pele do Espreitador | repetição por peça, 1 a cada 0,45 m (+ relevo) |
| `osso.png` | costelas, vértebras e dentes | repetição por peça, 1 a cada 0,2 m |
| `cracha.png` | crachá do Espreitador | face da frente da caixa, proporção 2 : 3 |
| `pelagem_cachorro.png` | corpo e orelhas do Cachorro | projeção cúbica, 1 a cada 0,3 m (+ relevo) |
| `tecido_jogador.png` | avatar do jogador | repetição por peça, 1 a cada 0,25 m |
| `grade_uv.png` | tecla U (teste de mapeamento) | mesma repetição da textura que substitui |

Detalhes do código:
- `src/world/textures.js`: carrega as imagens com `THREE.TextureLoader`. Cada uso tem a sua repetição, mas a imagem vai para a GPU uma vez só.
- `src/textures/uv.js`: projeção cúbica do Cachorro (o UV exportado do Blender estava embaralhado), repetição em metros reais por peça e os modos das teclas T e U.
- `src/textures/uvPanel.js`: painel da tecla G, que desenha os triângulos de cada modelo por cima da textura, no espaço UV.
- Mapas UV salvos como imagem: [`docs/uv/`](docs/uv/).
- Relatório (LaTeX e PDF) e vídeo da entrega: [`docs/entrega4/`](docs/entrega4/).

---

## Entrega 1 (já entregue)

| Arquivo | O que é |
|---|---|
| [`docs/relatorio_entrega1.pdf`](docs/relatorio_entrega1.pdf) | Relatório: modelagem, primitivas, cena, dificuldades e pendências |
| [`docs/video_demo.mp4`](docs/video_demo.mp4) | Vídeo de 36 s mostrando os modelos e a cena |
| [`docs/prints/`](docs/prints/) | 10 capturas de tela |

## Origem dos modelos e recursos

- **Cachorro:** modelado pelo grupo no Blender, exportado em glTF binário e carregado com o `GLTFLoader`.
- **Espreitador, cenário e objetos:** criados pelo grupo em código, com primitivas do Three.js.
- **Texturas:** imagens PNG geradas pelo script do grupo (`tools/gerar_texturas.py`).
- **Som:** gerado em código (Web Audio).

Nenhum modelo, imagem ou áudio de terceiros. Biblioteca: [three.js](https://threejs.org), licença MIT (`libs/THREE_LICENSE.txt`).
