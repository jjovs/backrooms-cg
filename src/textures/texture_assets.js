// Caminhos das imagens usadas como textura (geradas por tools/gerar_texturas.py).
// No JOGAR.html o script de build troca este módulo pelas mesmas imagens embutidas em base64,
// porque o navegador não deixa o WebGL ler imagens abertas direto do disco (file://).
const pasta = 'assets/textures/';
export const TEXTURE_URLS = Object.fromEntries([
  'papel_parede', 'carpete', 'forro_teto', 'papelao', 'placa_piso_molhado', 'sorvete_pistache', 'casquinha', 'brilho',
  'pele_espreitador', 'osso', 'cracha', 'pelagem_cachorro', 'tecido_jogador', 'grade_uv',
].map((nome) => [nome, `${pasta}${nome}.png`]));
