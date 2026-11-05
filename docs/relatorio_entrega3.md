# Relatório — Entrega 3 (Computação Gráfica)
**Projeto:** Backrooms (Jogo 3D de Terror em Primeira Pessoa)  
**Integrantes:** Douglas Vinícius Farias Rosa, Felipe do Carmo Varenga, Gabriel Fraga de Souza Ribeiro, João Pedro Uezu e Leonardo José de Castro.

---

## 1. Evolução em Relação à Entrega Anterior

Na entrega anterior, o grupo desenvolveu toda a modelagem geométrica tridimensional do cenário das *Backrooms* (gerado a partir da planta em `src/world/map.js`), dos objetos de cena (`src/world/props.js`) e dos dois inimigos: o **Cachorro** (modelo `.glb` feito no Blender com perseguição por Busca em Largura em `src/chaser.js`) e o **Espreitador** (modelo hierárquico montado com primitivas em `src/characters/stalker.js`).

Para esta **Entrega 3**, evoluímos o projeto implementando e evidenciando os sistemas de **visualização com múltiplas câmeras**, **projeção perspectiva (matriz MVP)** e **iluminação com múltiplas fontes de luz controláveis**:

1. **Múltiplas Câmeras (`Tecla C`):** Adicionamos uma segunda câmera de jogo (`cam2`) posicionada em visão externa mais alta acompanhando o corredor atrás do jogador. Durante a execução, a tecla **`C`** alterna entre a **Câmera 1 (1ª Pessoa)** e a **Câmera 2 (Visão Externa)**, alterando o ponto de vista da cena (Matriz *View*) e exibindo o modelo do jogador (`playerBody`) caminhando pelo labirinto.
2. **Projeção Perspectiva e Matriz MVP (`src/main.js`):** As câmeras utilizam `THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120)`, definindo o *frustum* de projeção perspectiva que faz objetos próximos parecerem maiores e corredores distantes convergerem para o ponto de fuga. Também explicitamos no código a função `calcularMVP(obj, camAtiva)`, que multiplica as matrizes *Projection* (`camAtiva.projectionMatrix`), *View* (`camAtiva.matrixWorldInverse`) e *Model* (`obj.matrixWorld`).
3. **Iluminação de Phong e Duas Fontes de Luz Controláveis (`Teclas F e L`):** Os materiais das malhas da cena foram configurados com `THREE.MeshPhongMaterial` (separando luz ambiente, difusa e brilho especular `specular`/`shininess`), e implementamos o acionamento individual das duas fontes principais de luz da cena:
   * **Fonte de Luz 1 (`Tecla F`) — Lanterna do Jogador (`SpotLight`):** Foco direcional cônico preso à câmera em 1ª pessoa, com projeção de sombras dinâmicas.
   * **Fonte de Luz 2 (`Tecla L`) — Luminárias do Teto (`PointLight`s):** Conjunto de luzes pontuais posicionadas nas luminárias fluorescentes do teto dos corredores (`level.setLights`), incluindo lâmpadas que piscam.

---

## 2. Identificação no Código

* **Definição da Projeção Perspectiva e das 2 Câmeras:** `src/main.js` (linhas 31–41) — criação de `camera` e `cam2` com `new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120)`.
* **Alternância da Matriz View (`lookAt`) na Câmera 2:** `src/main.js` (função `atualizarCam2`, linhas 195–218) — calcula a posição da câmera externa e aplica `cam2.lookAt(cam2Alvo)`.
* **Cálculo da Matriz MVP:** `src/main.js` (função `calcularMVP`, linhas 103–109) — multiplica `camAtiva.projectionMatrix * camAtiva.matrixWorldInverse * obj.matrixWorld`.
* **Modelo de Phong e Fontes de Luz:** `src/main.js` (linhas 43–58 e 81–96) e `src/world/backrooms.js` (função `setLights`, linhas 118–127).

---

## 3. Controles para Demonstração Técnica

| Tecla | Função na Demonstração |
|---|---|
| **`W A S D` / `Shift`** | Movimentação e corrida pelo cenário |
| **`C`** | Alterna entre **Câmera 1 (1ª Pessoa)** e **Câmera 2 (Visão Externa)** |
| **`F`** | Liga / desliga a **Fonte de Luz 1 (Lanterna `SpotLight`)** |
| **`L`** | Liga / desliga a **Fonte de Luz 2 (Luminárias do Teto `PointLight`)** |
| **`V` / `1, 2, 3`** | Modo inspeção dos modelos 3D (Cachorro, Espreitador e Item) |
| **`Esc`** | Menu de pausa com a lista de atalhos |
