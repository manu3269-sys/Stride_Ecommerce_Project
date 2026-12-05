import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BH, FLAVOURS, SHEET_URL, mixHex, mulberry32 } from '../data/flavours.js';

const DEG = Math.PI / 180;

function createBarGeometries() {
  const frontGeo = new THREE.PlaneGeometry(1, BH, 30, 64);
  const backGeo = new THREE.PlaneGeometry(1, BH, 30, 64);

  const frontPos = frontGeo.attributes.position;
  const frontUv = frontGeo.attributes.uv;
  const backPos = backGeo.attributes.position;
  const backUv = backGeo.attributes.uv;

  const CR = 0.062;
  const count = frontPos.count;

  for (let i = 0; i < count; i++) {
    const u = frontUv.getX(i);
    const v = frontUv.getY(i);
    const ex = Math.abs(2 * u - 1);
    const ev = Math.min(v, 1 - v);

    let z;
    if (ev < CR) {
      z = 0.006 + 0.006 * Math.abs(Math.sin(u * Math.PI * 34));
    } else {
      const across = Math.pow(Math.max(0, 1 - Math.pow(ex, 2.6)), 0.62);
      const tAlong = Math.min(1, Math.max(0, (ev - CR) / 0.11));
      const along = Math.pow(tAlong, 0.7);
      z = 0.012 + 0.118 * across * along + 0.004 * Math.sin(23 * u + 31 * v) * across;
    }

    frontPos.setZ(i, z);
    backPos.setZ(i, -z);
    backUv.setX(i, 1 - u);
  }

  // Reverse triangle winding on back geometry so outward faces point -Z
  const backIndex = backGeo.getIndex();
  if (backIndex) {
    const arr = backIndex.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    backIndex.needsUpdate = true;
  }

  frontPos.needsUpdate = true;
  backPos.needsUpdate = true;
  backUv.needsUpdate = true;

  frontGeo.computeVertexNormals();
  backGeo.computeVertexNormals();

  return { frontGeo, backGeo };
}

function createShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.translate(128, 256);
  ctx.scale(1, 1.9);
  const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 118);
  g.addColorStop(0, 'rgba(30,18,40,0.55)');
  g.addColorStop(0.42, 'rgba(30,18,40,0.28)');
  g.addColorStop(0.76, 'rgba(30,18,40,0.08)');
  g.addColorStop(1, 'rgba(30,18,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function buildFlavourTextures(img, flavourIdx, anisotropy) {
  const f = FLAVOURS[flavourIdx];
  const W = Math.round((f.box[2] + 8) * 1.5 * 0.75);
  const H = Math.round(W * BH);
  const scale = img.naturalWidth / 2688;

  const sx = (f.box[0] - 4) * scale;
  const sy = (f.box[1] - 4) * scale;
  const sw = (f.box[2] + 8) * scale;
  const sh = (f.box[3] + 8) * scale;

  // Front canvas
  const fc = document.createElement('canvas');
  fc.width = W;
  fc.height = H;
  const fctx = fc.getContext('2d');
  fctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);

  const front = new THREE.CanvasTexture(fc);
  front.colorSpace = THREE.SRGBColorSpace;
  front.anisotropy = anisotropy;

  // Back canvas
  const bc = document.createElement('canvas');
  bc.width = W;
  bc.height = H;
  const ctx = bc.getContext('2d');

  // 1. Mirrored silhouette
  ctx.save();
  ctx.translate(W, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  ctx.restore();

  // 2. Colour fills via source-atop
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const sealH = 0.075 * H;
  ctx.fillStyle = f.color;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, 0, W, sealH);
  ctx.fillRect(0, H - sealH, W, sealH);

  ctx.globalAlpha = 0.9;
  ctx.fillRect(0, sealH, W, H - 2 * sealH);

  // 3. Horizontal sheen gradient over body
  ctx.globalAlpha = 1;
  const sheen = ctx.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, 'rgba(0,0,0,0.10)');
  sheen.addColorStop(0.28, 'rgba(255,255,255,0.14)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.8, 'rgba(0,0,0,0.04)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, sealH, W, H - 2 * sealH);
  ctx.restore();

  // 4. Text and nutrition panel
  const ink = mixHex(f.color, '#1c1a1f', 0.78);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `400 ${0.085 * W}px "Archivo Black", sans-serif`;
  ctx.fillText('STRIDE', W / 2, 0.15 * H);

  ctx.font = `500 ${0.042 * W}px "DM Mono", monospace`;
  ctx.fillText(`${f.name.toUpperCase()} · 50 G`, W / 2, 0.185 * H);

  // Nutrition panel
  const px = 0.15 * W;
  const pw = 0.7 * W;
  const py = 0.215 * H;
  const ph = 0.36 * H;

  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  roundedRect(ctx, px, py, pw, ph, 0.03 * W);
  ctx.fill();
  ctx.restore();

  const innerLeft = px + 0.045 * W;
  const innerRight = px + pw - 0.045 * W;

  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.font = `400 ${0.058 * W}px "Archivo Black", sans-serif`;
  ctx.fillText('NUTRITION', innerLeft, py + 0.038 * H);

  ctx.font = `400 ${0.032 * W}px "DM Mono", monospace`;
  ctx.fillText('Serving size 1 bar (50 g)', innerLeft, py + 0.068 * H);

  ctx.fillRect(innerLeft, py + 0.085 * H, innerRight - innerLeft, Math.max(1.5, 0.004 * W));

  const rows = [
    ['Calories', '210', 500],
    ['Protein', '12 g', 500],
    ['Total fat', '9 g', 400],
    ['Carbohydrate', '22 g', 400],
    ['Fibre', '6 g', 400],
    ['Sugars', '8 g', 400],
    ['Salt', '0.2 g', 400],
  ];

  const rowStart = py + 0.114 * H;
  const rowStep = 0.034 * H;

  rows.forEach(([label, val, weight], idx) => {
    const ry = rowStart + idx * rowStep;
    ctx.font = `${weight} ${0.034 * W}px "DM Mono", monospace`;
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.fillText(label, innerLeft, ry);
    ctx.textAlign = 'right';
    ctx.fillText(val, innerRight, ry);

    ctx.fillStyle = 'rgba(28,26,31,0.16)';
    ctx.fillRect(innerLeft, ry + 0.014 * H, innerRight - innerLeft, Math.max(1, 0.002 * W));
  });

  // Ingredients
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.font = `500 ${0.036 * W}px "DM Mono", monospace`;
  ctx.fillText('INGREDIENTS', W / 2, 0.62 * H);

  ctx.font = `400 ${0.034 * W}px "DM Mono", monospace`;
  const ingLines = wrapText(ctx, f.ingredients, 0.7 * W);
  ingLines.forEach((ln, idx) => {
    ctx.fillText(ln, W / 2, 0.65 * H + idx * 0.022 * H);
  });

  // Barcode on white rounded card
  const bcW = 0.56 * W;
  const bcH = 0.1 * H;
  const bcX = (W - bcW) / 2;
  const bcY = 0.735 * H;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  roundedRect(ctx, bcX, bcY, bcW, bcH, 0.024 * W);
  ctx.fill();

  const rand = mulberry32(9001 + flavourIdx * 73);
  const barsLeft = bcX + 0.05 * W;
  const barsRight = bcX + bcW - 0.05 * W;
  const barsTop = bcY + 0.015 * H;
  const barsH = bcH * 0.58;
  let bx = barsLeft;
  ctx.fillStyle = ink;
  while (bx < barsRight - 4) {
    const bw = Math.max(1.5, Math.round((1.5 + rand() * 4.5) * (W / 460)));
    if (bx + bw > barsRight) break;
    ctx.fillRect(bx, barsTop, bw, barsH);
    bx += bw + Math.max(1.5, Math.round((1.5 + rand() * 4.2) * (W / 460)));
  }

  ctx.font = `400 ${0.026 * W}px "DM Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(`5  060942  8100${flavourIdx}4`, W / 2, bcY + bcH * 0.85);

  // Bottom tagline
  ctx.font = `500 ${0.036 * W}px "DM Mono", monospace`;
  ctx.fillText('PRESSED, NOT BAKED', W / 2, 0.885 * H);

  const back = new THREE.CanvasTexture(bc);
  back.colorSpace = THREE.SRGBColorSpace;
  back.anisotropy = anisotropy;

  return { front, back };
}

export class BarEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.pool = [];
    this.textures = [null, null, null, null, null];
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.raycaster = new THREE.Raycaster();
    this.pointerVec = new THREE.Vector2();
    this.disposed = false;
    this.ready = false;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    pmrem.dispose();

    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    this.scene.add(ambient);

    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(-0.6, 0.9, 1.4);
    this.scene.add(key);

    this.camera = new THREE.PerspectiveCamera(45, 1, 10, 8000);

    const geos = createBarGeometries();
    this.frontGeo = geos.frontGeo;
    this.backGeo = geos.backGeo;
    this.shadowGeo = new THREE.PlaneGeometry(1.25, 1.04 * BH);
    this.shadowTex = createShadowTexture();

    for (let i = 0; i < 11; i++) {
      this.pool.push(this.createBarUnit());
    }
    this.traveller = this.createBarUnit();

    this.resize(window.innerWidth, window.innerHeight);
    this.loadAssets();
  }

  createBarUnit() {
    const group = new THREE.Group();
    group.rotation.order = 'ZYX';
    group.visible = false;

    const frontMat = new THREE.MeshPhysicalMaterial({
      transparent: true,
      alphaTest: 0.5,
      roughness: 0.45,
      metalness: 0,
      clearcoat: 0.5,
      clearcoatRoughness: 0.32,
      envMapIntensity: 0.42,
    });

    const backMat = new THREE.MeshPhysicalMaterial({
      transparent: true,
      alphaTest: 0.5,
      roughness: 0.45,
      metalness: 0,
      clearcoat: 0.5,
      clearcoatRoughness: 0.32,
      envMapIntensity: 0.42,
    });

    const frontMesh = new THREE.Mesh(this.frontGeo, frontMat);
    const backMesh = new THREE.Mesh(this.backGeo, backMat);
    group.add(frontMesh);
    group.add(backMesh);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(this.shadowGeo, shadowMat);
    shadowMesh.renderOrder = -1;
    shadowMesh.visible = false;

    this.scene.add(shadowMesh);
    this.scene.add(group);

    return {
      group,
      frontMesh,
      backMesh,
      shadowMesh,
      frontMat,
      backMat,
      shadowMat,
      flavourIdx: -1,
      heroSlotOffset: null,
    };
  }

  async loadAssets() {
    const imgPromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = SHEET_URL;
    });

    const fontsPromise = Promise.all([
      document.fonts.load('400 100px "Archivo Black"').catch(() => []),
      document.fonts.load('400 24px "DM Mono"').catch(() => []),
      document.fonts.load('500 24px "DM Mono"').catch(() => []),
      document.fonts.load('700 24px "Inter"').catch(() => []),
    ]);

    try {
      const [img] = await Promise.all([imgPromise, fontsPromise]);
      if (this.disposed) return;

      const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      for (let i = 0; i < FLAVOURS.length; i++) {
        this.textures[i] = buildFlavourTextures(img, i, aniso);
      }
      this.ready = true;
    } catch (e) {
      console.error('Failed loading bar sheet image', e);
    }
  }

  resize(vw, vh) {
    this.vw = vw;
    this.vh = vh;
    const dprCap = vw < 820 ? 1.75 : 2;
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, dprCap);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(vw, vh, false);
    this.canvas.style.height = `${vh}px`;

    const D = Math.min(2200, Math.max(1000, 1500 * Math.min(vw / 1440, vh / 900)));
    const fov = (2 * Math.atan(vh / 2 / D) * 180) / Math.PI;
    this.camera.fov = fov;
    this.camera.aspect = vw / Math.max(1, vh);
    this.camera.near = 10;
    this.camera.far = 4 * D;
    this.camera.position.set(0, 0, D);
    this.camera.updateProjectionMatrix();
  }

  applyBarState(unit, flavourIdx, st, heroSlotOffset) {
    const tex = this.textures[flavourIdx];
    if (!tex || st.op <= 0.01) {
      unit.group.visible = false;
      unit.shadowMesh.visible = false;
      unit.heroSlotOffset = null;
      return;
    }

    if (unit.flavourIdx !== flavourIdx) {
      unit.frontMat.map = tex.front;
      unit.backMat.map = tex.back;
      unit.frontMat.needsUpdate = true;
      unit.backMat.needsUpdate = true;
      unit.flavourIdx = flavourIdx;
    }

    unit.heroSlotOffset = heroSlotOffset;
    unit.frontMesh.userData.heroSlotOffset = heroSlotOffset;
    unit.backMesh.userData.heroSlotOffset = heroSlotOffset;

    const { vw, vh } = this;
    const baseScale = st.h / BH;

    unit.group.visible = true;
    unit.group.position.set(st.x - vw / 2, vh / 2 - st.y, st.z);
    unit.group.scale.set(baseScale * st.sx, baseScale * st.sy, baseScale);
    unit.group.rotation.set(st.rx * DEG, st.ry * DEG, -st.rz * DEG);
    unit.frontMat.opacity = st.op;
    unit.backMat.opacity = st.op;

    const shadowOp = 0.5 * st.op * st.shadow;
    if (shadowOp <= 0.005) {
      unit.shadowMesh.visible = false;
    } else {
      unit.shadowMesh.visible = true;
      unit.shadowMesh.position.set(st.x - vw / 2, vh / 2 - (st.y + 0.05 * st.h), st.z - 0.32 * st.h);
      unit.shadowMesh.rotation.set(0, 0, -st.rz * DEG);
      const narrow = Math.max(0.3, Math.abs(Math.cos(st.ry * DEG)));
      unit.shadowMesh.scale.set(baseScale * st.sx * narrow, baseScale * st.sy, 1);
      unit.shadowMat.opacity = shadowOp;
    }
  }

  setPoolBar(poolIdx, flavourIdx, st, heroSlotOffset) {
    const unit = this.pool[poolIdx];
    if (unit) this.applyBarState(unit, flavourIdx, st, heroSlotOffset);
  }

  hidePoolBar(poolIdx) {
    const unit = this.pool[poolIdx];
    if (unit) {
      unit.group.visible = false;
      unit.shadowMesh.visible = false;
      unit.heroSlotOffset = null;
    }
  }

  setTraveller(flavourIdx, st, heroSlotOffset) {
    this.applyBarState(this.traveller, flavourIdx, st, heroSlotOffset);
  }

  raycastHero(clientX, clientY) {
    if (!this.ready) return null;
    this.pointerVec.set((clientX / this.vw) * 2 - 1, -(clientY / this.vh) * 2 + 1);
    this.raycaster.setFromCamera(this.pointerVec, this.camera);

    const targets = [];
    for (const u of this.pool) {
      if (u.group.visible && u.heroSlotOffset !== null) {
        targets.push(u.frontMesh, u.backMesh);
      }
    }
    if (this.traveller.group.visible && this.traveller.heroSlotOffset !== null) {
      targets.push(this.traveller.frontMesh, this.traveller.backMesh);
    }

    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const off = hits[0].object.userData.heroSlotOffset;
      return typeof off === 'number' ? off : null;
    }
    return null;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.frontGeo.dispose();
    this.backGeo.dispose();
    this.shadowGeo.dispose();
    this.shadowTex.dispose();
    this.envTex.dispose();
    for (const t of this.textures) {
      if (t) {
        t.front.dispose();
        t.back.dispose();
      }
    }
    for (const u of [...this.pool, this.traveller]) {
      u.frontMat.dispose();
      u.backMat.dispose();
      u.shadowMat.dispose();
    }
    this.renderer.dispose();
  }
}
