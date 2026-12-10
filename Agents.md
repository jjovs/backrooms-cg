# Agents.md — Guia de Contexto e Arquitetura para Agentes de IA

Este documento fornece todo o contexto técnico, arquitetural e acadêmico do projeto **Backrooms (`backrooms-cg`)** para que agentes de IA (Cursor, Antigravity, Claude Code, GitHub Copilot, Windsurf, etc.) possam trabalhar de forma consistente em diferentes máquinas e ambientes.

---

## 1. Visão Geral do Projeto

* **Nome:** Backrooms — Jogo 3D de Terror em Primeira Pessoa
* **Contexto Acadêmico:** Projeto prático da disciplina de **Computação Gráfica** (UNIFESP — Turma I).
* **Integrantes do Grupo:** Douglas Vinícius Farias Rosa, Felipe do Carmo Alvarenga, Gabriel Fraga de Souza Ribeiro, João Pedro Uezu e Leonardo José de Castro.
* **Stack Tecnológica:**
  * **Motor Gráfico:** **Three.js r186 (WebGL2)** — incluído localmente em `libs/` (sem dependência de CDN para funcionar 100% offline).
  * **Linguagem:** JavaScript moderno (ES Modules nativos no navegador, `target: es2022`).
  * **Empacotador (Build):** `esbuild` (`tools/build.mjs`) para gerar o arquivo autocontido `JOGAR.html`.
  * **Zero Assets Externos de Terceiros:** Todas as texturas são geradas proceduralmente via `<canvas>` 2D (`src/world/textures.js`), o som é sintetizado via **Web Audio API** (`src/audio.js`), os objetos/Espreitador são construídos com primitivas e geometrias paramétricas do Three.js, e o modelo `assets/models/cachorro.glb` é autoral (modelado pelo próprio grupo no Blender).

---

## 2. Regras de Ouro e Restrições do Projeto (IMPORTANTE)

Qualquer agente de IA que modificar este repositório **DEVE** respeitar as seguintes diretrizes:

1. **Não utilize CDNs ou assets externos de terceiros:**
   * O projeto deve funcionar completamente offline.
   * Importe o Three.js exclusivamente pelos mapeamentos locais definidos no `importmap` do `index.html`:
     * `import * as THREE from 'three';`
     * `import { ... } from 'three/addons/...';`
2. **Mantenha a Escala Métrica Real (`1 unidade Three.js = 1 metro`):**
   * Tamanho de cada célula da planta (`CELL`): **3,0 m × 3,0 m**.
   * Pé-direito do cenário (`WALL_H`): **3,0 m**.
   * Altura dos olhos do jogador (`eyeHeight`): **1,65 m** (altura total de referência do manequim: **1,75 m**).
   * Ao criar ou ajustar modelos, sempre valide as dimensões reais em metros no **Modo Inspeção** (teclas `V`, `1`, `2`, `3`).
3. **Não edite `JOGAR.html` manualmente:**
   * `JOGAR.html` é um artefato **gerado automaticamente** por `npm run build` (`node tools/build.mjs`), que embute o código de `src/`, a biblioteca `libs/three.module.js`, o binário `assets/models/cachorro.glb` e as imagens de `assets/textures/` (em Base64) dentro de um único arquivo HTML.
   * Texturas novas: adicione a função em `tools/gerar_texturas.py`, rode `python tools/gerar_texturas.py` e registre o nome em `src/textures/texture_assets.js`.
   * Sempre faça alterações nos arquivos dentro de `src/` e `index.html`, e depois regenere `JOGAR.html` com `npm run build`.
4. **Preserve a interface de depuração e captura (`window.app`):**
   * O objeto global `window.app` no final de `src/main.js` expõe `THREE`, `scene`, `camera`, `camCCTV`, `renderer`, `player`, `level`, `stalker`, `dog`, `chaser`, `step`, etc. Não remova essas propriedades, pois são usadas para depuração via console e automação de capturas/vídeo.
5. **Idioma:**
   * Todo o código (comentários, nomes na UI/HUD, relatórios em `docs/`) e comunicação com o usuário devem ser mantidos em **Português (pt-BR)**.
6. **ATUALIZAÇÃO AUTOMÁTICA OBRIGATÓRIA DO `HISTORICO_ATUALIZACOES.txt`:**
   * **REGRA CRÍTICA:** Sempre que você (agente de IA) fizer **qualquer alteração, adição de funcionalidade, correção de bug ou commit** no projeto, você **DEVE obrigatoriamente e automaticamente editar o arquivo `HISTORICO_ATUALIZACOES.txt`** (na raiz do repositório) antes de encerrar sua tarefa.
   * No `HISTORICO_ATUALIZACOES.txt`, adicione um novo bloco no histórico detalhando:
     1. Data e autor/contexto da alteração;
     2. Lista dos arquivos criados ou modificados;
     3. Explicação clara em linguagem acessível do que foi incluído/alterado para que todos os integrantes do grupo fiquem por dentro;
     4. Atualização do resumo geral (Seção 1 do `.txt`) caso novos controles, mecânicas ou arquivos tenham sido adicionados.

---

## 3. Estrutura de Diretórios e Arquivos

```text
backrooms-cg/
├── Agents.md                   # Este guia de contexto e regras para agentes de IA
├── HISTORICO_ATUALIZACOES.txt  # Log de commits e resumo de tudo que já existe (atualizar sempre!)
├── README.md                   # Documentação geral para os integrantes do grupo
├── index.html                  # Página principal de desenvolvimento (HUD, Menus, CSS, importmap)
├── JOGAR.html                  # Build standalone em arquivo único (gerado via `npm run build`)
├── package.json                # Scripts npm (`build`, `start`) e devDependency (`esbuild`)
├── servidor.py                 # Servidor HTTP local em Python (porta 8000)
├── iniciar.bat / iniciar.sh    # Scripts de inicialização rápida do servidor local
├── assets/
│   └── models/
│       └── cachorro.glb        # Modelo 3D autoral do Cachorro exportado do Blender (glTF binário)
├── libs/                       # Three.js r186 local + addons (OrbitControls, PointerLockControls, GLTFLoader)
├── tools/
│   └── build.mjs               # Script esbuild que gera o JOGAR.html com o .glb embutido em Base64
├── docs/                       # Relatórios acadêmicos, vídeo demo e capturas de tela das entregas
│   ├── relatorio_entrega1.pdf
│   ├── relatorio_entrega3.md
│   ├── video_demo.mp4
│   └── prints/
└── src/
    ├── main.js                 # Ponto de entrada: renderizador, pipeline MVP, câmeras, luzes, HUD e loop
    ├── materials.js            # Modelo de Iluminação de Phong (MeshPhongMaterial) e alternância Phong ↔ PBR
    ├── player.js               # Controle em 1ª pessoa (PointerLockControls), física WASD/Shift e colisão AABB
    ├── chaser.js               # IA de perseguição do Cachorro usando Busca em Largura (BFS) na grade do mapa
    ├── audio.js                # Sintetizador procedural Web Audio API (zumbido fluorescente 60Hz/120Hz)
    ├── world/
    │   ├── map.js              # Matriz 16×16 de caracteres que define a planta baixa do labirinto
    │   ├── backrooms.js        # Construtor do cenário (InstancedMesh p/ paredes, luzes do teto, nós CCTV, props)
    │   ├── props.js            # Objetos 3D (cadeira de escritório, pilha de caixas, placa piso molhado, item)
    │   └── textures.js         # Gerador procedural de texturas via Canvas 2D (papel de parede, carpete, forro)
    └── characters/
        ├── dog.js              # Carregamento do cachorro.glb e animação procedural (galope, orelhas, língua, respiração)
        ├── dog_asset.js        # Exporta o caminho do .glb (interceptado pelo build.mjs para embutir em Base64)
        ├── stalker.js          # Espreitador (~2,6 m): modelo hierárquico com ~120 malhas articuladas
        ├── parts.js            # Utilitários de modelagem hierárquica (membros articulados `limb`, sombras, math)
        └── mannequin.js        # Manequim de 1,75 m (usado como referência no modo inspeção e avatar na câmera CCTV)
```

---

## 4. Arquitetura Técnica Detalhada

### 4.1. Construção do Mundo e Mapa (`src/world/map.js` e `src/world/backrooms.js`)
O nível inteiro é gerado a partir da matriz `MAP` (16 colunas × 16 linhas, cada célula = 3×3 m, totalizando 48×48 m centrados na origem `(0, 0, 0)`):
* `#`: Parede (renderizada via `THREE.InstancedMesh` para desenhar todas as paredes e rodapés com apenas 2 *draw calls*).
* `.`: Corredor livre.
* `P`: Spawn inicial do jogador.
* `D`: Posição inicial do **Cachorro** (inimigo perseguidor).
* `B`: Posição reserva do **Espreitador** (chefe final; na Entrega 5 ele surge perto do jogador no 4º sorvete).
* `I`: Sorvete de pistache (item coletável, 5 no mapa — Entrega 5).
* `C`: Pilar estrutural (com colisão e oclusão de câmera).
* `o`, `x`, `w`: Objetos de cenário (cadeira de escritório em pé/tombada, pilha de caixas, placa de "piso molhado").

**Colisões (`level.colliders`):** Lista de caixas delimitadoras 2D no plano XZ (`{ minX, maxX, minZ, maxZ }`). O jogador possui raio cilíndrico `0.32 m` e resolve colisões deslizando pelas paredes em `Player.resolveCollisions()` (`src/player.js`).

### 4.2. Pipeline Gráfico, Projeção Perspectiva e Matriz MVP (`src/main.js`)
Para atender aos requisitos teóricos e técnicos da disciplina de Computação Gráfica (Entrega 3):
* **Matriz Model ($M$ — `obj.matrixWorld`):** Transforma os vértices do espaço local do objeto para o Espaço do Mundo.
* **Matriz View ($V$ — `activeCam.matrixWorldInverse`):** Inversa da transformação de mundo da câmera ativa; leva o mundo para o referencial do observador.
* **Matriz Projection ($P$ — `activeCam.projectionMatrix`):** Construída por `THREE.PerspectiveCamera(fov, aspect, near, far)`. Realiza o achatamento perspectivo (*foreshortening*) após a divisão homogênea por $w_{\text{clip}} = -z_{\text{view}}$.
* **Função `computeMVPForObject(targetObj, activeCam)`:** Calcula explicitamente $\mathbf{MVP} = \mathbf{P} \times \mathbf{V} \times \mathbf{M}$, projeta coordenadas 3D para o espaço *NDC* $[-1, 1]^3$ e coordenadas 2D de tela (pixels), exibindo as matrizes ao vivo no `#tech-panel` (`Tecla T`).
* **Ajuste Dinâmico de Perspectiva (`Teclas [` e `]`):** Altera `activeCam.fov` entre `35°` e `105°` e invoca `activeCam.updateProjectionMatrix()`.

### 4.3. Sistema de Múltiplas Câmeras (`src/main.js`)
O projeto opera com três modos de visualização:
1. **Câmera 1 — 1ª Pessoa (`camera` / `Cam01_PrimeiraPessoa`):**
   * Posicionada nos olhos do jogador (`y = 1.65 m`), com *head bobbing* ao caminhar e controle via `PointerLockControls` (ou *fallback* de clicar e arrastar caso o navegador bloqueie o *Pointer Lock*).
2. **Câmera 2 — CCTV de Segurança no Teto (`camCCTV` / `Cam02_CCTV_Teto`, alternada com `Tecla C`):**
   * Posicionada a `y = 2.72 m` nos nós abertos do teto (`level.cctvNodes`).
   * Verifica linha de visão por `Raycaster` contra `level.occluders` para selecionar automaticamente a câmera de teto do corredor onde o jogador está, executando `camCCTV.lookAt(playerTorso)` e `camCCTV.updateMatrixWorld()` (atualizando a Matriz `View`).
   * Torna visível o `playerAvatar` (corpo 3D do jogador) para que o usuário veja o próprio personagem e o feixe da lanterna em terceira pessoa/ângulo superior.
3. **Modo Inspeção Orbital (`OrbitControls`, alternado com `Tecla V` ou `1`, `2`, `3`):**
   * Foca no **Cachorro (`1`)**, **Espreitador (`2`)** ou **Água de Amêndoa (`3`)**, exibindo o manequim de escala (`1,75 m`), caixa delimitadora (`Box3Helper`) e tabela de dimensões exatas. Possui *raycast* anti-oclusão (`clampInspectCamera`) para não atravessar paredes.

### 4.4. Iluminação de Phong e Controle Individual de Luzes (`src/materials.js`, `src/world/backrooms.js`, `src/main.js`)
* **Modelo de Phong (`src/materials.js`):**
  * A função `setupSceneMaterials(scene, mode)` converte e mantém pares `{ phong, pbr }` em todas as malhas da cena.
  * No modo `'phong'` (padrão da Entrega 3), aplica `THREE.MeshPhongMaterial` separando **Luz Ambiente**, **Luz Difusa (Lambert, $\mathbf{N}\cdot\mathbf{L}$)** e **Brilho Especular (Blinn-Phong, $\mathbf{N}\cdot\mathbf{H}^{\text{shininess}}$)** com `specular` e `shininess` calibrados por material.
  * A **`Tecla N`** alterna em tempo real entre `Phong` (`MeshPhongMaterial`) e `PBR` (`MeshStandardMaterial`).
* **Três Grupos de Fontes de Luz Independentes:**
  * **Luz 1 (`Tecla F`) — Lanterna Tática (`THREE.SpotLight`):** Acoplada à câmera do jogador (`castShadow = true`, `PCFShadowMap` 1024×1024).
  * **Luz 2 (`Tecla L`) — Luminárias Fluorescentes do Teto (`10 × THREE.PointLight`):** Gerenciadas em `src/world/backrooms.js` (`LIGHT_CELLS` e `FLICKER_CELLS`). O método `level.setCeilingLights(on)` ativa/desativa todas as luzes pontuais do teto e atualiza a cor emissiva das placas no `InstancedMesh`.
  * **Luz 3 (`Tecla K`) — Iluminação Ambiente (`THREE.HemisphereLight`):** Define a luz indireta base do cenário.

### 4.5. Inteligência Artificial e Personagens (`src/chaser.js`, `src/characters/`)
* **Cachorro (`src/characters/dog.js` + `src/chaser.js`):**
  * Carregado de `assets/models/cachorro.glb`. Animação procedural por código no `update` (galope vertical/inclinação, orelhas batendo, língua arfando e respiração no tronco).
  * A classe `Chaser` mantém o cachorro adormecido até o jogador entrar no raio `wakeDistance = 14 m`. Quando acordado, recalcula a cada `0.25 s` o caminho mínimo na grade 16×16 usando **Busca em Largura (BFS)** e persegue o jogador a `2.3 m/s`. Ao alcançar `catchDistance = 1.1 m`, dispara `caught()` em `src/main.js`.
* **Espreitador (`src/characters/stalker.js`):**
  * Humanoide esquelético de `~2,6 m` construído 100% em código com hierarquia de `THREE.Group` (`raiz → quadril → coluna → tórax/costelas/crachá + pescoço → cabeça/mandíbula + ombros → braço → antebraço → mão → 4 dedos de 2 falanges com garras + polegar + pernas`).
  * Possui animação *idle* de respiração, espasmos na cabeça e rotação suave do pescoço/cabeça seguindo a posição do jogador.

---

### 4.6. Regras do Jogo (Entrega 5 — `src/game/`)
* **`game.js`** concentra as regras: lista de coletáveis (sorvetes `I` e pilhas `b` da planta), chefe final (`surgirChefe`, `SORVETES_CHEFE = 4`), porta de saída (célula `E`), os dois `Chaser` (Cachorro e Espreitador), vidas, bateria, flash, pontuação (`PONTOS`), vitória e derrota. `createGame(...)` devolve `{ state, reset, interact, flash, toggleFlashlight, update }`.
* **`hud.js`** só mexe no DOM (pontos, barras, avisos, telas finais); **`objects.js`** cria a pilha e a porta; **`sfx.js`** gera os sons com Web Audio.
* `Player` (`src/player.js`) tem fôlego (`stamina`), pulo (`jump()`, gravidade 12 m/s²) e ignora colisores com altura `h` menor que a altura dos pés.
* `window.app.step(dt, render)` avança o jogo com passo fixo (usado para gravar o vídeo quadro a quadro).
* **Desempenho (meta 60 FPS):** não adicione `PointLight`s fixas (use o pool de `backrooms.js`); não mude `visible` de luzes nem `castShadow` durante o jogo (recompila shaders) — mude a intensidade; a resolução dinâmica fica em `ajustarResolucao()` no `main.js`.

## 5. Mapeamento Atual de Teclas (branch `entrega-5-jogabilidade`)

| Tecla | Ação |
|---|---|
| `W A S D` / Setas + mouse | Movimentação e visão do jogador |
| `Shift` | Correr (`4.6 m/s` vs `2.6 m/s`), gasta fôlego |
| `Espaço` | Pular |
| `E` | Pegar garrafa/pilha ou abrir a porta de saída |
| `Q` / botão direito | Flash da lanterna (atordoa inimigos no cone de luz) |
| `F` | Liga / Desliga **Luz 1: Lanterna (`SpotLight`)** |
| `L` | Liga / Desliga **Luz 2: Luminárias do Teto (`PointLight`)** |
| `C` / `1` / `2` | **Câmera 1 (1ª Pessoa)** ↔ **Câmera 2 (externa, segue o jogador)** |
| `R` | Reinicia a partida |
| `V` | Câmera livre (`OrbitControls`), pausa o jogo |
| `T` / `U` / `G` | Texturas / grade UV / painel do mapa UV (Entrega 4) |
| `H` | Liga / Desliga *helpers* visuais (`GridHelper`, `AxesHelper`, `Box3Helper`) |
| `M` | Liga / Desliga o som |
| `P` | Salva captura de tela (`.png`) do canvas atual |
| `Esc` | Pausa / Volta ao menu |

---|---|
| `W A S D` / Setas | Movimentação do jogador no plano XZ |
| `Shift` | Correr (`4.6 m/s` vs `2.6 m/s` andando) |
| `C` | Alterna **Câmera 1 (1ª Pessoa)** ↔ **Câmera 2 (CCTV de Segurança no Teto)** |
| `[` e `]` | Diminui / Aumenta o `FOV` (`35°` a `105°`) da Matriz de Projeção Perspectiva |
| `F` | Liga / Desliga **Luz 1: Lanterna (`SpotLight`)** |
| `L` | Liga / Desliga **Luz 2: Luminárias do Teto (`10 × PointLight`)** |
| `K` | Liga / Desliga **Luz 3: Iluminação Ambiente (`HemisphereLight`)** |
| `N` | Alterna sombreamento **Modelo de Phong (`MeshPhongMaterial`)** ↔ **PBR (`MeshStandardMaterial`)** |
| `T` | Mostra / Oculta o **Painel Técnico da Entrega 3** (Matrizes `View`, `Projection` e `MVP`) |
| `V` | Alterna entre Modo Jogo e Modo Inspeção Orbital |
| `1` / `2` / `3` | Foca a câmera de inspeção no Cachorro (`1`), Espreitador (`2`) ou Item (`3`) |
| `H` | Liga / Desliga *helpers* visuais (`GridHelper`, `AxesHelper`, `Box3Helper`) |
| `M` | Liga / Desliga o som ambiente procedural (zumbido das lâmpadas) |
| `P` | Salva captura de tela (`.png`) do canvas atual |
| `Esc` | Pausa / Volta ao menu inicial |

---

## 6. Fluxo de Desenvolvimento, Build e Checklist de Finalização

### Rodar em modo de desenvolvimento
Como o projeto utiliza ES Modules (`<script type="module">`), abrir `index.html` diretamente via `file://` é bloqueado pelo CORS do navegador. Use um servidor HTTP local:
```bash
python servidor.py
# Acesse http://localhost:8000
```
*(Alternativa: extensão **Live Server** do VS Code sobre o `index.html`).*

### Gerar o pacote standalone (`JOGAR.html`)
Sempre que concluir alterações em `src/` ou `index.html` e quiser atualizar o executável de arquivo único:
```bash
npm install        # instala o esbuild (necessário apenas na 1ª vez no computador)
npm run build      # executa node tools/build.mjs e atualiza o JOGAR.html
```

### Checklist Obrigatório ao Concluir Qualquer Tarefa (Para Agentes de IA)
1. Verificar a sintaxe dos arquivos modificados (`node --check ...`).
2. Se `esbuild` estiver instalado, rodar `npm run build` para manter `JOGAR.html` sincronizado.
3. **Atualizar obrigatoriamente o arquivo `HISTORICO_ATUALIZACOES.txt`** registrando as alterações feitas, os arquivos tocados e o resumo para o grupo.

### Adicionar novos modelos `.glb` (se necessário no futuro)
1. Salve o arquivo `.glb` em `assets/models/`.
2. Caso precise que ele funcione dentro do `JOGAR.html` sem servidor, siga o padrão de `src/characters/dog_asset.js` e adicione o *loader* correspondente em `tools/build.mjs` para converter o binário em `ArrayBuffer` via Base64.

---

## 7. Histórico de Entregas e Próximos Passos (Backlog)

* **Entrega 1 (Concluída):** Modelagem 3D do cenário Backrooms, objetos (*props*), Cachorro (`.glb` autoral) e Espreitador (hierárquico em código), colisão, perseguição BFS e modo inspeção.
* **Entrega 3 (Implementada na branch atual):** Evidenciação matemática e visual da Matriz `MVP` (`Model`, `View`, `Projection`), projeção perspectiva ajustável (`FOV`), sistema de múltiplas câmeras (`1ª Pessoa` + `CCTV no Teto`), Modelo de Iluminação de Phong (`MeshPhongMaterial` em `src/materials.js`), controle individual de múltiplas fontes de luz (`F`, `L`, `K`) e relatório técnico (`docs/relatorio_entrega3.md`).
* **Entrega 4 (branch `entrega-4-texturas`):** 13 texturas PNG, UVs por projeção cúbica no Cachorro, teclas T/U/G.
* **Entrega 5 (branch `entrega-5-jogabilidade`):** jogo completo — coleta de 5 garrafas e pilhas, flash, fôlego, pulo, vidas, pontuação, vitória, derrota e reinício (`src/game/`).
* **Backlog / Próximas Evoluções Possíveis:**
  * Animação de ataque para o **Espreitador**.
  * Áudio posicional 3D (`THREE.PositionalAudio`) para passos e latidos do Cachorro.
  * Otimização de geometrias estáticas do Espreitador com `BufferGeometryUtils`.
