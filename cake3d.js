import * as THREE from './vendor/three/three.module.min.js';

(() => {
  const canvas = document.getElementById('candleCv');
  if (!canvas) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const candlePositions = [
    [-0.56, 0.34],
    [-0.28, 0.48],
    [0, 0.54],
    [0.28, 0.48],
    [0.56, 0.34]
  ];

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: !(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4),
      powerPreference: 'low-power'
    });
  } catch (error) {
    drawFallback(error);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 0.8, 0.1, 40);
  camera.position.set(0, 4.35, 8.8);
  camera.lookAt(0, 1.9, 0);

  scene.add(new THREE.HemisphereLight(0xffe7c7, 0x21101b, 1.9));

  const keyLight = new THREE.DirectionalLight(0xffe2b2, 3.2);
  keyLight.position.set(-4.5, 7, 5.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xc69cff, 2.2);
  rimLight.position.set(4, 5, -4);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0xffb653, 1.2, 8, 2);
  fillLight.position.set(0, 2.4, 3.5);
  scene.add(fillLight);

  const cake = new THREE.Group();
  scene.add(cake);

  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xc99545,
    metalness: 0.72,
    roughness: 0.26,
    clearcoat: 0.32
  });
  const lightGold = new THREE.MeshPhysicalMaterial({
    color: 0xf0cd80,
    metalness: 0.52,
    roughness: 0.24,
    clearcoat: 0.45
  });
  const blackIcing = new THREE.MeshPhysicalMaterial({
    color: 0x151116,
    metalness: 0.13,
    roughness: 0.29,
    clearcoat: 0.72,
    clearcoatRoughness: 0.2
  });
  const redWax = new THREE.MeshPhysicalMaterial({
    color: 0x97162c,
    metalness: 0.04,
    roughness: 0.24,
    clearcoat: 0.6
  });

  function addMesh(geometry, material, parent, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function addRing(radius, y, thickness, material) {
    const mesh = addMesh(
      new THREE.TorusGeometry(radius, thickness, 8, 96),
      material,
      cake,
      0,
      y,
      0
    );
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  function makeRadialTexture(innerColor, middleColor, outerColor) {
    const textureCanvas = document.createElement('canvas');
    textureCanvas.width = 128;
    textureCanvas.height = 128;
    const context = textureCanvas.getContext('2d');
    const gradient = context.createRadialGradient(64, 64, 1, 64, 64, 64);
    gradient.addColorStop(0, innerColor);
    gradient.addColorStop(0.28, middleColor);
    gradient.addColorStop(1, outerColor);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(textureCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  const groundShadowTexture = makeRadialTexture(
    'rgba(0,0,0,.54)',
    'rgba(0,0,0,.23)',
    'rgba(0,0,0,0)'
  );
  const groundShadow = addMesh(
    new THREE.PlaneGeometry(4.7, 3.4),
    new THREE.MeshBasicMaterial({
      map: groundShadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.9
    }),
    cake,
    0,
    0.025,
    0
  );
  groundShadow.rotation.x = -Math.PI / 2;

  const plateFoot = addMesh(
    new THREE.CylinderGeometry(0.27, 0.43, 0.16, 64),
    gold,
    cake,
    0,
    0.12,
    0
  );
  plateFoot.scale.x = 1.15;
  plateFoot.scale.z = 1.15;
  addMesh(
    new THREE.CylinderGeometry(0.17, 0.25, 0.25, 48),
    lightGold,
    cake,
    0,
    0.31,
    0
  );
  addMesh(
    new THREE.CylinderGeometry(0.35, 0.23, 0.09, 64),
    gold,
    cake,
    0,
    0.445,
    0
  );
  addMesh(
    new THREE.CylinderGeometry(1.78, 1.84, 0.12, 96),
    lightGold,
    cake,
    0,
    0.48,
    0
  );
  addRing(1.79, 0.54, 0.025, gold);
  addRing(1.72, 0.55, 0.009, lightGold);

  const tiers = [
    { radius: 1.62, height: 0.82, center: 0.94 },
    { radius: 1.23, height: 0.8, center: 1.75 },
    { radius: 0.86, height: 0.76, center: 2.53 }
  ];

  tiers.forEach((tier, index) => {
    const top = tier.center + tier.height / 2;
    const bottom = tier.center - tier.height / 2;
    const body = addMesh(
      new THREE.CylinderGeometry(tier.radius - 0.035, tier.radius, tier.height, 96, 1),
      blackIcing,
      cake,
      0,
      tier.center,
      0
    );
    body.material = blackIcing.clone();
    body.material.color.setHex(index === 1 ? 0x171217 : 0x120e13);
    addRing(tier.radius - 0.035, top + 0.015, 0.024, lightGold);
    addRing(tier.radius - 0.005, bottom + 0.035, 0.014, gold);
    addRing(tier.radius * 0.88, top - 0.025, 0.009, gold);
  });

  function addGarland(tier, lobes) {
    const top = tier.center + tier.height / 2;
    const points = [];
    for (let i = 0; i <= 192; i += 1) {
      const angle = (i / 192) * Math.PI * 2;
      const y = top - 0.045 - 0.13 * (0.5 - 0.5 * Math.cos(lobes * angle));
      points.push(new THREE.Vector3(
        Math.sin(angle) * (tier.radius + 0.01),
        y,
        Math.cos(angle) * (tier.radius + 0.01)
      ));
    }
    const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
    cake.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 256, 0.009, 6, true), gold));

    const beadGeometry = new THREE.SphereGeometry(0.026, 12, 8);
    const beads = new THREE.InstancedMesh(beadGeometry, lightGold, lobes * 4);
    const transform = new THREE.Object3D();
    for (let i = 0; i < lobes * 4; i += 1) {
      const point = curve.getPoint(i / (lobes * 4));
      transform.position.copy(point);
      transform.scale.setScalar(i % 2 === 0 ? 1 : 0.76);
      transform.updateMatrix();
      beads.setMatrixAt(i, transform.matrix);
    }
    beads.instanceMatrix.needsUpdate = true;
    cake.add(beads);
  }

  function addDrips(tier, count) {
    const top = tier.center + tier.height / 2 - 0.025;
    const dripMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.7, 1, 1, 10),
      gold,
      count
    );
    const tipMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      lightGold,
      count
    );
    const transform = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const length = 0.09 + ((i * 13) % 7) * 0.022;
      const radius = tier.radius + 0.004;
      const x = Math.sin(angle) * radius;
      const z = Math.cos(angle) * radius;
      transform.position.set(x, top - length / 2, z);
      transform.rotation.set(0, -angle, 0);
      transform.scale.set(0.025, length, 0.025);
      transform.updateMatrix();
      dripMesh.setMatrixAt(i, transform.matrix);
      transform.position.set(x, top - length, z);
      transform.scale.set(0.024, 0.027, 0.024);
      transform.updateMatrix();
      tipMesh.setMatrixAt(i, transform.matrix);
    }
    dripMesh.instanceMatrix.needsUpdate = true;
    tipMesh.instanceMatrix.needsUpdate = true;
    cake.add(dripMesh, tipMesh);
  }

  addGarland(tiers[0], 9);
  addGarland(tiers[1], 7);
  addDrips(tiers[0], 30);
  addDrips(tiers[1], 24);

  let seed = 12062026;
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const fleckItems = [];
  tiers.forEach(tier => {
    const bottom = tier.center - tier.height / 2 + 0.08;
    const availableHeight = tier.height - 0.16;
    for (let i = 0; i < 48; i += 1) {
      const angle = (random() - 0.5) * 2.9;
      const radius = tier.radius + 0.006;
      const size = 0.006 + random() * 0.013;
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(Math.sin(angle) * radius, bottom + random() * availableHeight, Math.cos(angle) * radius),
        new THREE.Quaternion(),
        new THREE.Vector3(size, size, size)
      );
      fleckItems.push({ matrix, color: new THREE.Color(random() > 0.55 ? 0xf1d28c : 0x9d6d2d) });
    }
  });

  function addInstances(items, geometry, material, parent) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach((item, index) => {
      mesh.setMatrixAt(index, item.matrix);
      mesh.setColorAt(index, item.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    parent.add(mesh);
    return mesh;
  }

  addInstances(
    fleckItems,
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.34 }),
    cake
  );

  const roseDefinitions = [];
  [-68, -34, 0, 34, 68].forEach((degrees, index) => {
    const angle = THREE.MathUtils.degToRad(degrees);
    roseDefinitions.push({
      x: Math.sin(angle) * (tiers[0].radius - 0.015),
      y: tiers[0].center + tiers[0].height / 2 + 0.045,
      z: Math.cos(angle) * (tiers[0].radius - 0.015),
      tilt: 0.72,
      size: 0.95,
      color: index === 1 || index === 3 ? 0xe7c779 : index === 2 ? 0x171319 : 0xf4e4c6
    });
  });
  [-68, -34, 0, 34, 68].forEach((degrees, index) => {
    const angle = THREE.MathUtils.degToRad(degrees);
    roseDefinitions.push({
      x: Math.sin(angle) * (tiers[1].radius - 0.02),
      y: tiers[1].center + tiers[1].height / 2 + 0.045,
      z: Math.cos(angle) * (tiers[1].radius - 0.02),
      tilt: 0.76,
      size: 0.82,
      color: index === 0 || index === 4 ? 0xe7c779 : index === 2 ? 0x171319 : 0xf4e4c6
    });
  });
  [-0.43, 0, 0.43].forEach((x, index) => {
    roseDefinitions.push({
      x,
      y: tiers[2].center + (index === 1 ? 0.1 : 0.03),
      z: index === 1 ? 0.89 : 0.8,
      tilt: 1.28,
      size: 0.72,
      color: index === 1 ? 0xf4e4c6 : 0xe7c779
    });
  });

  const petalItems = [];
  const leafItems = [];
  const roseCenterItems = [];
  const roseSpiralItems = [];

  function makeRosePetalGeometry() {
    const longitudinalSegments = 16;
    const lateralSegments = 10;
    const positions = [];
    const indices = [];
    for (let i = 0; i <= longitudinalSegments; i += 1) {
      const u = i / longitudinalSegments;
      const width = Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.72) * (0.52 + 0.48 * u) * 0.62;
      for (let j = 0; j <= lateralSegments; j += 1) {
        const v = (j / lateralSegments) * 2 - 1;
        positions.push(
          u,
          0.045 * u + 0.14 * u * u + 0.07 * v * v * Math.sin(Math.PI * u),
          v * width
        );
      }
    }
    for (let i = 0; i < longitudinalSegments; i += 1) {
      for (let j = 0; j < lateralSegments; j += 1) {
        const a = i * (lateralSegments + 1) + j;
        const b = (i + 1) * (lateralSegments + 1) + j;
        const c = b + 1;
        const d = a + 1;
        indices.push(a, d, b, b, d, c);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  function appendRosePart(items, root, position, rotation, scale, color) {
    const local = new THREE.Matrix4().compose(
      position,
      new THREE.Quaternion().setFromEuler(rotation),
      scale
    );
    items.push({ matrix: root.clone().multiply(local), color: new THREE.Color(color) });
  }

  roseDefinitions.forEach(rose => {
    const root = new THREE.Matrix4().compose(
      new THREE.Vector3(rose.x, rose.y, rose.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rose.tilt, 0, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    const mainColor = new THREE.Color(rose.color);
    const paleGold = new THREE.Color(0xfff0d2);
    const outerColor = rose.color === 0x171319 ? mainColor : mainColor.clone().multiplyScalar(0.8);
    const innerColor = mainColor.clone().lerp(paleGold, 0.36);
    [
      { count: 10, radius: 0.045, y: 0, length: 0.15, height: 0.32, width: 0.17, color: outerColor, offset: 0 },
      { count: 9, radius: 0.032, y: 0.022, length: 0.125, height: 0.29, width: 0.15, color: mainColor, offset: 0.18 },
      { count: 8, radius: 0.02, y: 0.044, length: 0.095, height: 0.25, width: 0.12, color: innerColor, offset: 0.32 },
      { count: 6, radius: 0.008, y: 0.062, length: 0.064, height: 0.19, width: 0.087, color: innerColor, offset: 0.48 }
    ].forEach(ring => {
      for (let i = 0; i < ring.count; i += 1) {
        const angle = (i / ring.count) * Math.PI * 2 + ring.offset;
        const scale = rose.size;
        appendRosePart(
          petalItems,
          root,
          new THREE.Vector3(Math.cos(angle) * ring.radius * scale, ring.y * scale, Math.sin(angle) * ring.radius * scale),
          new THREE.Euler(0, -angle, 0),
          new THREE.Vector3(ring.length * scale, ring.height * scale, ring.width * scale),
          ring.color
        );
      }
    });
    const spiralRoot = root.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.055 * rose.size, 0));
    roseSpiralItems.push({
      matrix: spiralRoot.multiply(new THREE.Matrix4().makeScale(rose.size, rose.size, rose.size)),
      color: new THREE.Color(rose.color === 0x171319 ? 0xd5a64f : 0x9b6929)
    });

    for (let i = 0; i < 3; i += 1) {
      const angle = (i / 3) * Math.PI * 2 + 0.35;
      appendRosePart(
        leafItems,
        root,
        new THREE.Vector3(Math.cos(angle) * 0.12 * rose.size, -0.018 * rose.size, Math.sin(angle) * 0.12 * rose.size),
        new THREE.Euler(0, -angle, 0),
        new THREE.Vector3(0.15 * rose.size, 0.016 * rose.size, 0.055 * rose.size),
        0x253d2d
      );
    }
    appendRosePart(
      roseCenterItems,
      root,
      new THREE.Vector3(0, 0.018 * rose.size, 0),
      new THREE.Euler(0, 0, 0),
      new THREE.Vector3(0.09 * rose.size, 0.055 * rose.size, 0.09 * rose.size),
      mainColor
    );
    appendRosePart(
      roseCenterItems,
      root,
      new THREE.Vector3(0, 0.064 * rose.size, 0),
      new THREE.Euler(0, 0, 0),
      new THREE.Vector3(0.028 * rose.size, 0.025 * rose.size, 0.028 * rose.size),
      0xf0cd80
    );
  });

  const petalMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.04,
    roughness: 0.32,
    clearcoat: 0.38
  });
  addInstances(petalItems, makeRosePetalGeometry(), petalMaterial, cake);
  addInstances(
    leafItems,
    new THREE.SphereGeometry(1, 10, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.46 }),
    cake
  );
  addInstances(
    roseCenterItems,
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.28, roughness: 0.28 }),
    cake
  );
  const spiralPoints = [];
  for (let i = 0; i <= 36; i += 1) {
    const t = i / 36;
    const angle = t * Math.PI * 3;
    const radius = 0.026 * (1 - 0.72 * t);
    spiralPoints.push(new THREE.Vector3(
      Math.cos(angle) * radius,
      0.025 * t,
      Math.sin(angle) * radius
    ));
  }
  const roseSpiralCurve = new THREE.CatmullRomCurve3(spiralPoints);
  addInstances(
    roseSpiralItems,
    new THREE.TubeGeometry(roseSpiralCurve, 72, 0.0045, 6, false),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.52, roughness: 0.34 }),
    cake
  );

  const flameGeometry = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.036, 0.035),
    new THREE.Vector2(0.059, 0.095),
    new THREE.Vector2(0.065, 0.16),
    new THREE.Vector2(0.052, 0.23),
    new THREE.Vector2(0.036, 0.31),
    new THREE.Vector2(0.021, 0.39),
    new THREE.Vector2(0.008, 0.46),
    new THREE.Vector2(0, 0.5)
  ], 32);
  const glowTexture = makeRadialTexture(
    'rgba(255,244,198,.96)',
    'rgba(255,139,47,.42)',
    'rgba(255,87,20,0)'
  );
  const smokeTexture = makeRadialTexture(
    'rgba(215,205,202,.42)',
    'rgba(170,156,160,.18)',
    'rgba(130,120,125,0)'
  );
  const candles = [];
  const cakeTop = tiers[2].center + tiers[2].height / 2 - 0.005;

  candlePositions.forEach((position, index) => {
    const candle = new THREE.Group();
    candle.position.set(position[0], cakeTop, position[1]);
    cake.add(candle);

    addMesh(
      new THREE.CylinderGeometry(0.055, 0.064, 0.46, 28),
      redWax,
      candle,
      0,
      0.23,
      0
    );
    const candleBase = addMesh(
      new THREE.TorusGeometry(0.061, 0.008, 8, 32),
      lightGold,
      candle,
      0,
      0.055,
      0
    );
    candleBase.rotation.x = Math.PI / 2;
    addMesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.048, 8),
      new THREE.MeshStandardMaterial({ color: 0x24130e }),
      candle,
      0,
      0.49,
      0
    );

    const flame = new THREE.Group();
    flame.position.set(0, 0.51, 0);
    candle.add(flame);

    const outerMaterial = new THREE.MeshBasicMaterial({
      color: 0xff731a,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const innerMaterial = new THREE.MeshBasicMaterial({
      color: 0xffc64a,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const coreMaterial = new THREE.MeshBasicMaterial({
      color: 0xfff2c4,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const outer = new THREE.Mesh(flameGeometry, outerMaterial);
    const inner = new THREE.Mesh(flameGeometry, innerMaterial);
    const core = new THREE.Mesh(flameGeometry, coreMaterial);
    inner.scale.set(0.62, 0.68, 0.62);
    inner.position.y = 0.015;
    core.scale.set(0.29, 0.48, 0.29);
    core.position.y = 0.01;
    outer.renderOrder = 4;
    inner.renderOrder = 5;
    core.renderOrder = 6;
    flame.add(outer, inner, core);

    const glowMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffad48,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const glow = new THREE.Sprite(glowMaterial);
    glow.position.y = 0.19;
    glow.scale.set(0.65, 0.78, 1);
    flame.add(glow);

    const ember = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xff4b12,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    ember.position.set(0, 0.49, 0);
    ember.scale.set(0.17, 0.12, 1);
    candle.add(ember);

    const smoke = new THREE.Sprite(new THREE.SpriteMaterial({
      map: smokeTexture,
      transparent: true,
      opacity: 0,
      depthWrite: false
    }));
    smoke.position.set(0, 0.56, 0);
    smoke.scale.set(0.12, 0.18, 1);
    candle.add(smoke);

    const fireLight = new THREE.PointLight(0xff9a38, 2.1, 2.7, 2);
    fireLight.position.set(0, 0.19, 0.02);
    flame.add(fireLight);

    candles.push({
      flame,
      outerMaterial,
      innerMaterial,
      coreMaterial,
      glowMaterial,
      ember,
      smoke,
      fireLight,
      seed: index * 1.7
    });
  });

  function drawFallback(error) {
    console.error('تعذر إنشاء مشهد الكيكة ثلاثي الأبعاد', error);
    const context = canvas.getContext('2d');
    if (!context) {
      const note = document.createElement('p');
      note.className = 'cake-error';
      note.setAttribute('role', 'status');
      note.textContent = 'تعذر تشغيل العرض ثلاثي الأبعاد في هذا المتصفح';
      canvas.after(note);
      return;
    }
    canvas.width = 720;
    canvas.height = 900;
    let lit = true;
    let timer;
    function paint() {
      const width = canvas.width;
      const height = canvas.height;
      context.clearRect(0, 0, width, height);
      const shadow = context.createRadialGradient(360, 742, 30, 360, 742, 285);
      shadow.addColorStop(0, 'rgba(0,0,0,.55)');
      shadow.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = shadow;
      context.fillRect(70, 590, 580, 280);
      [
        { x: 360, y: 660, w: 490, h: 150 },
        { x: 360, y: 500, w: 370, h: 145 },
        { x: 360, y: 358, w: 260, h: 130 }
      ].forEach(tier => {
        const gradient = context.createLinearGradient(tier.x - tier.w / 2, 0, tier.x + tier.w / 2, 0);
        gradient.addColorStop(0, '#554449');
        gradient.addColorStop(0.34, '#181217');
        gradient.addColorStop(1, '#050407');
        context.fillStyle = gradient;
        context.fillRect(tier.x - tier.w / 2, tier.y - tier.h / 2, tier.w, tier.h);
        context.beginPath();
        context.ellipse(tier.x, tier.y - tier.h / 2, tier.w / 2, 34, 0, 0, Math.PI * 2);
        context.fillStyle = '#21171a';
        context.fill();
        context.strokeStyle = '#d5a74f';
        context.lineWidth = 8;
        context.stroke();
        context.fillStyle = '#d5a74f';
        context.fillRect(tier.x - tier.w / 2, tier.y + tier.h / 2 - 7, tier.w, 8);
      });
      context.fillStyle = '#d5a74f';
      context.beginPath();
      context.ellipse(360, 744, 270, 34, 0, 0, Math.PI * 2);
      context.fill();
      candlePositions.forEach((position, index) => {
        const x = 360 + position[0] * 175;
        const y = 293 + position[1] * 14;
        const gradient = context.createLinearGradient(x - 9, 0, x + 9, 0);
        gradient.addColorStop(0, '#ef6570');
        gradient.addColorStop(0.45, '#a71931');
        gradient.addColorStop(1, '#5d0b1c');
        context.fillStyle = gradient;
        context.fillRect(x - 9, y - 100, 18, 100);
        context.fillStyle = '#e9c272';
        context.beginPath();
        context.ellipse(x, y, 9, 4, 0, 0, Math.PI * 2);
        context.fill();
        if (lit) {
          const flame = context.createRadialGradient(x, y - 119, 2, x, y - 119, 31);
          flame.addColorStop(0, '#fff5c8');
          flame.addColorStop(0.32, '#ffc24f');
          flame.addColorStop(1, 'rgba(255,95,20,0)');
          context.fillStyle = flame;
          context.beginPath();
          context.ellipse(x, y - 119, 22, 38 + (index % 2) * 3, 0, 0, Math.PI * 2);
          context.fill();
        }
      });
      context.fillStyle = '#f0d493';
      for (let i = 0; i < 8; i += 1) {
        const x = 195 + i * 75;
        context.beginPath();
        context.arc(x, 628 + (i % 2) * 12, 11, 0, Math.PI * 2);
        context.fill();
      }
    }
    paint();
    canvas.addEventListener('pointerup', () => {
      lit = false;
      paint();
      clearTimeout(timer);
      timer = setTimeout(() => {
        lit = true;
        paint();
      }, 3200);
    });
    canvas.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        canvas.dispatchEvent(new PointerEvent('pointerup'));
      }
    });
  }

  const rendererCanvas = renderer.domElement;
  const resize = () => {
    const width = rendererCanvas.clientWidth;
    const height = rendererCanvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);

  let sequenceStart = null;
  function getFlameState(now, index) {
    if (sequenceStart === null) return { alpha: 1, sx: 1, sy: 1, rise: 0, ember: 0, smoke: 0, flash: 0 };
    const elapsed = now - sequenceStart - index * 75;
    if (elapsed < 0) return { alpha: 1, sx: 1, sy: 1, rise: 0, ember: 0, smoke: 0, flash: 0 };
    if (elapsed < 500) {
      const t = elapsed / 500;
      const ease = 1 - Math.pow(1 - t, 2);
      return { alpha: 1, sx: 1 + ease * 0.55, sy: 1 + ease * 1.15, rise: ease * 0.08, ember: 0, smoke: 0, flash: 0 };
    }
    if (elapsed < 1200) {
      const t = (elapsed - 500) / 700;
      const ease = t * t * (3 - 2 * t);
      return { alpha: 1 - ease, sx: 1 + t * 0.3, sy: 2.15 * (1 - t) + 0.16, rise: 0.08 + ease * 0.46, ember: 0, smoke: 0, flash: 0 };
    }
    if (elapsed < 3200) {
      const offTime = elapsed - 1200;
      return {
        alpha: 0,
        sx: 1,
        sy: 1,
        rise: 0,
        ember: Math.max(0, 1 - offTime / 1400),
        smoke: clamp(1 - offTime / 1600, 0, 1),
        flash: 0
      };
    }
    if (elapsed < 3840) {
      const t = (elapsed - 3200) / 640;
      const ease = t * t * (3 - 2 * t);
      return { alpha: clamp((t - 0.12) / 0.5, 0, 1), sx: 0.45 + ease * 0.55, sy: 0.12 + ease * 0.88, rise: 0, ember: 0, smoke: 0, flash: Math.sin(Math.PI * t) };
    }
    return { alpha: 1, sx: 1, sy: 1, rise: 0, ember: 0, smoke: 0, flash: 0 };
  }

  function trigger() {
    const now = performance.now();
    if (sequenceStart === null) {
      sequenceStart = now;
      return;
    }
    const stillBlowing = candles.some((_, index) => now - sequenceStart - index * 75 < 1200);
    if (!stillBlowing) sequenceStart = now - 3200;
  }

  function showFallback(error) {
    renderer.dispose();
    drawFallback(error);
  }

  let down = false;
  let moved = false;
  let pointerX = 0;
  let rotation = 0;
  let visible = true;
  let frameId = 0;
  let lastFrame = 0;
  let failed = false;

  function animate(now) {
    frameId = 0;
    if (!visible || document.hidden || failed) return;
    const minFrameTime = reducedMotion ? 70 : 30;
    if (lastFrame && now - lastFrame < minFrameTime) {
      frameId = requestAnimationFrame(animate);
      return;
    }
    lastFrame = now;

    cake.rotation.y = rotation + (reducedMotion ? 0 : Math.sin(now / 9000) * 0.055);
    candles.forEach((candle, index) => {
      const state = getFlameState(now, index);
      const flicker = reducedMotion ? 1 : 0.94 + Math.sin(now * 0.009 + candle.seed) * 0.045 + Math.sin(now * 0.015 + candle.seed * 2) * 0.025;
      const alpha = clamp(state.alpha, 0, 1);
      candle.flame.visible = alpha > 0.01;
      candle.flame.position.y = 0.51 + state.rise;
      candle.flame.scale.set(state.sx * flicker, state.sy * flicker, state.sx * flicker);
      candle.outerMaterial.opacity = alpha * 0.88;
      candle.innerMaterial.opacity = alpha;
      candle.coreMaterial.opacity = alpha;
      candle.glowMaterial.opacity = alpha * (0.68 + (flicker - 0.94) * 1.4 + state.flash * 0.45);
      candle.fireLight.intensity = alpha * (2.1 + (flicker - 0.94) * 7 + state.flash * 3);
      candle.ember.material.opacity = state.ember * (0.55 + Math.sin(now / 55 + index) * 0.2);
      candle.ember.visible = state.ember > 0.02;
      candle.smoke.material.opacity = state.smoke * 0.42;
      candle.smoke.position.y = 0.56 + (1 - state.smoke) * 0.4;
      candle.smoke.scale.set(0.12 + (1 - state.smoke) * 0.16, 0.18 + (1 - state.smoke) * 0.31, 1);
      candle.smoke.visible = state.smoke > 0.02;
    });

    if (sequenceStart !== null && now - sequenceStart > 3840 + (candles.length - 1) * 75) sequenceStart = null;
    try {
      renderer.render(scene, camera);
    } catch (error) {
      failed = true;
      showFallback(error);
      return;
    }
    frameId = requestAnimationFrame(animate);
  }

  function startAnimation() {
    if (!frameId && visible && !document.hidden && !failed) frameId = requestAnimationFrame(animate);
  }

  function stopAnimation() {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrame = 0;
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) startAnimation();
      else stopAnimation();
    }, { rootMargin: '140px' }).observe(canvas);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAnimation();
    else startAnimation();
  });

  canvas.addEventListener('pointerdown', event => {
    down = true;
    moved = false;
    pointerX = event.clientX;
    canvas.style.cursor = 'grabbing';
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      console.warn('تعذر تثبيت مؤشر الكيكة', error);
    }
  });
  canvas.addEventListener('pointermove', event => {
    if (!down) return;
    const delta = event.clientX - pointerX;
    if (Math.abs(event.clientX - pointerX) > 8) moved = true;
    rotation = clamp(rotation + delta * 0.009, -0.8, 0.8);
    pointerX = event.clientX;
  });
  function endPointer(event) {
    if (!down) return;
    down = false;
    canvas.style.cursor = '';
    if (event.type === 'pointerup' && !moved) trigger();
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      trigger();
    }
  });

  window.addEventListener('beforeunload', () => {
    stopAnimation();
    renderer.dispose();
    groundShadowTexture.dispose();
    glowTexture.dispose();
    smokeTexture.dispose();
  }, { once: true });

  startAnimation();
})();
