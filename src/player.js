// Jogador em primeira pessoa: câmera na altura dos olhos, WASD + mouse,
// corrida, balanço da cabeça e colisão círculo × caixas (AABB) no plano XZ.
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export class Player {
  constructor(camera, domElement, colliders) {
    this.camera = camera;
    this.colliders = colliders;
    this.controls = new PointerLockControls(camera, domElement);
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.eyeHeight = 1.65;
    this.radius = 0.32;
    this.walkSpeed = 2.6;
    this.runSpeed = 4.6;
    this.keys = new Set();
    this.bobTime = 0;
    this._f = new THREE.Vector3();
    this._r = new THREE.Vector3();

    addEventListener('keydown', (e) => this.keys.add(e.code));
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }

  spawn(pos, yaw) {
    this.position.set(pos.x, 0, pos.z);
    this.camera.position.set(pos.x, this.eyeHeight, pos.z);
    this.camera.rotation.set(0, yaw, 0, 'YXZ');
  }

  get locked() { return this.controls.isLocked; }

  update(dt) {
    const k = this.keys;
    const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const side = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const speed = k.has('ShiftLeft') || k.has('ShiftRight') ? this.runSpeed : this.walkSpeed;

    this.camera.getWorldDirection(this._f);
    this._f.y = 0;
    this._f.normalize();
    this._r.crossVectors(this._f, this.camera.up).normalize();

    const wish = new THREE.Vector3().addScaledVector(this._f, fwd).addScaledVector(this._r, side);
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(speed);
    this.velocity.lerp(wish, 1 - Math.exp(-dt * 10));             // aceleração suave

    this.position.addScaledVector(this.velocity, dt);
    this.resolveCollisions();

    const moving = this.velocity.length();
    this.bobTime += dt * moving * 2.4;
    const bob = Math.sin(this.bobTime) * 0.035 * Math.min(1, moving / this.walkSpeed);
    this.camera.position.set(this.position.x, this.eyeHeight + bob, this.position.z);
  }

  // Empurra o círculo do jogador para fora de cada caixa que ele invadiu
  resolveCollisions() {
    const p = this.position, r = this.radius;
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        const cx = Math.max(c.minX, Math.min(p.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
        const dx = p.x - cx, dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2), push = r - d;
          p.x += (dx / d) * push;
          p.z += (dz / d) * push;
        } else {
          // centro dentro da caixa: sai pelo lado mais próximo
          const opts = [[c.minX - r - p.x, 0], [c.maxX + r - p.x, 0], [0, c.minZ - r - p.z], [0, c.maxZ + r - p.z]];
          opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
          p.x += opts[0][0];
          p.z += opts[0][1];
        }
      }
    }
  }
}
