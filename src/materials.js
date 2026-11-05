// ============================================================================
// MODELO DE ILUMINAÇÃO DE PHONG / BLINN-PHONG (Entrega 3)
// ============================================================================
// No pipeline gráfico do Three.js (WebGL2), o THREE.MeshPhongMaterial avalia a
// iluminação por fragmento (Fragment Shader) interpolando as normais dos vértices
// (Phong Shading) e separando explicitamente três contribuições ópticas:
//
//   I_total = I_ambiente + I_difusa + I_especular
//
// 1. Luz Ambiente (k_a * I_a):
//    Iluminação indireta constante que garante visibilidade mínima nas sombras,
//    controlada pela HemisphereLight / AmbientLight da cena.
//
// 2. Luz Difusa — Lei dos Cossenos de Lambert (k_d * I_l * max(0, N · L)):
//    Depende do produto escalar entre o vetor normal interpolado da superfície (N)
//    e a direção da fonte de luz (L). Confere volume tridimensional aos objetos.
//
// 3. Brilho Especular — Blinn-Phong (k_s * I_l * max(0, N · H)^shininess):
//    Depende do vetor meio-caminho H = normalize(L + V), onde V é a direção até a
//    câmera ativa (definida pela Matriz View), e do expoente `shininess` (n).
//    Produz os reflexos brilhantes que variam conforme o observador se move.
// ============================================================================

import * as THREE from 'three';

/**
 * Converte um MeshStandardMaterial para um MeshPhongMaterial equivalente,
 * calibrando os parâmetros clássicos de Phong (`color`, `specular`, `shininess`)
 * a partir das propriedades físicas originais da superfície.
 */
export function createPhongFromStandard(stdMat) {
  const roughness = stdMat.roughness ?? 0.7;
  const metalness = stdMat.metalness ?? 0.0;

  // Superfícies mais lisas (menor roughness) concentram mais o brilho especular (maior shininess)
  const smoothness = 1 - THREE.MathUtils.clamp(roughness, 0.04, 1);
  const shininess = Math.round(6 + Math.pow(smoothness, 2.2) * 115);

  // Intensidade da componente especular (k_s): metais e superfícies polidas refletem mais luz
  const specStrength = THREE.MathUtils.clamp(0.12 + smoothness * 0.65 + metalness * 0.25, 0.08, 0.95);
  const specular = new THREE.Color().setScalar(specStrength);
  if (metalness > 0.4 && stdMat.color) {
    specular.lerp(stdMat.color, 0.5);
  }

  const phong = new THREE.MeshPhongMaterial({
    name: stdMat.name ? `${stdMat.name}_Phong` : 'PhongMaterial',
    color: stdMat.color ? stdMat.color.clone() : new THREE.Color(0xffffff),
    map: stdMat.map || null,
    specular,
    shininess,
    emissive: stdMat.emissive ? stdMat.emissive.clone() : new THREE.Color(0x000000),
    emissiveIntensity: stdMat.emissiveIntensity ?? 1,
    emissiveMap: stdMat.emissiveMap || null,
    transparent: stdMat.transparent ?? false,
    opacity: stdMat.opacity ?? 1,
    side: stdMat.side ?? THREE.FrontSide,
    vertexColors: stdMat.vertexColors ?? false,
    depthWrite: stdMat.depthWrite ?? true,
    alphaTest: stdMat.alphaTest ?? 0,
  });

  return phong;
}

/**
 * Percorre a árvore de cena 3D, garante normais calculadas em todas as malhas
 * e prepara o par de materiais { phong, pbr } para alternância em tempo real.
 */
export function setupSceneMaterials(rootObject, initialMode = 'phong') {
  const stdCache = new Map();

  rootObject.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;

    // Garante que a geometria possua vetores normais para o cálculo N·L e N·H
    if (obj.geometry && !obj.geometry.attributes.normal) {
      obj.geometry.computeVertexNormals();
    }

    // Não substitui materiais puramente emissivos sem iluminação (ex.: painéis de luz MeshBasicMaterial)
    if (obj.material.isMeshBasicMaterial) return;

    if (!obj.userData.shadingMaterials) {
      const convertOne = (mat) => {
        if (!mat || mat.isMeshBasicMaterial) return { pbr: mat, phong: mat };
        if (mat.isMeshPhongMaterial) return { pbr: mat, phong: mat };
        if (!stdCache.has(mat)) {
          stdCache.set(mat, {
            pbr: mat,
            phong: createPhongFromStandard(mat),
          });
        }
        return stdCache.get(mat);
      };

      if (Array.isArray(obj.material)) {
        const pairs = obj.material.map(convertOne);
        obj.userData.shadingMaterials = {
          pbr: pairs.map((p) => p.pbr),
          phong: pairs.map((p) => p.phong),
        };
      } else {
        obj.userData.shadingMaterials = convertOne(obj.material);
      }
    }

    obj.material = obj.userData.shadingMaterials[initialMode] || obj.material;
  });
}

