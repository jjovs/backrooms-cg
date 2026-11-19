// CACHORRO — inimigo perseguidor.
// Modelo feito pelo grupo no Blender e exportado em glTF binário (assets/models/cachorro.glb):
// corpo único com cores por vértice + orelhas, olhos, focinho, boca e língua como objetos separados.
// O arquivo não tem esqueleto nem animação, então o movimento é procedural:
// galope (o corpo sobe, desce e inclina), orelhas balançando, língua para fora e respiração.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { enableShadows } from './parts.js';
import { texture } from '../world/textures.js';
import { boxProjectUV } from '../textures/uv.js';

// `src` é a URL do .glb (versão com servidor) ou um ArrayBuffer com o arquivo (versão JOGAR.html)
export async function createDog(src) {
  const loader = new GLTFLoader();
  const gltf = typeof src === 'string' ? await loader.loadAsync(src) : await loader.parseAsync(src, '');
  const model = gltf.scene;

  const root = new THREE.Group();
  root.name = 'Cachorro';
  const rig = new THREE.Group();       // recebe o balanço do galope sem mexer na posição da raiz
  root.add(rig);
  rig.add(model);
  enableShadows(model);

  const part = (name) => model.getObjectByName(name);
  const body = part('Dog_Body');
  const ears = ['Dog_Ear_L', 'Dog_Ear_R'].map(part).filter(Boolean);
  const tongue = part('Dog_Tongue');
  const earRest = ears.map((e) => e.quaternion.clone());
  const tongueRest = tongue ? { q: tongue.quaternion.clone(), s: tongue.scale.clone() } : null;
  const tmpQ = new THREE.Quaternion(), axis = new THREE.Vector3();

  // ---------- Entrega 4: textura de pelagem ----------
  // O UV que veio do Blender estava embaralhado (efeito do remesh/decimação: os triângulos se cruzam
  // por todo o quadrado 0..1), o que distorceria qualquer imagem. Por isso o corpo e as orelhas ganham
  // UVs novas por projeção cúbica (boxProjectUV), com 1 repetição da pelagem a cada 0,3 m.
  // A pelagem é clara e é MULTIPLICADA pelas cores por vértice (o rajado preto e caramelo do Blender).
  for (const mesh of [body, ...ears]) {
    if (!mesh) continue;
    mesh.geometry = boxProjectUV(mesh.geometry, 0.3);
    mesh.material = mesh.material.clone();
    mesh.material.map = texture('pelagem_cachorro');
    mesh.material.bumpMap = texture('pelagem_cachorro', { cor: false });
    mesh.material.bumpScale = 1.5;
    mesh.material.color.multiplyScalar(mesh === body ? 1.45 : 2.2);    // compensa o escurecimento médio da pelagem (×0,66)
  }

  // olhos brilham levemente na escuridão (só a emissão é alterada; a cor do modelo continua a mesma)
  for (const name of ['Dog_Eye_L', 'Dog_Eye_R']) {
    const eye = part(name);
    if (eye?.material) {
      eye.material = eye.material.clone();
      eye.material.emissive = new THREE.Color(0xffaa33);
      eye.material.emissiveIntensity = 0.35;
    }
  }

  let gait = 0;
  // speed: velocidade atual em m/s (0 = parado)
  // Entrega 5: stunned = atordoado pelo flash (cabeça baixa e tremendo)
  root.userData.update = (t, dt, _target, speed = 0, stunned = false) => {
    const run = THREE.MathUtils.clamp(speed / 2.5, 0, 1);
    gait += dt * (2 + speed * 3.2);
    const b = Math.sin(t * 2.2);                                        // respiração (ofegante)

    rig.position.y = Math.abs(Math.sin(gait)) * 0.09 * run;              // pulos do galope
    rig.rotation.x = Math.sin(gait * 2) * 0.06 * run;                    // inclina para frente/trás
    rig.rotation.z = Math.sin(gait) * 0.035 * run + Math.sin(t * 0.7) * 0.01;
    if (body) body.scale.set(1 + b * 0.012, 1 + b * 0.008, 1);
    if (stunned) { rig.rotation.z += Math.sin(t * 38) * 0.05; rig.rotation.x = 0.12; rig.position.y = -0.04; }

    ears.forEach((ear, i) => {
      const flap = Math.sin(gait * 2 + i) * 0.25 * run + Math.sin(t * 1.3 + i * 2) * 0.05;
      ear.quaternion.copy(earRest[i]).multiply(tmpQ.setFromAxisAngle(axis.set(1, 0, 0), flap));
    });
    if (tongueRest) {
      tongue.quaternion.copy(tongueRest.q).multiply(tmpQ.setFromAxisAngle(axis.set(1, 0, 0), Math.sin(t * 9) * 0.12 * (0.3 + run)));
      tongue.scale.copy(tongueRest.s).multiplyScalar(1 + run * 0.15);
    }
  };

  root.userData.description = 'Inimigo perseguidor';
  return root;
}
