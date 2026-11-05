# Relatório Técnico — Entrega 3 (Computação Gráfica)
**Projeto:** Backrooms (Jogo 3D de Terror em Primeira Pessoa)  
**Tecnologia:** Three.js r186 (WebGL2)  
**Integrantes:** Douglas Vinícius Farias Rosa, Felipe do Carmo Varenga, Gabriel Fraga de Souza Ribeiro, João Pedro Uezu e Leonardo José de Castro.

---

## 1. Evolução Arquitetural e Visual em Relação às Entregas Anteriores

Nas etapas iniciais do projeto, o foco concentrou-se na modelagem geométrica tridimensional dos personagens (**Cachorro** modelado no Blender em formato `.glb` e **Espreitador** construído com hierarquia de ~120 primitivas no Three.js), dos objetos de cenário (*props* como cadeiras, caixas, placa de piso molhado e garrafa de Água de Amêndoa gerada por revolução via `LatheGeometry`) e na montagem do labirinto a partir de uma matriz 2D (`src/world/map.js`).

Para a **Entrega 3**, a arquitetura do motor gráfico em `src/` passou por uma evolução estrutural voltada ao domínio explícito do **pipeline de renderização 3D**, **transformações geométricas projetivas (MVP)**, **sistema de múltiplas câmeras** e **modelo de iluminação local de Phong/Blinn-Phong**:

1. **Separação e Evidenciação do Pipeline MVP (`src/main.js`):** Foi implementada a função [`computeMVPForObject`](../src/main.js) e um painel de telemetria em tempo real (`Tecla T`) que extrai, multiplica e exibe a cada quadro as matrizes $4 \times 4$ **Model ($M$)**, **View ($V$)**, **Projection ($P$)** e a matriz composta **$MVP = P \cdot V \cdot M$**, além de realizar explicitamente a divisão perspectiva homogênea ($x/w, y/w, z/w$) para demonstrar o mapeamento de coordenadas 3D do mundo para coordenadas 2D de tela (pixels).
2. **Sistema de Múltiplas Câmeras com Alternância em Tempo Real (`Tecla C`):** Além da câmera subjetiva em 1ª pessoa (`Cam01_PrimeiraPessoa`), foi integrada uma rede de **Câmeras de Segurança CCTV no teto** (`Cam02_CCTV_Teto`, a $2,72\text{ m}$ de altura). Ao alternar para a Câmera 2, a matriz de visualização ($V = M_{\text{cam}}^{-1}$) passa a ser calculada a partir do ponto de observação elevado no teto (`camCCTV.lookAt(...)`), permitindo visualizar o próprio avatar 3D do jogador caminhando pelos corredores, o feixe da lanterna e a aproximação dos inimigos sob um novo referencial espacial.
3. **Controle Dinâmico da Matriz de Projeção Perspectiva (`Teclas [` e `]`):** Foram adicionados controles interativos sobre o ângulo de abertura vertical (*Field of View* — `FOV`, entre $35^\circ$ e $105^\circ$), recalculando `camera.updateProjectionMatrix()` em tempo real para demonstrar visualmente e numericamente o efeito de achatamento (teleobjetiva) versus ampliação de profundidade e convergência para o ponto de fuga (grande-angular).
4. **Migração e Comparação com o Modelo de Iluminação de Phong (`src/materials.js`, `Tecla N`):** Foi criado um módulo dedicado que configura `THREE.MeshPhongMaterial` em todas as superfícies da cena, separando explicitamente as componentes **Ambiente**, **Difusa (Lambert)** e **Especular (Blinn-Phong)** através dos vetores normais interpolados por fragmento, permitindo ainda alternar em tempo real (`Tecla N`) entre o sombreamento clássico de Phong e o modelo PBR (`MeshStandardMaterial`).
5. **Controle Individual de Múltiplas Fontes de Luz (`Teclas F, L, K`):** O sistema de iluminação foi particionado em três grupos independentes acionáveis via teclado para isolar e demonstrar a contribuição óptica de cada fonte na composição de profundidade da cena.

---

## 2. Pipeline Gráfico e Matriz MVP (Model, View, Projection)

Para projetar os vértices tridimensionais $\mathbf{v}_{\text{local}} = (x, y, z, 1)^T$ dos modelos na tela plana 2D do navegador, o código aplica a sequência de transformações lineares em coordenadas homogêneas:

$$\mathbf{v}_{\text{clip}} = \mathbf{P} \cdot \mathbf{V} \cdot \mathbf{M} \cdot \mathbf{v}_{\text{local}} = \mathbf{MVP} \cdot \mathbf{v}_{\text{local}}$$

1. **Matriz Model ($\mathbf{M}$ — `object.matrixWorld`):** Compõe as transformações de translação, rotação (Euler/Quaternions) e escala de cada malha (e de sua hierarquia de nós pai-filho, como os membros articulados do Espreitador e o galope do Cachorro), levando os vértices do espaço local para o Espaço do Mundo (*World Space*).
2. **Matriz View ($\mathbf{V}$ — `activeCamera.matrixWorldInverse`):** Representa a inversa da matriz de transformação da câmera ativa no mundo ($\mathbf{V} = \mathbf{M}_{\text{cam}}^{-1}$). Ela translada e rotaciona todo o universo 3D para o **Espaço do Observador (*Eye/View Space*)**, onde a câmera ativa encontra-se na origem $(0,0,0)$ olhando ao longo do semieixo $-Z$.
   - Na **Câmera 1 (1ª Pessoa)**, $\mathbf{V}$ é governada pela posição dos olhos do jogador ($y = 1,65\text{ m}$) e pelos ângulos de *yaw* e *pitch* do mouse (`PointerLockControls`).
   - Na **Câmera 2 (CCTV no Teto)**, $\mathbf{V}$ é construída via `camCCTV.lookAt(playerTorso)` a partir de um ponto fixo no forro do corredor ($y = 2,72\text{ m}$), gerando uma mudança imediata de perspectiva e orientação espacial.
3. **Matriz Projection ($\mathbf{P}$ — `activeCamera.projectionMatrix`):** Definida por `THREE.PerspectiveCamera(fov, aspect, near, far)`:

$$\mathbf{P} = \begin{bmatrix} \frac{1}{\text{aspect} \cdot \tan(\text{fov}/2)} & 0 & 0 & 0 \\ 0 & \frac{1}{\tan(\text{fov}/2)} & 0 & 0 \\ 0 & 0 & -\frac{\text{far}+\text{near}}{\text{far}-\text{near}} & -\frac{2\cdot\text{far}\cdot\text{near}}{\text{far}-\text{near}} \\ 0 & 0 & -1 & 0 \end{bmatrix}$$

A linha final $[0, 0, -1, 0]$ copia a coordenada de profundidade negativa $-z_{\text{view}}$ para a coordenada homogênea $w_{\text{clip}}$. Na etapa subsequente de **divisão perspectiva**, as Coordenadas de Dispositivo Normalizadas (*NDC*) são obtidas por:

$$\mathbf{v}_{\text{ndc}} = \left(\frac{x_{\text{clip}}}{w_{\text{clip}}}, \frac{y_{\text{clip}}}{w_{\text{clip}}}, \frac{z_{\text{clip}}}{w_{\text{clip}}}\right) \in [-1, 1]^3$$

Como $w_{\text{clip}} = -z_{\text{view}}$ cresce proporcionalmente à distância do objeto até a câmera, objetos mais distantes nos corredores das *Backrooms* sofrem redução aparente de escala (encurtamento perspectivo), gerando a sensação de profundidade real.

---

## 3. Modelo de Iluminação de Phong e Múltiplas Fontes de Luz

Em [`src/materials.js`](../src/materials.js), os materiais da cena utilizam `THREE.MeshPhongMaterial`, cujo *Fragment Shader* avalia a equação de reflexão de Blinn-Phong interpolando os vetores normais $\mathbf{N}$ das superfícies:

$$I = k_a I_a + \sum_{i} I_{L,i} \left[ k_d \max(0, \mathbf{N} \cdot \mathbf{L}_i) + k_s \max(0, \mathbf{N} \cdot \mathbf{H}_i)^{\text{shininess}} \right]$$

* **Componente Ambiente ($k_a I_a$):** Fornecida pela **Luz 3 (`HemisphereLight`, Tecla `K`)**, simulando a radiância indireta amarelada do ambiente fechado e evitando que áreas em sombra fiquem totalmente pretas.
* **Componente Difusa ($k_d (\mathbf{N} \cdot \mathbf{L})$):** Segue a Lei de Lambert; varia conforme o cosseno do ângulo entre a normal $\mathbf{N}$ da superfície e o vetor direção da luz $\mathbf{L}$, revelando a curvatura das costelas e crânio do Espreitador, a anatomia do Cachorro e o relevo dos objetos.
* **Componente Especular ($k_s (\mathbf{N} \cdot \mathbf{H})^{\text{shininess}}$):** Calculada através do vetor meio-caminho $\mathbf{H} = \frac{\mathbf{L} + \mathbf{V}}{\|\mathbf{L} + \mathbf{V}\|}$ e calibrada com valores distintos de `shininess` ($n$) e `specular` ($k_s$) para cada material:
  * **Alto brilho especular (`shininess` 80–120):** Vidro da garrafa de Água de Amêndoa, estrutura metálica da cadeira de escritório, placa plástica de "piso molhado", olhos e dentes.
  * **Médio brilho especular (`shininess` 25–45):** Pele e ossos do Espreitador, pelagem/focinho do Cachorro e rodapés envernizados.
  * **Baixo brilho especular (`shininess` 8–15):** Carpete úmido, papel de parede e caixas de papelão.

### Demonstração Individual das Fontes de Luz
Durante a execução, cada fonte de luz pode ser ligada ou desligada individualmente:
1. **`Tecla F` — Luz 1: Lanterna Tática (`SpotLight`):** Fonte cônica direcional acoplada ao jogador, com atenuação por distância, cone de penumbra e mapa de sombras dinâmico (`PCFShadowMap` $1024 \times 1024$). Produz reflexos especulares intensos que se deslocam conforme o movimento da câmera.
2. **`Tecla L` — Luz 2: Luminárias Fluorescentes do Teto (`10 × PointLight`):** Fontes pontuais omnidirecionais posicionadas no teto dos corredores, incluindo lâmpadas defeituosas com oscilação temporal (*flicker*). Ao desligá-las com `L`, o ambiente mergulha na penumbra, evidenciando o papel da lanterna.
3. **`Tecla K` — Luz 3: Iluminação Ambiente (`HemisphereLight`):** Ao desativá-la com `K`, elimina-se o termo ambiente $k_a I_a$, deixando visíveis apenas as superfícies atingidas diretamente pelas fontes pontuais e pela lanterna.

---

## 4. Tabela Resumo de Controles para Apresentação da Entrega 3

| Tecla | Funcionalidade Técnica Demonstrada |
|---|---|
| **`C`** | Alterna entre **Câmera 1 (1ª Pessoa)** e **Câmera 2 (CCTV de Segurança no Teto)**, alterando a Matriz `View` ($V$) |
| **`[`** e **`]`** | Diminui / aumenta o `FOV` ($35^\circ$ a $105^\circ$) e recalcula a Matriz `Projection` Perspectiva ($P$) |
| **`F`** | Liga / desliga **Luz 1: Lanterna do Jogador (`SpotLight`)** |
| **`L`** | Liga / desliga **Luz 2: Luminárias Fluorescentes do Teto (`PointLight`s)** |
| **`K`** | Liga / desliga **Luz 3: Iluminação Ambiente (`HemisphereLight`)** |
| **`N`** | Alterna em tempo real entre **Modelo de Phong (`MeshPhongMaterial`)** e **PBR (`MeshStandardMaterial`)** |
| **`T`** | Exibe / oculta o **Painel de Telemetria da Entrega 3** (Matrizes `View`, `Projection` e `MVP` ao vivo) |
| **`V`** / **`1, 2, 3`** | Entra no **Modo Inspeção Orbital** (`OrbitControls`) para inspecionar Cachorro, Espreitador e Item |
| **`H`** | Exibe / oculta `GridHelper`, `AxesHelper` locais e caixas delimitadoras `Box3Helper` |

