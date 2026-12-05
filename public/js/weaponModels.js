import * as THREE from 'three';

// 根据武器 key 生成简易 3D 模型（握在右手）
export function buildWeaponMesh(key, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.4 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.3 });
  const glowMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8 });

  const blade = (len, w = 0.06, t = 0.02) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, w, t), mat);
    m.position.x = len / 2;
    return m;
  };

  switch (key) {
    case 'sword':
    case 'katana': {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 8), darkMat);
      handle.rotation.z = Math.PI / 2; handle.position.x = 0.05;
      g.add(handle, blade(0.8, 0.05, 0.02));
      break;
    }
    case 'greatsword': {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8), darkMat);
      handle.rotation.z = Math.PI / 2; handle.position.x = 0.05;
      const b = blade(1.3, 0.14, 0.03);
      g.add(handle, b);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.06), mat);
      guard.position.x = 0.2; g.add(guard);
      break;
    }
    case 'wand': {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.7, 8), woodMat);
      stick.rotation.z = Math.PI / 2; stick.position.x = 0.35; g.add(stick);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), glowMat);
      orb.position.x = 0.72; g.add(orb);
      break;
    }
    case 'bow': {
      const curve = new THREE.TorusGeometry(0.35, 0.02, 8, 20, Math.PI);
      const bow = new THREE.Mesh(curve, woodMat);
      bow.rotation.z = -Math.PI / 2; bow.position.x = 0.35; g.add(bow);
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.7, 4), darkMat);
      string.position.x = 0.35; g.add(string);
      break;
    }
    case 'boomerang': {
      const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.04), mat);
      arm1.position.x = 0.2; g.add(arm1);
      const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.04), mat);
      arm2.position.x = 0.2; arm2.rotation.z = Math.PI / 2; g.add(arm2);
      break;
    }
    case 'pistol': {
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.08), darkMat);
      barrel.position.x = 0.2; g.add(barrel);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.08), darkMat);
      grip.position.set(0.05, -0.12, 0); g.add(grip);
      break;
    }
    case 'hammer': {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), woodMat);
      handle.rotation.z = Math.PI / 2; handle.position.x = 0.4; g.add(handle);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.25), mat);
      head.position.x = 0.8; g.add(head);
      break;
    }
    case 'claw': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8), darkMat);
      base.rotation.z = Math.PI / 2; base.position.x = 0.1; g.add(base);
      for (let i = 0; i < 3; i++) {
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.3, 6), mat);
        prong.position.set(0.3, (i - 1) * 0.1, 0); prong.rotation.z = -Math.PI / 2; g.add(prong);
      }
      break;
    }
    case 'rocket_boots': {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.2), mat);
      boot.position.x = 0.15; g.add(boot);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 8), glowMat);
      flame.position.x = -0.05; flame.rotation.z = Math.PI / 2; g.add(flame);
      break;
    }
    case 'scythe': {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), darkMat);
      handle.rotation.z = Math.PI / 2; handle.position.x = 0.5; g.add(handle);
      const bladeMesh = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 16, Math.PI * 0.9), mat);
      bladeMesh.position.x = 1.0; bladeMesh.rotation.z = Math.PI * 0.5; g.add(bladeMesh);
      break;
    }
    case 'chainsaw': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.1), mat);
      body.position.x = 0.2; g.add(body);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), darkMat);
      bar.position.x = 0.55; g.add(bar);
      break;
    }
    case 'shield': {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 6), mat);
      sh.rotation.z = Math.PI / 2; sh.position.x = 0.2; g.add(sh);
      break;
    }
    case 'teleport_dagger': {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.15, 8), darkMat);
      handle.rotation.z = Math.PI / 2; handle.position.x = 0.05; g.add(handle);
      g.add(blade(0.35, 0.04, 0.01));
      break;
    }
    case 'bomb': {
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), darkMat);
      sphere.position.x = 0.15; g.add(sphere);
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.1, 4), glowMat);
      fuse.position.set(0.15, 0.2, 0); g.add(fuse);
      break;
    }
    case 'guitar': {
      const bodyG = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mat);
      bodyG.scale.set(1, 1.3, 0.4); bodyG.position.x = 0.2; g.add(bodyG);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.04), woodMat);
      neck.position.x = 0.6; g.add(neck);
      break;
    }
    case 'spear': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8), woodMat);
      shaft.rotation.z = Math.PI / 2; shaft.position.x = 0.7; g.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.25, 8), mat);
      tip.position.x = 1.5; tip.rotation.z = -Math.PI / 2; g.add(tip);
      break;
    }
    default: {
      g.add(blade(0.6));
    }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// 投射物模型
export function buildProjectileMesh(key, color) {
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6 });
  if (key === 'wand' || key === 'guitar') {
    return new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mat);
  }
  if (key === 'boomerang') {
    const g = new THREE.Group();
    const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.04), mat); a1.position.x = 0.15;
    const a2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.04), mat); a2.rotation.z = Math.PI/2; a2.position.x = 0.15;
    g.add(a1, a2); return g;
  }
  // 箭/子弹
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.3, 4, 8), mat);
  m.rotation.z = Math.PI / 2;
  return m;
}
