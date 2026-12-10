// Jogador em primeira pessoa: câmera na altura dos olhos, WASD + mouse, corrida com fôlego,
// pulo com gravidade, balanço da cabeça e colisão círculo × caixas (AABB) no plano XZ.
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export class Player {
  constructor(camera, domElement, colliders) {
    this.camera = camera;
    this.colliders = colliders;
    this.controls = new PointerLockControls(camera, domElement);
    this.position = new THREE.Vector3();       // posição dos pés (y = altura do pulo)
    this.velocity = new THREE.Vector3();
    this.eyeHeight = 1.65;
    this.radius = 0.32;
    this.walkSpeed = 2.6;
    this.runSpeed = 4.6;
    // Entrega 5: fôlego (corrida) e pulo
    this.stamina = 100;            // 0 a 100
    this.staminaDrain = 22;        // por segundo correndo  (≈ 4,5 s de corrida)
    this.staminaRegen = 14;        // por segundo sem correr
    this.exhausted = false;        // zerou o fôlego: só volta a correr acima de 25
    this.jumpSpeed = 4.6;          // m/s para cima  (altura máxima ≈ 0,88 m)
    this.gravity = 12;             // m/s²
    this.vy = 0;
    this.onGround = true;
    this.running = false;
    this.keys = new Set();
    this.bobTime = 0;
    this._f = new THREE.Vector3();
    this._r = new THREE.Vector3();
    this._wish = new THREE.Vector3();

    addEventListener('keydown', (e) => this.keys.add(e.code));
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }

  spawn(pos, yaw) {
    this.position.set(pos.x, 0, pos.z);
    this.velocity.set(0, 0, 0);
    this.vy = 0;
    this.onGround = true;
    this.stamina = 100;
    this.exhausted = false;
    this.camera.position.set(pos.x, this.eyeHeight, pos.z);
    this.camera.rotation.set(0, yaw, 0, 'YXZ');
  }

  get locked() { return this.controls.isLocked; }

  get yaw() { return new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ').y; }

  jump() {
    if (!this.onGround) return false;
    this.vy = this.jumpSpeed;
    this.onGround = false;
    return true;
  }

  update(dt) {
    const k = this.keys;
    const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const side = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const wantsRun = (k.has('ShiftLeft') || k.has('ShiftRight')) && (fwd || side);

    // fôlego: correr gasta, andar/parar recupera; ao zerar, precisa recuperar até 25 para correr de novo
    if (this.exhausted && this.stamina > 25) this.exhausted = false;
    this.running = wantsRun && !this.exhausted && this.stamina > 0;
    if (this.running) {
      this.stamina = Math.max(0, this.stamina - this.staminaDrain * dt);
      if (this.stamina === 0) this.exhausted = true;
    } else {
      this.stamina = Math.min(100, this.stamina + this.staminaRegen * dt);
    }
    const speed = this.running ? this.runSpeed : this.walkSpeed;

    this.camera.getWorldDirection(this._f);
    this._f.y = 0;
    this._f.normalize();
    this._r.crossVectors(this._f, this.camera.up).normalize();

    const wish = this._wish.set(0, 0, 0).addScaledVector(this._f, fwd).addScaledVector(this._r, side);
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(speed);
    // no ar o controle é menor (a velocidade horizontal quase se mantém)
    this.velocity.lerp(wish, 1 - Math.exp(-dt * (this.onGround ? 10 : 2)));

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    // pulo: integração simples de Euler com gravidade constante
    if (!this.onGround) {
      this.vy -= this.gravity * dt;
      this.position.y += this.vy * dt;
      if (this.position.y <= 0) { this.position.y = 0; this.vy = 0; this.onGround = true; }
    }
    this.resolveCollisions();

    const moving = this.onGround ? Math.hypot(this.velocity.x, this.velocity.z) : 0;
    this.bobTime += dt * moving * 2.4;
    const bob = Math.sin(this.bobTime) * 0.035 * Math.min(1, moving / this.walkSpeed);
    this.camera.position.set(this.position.x, this.position.y + this.eyeHeight + bob, this.position.z);
  }

  // Empurra o círculo do jogador para fora de cada caixa que ele invadiu.
  // Obstáculos baixos (c.h) são ignorados enquanto os pés estão acima deles (pulo).
  resolveCollisions() {
    const p = this.position, r = this.radius;
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        if (p.y > c.h) continue;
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
