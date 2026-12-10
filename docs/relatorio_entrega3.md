# Relatório — Entrega 3 (Computação Gráfica)
**Projeto:** Backrooms (Jogo 3D de Terror em Primeira Pessoa)  
**Integrantes:** Douglas Vinícius Farias Rosa, Felipe do Carmo Alvarenga, Gabriel Fraga de Souza Ribeiro, João Pedro Uezu e Leonardo José de Castro.

---

## 1. Evolução em Relação à Entrega Anterior

Nas entregas anteriores, o grupo desenvolveu a modelagem tridimensional do cenário das *Backrooms* (`src/world/backrooms.js`), dos objetos de cena (`src/world/props.js`) e dos personagens (**Cachorro** modelado no Blender em `.glb` e **Espreitador** montado com primitivas hierárquicas em `src/characters/stalker.js`).

Para esta **Entrega 3**, integramos todos os modelos em uma **cena 3D estática de visualização** para implementar e demonstrar os sistemas de **múltiplas câmeras**, **projeção perspectiva (matriz MVP)** e **iluminação de Phong com múltiplas fontes de luz controláveis**:

1. **Integração na Cena 3D Estática:** Posicionamos o personagem do jogador (`playerBody`) parado no corredor principal, olhando para os modelos dispostos em diferentes profundidades no mesmo corredor: o **Cachorro** próximo (a $3,0\text{ m}$), a garrafa de **Água de Amêndoa** em distância média (a $4,8\text{ m}$) e o **Espreitador** ao fundo do corredor (a $8,6\text{ m}$).
2. **Múltiplas Posições de Câmera (`Tecla C` ou `1` e `2`):**
   * **Câmera 1 (`camera` — Visão em 1ª Pessoa):** Posicionada na altura dos olhos do personagem parado `(-19.5, 1.65, -16.8)`, olhando para o corredor à frente (`camera.lookAt(-19.5, 1.35, -10.0)`).
   * **Câmera 2 (`cam2` — Visão da Câmera Externa):** Posicionada no alto do corredor atrás do personagem `(-18.75, 2.45, -19.8)`, olhando para o personagem parado e para os modelos à frente (`cam2.lookAt(-19.45, 1.2, -13.0)`), alterando efetivamente a Matriz *View* (`matrixWorldInverse`).
3. **Projeção Perspectiva e Matriz MVP (`src/main.js`):** Ambas as câmeras utilizam `THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120)`. Pela disposição dos modelos no corredor (Cachorro a $3\text{ m}$ e Espreitador a $8,6\text{ m}$), demonstra-se claramente o encurtamento perspectivo sobre objetos próximos e distantes. No código, a função `calcularMVP(obj, camAtiva)` realiza explicitamente a multiplicação `Projection * View * Model`.
4. **Iluminação de Phong e Duas Fontes de Luz Controláveis (`Teclas F e L`):** Os materiais das malhas utilizam `THREE.MeshPhongMaterial` (luz ambiente + difusa + especular), com duas fontes de luz acionáveis individualmente pelo teclado:
   * **Fonte de Luz 1 (`Tecla F`) — Lanterna do Personagem (`SpotLight`):** Foco direcional cônico acoplado à visão do personagem, gerando sombras e brilho especular.
   * **Fonte de Luz 2 (`Tecla L`) — Luminárias do Teto (`PointLight`s):** Luzes pontuais distribuídas no teto dos corredores (`level.setLights`).

---

## 2. Identificação no Código (`src/main.js` e `src/world/backrooms.js`)

* **Definição das 2 Câmeras e da Matriz de Projeção Perspectiva:** `src/main.js` (linhas 27–42) — `new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120)`.
* **Aplicação explícita da Matriz MVP:** `src/main.js` (função `calcularMVP`, linhas 99–107) — `matMVP.multiplyMatrices(camAtiva.projectionMatrix, camAtiva.matrixWorldInverse).multiply(obj.matrixWorld)`.
* **Modelo de Phong e Fontes de Luz:** `src/main.js` (linhas 46–60 e 81–96) e `src/world/backrooms.js` (função `setLights`, linhas 112–121).

---

## 3. Comandos para a Demonstração Técnica

| Tecla | Ação |
|---|---|
| **`C`** (ou **`1`** / **`2`**) | Alterna entre **Câmera 1 (Visão 1ª Pessoa)** e **Câmera 2 (Visão Externa com o personagem parado)** |
| **`F`** | Liga / desliga a **Fonte de Luz 1 (Lanterna `SpotLight`)** |
| **`L`** | Liga / desliga a **Fonte de Luz 2 (Luminárias do Teto `PointLight`)** |
| **`V`** | Alterna para câmera livre no mouse (`OrbitControls`) para inspecionar a cena estática |
| **`H`** | Mostra / oculta eixos (`AxesHelper`), grade e caixas delimitadoras |
| **`P`** | Salva captura de tela (`.png`) |
| **`Esc`** | Abre / fecha o menu de comandos |
