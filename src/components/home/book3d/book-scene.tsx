"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sections } from "@/lib/sections";
import {
  backdropTexture,
  clothNormalMap,
  contactShadowTexture,
  foilAlphaMap,
  groundTexture,
  pageTexture,
  paperNormalMap,
  sheetEdgeNormalMap,
} from "./textures";

export type BookPhase = "closed" | "opening" | "flipping" | "reveal" | "hold";

const TARGETS: Record<BookPhase, { open: number; turn: number; items: number }> = {
  closed: { open: 0, turn: 0, items: 0 },
  opening: { open: 0.62, turn: 0.12, items: 0 },
  flipping: { open: 1, turn: 0.62, items: 0.15 },
  reveal: { open: 1, turn: 1, items: 0.82 },
  hold: { open: 1, turn: 1, items: 1 },
};

/**
 * The book as an object rather than a drawing.
 *
 * A bound block with real sheet edges, two boards bevelled and covered in
 * cloth, a spine with a hinge crease, foil on the cover, paper with fibre and
 * falloff, and one soft key light in a real environment so every surface
 * answers to the light. Pages lift out of the block, curl as they turn and
 * throw a shadow on the page they pass over.
 *
 * The canvas is transparent: the book sits on the site's own surface, in the
 * site's own colours, so the intro and the landing page are the same room.
 */
export function BookScene({
  phase,
  title,
  tagline,
  mirror = false,
  live = false,
  backdrop = false,
  light = false,
  className,
}: {
  phase: BookPhase;
  title: string;
  tagline?: string;
  mirror?: boolean;
  live?: boolean;
  backdrop?: boolean;
  light?: boolean;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const iconsRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef<BookPhase>(phase);
  phaseRef.current = phase;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const w0 = window as unknown as { __bookMounts?: number; __bookCleanups?: number };
    w0.__bookMounts = (w0.__bookMounts ?? 0) + 1;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.matchMedia("(max-width: 640px)").matches;

    const renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearAlpha(0);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    const room = backdropTexture(light);
    if (backdrop) {
      scene.background = room;
      renderer.setClearAlpha(1);
    }
    const camera = new THREE.PerspectiveCamera(30, 1.62, 0.1, 40);
    camera.position.set(0, 1.32, 2.05);
    const lookAt = new THREE.Vector3(0, 0.14, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.42;

    const key = new THREE.DirectionalLight(0xfff3dc, 2.9);
    key.position.set(2.1, 3.5, 2.3);
    key.castShadow = true;
    key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    key.shadow.camera.left = -1.9;
    key.shadow.camera.right = 1.9;
    key.shadow.camera.top = 1.9;
    key.shadow.camera.bottom = -1.9;
    key.shadow.camera.near = 0.4;
    key.shadow.camera.far = 8;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.008;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x9fc9bd, 0.5);
    fill.position.set(-2.4, 1.4, 1.2);
    scene.add(fill);
    scene.add(new THREE.AmbientLight(0x2a3a33, 0.5));

    // the surface the book rests on, drawn in the scene: warm where the light
    // pools, fading out at the edges so it never draws a hard line
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 6.4),
      new THREE.MeshBasicMaterial({
        map: groundTexture(light),
        transparent: true,
        depthWrite: false,
        opacity: 1,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.0016;
    scene.add(ground);

    // and the shadow it presses into that surface
    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.ShadowMaterial({ opacity: 0.4, color: 0x04120d }),
    );
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = -0.001;
    shade.receiveShadow = true;
    scene.add(shade);

    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 2.0),
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      }),
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.0005;
    scene.add(contact);

    // ---- materials -------------------------------------------------------
    const clothNormal = clothNormalMap();
    const paperNormal = paperNormalMap();
    const edgeNormal = sheetEdgeNormalMap();

    const cloth = new THREE.MeshPhysicalMaterial({
      color: 0x0e3b31,
      roughness: 0.78,
      metalness: 0,
      normalMap: clothNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      sheen: 0.5,
      sheenColor: new THREE.Color(0x8fd0bb),
      sheenRoughness: 0.7,
      clearcoat: 0.12,
      clearcoatRoughness: 0.6,
    });

    const paper = new THREE.MeshStandardMaterial({
      map: pageTexture({ ruled: true }),
      normalMap: paperNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.94,
      metalness: 0,
      side: THREE.DoubleSide,
    });

    const paperPlain = new THREE.MeshStandardMaterial({
      map: pageTexture({ ruled: false, falloff: 0.16 }),
      normalMap: paperNormal,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.95,
      side: THREE.DoubleSide,
    });

    const edges = new THREE.MeshStandardMaterial({
      color: 0xe9dcc0,
      normalMap: edgeNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.88,
      metalness: 0,
    });

    const foil = new THREE.MeshPhysicalMaterial({
      color: 0xe8c98a,
      metalness: 1,
      roughness: 0.24,
      alphaMap: foilAlphaMap(title, tagline),
      transparent: true,
      envMapIntensity: 1.6,
      depthWrite: false,
    });

    const book = new THREE.Group();
    if (mirror) book.scale.x = -1;
    scene.add(book);

    const refs = buildBook({ book, cloth, paper, paperPlain, edges, foil, small });
    const items = buildItems({ book, icons: iconsRef.current, small });
    const settle = new THREE.Group();
    book.add(settle);

    // ---- animation -------------------------------------------------------
    const state = { open: 0, turn: 0, items: 0 };
    const clock = new THREE.Clock();
    let frame = 0;
    let running = true;
    let elapsed = 0;

    let fit = { closed: 2.0, open: 3.2 };
    const resize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const half = Math.tan((camera.fov * Math.PI) / 360);
      // keep the whole object in frame at any width: the closed book, then the
      // open spread, with room above for what comes out of the gutter
      fit = {
        closed: 1.12 / 2 / (half * camera.aspect) * 1.18,
        open: 2.06 / 2 / (half * camera.aspect) * 1.06,
      };
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const update = (dt: number) => {
      const target = TARGETS[phaseRef.current];
      state.open = THREE.MathUtils.damp(state.open, target.open, 4.4, dt);
      state.turn = THREE.MathUtils.damp(state.turn, target.turn, 3.6, dt);
      state.items = THREE.MathUtils.damp(state.items, target.items, 4.2, dt);
      elapsed += dt;

      applyBook(refs, state, elapsed, live && !reduce);
      applyItems(items, state, elapsed, live && !reduce);

      // the whole object slides so the closed book is centred on its cover and
      // the open spread is centred on its gutter
      book.position.x = 0.5 * state.open * (mirror ? -1 : 1);
      const dist = THREE.MathUtils.lerp(fit.closed, fit.open, state.open);
      camera.position.set(
        Math.sin(elapsed * 0.16) * 0.03 * (live ? 1 : 0),
        dist * 0.62,
        dist,
      );
      camera.lookAt(lookAt);
      contact.scale.setScalar(1 + 0.35 * state.open);
      contact.position.x = book.position.x;
      ground.position.x = book.position.x;
    };

    const tick = () => {
      if (!running) return;
      frame = requestAnimationFrame(tick);
      const w = window as unknown as { __bookFrames?: number; __bookState?: unknown; __bookLog?: string[] };
      w.__bookFrames = (w.__bookFrames ?? 0) + 1;
      try {
        const dt = Math.min(0.05, clock.getDelta());
        update(dt);
        renderer.render(scene, camera);
        w.__bookState = { ...state };
      } catch (error) {
        w.__bookLog = [...(w.__bookLog ?? []), String(error).slice(0, 300)];
      }
    };

    // A deterministic way to advance the scene for a still frame while
    // building it: software rendering in a headless browser is far slower than
    // the real thing, and a screenshot must show the settled state, not a
    // half-rendered frame.
    if (new URLSearchParams(window.location.search).has("debug")) {
      (window as unknown as { __bookSeek?: (seconds: number) => void }).__bookSeek = (seconds: number) => {
        const step = 1 / 60;
        for (let t = 0; t < seconds; t += step) update(step);
        renderer.render(scene, camera);
      };
    }

    if (reduce) {
      // one honest frame of the finished scene, then stop
      for (let i = 0; i < 24; i += 1) update(0.25);
      renderer.render(scene, camera);
    } else {
      tick();
    }

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(frame);
      } else if (!reduce && !running) {
        running = true;
        clock.getDelta();
        tick();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      w0.__bookCleanups = (w0.__bookCleanups ?? 0) + 1;
      running = false;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibility);
      observer.disconnect();
      pmrem.dispose();
      envRT.dispose();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [title, tagline, mirror, live, backdrop, light]);

  return (
    <div ref={hostRef} className={className} aria-hidden="true">
      <div ref={iconsRef} style={{ position: "absolute", width: 0, height: 0, overflow: "hidden", opacity: 0 }}>
        {sections
          .filter((section) => section.key !== "home")
          .map((section) => {
            const Icon = section.icon;
            return (
              <span key={section.key} data-icon={section.key}>
                <Icon />
              </span>
            );
          })}
      </div>
    </div>
  );
}

type BookRefs = {
  cover: THREE.Group;
  board: THREE.Mesh;
  spine: THREE.Mesh;
  block: THREE.Mesh;
  sheets: THREE.InstancedMesh;
  topPage: THREE.Mesh;
  pages: THREE.Mesh[];
};

const BLOCK_W = 0.96;
const BLOCK_D = 0.64;
const BLOCK_H = 0.085;
const BOARD = 1.0;
const BOARD_D = 0.68;
const SPINE_X = -0.5;
const TOP_Y = BLOCK_H + 0.014;

function buildBook({
  book,
  cloth,
  paper,
  paperPlain,
  edges,
  foil,
  small,
}: {
  book: THREE.Group;
  cloth: THREE.MeshPhysicalMaterial;
  paper: THREE.MeshStandardMaterial;
  paperPlain: THREE.MeshStandardMaterial;
  edges: THREE.MeshStandardMaterial;
  foil: THREE.MeshPhysicalMaterial;
  small: boolean;
}): BookRefs {
  // back board
  const backBoard = new THREE.Mesh(new RoundedBoxGeometry(BOARD, 0.012, BOARD_D, 2, 0.004), cloth);
  backBoard.position.set(0, 0.006, 0);
  backBoard.castShadow = true;
  backBoard.receiveShadow = true;
  book.add(backBoard);

  // the block: paper on top and bottom, sheet edges on every side
  const blockMats = [edges, edges, paperPlain, paperPlain, edges, edges];
  const block = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_W, BLOCK_H, BLOCK_D, 1, 1, 1), blockMats);
  block.position.set(0, 0.012 + BLOCK_H / 2, 0);
  block.castShadow = true;
  block.receiveShadow = true;
  book.add(block);

  // individual sheets at the fore-edge, so the stack is a stack
  const sheetCount = small ? 26 : 54;
  const sheets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.004, 0.0014, BLOCK_D - 0.004), edges, sheetCount);
  const m = new THREE.Matrix4();
  for (let i = 0; i < sheetCount; i += 1) {
    const t = i / (sheetCount - 1);
    m.makeTranslation(
      BLOCK_W / 2 - 0.002 + (Math.random() - 0.5) * 0.004,
      0.012 + 0.001 + t * (BLOCK_H - 0.003),
      (Math.random() - 0.5) * 0.002,
    );
    sheets.setMatrixAt(i, m);
  }
  sheets.instanceMatrix.needsUpdate = true;
  sheets.castShadow = true;
  sheets.receiveShadow = true;
  book.add(sheets);

  // the right-hand page of the spread
  const topPage = new THREE.Mesh(new THREE.PlaneGeometry(BLOCK_W - 0.006, BLOCK_D - 0.008), paper);
  topPage.rotation.x = -Math.PI / 2;
  topPage.position.set(0, TOP_Y, 0);
  topPage.receiveShadow = true;
  book.add(topPage);

  // the front board, hinged on the spine
  const cover = new THREE.Group();
  cover.position.set(SPINE_X, TOP_Y + 0.006, 0);
  book.add(cover);

  const boardMats = [cloth, cloth, cloth, paperPlain, cloth, cloth];
  const board = new THREE.Mesh(new RoundedBoxGeometry(BOARD, 0.012, BOARD_D, 2, 0.004), boardMats);
  board.position.set(BOARD / 2, 0, 0);
  board.castShadow = true;
  board.receiveShadow = true;
  cover.add(board);

  // the inside of the front board: a real page, its own surface facing the
  // reader once the cover has swung round, so it takes the light like paper
  const innerPage = new THREE.Mesh(new THREE.PlaneGeometry(BOARD - 0.05, BOARD_D - 0.05), paper);
  innerPage.rotation.x = Math.PI / 2;
  innerPage.position.set(BOARD / 2, -0.0064, 0);
  innerPage.receiveShadow = true;
  cover.add(innerPage);

  // the foil title sits a hair proud of the cloth so it catches the key light
  const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.54), foil);
  stamp.rotation.x = -Math.PI / 2;
  stamp.position.set(BOARD / 2, 0.0064, 0);
  cover.add(stamp);

  // the hinge crease: a thin recessed strip along the spine side of the board
  const crease = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.0016, BOARD_D - 0.02),
    new THREE.MeshStandardMaterial({ color: 0x08251d, roughness: 0.9 }),
  );
  crease.position.set(0.024, 0.0058, 0);
  cover.add(crease);

  // the spine itself: a half round of cloth wrapping the block's edge
  const spine = new THREE.Mesh(
    new THREE.CylinderGeometry(BLOCK_H / 2 + 0.004, BLOCK_H / 2 + 0.004, BOARD_D, 24, 1, true, Math.PI * 0.5, Math.PI),
    cloth,
  );
  spine.rotation.x = Math.PI / 2;
  spine.position.set(SPINE_X, 0.012 + BLOCK_H / 2, 0);
  spine.castShadow = true;
  spine.receiveShadow = true;
  book.add(spine);

  // the pages that lift and turn
  const pages: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const geometry = new THREE.PlaneGeometry(1, 1, small ? 18 : 30, 4);
    const mesh = new THREE.Mesh(geometry, paper);
    mesh.position.set(SPINE_X + 0.02, TOP_Y + 0.0012 + i * 0.0007, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    book.add(mesh);
    pages.push(mesh);
  }

  return { cover, board, spine, block, sheets, topPage, pages };
}

function applyBook(refs: BookRefs, state: { open: number; turn: number }, elapsed: number, live: boolean) {
  const open = state.open;
  const idle = live ? Math.sin(elapsed * 0.7) * 0.012 : 0;

  // the cover swings on its hinge and drops to the table as it comes round
  refs.cover.rotation.z = -Math.PI * 0.985 * open + idle * open;
  refs.cover.position.y = TOP_Y + 0.006 - (TOP_Y - 0.002) * open;

  refs.spine.rotation.y = -0.06 * open;

  const L = BLOCK_W - 0.02;
  const cols = (refs.pages[0].geometry as THREE.PlaneGeometry).parameters.widthSegments;
  const rows = (refs.pages[0].geometry as THREE.PlaneGeometry).parameters.heightSegments;

  refs.pages.forEach((page, index) => {
    const span = 0.46;
    const p = THREE.MathUtils.clamp((state.turn - index * 0.16) / span, 0, 1);
    const eased = p * p * (3 - 2 * p);
    const bend = 0.95 * Math.sin(Math.PI * eased) + (live ? 0.05 * Math.sin(elapsed * 1.3 + index) : 0);
    const position = page.geometry.attributes.position as THREE.BufferAttribute;
    let x = 0;
    let y = 0;
    const step = 1 / cols;
    for (let ix = 0; ix <= cols; ix += 1) {
      const u = ix / cols;
      const angle = eased * Math.PI + bend * Math.sin(Math.PI * u) * 0.9;
      if (ix > 0) {
        x += Math.cos(angle) * step * L;
        y += Math.sin(angle) * step * L;
      }
      for (let iy = 0; iy <= rows; iy += 1) {
        const i = ix + iy * (cols + 1);
        position.setX(i, x);
        position.setY(i, y + Math.sin(u * Math.PI) * 0.004 * Math.sin(eased * Math.PI));
        position.setZ(i, ((iy / rows) - 0.5) * (BLOCK_D - 0.02));
      }
    }
    position.needsUpdate = true;
    page.geometry.computeVertexNormals();
    page.geometry.computeBoundingSphere();
    // a page that has not started turning stays tucked under the one above it
    page.visible = true;
  });
}

type Item = {
  group: THREE.Group;
  icon: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  spin: number;
  bob: number;
};

function iconTexture(markup: string, size = 256, blur = 0) {
  const el = document.createElement("canvas");
  el.width = size;
  el.height = size;
  const ctx = el.getContext("2d");
  const texture = new THREE.CanvasTexture(el);
  if (!ctx) return texture;
  const svg = markup
    .replace(/currentColor/g, "#ffffff")
    .replace(/width="[^"]*"/, `width="${size}"`)
    .replace(/height="[^"]*"/, `height="${size}"`);
  const image = new Image();
  image.onload = () => {
    ctx.clearRect(0, 0, size, size);
    ctx.filter = blur ? `blur(${blur}px)` : "none";
    ctx.drawImage(image, size * 0.12, size * 0.12, size * 0.76, size * 0.76);
    texture.needsUpdate = true;
  };
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return texture;
}

/** Nine bodies, each with its own material, colour and depth in the scene. */
function buildItems({
  book,
  icons,
  small,
}: {
  book: THREE.Group;
  icons: HTMLDivElement | null;
  small: boolean;
}): Item[] {
  const released = sections.filter((section) => section.key !== "home");
  const palette = [
    { color: 0x2f6f5f, kind: "metal" },
    { color: 0x123f36, kind: "glass" },
    { color: 0xd9c9a4, kind: "ceramic" },
    { color: 0x1d5a4c, kind: "paper" },
    { color: 0x9a7a3f, kind: "metal" },
    { color: 0x0f3a34, kind: "glass" },
    { color: 0xcfd8cd, kind: "ceramic" },
    { color: 0x25564a, kind: "paper" },
    { color: 0x6f8f7f, kind: "metal" },
  ] as const;

  const items: Item[] = [];
  released.forEach((section, index) => {
    const t = released.length > 1 ? index / (released.length - 1) : 0.5;
    const x = t * 2 - 1;
    const depth = 0.34 - 0.26 * Math.abs(x);
    const paletteEntry = palette[index % palette.length];

    let body: THREE.Material;
    if (paletteEntry.kind === "metal") {
      body = new THREE.MeshPhysicalMaterial({
        color: paletteEntry.color,
        metalness: 1,
        roughness: 0.34,
        envMapIntensity: 1.3,
      });
    } else if (paletteEntry.kind === "glass") {
      body = new THREE.MeshPhysicalMaterial({
        color: paletteEntry.color,
        metalness: 0.1,
        roughness: 0.08,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.8,
      });
    } else if (paletteEntry.kind === "ceramic") {
      body = new THREE.MeshPhysicalMaterial({
        color: paletteEntry.color,
        metalness: 0,
        roughness: 0.62,
        clearcoat: 0.3,
        sheen: 0.4,
        sheenColor: new THREE.Color(0xffffff),
      });
    } else {
      body = new THREE.MeshStandardMaterial({ color: paletteEntry.color, metalness: 0, roughness: 0.92 });
    }

    const group = new THREE.Group();
    const slab = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.15, 0.045, 3, 0.012), body);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);

    const host = icons?.querySelector(`[data-icon="${section.key}"]`);
    const markup = host?.innerHTML ?? "";
    const far = depth < 0.16;
    const glyph = new THREE.Mesh(
      new THREE.PlaneGeometry(0.092, 0.092),
      new THREE.MeshStandardMaterial({
        color: paletteEntry.kind === "ceramic" ? 0x6a5a3a : 0xf0dfb6,
        metalness: paletteEntry.kind === "ceramic" ? 0.2 : 0.9,
        roughness: paletteEntry.kind === "ceramic" ? 0.5 : 0.28,
        alphaMap: iconTexture(markup, small ? 128 : 256, far ? 0.6 : 0),
        transparent: true,
        depthWrite: false,
        envMapIntensity: 1.2,
      }),
    );
    glyph.position.set(0, 0, 0.023);
    group.add(glyph);

    // an engraved lip: the glyph sits in a shallow recess
    const recess = new THREE.Mesh(
      new THREE.RingGeometry(0.062, 0.075, 32),
      new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.16, roughness: 1 }),
    );
    recess.position.set(0, 0, 0.0227);
    group.add(recess);

    group.position.set(-0.5, TOP_Y, 0);
    book.add(group);

    items.push({
      group,
      icon: glyph,
      from: new THREE.Vector3(-0.5, TOP_Y + 0.01, 0),
      to: new THREE.Vector3(-0.5 + x * 0.58, 0.30 + 0.17 * (1 - x * x) + (index % 2) * 0.04, depth),
      spin: (index % 2 === 0 ? 1 : -1) * (0.5 + 0.25 * (index % 3)),
      bob: index * 0.7,
    });
  });
  return items;
}

function applyItems(items: Item[], state: { items: number }, elapsed: number, live: boolean) {
  items.forEach((item, index) => {
    const p = THREE.MathUtils.clamp((state.items - index * 0.055) / 0.62, 0, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    item.group.position.lerpVectors(item.from, item.to, eased);
    const drift = live ? Math.sin(elapsed * 0.55 + item.bob) * 0.012 : 0;
    item.group.position.y += drift;
    item.group.position.z += live ? Math.cos(elapsed * 0.4 + item.bob) * 0.008 : 0;
    item.group.rotation.y = (1 - eased) * item.spin + (live ? Math.sin(elapsed * 0.35 + item.bob) * 0.06 : 0);
    item.group.rotation.x = (1 - eased) * 0.35;
    item.group.rotation.z = live ? Math.sin(elapsed * 0.3 + item.bob) * 0.03 : 0;
    const scale = THREE.MathUtils.lerp(0.15, 1, eased) * (0.82 + 0.3 * (item.to.z / 0.34));
    item.group.scale.setScalar(scale);
    item.group.visible = p > 0.001;
  });
}
