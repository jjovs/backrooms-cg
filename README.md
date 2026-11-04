# Backrooms: jogo 3D de terror (Computação Gráfica, UNIFESP)

Jogo de terror em primeira pessoa inspirado nas *Backrooms*, feito em **Three.js r186 (WebGL2)** para a disciplina de Computação Gráfica (Turma I).

**Grupo:** Douglas Vinícius Farias Rosa, Felipe do Carmo Varenga, Gabriel Fraga de Souza Ribeiro, João Pedro Uezu e Leonardo José de Castro.

> **Situação:** a Entrega 1 (modelagem 3D e cena inicial) está pronta e o material entregue está em [`docs/`](docs/). Daqui para frente o projeto segue com o resto do grupo; este README explica o que já existe, como rodar, como mexer e o que falta.

---

## Rodar o jogo

**Jeito mais fácil:** baixe o repositório e dê dois cliques em **`JOGAR.html`**. Ele tem o jogo inteiro num arquivo só (código, three.js e o modelo do cachorro) e abre direto no Chrome, Edge ou Firefox, sem instalar nada.

**Para desenvolver** (editar o código em `src/` e ver a mudança na hora), rode um servidor local na pasta do projeto:

```bash
python servidor.py          # abre http://localhost:8000
```

ou use a extensão **Live Server** do VS Code (botão direito no `index.html` → *Open with Live Server*). Abrir o `index.html` com dois cliques **não funciona**: o navegador bloqueia módulos ES pelo `file://`.

> No Windows, o `iniciar.bat` faz o mesmo que o `servidor.py`, mas o controle de aplicativos do Windows pode bloquear `.bat`. Se acontecer, use o terminal ou o Live Server.

### Controles

| Tecla | Ação |
|---|---|
| Clique em **Jogar** | trava o mouse e entra em 1ª pessoa |
| W A S D / setas | andar (mouse olha em volta) |
| Shift | correr |
| F | liga/desliga a lanterna |
| V | alterna jogo ↔ modo inspeção |
| 1 / 2 / 3 | inspecionar Cachorro / Espreitador / item |
| H | grade do mapa, eixos locais e caixas delimitadoras |
| M | som ambiente (zumbido das lâmpadas) |
| P | salva captura de tela (.png) |
| Esc | pausa |

No **modo inspeção** a câmera orbita o objeto (arrastar = girar, scroll = zoom), um painel mostra posição, rotação, escala e dimensões em metros, e um manequim de 1,75 m (altura do jogador) aparece ao lado para comparar a escala.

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

## Entrega 1 (já entregue)

| Arquivo | O que é |
|---|---|
| [`docs/relatorio_entrega1.pdf`](docs/relatorio_entrega1.pdf) | Relatório: modelagem, primitivas, cena, dificuldades e pendências |
| [`docs/video_demo.mp4`](docs/video_demo.mp4) | Vídeo de 36 s mostrando os modelos e a cena |
| [`docs/prints/`](docs/prints/) | 10 capturas de tela |

## Origem dos modelos e recursos

- **Cachorro:** modelado pelo grupo no Blender, exportado em glTF binário e carregado com o `GLTFLoader`.
- **Espreitador, cenário e objetos:** criados pelo grupo em código, com primitivas do Three.js.
- **Texturas e som:** gerados em código (canvas e Web Audio).

Nenhum modelo, imagem ou áudio de terceiros. Biblioteca: [three.js](https://threejs.org), licença MIT (`libs/THREE_LICENSE.txt`).
