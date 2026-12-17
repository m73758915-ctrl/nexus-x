import * as THREE from "three";

/**
 * Every surface in the book is drawn here, in the browser, at load time.
 * Nothing is downloaded: the cloth weave, the paper fibre, the sheet edges and
 * the foil are all generated, so the book weighs nothing extra over the wire.
 */

function canvas(size: number) {
  const el = document.createElement("canvas");
  el.width = size;
  el.height = size;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("2d canvas unavailable");
  return { el, ctx };
}

/** Height field -> normal map, so grain catches a grazing light. */
function normalFromHeight(height: Float32Array, size: number, strength: number) {
  const { el, ctx } = canvas(size);
  const image = ctx.createImageData(size, size);
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      image.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      image.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      image.data[i + 2] = (1 / len) * 0.5 * 255 + 127;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const tex = new THREE.CanvasTexture(el);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** A cloth binding: a fine weave plus the unevenness of a woven surface. */
export function clothNormalMap(size = 512) {
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const weave = Math.sin(x * 1.6) * Math.cos(y * 1.6) * 0.5 + 0.5;
      const thread = Math.sin((x + y) * 0.35) * 0.15;
      const grain = (Math.random() - 0.5) * 0.35;
      height[y * size + x] = weave * 0.55 + thread + grain;
    }
  }
  const tex = normalFromHeight(height, size, 1.15);
  tex.repeat.set(3, 3);
  return tex;
}

/** Paper: short fibres and the faint tooth of a laid sheet. */
export function paperNormalMap(size = 512) {
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i += 1) height[i] = Math.random() * 0.5;
  for (let pass = 0; pass < 2; pass += 1) {
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const i = y * size + x;
        height[i] = height[i] * 0.6 + ((height[i] + height[(i + 1) % height.length]) / 2) * 0.4;
      }
    }
  }
  const tex = normalFromHeight(height, size, 0.55);
  tex.repeat.set(2, 2);
  return tex;
}

/** The fore-edge: hundreds of sheets, each one a line. */
export function sheetEdgeNormalMap(size = 512) {
  const { el, ctx } = canvas(size);
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    const line = Math.sin((y / size) * Math.PI * 2 * 96);
    const tone = 128 + line * 90 + (Math.random() - 0.5) * 18;
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      const ripple = Math.sin((x / size) * Math.PI * 2 * 3) * 6;
      image.data[i] = 128;
      image.data[i + 1] = Math.max(0, Math.min(255, tone + ripple));
      image.data[i + 2] = 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const tex = new THREE.CanvasTexture(el);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * A page: warm paper, a soft falloff away from the light, faint fibres and the
 * ruled lines the site already uses on its own pages.
 */
export function pageTexture(options: {
  width?: number;
  height?: number;
  ruled?: boolean;
  tint?: string;
  falloff?: number;
}) {
  const w = options.width ?? 1400;
  const h = options.height ?? 1024;
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("2d canvas unavailable");

  ctx.fillStyle = options.tint ?? "#efe1c6";
  ctx.fillRect(0, 0, w, h);

  // fibre
  for (let i = 0; i < 9000; i += 1) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillStyle = `rgba(${120 + Math.random() * 60}, ${104 + Math.random() * 50}, ${74 + Math.random() * 40}, ${Math.random() * 0.05})`;
    ctx.fillRect(x, y, Math.random() * 2.2 + 0.4, Math.random() * 1.1 + 0.3);
  }

  // soft falloff: brighter where the light falls, warmer at the edges
  const grad = ctx.createRadialGradient(w * 0.42, h * 0.32, w * 0.1, w * 0.5, h * 0.5, h * 0.78);
  grad.addColorStop(0, "rgba(255, 250, 236, 0.55)");
  grad.addColorStop(0.55, "rgba(255, 244, 220, 0.12)");
  grad.addColorStop(1, `rgba(96, 72, 44, ${options.falloff ?? 0.22})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (options.ruled !== false) {
    ctx.strokeStyle = "rgba(44, 68, 78, 0.5)";
    ctx.lineWidth = Math.max(1.5, w * 0.0022);
    const top = h * 0.16;
    const gap = h * 0.052;
    for (let y = top; y < h * 0.9; y += gap) {
      ctx.beginPath();
      ctx.moveTo(w * 0.11, y);
      ctx.lineTo(w * 0.89, y);
      ctx.stroke();
    }
    // the margin rule a bound page has
    ctx.strokeStyle = "rgba(150, 84, 62, 0.28)";
    ctx.beginPath();
    ctx.moveTo(w * 0.09, top - gap * 0.6);
    ctx.lineTo(w * 0.09, h * 0.9);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(el);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Foil: the title as a metal mask, so it shifts with the light. */
export function foilAlphaMap(title: string, tagline?: string, width = 1024, height = 640) {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("2d canvas unavailable");
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${Math.round(width * 0.098)}px "SF Pro Display", "Segoe UI", system-ui, sans-serif`;
  const spaced = title.split("").join(String.fromCharCode(8202));
  ctx.fillText(spaced, width / 2, height * 0.46);
  ctx.fillRect(width * 0.34, height * 0.55, width * 0.32, Math.max(2, height * 0.005));
  if (tagline) {
    ctx.font = `400 ${Math.round(width * 0.042)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(tagline, width / 2, height * 0.63);
  }
  const tex = new THREE.CanvasTexture(el);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The contact shadow: the book presses into the surface it sits on. */
export function contactShadowTexture(size = 256) {
  const el = document.createElement("canvas");
  el.width = size;
  el.height = size;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("2d canvas unavailable");
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(0, 0, 0, 0.45)");
  g.addColorStop(0.45, "rgba(0, 0, 0, 0.28)");
  g.addColorStop(0.78, "rgba(0, 0, 0, 0.07)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(el);
}

/** One section, drawn as a small card that can hang in the scene. */
export function cardTexture(svgMarkup: string, size = 256) {
  const el = document.createElement("canvas");
  el.width = size;
  el.height = size;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("2d canvas unavailable");
  const r = size * 0.24;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(size, 0, size, size, r);
  ctx.arcTo(size, size, 0, size, r);
  ctx.arcTo(0, size, 0, 0, r);
  ctx.arcTo(0, 0, size, 0, r);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "rgba(22, 84, 71, 0.97)");
  grad.addColorStop(1, "rgba(9, 44, 35, 0.98)");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(224, 190, 125, 0.55)";
  ctx.lineWidth = Math.max(1.5, size * 0.012);
  ctx.stroke();

  const svg = svgMarkup
    .replace(/currentColor/g, "#f0dfb6")
    .replace(/width="[^"]*"/, `width="${size * 0.52}"`)
    .replace(/height="[^"]*"/, `height="${size * 0.52}"`);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return { texture: new THREE.CanvasTexture(el), image, ctx, size };
}

/**
 * The room the book sits in: the site's own surface, warm near the object and
 * falling into the deep green-brown of the page at the edges. Never black.
 */
export function backdropTexture(light: boolean, size = 1024) {
  const el = document.createElement("canvas");
  el.width = size;
  el.height = size;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("2d canvas unavailable");
  const base = light ? "#f3ece0" : "#10201a";
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const warm = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.04, size * 0.5, size * 0.5, size * 0.62);
  if (light) {
    warm.addColorStop(0, "rgba(255, 246, 226, 0.95)");
    warm.addColorStop(0.45, "rgba(243, 232, 209, 0.6)");
    warm.addColorStop(1, "rgba(222, 208, 184, 0)");
  } else {
    warm.addColorStop(0, "rgba(64, 84, 60, 0.9)");
    warm.addColorStop(0.4, "rgba(38, 56, 42, 0.6)");
    warm.addColorStop(1, "rgba(11, 23, 18, 0)");
  }
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, size, size);

  const vignette = ctx.createRadialGradient(size / 2, size / 2, size * 0.34, size / 2, size / 2, size * 0.78);
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, light ? "rgba(120, 104, 78, 0.18)" : "rgba(0, 0, 0, 0.42)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(el);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The surface under the book, fading out so it never draws a hard edge. */
export function groundTexture(light: boolean, size = 512) {
  const el = document.createElement("canvas");
  el.width = size;
  el.height = size;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("2d canvas unavailable");
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.02, size / 2, size / 2, size * 0.5);
  if (light) {
    g.addColorStop(0, "rgba(236, 222, 196, 0.9)");
    g.addColorStop(0.16, "rgba(228, 212, 184, 0.4)");
    g.addColorStop(0.36, "rgba(220, 204, 176, 0)");
  } else {
    g.addColorStop(0, "rgba(34, 60, 49, 0.9)");
    g.addColorStop(0.16, "rgba(20, 38, 31, 0.38)");
    g.addColorStop(0.36, "rgba(12, 24, 19, 0)");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(el);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * The dark studio the book is shot in for the film: near-black, with an
 * electric blue pool of light at the upper left and a violet one low right.
 * Nothing in it is a flat field of colour, so the object has somewhere to sit.
 */
export function studioTexture(size = 1024): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#04060a";
  ctx.fillRect(0, 0, size, size);

  const base = ctx.createRadialGradient(size * 0.42, size * 0.3, size * 0.05, size * 0.5, size * 0.5, size * 0.78);
  base.addColorStop(0, "#101a14");
  base.addColorStop(0.55, "#070b09");
  base.addColorStop(1, "#030407");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const blue = ctx.createRadialGradient(size * 0.18, size * 0.12, 0, size * 0.18, size * 0.12, size * 0.55);
  blue.addColorStop(0, "rgba(214,150,54,0.30)");
  blue.addColorStop(0.5, "rgba(120,80,26,0.12)");
  blue.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = blue;
  ctx.fillRect(0, 0, size, size);

  const violet = ctx.createRadialGradient(size * 0.86, size * 0.82, 0, size * 0.86, size * 0.82, size * 0.6);
  violet.addColorStop(0, "rgba(32,168,104,0.26)");
  violet.addColorStop(0.55, "rgba(18,86,54,0.10)");
  violet.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = violet;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
