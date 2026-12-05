import * as THREE from 'three';

// 火柴人：用胶囊/圆柱拼装，带四肢关节便于程序化动画
// 朝向 +X 为正面（面向右），右侧视图战斗（Z 轴为纵深，侧视主要在 X-Y 平面）
export class Stickman {
  constructor(color = 0x222222, scale = 1) {
    this.root = new THREE.Group();
    this.color = color;
    this.time = 0;
    this.scale = scale;

    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1 });
    this.mat = mat;
    const jointR = 0.09 * scale;
    const limbR = 0.075 * scale;

    // 躯干
    this.torso = new THREE.Group();
    this.root.add(this.torso);
    const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(limbR * 1.4, 0.9 * scale, 6, 10), mat);
    torsoMesh.position.y = 0;
    this.torso.add(torsoMesh);

    // 头
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.18 * scale, 16, 12), mat);
    this.head.position.y = 0.65 * scale;
    this.torso.add(this.head);

    // 髋关节组（腿部根）
    this.hip = new THREE.Group();
    this.hip.position.y = -0.45 * scale;
    this.torso.add(this.hip);

    // 两条腿
    this.legL = this.makeLimb(limbR, 0.55 * scale, jointR, mat, -1);
    this.legR = this.makeLimb(limbR, 0.55 * scale, jointR, mat, 1);
    this.hip.add(this.legL.root, this.legR.root);

    // 肩关节组（手臂根）
    this.shoulder = new THREE.Group();
    this.shoulder.position.y = 0.4 * scale;
    this.torso.add(this.shoulder);

    // 两条手臂
    this.armL = this.makeLimb(limbR, 0.5 * scale, jointR, mat, -1);
    this.armR = this.makeLimb(limbR, 0.5 * scale, jointR, mat, 1);
    this.shoulder.add(this.armL.root, this.armR.root);

    // 武器挂载点（右手）
    this.weaponMount = new THREE.Group();
    this.weaponMount.position.y = -0.5 * scale; // 手臂末端
    this.armR.lower.add(this.weaponMount);

    // 阴影
    this.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });

    // 动画状态
    this.animState = { walkPhase: 0, attackPhase: 0, attacking: false };
    this.root.scale.setScalar(1);
  }

  // 创建一条肢体（上段+下段，中间有关节）
  makeLimb(radius, length, jointR, mat, side) {
    const upperLen = length * 0.55;
    const lowerLen = length * 0.55;
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(radius, upperLen, 4, 8), mat);
    upper.position.y = -upperLen / 2;
    const lowerGroup = new THREE.Group();
    lowerGroup.position.y = -upperLen;
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(radius, lowerLen, 4, 8), mat);
    lower.position.y = -lowerLen / 2;
    lowerGroup.add(lower);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(jointR, 10, 8), mat);
    upper.add(lowerGroup);
    const root = new THREE.Group();
    root.add(upper);
    // 左右略微分开
    root.position.x = side * 0.1;
    return { root, upper, lowerGroup, lower };
  }

  setPosition(x, y, z) { this.root.position.set(x, y, z); }
  setFacing(dir) { this.root.scale.x = dir < 0 ? -1 : 1; } // 翻转朝向

  // 每帧动画：根据移动/攻击状态摆动四肢
  update(dt, state) {
    this.time += dt;
    const moving = state.moving;
    const grounded = state.grounded;

    // 行走摆腿
    if (moving && grounded) {
      this.animState.walkPhase += dt * 10;
    } else {
      this.animState.walkPhase *= 0.85;
    }
    const wp = this.animState.walkPhase;
    const swing = Math.sin(wp) * 0.6 * (moving ? 1 : 0);

    // 腿部前后摆（绕 X 轴旋转，绕侧轴看起来是前后）
    this.legL.root.rotation.x = swing;
    this.legR.root.rotation.x = -swing;
    // 手臂反向摆
    let armSwing = -swing * 0.8;
    this.armL.root.rotation.x = armSwing;
    this.armR.root.rotation.x = -armSwing;

    // 跳跃姿态：腿收起
    if (!grounded) {
      this.legL.root.rotation.x = -0.5;
      this.legR.root.rotation.x = 0.4;
      this.armL.root.rotation.x = -1.2;
      this.armR.root.rotation.x = -1.2;
    }

    // 攻击动画：右臂前挥
    if (this.animState.attacking) {
      this.animState.attackPhase += dt * 12;
      const ap = Math.sin(Math.min(this.animState.attackPhase, Math.PI));
      this.armR.root.rotation.x = -ap * 2.2;
      this.armR.lowerGroup.rotation.x = -ap * 0.5;
      if (this.animState.attackPhase > Math.PI) {
        this.animState.attacking = false;
        this.animState.attackPhase = 0;
      }
    } else {
      this.armR.lowerGroup.rotation.x *= 0.9;
    }

    // 轻微呼吸
    this.torso.position.y = Math.sin(this.time * 2) * 0.01;
  }

  triggerAttack() {
    this.animState.attacking = true;
    this.animState.attackPhase = 0;
  }

  // 受击闪红
  flashHurt() {
    const orig = this.mat.color.getHex();
    this.mat.color.setHex(0xff3333);
    setTimeout(() => { this.mat.color.setHex(orig); }, 100);
  }

  // 把武器模型挂到右手
  setWeapon(mesh) {
    // 清除旧武器
    while (this.weaponMount.children.length) this.weaponMount.remove(this.weaponMount.children[0]);
    if (mesh) this.weaponMount.add(mesh);
  }
}
