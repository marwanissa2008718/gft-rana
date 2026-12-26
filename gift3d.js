import * as THREE from './vendor/three/three.module.min.js';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';

(() => {
  const canvas = document.getElementById('gift3dCv');
  const wrap = document.getElementById('giftWrap');
  const hint = document.getElementById('giftHint');
  const status = document.getElementById('giftStatus');
  if (!canvas || !wrap) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (from, to, amount) => from + (to - from) * amount;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: !(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4),
      powerPreference: 'low-power'
    });
  } catch (error) {
    showError('تعذر تشغيل المشهد ثلاثي الأبعاد في هذا المتصفح');
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = !(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 30);
  camera.position.set(0, 0, 5.8);
  camera.lookAt(0, 0, 0);

  // إضاءة
  scene.add(new THREE.HemisphereLight(0xffecd1, 0x251323, 2));
  const keyLight = new THREE.DirectionalLight(0xffe7bf, 3);
  keyLight.position.set(-3, 4, 5);
  scene.add(keyLight);
  const fillLight = new THREE.PointLight(0xd79bcc, 2, 10, 2);
  fillLight.position.set(3, 1, 3);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(0xb9d7ff, 2.5);
  rimLight.position.set(1.5, 3, -4);
  scene.add(rimLight);

  // Environment
  function makeEnvironment() {
    const envCanvas = document.createElement('canvas');
    envCanvas.width = 512;
    envCanvas.height = 256;
    const context = envCanvas.getContext('2d');
    const base = context.createLinearGradient(0, 0, 0, envCanvas.height);
    base.addColorStop(0, '#241a2d');
    base.addColorStop(0.42, '#6d5365');
    base.addColorStop(0.58, '#302333');
    base.addColorStop(1, '#100d18');
    context.fillStyle = base;
    context.fillRect(0, 0, envCanvas.width, envCanvas.height);
    [[104, 78, 64, 'rgba(255,244,220,.94)'], [390, 105, 78, 'rgba(246,213,181,.78)'], [264, 46, 42, 'rgba(218,190,255,.55)']].forEach(([x, y, radius, color]) => {
      const softbox = context.createRadialGradient(x, y, 2, x, y, radius);
      softbox.addColorStop(0, color);
      softbox.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = softbox;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    });
    const texture = new THREE.CanvasTexture(envCanvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    scene.environment = texture;
    scene.environmentIntensity = 0.8;
    return texture;
  }
  makeEnvironment();

  const giftGroup = new THREE.Group();
  scene.add(giftGroup);

  function showError(message) {
    canvas.hidden = true;
    if (status) {
      status.hidden = false;
      status.textContent = message;
    }
  }

  // تحميل الصورة وتحويلها إلى نموذج 3D باستخدام Relief
  function loadReliefModel(imagePath, width, height) {
    return new Promise(resolve => {
      const image = new Image();
      image.onload = () => {
        const source = document.createElement('canvas');
        source.width = image.naturalWidth;
        source.height = image.naturalHeight;
        const context = source.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0);

        const pixels = context.getImageData(0, 0, source.width, source.height);
        const data = pixels.data;

        // إزالة بياض الخلفية فقط، مع إبقاء الكريستالات البيضاء داخل الخاتم
        const visited = new Uint8Array(source.width * source.height);
        const queue = new Int32Array(source.width * source.height);
        let queueStart = 0;
        let queueEnd = 0;

        const addIfBackground = (x, y) => {
          const pixel = y * source.width + x;
          if (visited[pixel]) return;
          visited[pixel] = 1;
          const index = pixel * 4;
          const r = data[index];
          const g = data[index + 1];
          const b = data[index + 2];
          const luminance = (r + g + b) / 3;
          const saturation = Math.max(r, g, b) - Math.min(r, g, b);
          if (luminance > 188 && saturation < 24) {
            queue[queueEnd++] = pixel;
          }
        };

        for (let x = 0; x < source.width; x += 1) {
          addIfBackground(x, 0);
          addIfBackground(x, source.height - 1);
        }
        for (let y = 0; y < source.height; y += 1) {
          addIfBackground(0, y);
          addIfBackground(source.width - 1, y);
        }

        while (queueStart < queueEnd) {
          const pixel = queue[queueStart++];
          const x = pixel % source.width;
          const y = Math.floor(pixel / source.width);
          const index = pixel * 4;
          data[index + 3] = 0;
          if (x > 0) addIfBackground(x - 1, y);
          if (x + 1 < source.width) addIfBackground(x + 1, y);
          if (y > 0) addIfBackground(x, y - 1);
          if (y + 1 < source.height) addIfBackground(x, y + 1);
        }
        context.putImageData(pixels, 0, 0);

        // إنشاء geometry مع depth map
        const segments = 128;
        const geometry = new THREE.PlaneGeometry(width, height, segments, segments);
        const positions = geometry.attributes.position;

        // استخدام القناة الحمراء كـ depth map
        for (let i = 0; i < positions.count; i += 1) {
          const u = 0.5 + positions.getX(i) / width;
          const v = 0.5 - positions.getY(i) / height;
          const x = clamp(Math.floor(u * (source.width - 1)), 0, source.width - 1);
          const y = clamp(Math.floor(v * (source.height - 1)), 0, source.height - 1);
          const index = (y * source.width + x) * 4;
          const depth = data[index] / 255;
          positions.setZ(i, (depth - 0.5) * 0.15);
        }
        positions.needsUpdate = true;
        geometry.computeVertexNormals();

        const texture = new THREE.CanvasTexture(source);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

        const material = new THREE.MeshPhysicalMaterial({
          map: texture,
          transparent: true,
          alphaTest: 0.01,
          roughness: 0.28,
          metalness: 0.18,
          clearcoat: 0.45,
          clearcoatRoughness: 0.18,
          side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geometry, material);
        resolve(mesh);
      };
      image.onerror = () => resolve(null);
      image.src = imagePath;
    });
  }

  async function loadModel() {
    const loader = new GLTFLoader();
    try {
      const gltf = await loader.loadAsync('./hand-model.glb');
      const model = gltf.scene;
      model.traverse(child => {
        if (!child.isMesh) return;
        child.castShadow = true;
        child.receiveShadow = true;
        if (!child.geometry.attributes.normal) child.geometry.computeVertexNormals();

        const positions = child.geometry.attributes.position;
        const colors = new Float32Array(positions.count * 3);
        const gold = new THREE.Color(0xffffff);
        const roseGold = new THREE.Color(0xffffff);
        const crystal = new THREE.Color(0xffffff);

        for (let i = 0; i < positions.count; i += 1) {
          const y = positions.getY(i);
          const z = positions.getZ(i);
          const isCrystal = y > 0.42 && z > 0.05;
          const color = isCrystal ? crystal : (y > 0.12 ? gold : roseGold);
          colors[i * 3] = color.r;
          colors[i * 3 + 1] = color.g;
          colors[i * 3 + 2] = color.b;
        }
        child.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        child.material = new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.07,
          metalness: 1,
          clearcoat: 1,
          clearcoatRoughness: 0.06,
          envMapIntensity: 2.2,
          side: THREE.DoubleSide
        });
      });

      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      model.position.sub(center);
      model.scale.setScalar(3 / Math.max(size.x, size.y, size.z));
      model.rotation.set(-0.18, 0.08, -0.06);
      model.position.y = -0.1;
      giftGroup.add(model);
    } catch (error) {
      console.error('تعذر تحميل مجسم الخاتم الحقيقي:', error);
      showError('تعذر تحميل مجسم الخاتم');
    }
  }

  loadModel();

  // التفاعل - السحب يمين/يسار والضغط الخفيف
  let isDragging = false;
  let previousMouseX = 0;
  let dragDistance = 0;
  let targetRotationY = 0.45;
  let currentRotationY = 0.45;
  let pressStartTime = 0;

  canvas.addEventListener('pointerdown', (e) => {
    isDragging = true;
    previousMouseX = e.clientX;
    dragDistance = 0;
    pressStartTime = performance.now();
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const deltaX = e.clientX - previousMouseX;
    dragDistance += Math.abs(deltaX);
    targetRotationY += deltaX * 0.008;
    previousMouseX = e.clientX;
  });

  canvas.addEventListener('pointerup', (e) => {
    const pressDuration = performance.now() - pressStartTime;
    isDragging = false;
    canvas.style.cursor = 'grab';
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    if (pressDuration < 500 && dragDistance < 12) triggerEyeCloseEffect();
  });

  canvas.addEventListener('pointercancel', () => {
    isDragging = false;
    canvas.style.cursor = 'grab';
  });

  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      targetRotationY -= 0.35;
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      targetRotationY += 0.35;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerEyeCloseEffect();
    }
  });

  function triggerEyeCloseEffect() {
    if (document.body.classList.contains('eye-closing')) return;
    document.body.classList.add('eye-closing');

    setTimeout(() => {
      document.body.classList.remove('eye-closing');
      if (typeof window.openLetterPage === 'function') window.openLetterPage();
      setTimeout(() => document.getElementById('seal')?.click(), 420);
    }, 1100);
  }

  // CSS للتأثير
  const style = document.createElement('style');
  style.textContent = `
    body.eye-closing {
      overflow: hidden;
    }
    body.eye-closing::before,
    body.eye-closing::after {
      content: "";
      position: fixed;
      z-index: 9999;
      left: 0;
      width: 100%;
      height: 51%;
      pointer-events: none;
      background: #08070a;
      animation: eyelidClose 1.1s cubic-bezier(.7,0,.2,1) both;
    }
    body.eye-closing::before { top: 0; transform-origin: top; }
    body.eye-closing::after { bottom: 0; transform-origin: bottom; }
    @keyframes eyelidClose {
      0% { height: 0; }
      43% { height: 51%; }
      72% { height: 51%; }
      100% { height: 0; }
    }
    .eye-closing .gift-wrap {
      animation: eyeClose 1.5s ease-in-out;
    }
    @keyframes eyeClose {
      0% { transform: scale(1); opacity: 1; }
      50% { transform: scale(0.8); opacity: 0.5; filter: blur(4px); }
      100% { transform: scale(1); opacity: 1; }
    }
  `;
  document.head.appendChild(style);

  // Animation loop
  let frameId = 0;
  let visible = true;
  function animate() {
    if (!visible || document.hidden) { frameId = 0; return; }
    frameId = requestAnimationFrame(animate);

    if (!reduceMotion) {
      currentRotationY = lerp(currentRotationY, targetRotationY, 0.1);
      giftGroup.rotation.y = currentRotationY;
    }

    renderer.render(scene, camera);
  }

  const visibilityObserver = 'IntersectionObserver' in window ? new IntersectionObserver(function(entries) {
    visible = entries[0].isIntersecting;
    if (!visible && frameId) { cancelAnimationFrame(frameId); frameId = 0; }
    if (visible && !frameId) animate();
  }, { rootMargin: '120px' }) : null;
  if (visibilityObserver) visibilityObserver.observe(wrap);
  animate();

  // Resize handler
  function onResize() {
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
  }

  window.addEventListener('resize', onResize);
  onResize();
})();
