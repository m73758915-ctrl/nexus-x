"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { sections } from "@/lib/sections";
import { paintCoverDesign } from "./cover";
import {
  backdropTexture,
  clothNormalMap,
  contactShadowTexture,
  foilAlphaMap,
  groundTexture,
  studioTexture,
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
  modelUrl,
  className,
}: {
  phase: BookPhase;
  title: string;
  tagline?: string;
  mirror?: boolean;
  live?: boolean;
  backdrop?: boolean;
  light?: boolean;
  modelUrl?: string;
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
    // a still frame for offline rendering: no animation loop and no pre-advance,
    // so a frame depends only on the time it is asked for
    const still = new URLSearchParams(window.location.search).has("still");
    // a dark studio for the film stills: key from the upper left, electric blue
    // and violet rim, no page backdrop. The site keeps its own background.
    const studio = new URLSearchParams(window.location.search).has("studio");
    const portrait = window.innerWidth / Math.max(1, window.innerHeight) < 0.95;
    const uvprobe = new URLSearchParams(window.location.search).has("uvprobe");
    const small = window.matchMedia("(max-width: 640px)").matches;

    const renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = studio ? 1.12 : 0.92;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;
    renderer.setClearAlpha(0);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    const room = backdropTexture(light);
    if (studio) {
      scene.background = studioTexture();
      renderer.setClearAlpha(1);
    } else if (backdrop) {
      scene.background = room;
      renderer.setClearAlpha(1);
    }
    const camera = new THREE.PerspectiveCamera(30, 1.62, 0.1, 40);
    camera.position.set(0, 1.32, 2.05);
    const lookAt = new THREE.Vector3(0, studio ? 0.42 : 0.06, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = studio ? 0.22 : 0.8;

    const key = new THREE.DirectionalLight(studio ? 0xffd79a : 0xfff3dc, studio ? 3.6 : 1.45);
    key.position.set(studio ? -2.3 : 2.1, 3.5, studio ? 1.9 : 2.3);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -1.9;
    key.shadow.camera.right = 1.9;
    key.shadow.camera.top = 1.9;
    key.shadow.camera.bottom = -1.9;
    key.shadow.camera.near = 0.4;
    key.shadow.camera.far = 8;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.004;
    key.shadow.radius = 5;
    key.shadow.blurSamples = 12;
    scene.add(key);

    const fill = new THREE.DirectionalLight(studio ? 0xb4cbc8 : 0x9fc9bd, studio ? 0.5 : 0.35);
    fill.position.set(studio ? 2.6 : -2.4, 1.4, studio ? -1.4 : 1.2);
    scene.add(fill);
    scene.add(new THREE.AmbientLight(studio ? 0x0a0f18 : 0x2a3a33, studio ? 0.35 : 0.28));
    if (studio) {
      // a cool rim that draws the far edge of the book, and a violet wash that
      // only ever touches the surface under it
      const rim = new THREE.DirectionalLight(0xbfe0ff, 2.1);
      rim.position.set(1.4, 1.7, -2.6);
      scene.add(rim);
      // the page block on the right is paper, not a green light bar: a small
      // warm source on that side keeps it reading as off-white
      const paper = new THREE.PointLight(0xffeccb, 1.15, 2.6, 2);
      paper.position.set(1.0, 1.45, 0.55);
      scene.add(paper);
      const violet = new THREE.PointLight(0x2fd27e, portrait ? 0.9 : 2.2, 5.5, 2);
      violet.position.set(-1.5, 1.1, -1.3);
      scene.add(violet);
    }

    // the surface the book rests on, drawn in the scene: warm where the light
    // pools, fading out at the edges so it never draws a hard line
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 46),
      new THREE.MeshBasicMaterial({
        map: groundTexture(light),
        transparent: true,
        depthWrite: false,
        opacity: 1,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.0016;
    if (studio) {
      (ground.material as THREE.MeshBasicMaterial).color.setScalar(0.16);
      const brushed = new THREE.CanvasTexture((() => {
        const c = document.createElement("canvas");
        c.width = 512;
        c.height = 512;
        const g = c.getContext("2d")!;
        g.fillStyle = "#8a8a8a";
        g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 900; i += 1) {
          const r = 20 + Math.random() * 240;
          g.strokeStyle = `rgba(${120 + Math.random() * 90},${120 + Math.random() * 90},${120 + Math.random() * 90},0.5)`;
          g.lineWidth = 0.6 + Math.random() * 1.4;
          g.beginPath();
          g.arc(256, 256, r, 0, Math.PI * 2);
          g.stroke();
        }
        return c;
      })());
      const platform = new THREE.Mesh(
        new THREE.CylinderGeometry(0.74, 0.82, 0.07, 96),
        new THREE.MeshStandardMaterial({
          color: 0x2a2c26,
          metalness: 1,
          roughness: 0.32,
          roughnessMap: brushed,
          envMapIntensity: 1.1,
        }),
      );
      platform.position.y = -0.035;
      platform.receiveShadow = true;
      scene.add(platform);
      // the glow comes out of channels cut into the metal, not off its surface:
      // a dark groove with an emissive strip sunk inside it
      for (const [radius, tube] of [[0.44, 0.006], [0.57, 0.005], [0.7, 0.007]] as [number, number][]) {
        const groove = new THREE.Mesh(
          new THREE.TorusGeometry(radius, tube * 2.6, 12, 128),
          new THREE.MeshStandardMaterial({ color: 0x080a08, metalness: 0.8, roughness: 0.6 }),
        );
        groove.rotation.x = Math.PI / 2;
        groove.position.y = 0.001;
        scene.add(groove);
        const glow = new THREE.Mesh(
          new THREE.TorusGeometry(radius, tube, 10, 128),
          new THREE.MeshStandardMaterial({ color: 0x0c1a10, emissive: 0x35e08c, emissiveIntensity: 2.4, metalness: 0.2, roughness: 0.4 }),
        );
        glow.rotation.x = Math.PI / 2;
        glow.position.y = 0.0;
        scene.add(glow);
      }
      // a soft bloom on the metal under the book, read as its reflection
      const sheen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 1.5),
        new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, opacity: 0.5, color: 0x6fe3a8, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      sheen.rotation.x = -Math.PI / 2;
      sheen.position.y = 0.004;
      scene.add(sheen);
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 2.4),
        new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.85 }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.001;
      pool.name = "pool";
      scene.add(pool);
      // slow drifting dust in the light, sparse enough to read as air rather
      // than a screensaver
      const count = 160;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        positions[i * 3] = (Math.random() - 0.5) * 4.2;
        positions[i * 3 + 1] = Math.random() * 2.1 - 0.1;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 2.6;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const dust = new THREE.Points(
        dustGeo,
        new THREE.PointsMaterial({ color: 0x9fb8ff, size: 0.007, transparent: true, opacity: 0.35, depthWrite: false, sizeAttenuation: true }),
      );
      dust.name = "dust";
      scene.add(dust);
    }
    scene.add(ground);

    // and the shadow it presses into that surface
    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 3.0),
      new THREE.ShadowMaterial({ opacity: 0.2, color: 0x04120d }),
    );
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = -0.001;
    shade.receiveShadow = true;
    scene.add(shade);

    // ---- materials -------------------------------------------------------
    const clothNormal = clothNormalMap();
    const paperNormal = paperNormalMap();
    const edgeNormal = sheetEdgeNormalMap();

    const cloth = new THREE.MeshPhysicalMaterial({
      color: 0x0e3b31,
      roughness: 0.62,
      metalness: 0,
      normalMap: clothNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      sheen: 0.65,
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

    // An authored model, when there is one, stands in for the built book: it is
    // the same room, the same lights, the same surface.
    let refs: BookRefs | null = null;
    let items: Item[] = [];
    let modelRoot: THREE.Object3D | null = null;
    let modelOpen: THREE.Object3D | null | undefined;
    let modelCentre: { open: THREE.Vector3; closed: THREE.Vector3; openMinY: number; closedMinY: number; scale: number } | null = null;
    let modelTop: { open: number; closed: number } | null = null;
    let modelClosed: THREE.Object3D | null | undefined;
    console.info("book scene: modelUrl =", String(modelUrl));
    if (modelUrl) {
      const loader = new GLTFLoader();
      const base = modelUrl.slice(0, modelUrl.lastIndexOf("/") + 1);
      fetch(modelUrl)
        .then((response) => response.text())
        .then((text) => {
          console.info("book scene: gltf text", text.length, "base", base);
          loader.parse(text, base, (gltf) => {
            const root = gltf.scene;
            const openMesh = root.getObjectByName("binder_notebook");
            const closedMesh = root.getObjectByName("binder_notebook_closed");
            if (closedMesh) closedMesh.visible = false;
            const subject = openMesh ?? root;
            // both states measured in the model's own space, before the book's
            // mirror and scale touch them: the open spread is centred on its
            // gutter, the closed book on its own cover, and each frame uses the
            // box of whichever state is on screen
            const coverPlaneY = closedMesh ? stripRaisedDetails(closedMesh) : undefined;
            const openBox = new THREE.Box3().setFromObject(subject);
            const closedBox = closedMesh ? new THREE.Box3().setFromObject(closedMesh) : openBox.clone();
            const openSize = openBox.getSize(new THREE.Vector3());
            const scale = 1.05 / Math.max(openSize.x, openSize.z);
            const openCentre = openBox.getCenter(new THREE.Vector3());
            const closedCentre = closedBox.getCenter(new THREE.Vector3());
            root.scale.setScalar(scale);
            root.position.set(openCentre.x * scale * (mirror ? 1 : -1), -openBox.min.y * scale, -openCentre.z * scale);
            modelCentre = { open: openCentre, closed: closedCentre, openMinY: openBox.min.y, closedMinY: closedBox.min.y, scale };
            modelTop = { open: openBox.max.y, closed: closedBox.max.y };
            const dressed = new Set<THREE.Material>();
            root.traverse((child) => {
              const mesh = child as THREE.Mesh;
              if (mesh.isMesh) {
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                for (const material of materials) {
                  if (!studio || dressed.has(material)) continue;
                  dressed.add(material);
                  if (uvprobe) {
                    const c = document.createElement("canvas");
                    c.width = 1024;
                    c.height = 1024;
                    const g = c.getContext("2d")!;
                    for (let x = 0; x < 1024; x += 1) {
                      for (let y = 0; y < 1024; y += 1) {
                        g.fillStyle = `rgb(${Math.round((x / 1024) * 255)},${Math.round((y / 1024) * 255)},64)`;
                        g.fillRect(x, y, 1, 1);
                      }
                    }
                    g.strokeStyle = "rgba(0,0,0,0.85)";
                    g.lineWidth = 2;
                    for (let i = 0; i <= 1024; i += 128) {
                      g.beginPath();
                      g.moveTo(i, 0);
                      g.lineTo(i, 1024);
                      g.moveTo(0, i);
                      g.lineTo(1024, i);
                      g.stroke();
                    }
                    const probe = new THREE.CanvasTexture(c);
                    probe.colorSpace = THREE.SRGBColorSpace;
                    probe.flipY = (material as THREE.MeshStandardMaterial).map?.flipY ?? false;
                    // unlit, so a pixel's colour is exactly its UV and the atlas
                    // rectangle behind a face can be read off the render
                    mesh.material = new THREE.MeshBasicMaterial({ map: probe });
                    continue;
                  }
                  dressForStudio(material as THREE.MeshStandardMaterial);
                }
              }
            });
            book.add(root);
            if (studio && closedMesh) {
              // four solid gold plates lying flat on the leather, each with a
              // raised inner field so it carries relief rather than reading as
              // a wire outline
              const goldMat = new THREE.MeshStandardMaterial({
                color: 0xe8c977,
                metalness: 1,
                roughness: 0.22,
                envMapIntensity: 2.4,
              });
              const csize2 = closedBox.getSize(new THREE.Vector3());
              const span = Math.min(csize2.x, csize2.z);
              const side = span * 0.21;
              const thick = span * 0.024;
              const inset = span * 0.028;
              const coverY = coverPlaneY ?? closedBox.max.y - csize2.y * 0.28;
              const corners: [number, number, number, number][] = [
                [closedBox.min.x + inset, closedBox.min.z + inset, 1, 1],
                [closedBox.max.x - inset, closedBox.min.z + inset, -1, 1],
                [closedBox.min.x + inset, closedBox.max.z - inset, 1, -1],
                [closedBox.max.x - inset, closedBox.max.z - inset, -1, -1],
              ];
              for (const [px, pz, sx, sz] of corners) {
                const plate = new THREE.Group();
                const base = new THREE.Mesh(new THREE.BoxGeometry(side, thick, side), goldMat);
                base.position.set((sx * side) / 2, 0, (sz * side) / 2);
                const inner = new THREE.Mesh(
                  new THREE.BoxGeometry(side * 0.62, thick * 0.7, side * 0.62),
                  goldMat,
                );
                inner.position.set((sx * side) / 2, thick * 0.42, (sz * side) / 2);
                plate.add(base, inner);
                plate.position.set(px, coverY + thick * 0.45, pz);
                plate.scale.setScalar(1 / scale);
                root.add(plate);
              }
            }
            modelRoot = root;
            modelOpen = openMesh;
            modelClosed = closedMesh;
            (window as unknown as { __bookReady?: boolean }).__bookReady = true;
          }, (error) => console.error("book model parse failed", error));
        })
        .catch((error) => console.error("book model fetch failed", error));
    } else {
      refs = buildBook({ book, cloth, paper, paperPlain, edges, foil, small });
      items = buildItems({ book, icons: iconsRef.current, small });
    }
    const settle = new THREE.Group();
    book.add(settle);

    // ---- animation -------------------------------------------------------
    const state = { open: 0, turn: 0, items: 0 };
    const clock = new THREE.Clock();
    let frame = 0;
    let running = true;
    let elapsed = 0;

    let fit = { closed: 2.0, open: 3.2 };
    let az = 0.16;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const half = Math.tan((camera.fov * Math.PI) / 360);
      // fit the whole object at any shape of screen: whichever of width and
      // height is tighter wins, so a portrait phone does not pull the camera
      // back into the distance
      // a portrait screen gets the camera swung round so the spread comes
      // toward the viewer instead of lying across it, which is the only way a
      // two-page book fills a tall frame
      az = studio ? (camera.aspect < 0.95 ? 0.78 : 0.52) : camera.aspect < 0.95 ? 0.62 : 0.16;
      const projected = 2.1 * Math.cos(az) + 0.22;
      const fitFor = (width: number, height: number) => {
        const byWidth = width / 2 / (half * camera.aspect);
        const byHeight = height / 2 / half;
        return Math.max(byWidth, byHeight) * 1.06;
      };
      fit = studio && modelUrl
        ? camera.aspect < 0.95
          ? { closed: fitFor(0.62, 0.72), open: fitFor(0.66, 0.76) }
          : { closed: fitFor(0.58, 0.78), open: fitFor(0.64, 0.84) }
        : modelUrl
        ? { closed: fitFor(1.5, 1.15), open: fitFor(1.62, 1.28) }
        : { closed: fitFor(1.16 * Math.cos(az) + 0.2, 0.92), open: fitFor(projected, 1.16) };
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

      if (refs) applyBook(refs, state, elapsed, live && !reduce);
      if (items.length) applyItems(items, state, elapsed, live && !reduce);
      if (modelUrl) {
        book.position.x = 0;
        book.rotation.y = live ? Math.sin(elapsed * 0.25) * 0.08 : 0;
        if (studio) {
          // upright on its platform, front cover to the camera, leaning a
          // little toward the viewer. Turned rather than mirrored, so the type
          // on the cover reads the right way round.
          book.rotation.x = Math.PI / 2 - 0.16;
          book.rotation.y = 0.12;
          book.position.y = 0.44;
        }
        const showClosed = state.open < 0.35;
        if (modelOpen) modelOpen.visible = !showClosed;
        if (modelClosed) modelClosed.visible = showClosed;
        if (modelRoot && modelCentre) {
          // whichever state is on screen is the one held in the middle of frame
          const c = showClosed ? modelCentre.closed : modelCentre.open;
          const minY = showClosed ? modelCentre.closedMinY : modelCentre.openMinY;
          // the book group carries the mirror, so a plain negative offset is
          // what puts the state's centre at the middle of the frame either way
          modelRoot.position.x = -c.x * modelCentre.scale;
          modelRoot.position.y = -minY * modelCentre.scale;
          modelRoot.position.z = -c.z * modelCentre.scale;
        }
      }

      // the built book slides so the closed book is centred on its cover and
      // the open spread is centred on its gutter; the authored model is already
      // centred on itself, so it stays put
      if (!modelUrl) book.position.x = 0.5 * state.open * (mirror ? -1 : 1);
      const dist = THREE.MathUtils.lerp(fit.closed, fit.open, state.open);
      // a low three-quarter view: the book rests on a surface rather than
      // being looked down on
      camera.position.set(
        dist * Math.sin(az) + Math.sin(elapsed * 0.16) * 0.03 * (live ? 1 : 0),
        dist * (studio ? 0.45 : 0.42) + 0.05,
        dist * Math.cos(az) * 0.98,
      );
      camera.lookAt(lookAt);
      const dust = scene.getObjectByName("dust");
      if (dust) {
        dust.rotation.y = elapsed * 0.012;
        dust.position.y = Math.sin(elapsed * 0.22) * 0.03;
      }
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
        (window as unknown as { __bookScene?: THREE.Scene }).__bookScene = scene;
      };
    }

    if (reduce || still) {
      // one honest frame of the finished scene, then stop
      if (reduce) for (let i = 0; i < 24; i += 1) update(0.25);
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
      console.info("book scene: cleanup");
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
  }, [title, tagline, mirror, live, backdrop, light, modelUrl]);

  return (
    <div ref={hostRef} className={className} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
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
  pages: THREE.Mesh[];
};

const BLOCK_W = 0.94;
const BLOCK_D = 0.64;
const BLOCK_H = 0.052;
const BOARD = 1.0;
const BOARD_D = 0.68;
const SPINE_X = -0.47;
const TOP_Y = 0.012 + BLOCK_H;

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
  const backBoard = new THREE.Mesh(new RoundedBoxGeometry(BOARD, 0.01, BOARD_D, 2, 0.004), cloth);
  backBoard.position.set(0, 0.005, 0);
  backBoard.castShadow = true;
  backBoard.receiveShadow = true;
  book.add(backBoard);

  // One block: paper on top and bottom, stacked sheet edges on every side, so
  // both halves of the spread come off the same bound object.
  const blockMats = [edges, edges, paper, paperPlain, edges, edges];
  const block = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_W, BLOCK_H, BLOCK_D), blockMats);
  block.position.set(0, 0.012 + BLOCK_H / 2, 0);
  block.castShadow = true;
  block.receiveShadow = true;
  book.add(block);

  // the fore-edge: individual sheets, slightly out of line, so the stack reads
  // as paper and not as a wedge
  const sheetCount = small ? 34 : 72;
  const sheets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.0011, BLOCK_D - 0.002), edges, sheetCount);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < sheetCount; i += 1) {
    const t = i / (sheetCount - 1);
    e.set(0, (Math.random() - 0.5) * 0.01, (Math.random() - 0.5) * 0.012);
    q.setFromEuler(e);
    v.set(
      BLOCK_W / 2 - 0.001 + (Math.random() - 0.5) * 0.005 + t * 0.002,
      0.013 + t * (BLOCK_H - 0.002),
      (Math.random() - 0.5) * 0.004,
    );
    m.compose(v, q, sc);
    sheets.setMatrixAt(i, m);
  }
  sheets.instanceMatrix.needsUpdate = true;
  sheets.castShadow = true;
  sheets.receiveShadow = true;
  book.add(sheets);

  // the front board, hinged on the spine
  const cover = new THREE.Group();
  cover.position.set(SPINE_X, TOP_Y + 0.005, 0);
  book.add(cover);

  const boardMats = [cloth, cloth, cloth, cloth, cloth, cloth];
  const board = new THREE.Mesh(new RoundedBoxGeometry(BOARD, 0.01, BOARD_D, 2, 0.004), boardMats);
  board.position.set(BOARD / 2, 0, 0);
  board.castShadow = true;
  board.receiveShadow = true;
  cover.add(board);

  // the inside of the front board: a page, sitting flush on the board so there
  // is no gap anywhere in the spread
  const innerPage = new THREE.Mesh(new THREE.PlaneGeometry(BOARD - 0.04, BOARD_D - 0.04), paper);
  innerPage.rotation.x = Math.PI / 2;
  innerPage.position.set(BOARD / 2, -0.0052, 0);
  innerPage.receiveShadow = true;
  cover.add(innerPage);

  // the foil title sits a hair proud of the cloth so it catches the key light
  const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.5), foil);
  stamp.rotation.x = -Math.PI / 2;
  stamp.position.set(BOARD / 2, 0.0056, 0);
  cover.add(stamp);

  // the hinge crease along the spine side of the board
  const crease = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.0012, BOARD_D - 0.02),
    new THREE.MeshStandardMaterial({ color: 0x07211a, roughness: 0.95 }),
  );
  crease.position.set(0.022, 0.0052, 0);
  cover.add(crease);

  // the spine: a half round of cloth wrapping the block's edge, joining the two
  // boards so nothing shows through the gutter
  const spine = new THREE.Mesh(
    new RoundedBoxGeometry(0.026, BLOCK_H + 0.004, BOARD_D, 2, 0.012),
    new THREE.MeshPhysicalMaterial({
      color: 0x0a2c24,
      roughness: 0.7,
      metalness: 0,
      normalMap: cloth.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      sheen: 0.4,
      sheenColor: new THREE.Color(0x5f9d8a),
    }),
  );
  spine.position.set(SPINE_X - 0.004, 0.012 + BLOCK_H / 2 - 0.002, 0);
  spine.castShadow = true;
  spine.receiveShadow = true;
  book.add(spine);

  // the pages that lift and turn, hinged at the gutter
  const pages: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const geometry = new THREE.PlaneGeometry(1, 1, small ? 20 : 34, 4);
    const mesh = new THREE.Mesh(geometry, paper);
    mesh.position.set(SPINE_X + 0.01, TOP_Y + 0.0016 + i * 0.0008, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    book.add(mesh);
    pages.push(mesh);
  }

  return { cover, board, spine, block, sheets, pages };
}

function applyBook(refs: BookRefs, state: { open: number; turn: number }, elapsed: number, live: boolean) {
  const open = state.open;
  const idle = live ? Math.sin(elapsed * 0.7) * 0.008 : 0;

  // the cover swings on its hinge and comes to rest on the surface
  refs.cover.rotation.z = -Math.PI * open + idle * open;
  refs.cover.position.y = TOP_Y + 0.005 - (TOP_Y + 0.005 - 0.005) * open;

  const L = BLOCK_W - 0.02;
  const cols = (refs.pages[0].geometry as THREE.PlaneGeometry).parameters.widthSegments;
  const rows = (refs.pages[0].geometry as THREE.PlaneGeometry).parameters.heightSegments;

  refs.pages.forEach((page, index) => {
    const span = 0.44;
    const p = THREE.MathUtils.clamp((state.turn - index * 0.16) / span, 0, 1);
    const eased = p * p * (3 - 2 * p);
    // the sheet bends as it lifts and straightens as it lands; at rest it is
    // flat on the block, so nothing pokes out of the gutter
    const bend = 1.05 * Math.sin(Math.PI * eased);
    const position = page.geometry.attributes.position as THREE.BufferAttribute;
    let x = 0;
    let y = 0;
    const step = 1 / cols;
    for (let ix = 0; ix <= cols; ix += 1) {
      const u = ix / cols;
      const angle = eased * Math.PI + bend * Math.sin(Math.PI * u) * 0.85;
      if (ix > 0) {
        x += Math.cos(angle) * step * L;
        y += Math.sin(angle) * step * L;
      }
      for (let iy = 0; iy <= rows; iy += 1) {
        const i = ix + iy * (cols + 1);
        position.setX(i, x);
        position.setY(i, y + Math.sin(u * Math.PI) * 0.003 * Math.sin(eased * Math.PI));
        position.setZ(i, ((iy / rows) - 0.5) * (BLOCK_D - 0.02));
      }
    }
    position.needsUpdate = true;
    // the sheet comes down as it turns: it lands on the open cover, level with
    // the surface, instead of hanging in the air above it
    page.position.y = THREE.MathUtils.lerp(TOP_Y + 0.0016 + index * 0.0008, 0.0132 + index * 0.0009, eased);
    page.geometry.computeVertexNormals();
    page.geometry.computeBoundingSphere();
    page.visible = index === 0 || eased > 0.001 || state.turn > index * 0.16;
  });
}

type Item = {
  group: THREE.Group;
  icon: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  spin: number;
  bob: number;
  scale: number;
  shadow: THREE.Mesh;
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
    const slab = new THREE.Mesh(new RoundedBoxGeometry(0.118, 0.118, 0.036, 3, 0.01), body);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);

    const host = icons?.querySelector(`[data-icon="${section.key}"]`);
    const markup = host?.innerHTML ?? "";
    const far = depth < 0.16;
    const glyph = new THREE.Mesh(
      new THREE.PlaneGeometry(0.072, 0.072),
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
    glyph.position.set(0, 0, 0.0185);
    group.add(glyph);

    // an engraved lip: the glyph sits in a shallow recess
    const recess = new THREE.Mesh(
      new THREE.RingGeometry(0.049, 0.058, 32),
      new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.16, roughness: 1 }),
    );
    recess.position.set(0, 0, 0.0182);
    group.add(recess);

    group.position.set(-0.47, TOP_Y, 0);
    book.add(group);

    // a soft contact shadow on the paper under each object, so it sits on the
    // page instead of floating over it
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.26, 0.26),
      new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.5 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(-0.47, TOP_Y + 0.0008, 0);
    book.add(shadow);

    // uneven: not a row of equal tiles, but objects at their own size and depth
    const jitter = ((index * 37) % 11) / 11;
    items.push({
      group,
      icon: glyph,
      from: new THREE.Vector3(-0.47, TOP_Y + 0.008, 0),
      to: new THREE.Vector3(
        -0.47 + x * 0.52 + (jitter - 0.5) * 0.06,
        0.155 + 0.115 * (1 - x * x) + (index % 3) * 0.028 + jitter * 0.03,
        0.16 + jitter * 0.22,
      ),
      spin: (index % 2 === 0 ? 1 : -1) * (0.45 + 0.3 * (index % 3)),
      bob: index * 0.7,
      scale: 0.72 + jitter * 0.5,
      shadow,
    });
  });
  return items;
}

function applyItems(items: Item[], state: { items: number }, elapsed: number, live: boolean) {
  items.forEach((item, index) => {
    const p = THREE.MathUtils.clamp((state.items - index * 0.055) / 0.62, 0, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    item.group.position.lerpVectors(item.from, item.to, eased);
    const drift = live ? Math.sin(elapsed * 0.55 + item.bob) * 0.008 : 0;
    item.group.position.y += drift;
    item.group.position.z += live ? Math.cos(elapsed * 0.4 + item.bob) * 0.006 : 0;
    item.group.rotation.y = (1 - eased) * item.spin + (live ? Math.sin(elapsed * 0.35 + item.bob) * 0.05 : 0);
    item.group.rotation.x = (1 - eased) * 0.3;
    item.group.rotation.z = live ? Math.sin(elapsed * 0.3 + item.bob) * 0.025 : 0;
    item.group.scale.setScalar(THREE.MathUtils.lerp(0.12, 1, eased) * item.scale);
    item.group.visible = p > 0.001;

    // the shadow stays on the page and softens as the object rises
    item.shadow.position.x = item.group.position.x;
    item.shadow.position.z = item.group.position.z;
    const spread = 1 + item.group.position.y * 1.6;
    item.shadow.scale.setScalar(spread * item.scale * eased);
    (item.shadow.material as THREE.MeshBasicMaterial).opacity = 0.42 * eased * (1 - Math.min(0.6, item.group.position.y));
  });
}

/**
 * Take the authored binder toward the mark the film asks for, without a new
 * model: the leather is pushed down to near black, the paper and the page
 * edges pick up a cool silver cast. The atlas carries both in one texture, so
 * the split is made per pixel on the leather's warmth.
 */
function dressForStudio(material: THREE.MeshStandardMaterial) {
  const source = material.map;
  const image = source?.image as (HTMLImageElement & { width: number; height: number }) | undefined;
  if (!source || !image || !image.width) return;
  // painted at twice the atlas so the cover type is crisp on the object
  const S = 2;
  const canvas = document.createElement("canvas");
  canvas.width = image.width * S;
  canvas.height = image.height * S;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  let data: ImageData;
  try {
    data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    return;
  }
  const pixels = data.data;
  const at = (x: number, y: number) => (y * canvas.width + x) * 4;

  // the whole atlas goes near black and neutral, so gold and green are the only
  // colours the object carries
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    if (r > 140 && Math.abs(r - b) < 46) {
      // paper: dim cream, so the fore-edge sits under the boards instead of
      // glowing brighter than the cover
      const lum = 0.3 * r + 0.59 * g + 0.11 * b;
      pixels[i] = Math.min(255, lum * 0.72);
      pixels[i + 1] = Math.min(255, lum * 0.66);
      pixels[i + 2] = Math.min(255, lum * 0.55);
    } else {
      // everything that is not paper is leather, and all of it goes black:
      // the spine wrap, the boards and the strap alike
      pixels[i] = r * 0.11;
      pixels[i + 1] = g * 0.12;
      pixels[i + 2] = b * 0.12;
    }
  }

  // the original maker's mark is a teal disc stamped into the leather: every
  // teal pixel goes, and the disc is filled from the leather just above it
  const disc = { x: canvas.width * 0.215, y: canvas.height * 0.308, r: canvas.width * 0.052 };
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const i = at(x, y);
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const teal = b - r > 8 && g - r > 3 && b > 45;
      const dx = x - disc.x;
      const dy = y - disc.y;
      const inDisc = dx * dx + dy * dy < disc.r * disc.r;
      if (!teal && !inDisc) continue;
      const sy = Math.max(0, Math.round(y - disc.r * 2.3));
      const si = at(x, sy);
      pixels[i] = pixels[si];
      pixels[i + 1] = pixels[si + 1];
      pixels[i + 2] = pixels[si + 2];
    }
  }
  ctx.putImageData(data, 0, 0);

  // the front cover panel in the atlas, and the NEXUS X design painted into it
  // the design is laid out inside the cover face's own unwrap, inset on all
  // four sides: the face samples u 0.116..0.263, v 0.035..0.370 of the atlas,
  // which at this canvas scale is x 238..539, y 72..758
  paintCoverDesign(ctx, 26 * S, 8 * S, 286 * S, 376 * S, 128 * S, 53 * S, 133 * S, 309 * S);

  const dressed = new THREE.CanvasTexture(canvas);
  dressed.colorSpace = THREE.SRGBColorSpace;
  dressed.flipY = source.flipY;
  dressed.wrapS = source.wrapS;
  dressed.wrapT = source.wrapT;
  dressed.anisotropy = 8;
  dressed.needsUpdate = true;
  material.map = dressed;
  material.roughness = 0.62;
  material.metalness = 0.1;
  material.needsUpdate = true;
}

/**
 * The binder's strap, keeper and pen loop are raised above the cover board but
 * are part of the same mesh. Rather than arrange the cover around them, they
 * are cut away: the cover's own top surface is found as the highest plane that
 * carries real area, and every triangle above it goes.
 */
function stripRaisedDetails(mesh: THREE.Object3D): number | undefined {
  let found: number | undefined;
  mesh.traverse((child) => {
    const m = child as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const geo = m.geometry as THREE.BufferGeometry;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!pos) return;
    const index = geo.getIndex();
    const triCount = index ? index.count / 3 : Math.floor(pos.count / 3);
    if (!triCount) return;
    const at = (t: number, k: number) => (index ? index.getX(t * 3 + k) : t * 3 + k);
    geo.computeBoundingBox();
    const box = geo.boundingBox;
    if (!box) return;
    const size = new THREE.Vector3();
    box.getSize(size);
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute | undefined;

    // the strap, its keeper and the pen loop are separate shells inside the
    // same mesh, so they are found as connected islands and dropped whole: no
    // cover face is ever clipped, because the cover is one large island
    const parent = new Int32Array(pos.count);
    for (let i = 0; i < pos.count; i += 1) parent[i] = i;
    const find = (a: number) => {
      let r = a;
      while (parent[r] !== r) r = parent[r];
      let c = a;
      while (parent[c] !== r) {
        const next = parent[c];
        parent[c] = r;
        c = next;
      }
      return r;
    };
    for (let t = 0; t < triCount; t += 1) {
      const a = find(at(t, 0));
      const b = find(at(t, 1));
      const c = find(at(t, 2));
      if (b !== a) parent[b] = a;
      if (c !== a) parent[c] = a;
    }

    type Island = { tris: number[]; minX: number; maxX: number; minZ: number; maxZ: number; maxY: number };
    const islands = new Map<number, Island>();
    const a1 = new THREE.Vector3();
    const b1 = new THREE.Vector3();
    const c1 = new THREE.Vector3();
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    for (let t = 0; t < triCount; t += 1) {
      const root = find(at(t, 0));
      let isl = islands.get(root);
      if (!isl) {
        isl = { tris: [], minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, maxY: -Infinity };
        islands.set(root, isl);
      }
      isl.tris.push(t);
      for (let k = 0; k < 3; k += 1) {
        const idx = at(t, k);
        const x = pos.getX(idx);
        const y = pos.getY(idx);
        const z = pos.getZ(idx);
        if (x < isl.minX) isl.minX = x;
        if (x > isl.maxX) isl.maxX = x;
        if (z < isl.minZ) isl.minZ = z;
        if (z > isl.maxZ) isl.maxZ = z;
        if (y > isl.maxY) isl.maxY = y;
      }
    }

    // the keeper shells sit on the right edge, are short in the book's own
    // vertical axis, and reach the highest geometry in the mesh
    const rightEdge = box.min.x + size.x * 0.7;
    const topBand = box.max.y - size.y * 0.1;
    const keeper: Island[] = [];
    islands.forEach((isl) => {
      if (isl.maxZ - isl.minZ > size.z * 0.35) return;
      if (isl.maxX < rightEdge) return;
      if (isl.maxY < topBand) return;
      keeper.push(isl);
    });
    const cut = new Set<number>();
    for (const isl of keeper) for (const t of isl.tris) cut.add(t);
    if (keeper.length) {
      let zLo = Infinity;
      let zHi = -Infinity;
      let xLo = Infinity;
      for (const isl of keeper) {
        zLo = Math.min(zLo, isl.minZ);
        zHi = Math.max(zHi, isl.maxZ);
        xLo = Math.min(xLo, isl.minX);
      }
      const zPad = (zHi - zLo) * 0.25;
      islands.forEach((isl) => {
        if (isl.maxZ - isl.minZ > size.z * 0.35) return;
        if (isl.minZ < zLo - zPad || isl.maxZ > zHi + zPad) return;
        if (isl.maxX < xLo - size.x * 0.02) return;
        if (isl.maxY < box.max.y - size.y * 0.45) return;
        for (const t of isl.tris) cut.add(t);
      });
    }

    // the strap's own band is welded into the cover shell, so it is not cut:
    // the cover's face plane is found first (the largest up-facing surface in
    // the top half of the mesh), then everything standing above that plane on
    // the strap's side is pressed down onto it, and those faces are re-mapped
    // onto the cover panel's UVs so they wear the cover design instead of the
    // strap's own atlas region
    const midY = box.min.y + size.y * 0.5;
    const upArea = new Map<number, number>();
    for (let t = 0; t < triCount; t += 1) {
      if (cut.has(t)) continue;
      a1.fromBufferAttribute(pos, at(t, 0));
      b1.fromBufferAttribute(pos, at(t, 1));
      c1.fromBufferAttribute(pos, at(t, 2));
      ab.subVectors(b1, a1);
      ac.subVectors(c1, a1);
      nrm.crossVectors(ab, ac);
      const area = nrm.length() * 0.5;
      if (!area) continue;
      nrm.normalize();
      if (nrm.y < 0.85) continue;
      const cy = (a1.y + b1.y + c1.y) / 3;
      if (cy < midY) continue;
      const key = Math.round(cy * 1000);
      upArea.set(key, (upArea.get(key) ?? 0) + area);
    }
    let planeKey = 0;
    let bestArea = 0;
    upArea.forEach((area, key) => {
      if (area > bestArea) {
        bestArea = area;
        planeKey = key;
      }
    });
    if (!bestArea) return;
    const plane = planeKey / 1000;

    // fit the cover panel's (x,z) -> (u,v) mapping from the board's own face
    let n = 0;
    let sx = 0;
    let sz = 0;
    let su = 0;
    let sv = 0;
    let sxx = 0;
    let szz = 0;
    let sxu = 0;
    let szv = 0;
    let raisedX = Infinity;
    let faceMaxX = -Infinity;
    let faceMinX = Infinity;
    let faceMinZ = Infinity;
    let faceMaxZ = -Infinity;
    for (let t = 0; t < triCount; t += 1) {
      if (cut.has(t)) continue;
      a1.fromBufferAttribute(pos, at(t, 0));
      b1.fromBufferAttribute(pos, at(t, 1));
      c1.fromBufferAttribute(pos, at(t, 2));
      ab.subVectors(b1, a1);
      ac.subVectors(c1, a1);
      nrm.crossVectors(ab, ac);
      const area = nrm.length() * 0.5;
      if (!area) continue;
      nrm.normalize();
      const cy = (a1.y + b1.y + c1.y) / 3;
      if (cy > plane + 0.0012) {
        raisedX = Math.min(raisedX, a1.x, b1.x, c1.x);
        continue;
      }
      if (!uv || nrm.y < 0.85 || Math.abs(cy - plane) > 0.0008) continue;
      for (let k = 0; k < 3; k += 1) {
        const idx = at(t, k);
        const x = pos.getX(idx);
        const z = pos.getZ(idx);
        const u = uv.getX(idx);
        const v = uv.getY(idx);
        // only the cover panel's own unwrap feeds the mapping: the strap and
        // the lining sit on other atlas regions and would skew the fit
        // the board's own unwrap is one narrow strip of the atlas; the spine,
        // the lining and the strap sit on other regions and skew a wider fit
        const inPanel = x > 0.03 && x < 0.112 && u > 0.1 && u < 0.26 && v > 0.0 && v < 0.42;
        if (!inPanel) continue;
        if (x > faceMaxX) faceMaxX = x;
        if (x < faceMinX) faceMinX = x;
        if (z < faceMinZ) faceMinZ = z;
        if (z > faceMaxZ) faceMaxZ = z;
        n += 1;
        sx += x;
        sz += z;
        su += u;
        sv += v;
        sxx += x * x;
        szz += z * z;
        sxu += x * u;
        szv += z * v;
      }
    }
    let mapU: ((x: number) => number) | null = null;
    let mapV: ((z: number) => number) | null = null;
    if (n > 8) {
      const du = n * sxx - sx * sx;
      const dv = n * szz - sz * sz;
      if (Math.abs(du) > 1e-12 && Math.abs(dv) > 1e-12) {
        const au = (n * sxu - sx * su) / du;
        const bu = (su - au * sx) / n;
        const av = (n * szv - sz * sv) / dv;
        const bv = (sv - av * sz) / n;
        mapU = (x: number) => au * x + bu;
        mapV = (z: number) => av * z + bv;
      }
    }
    // the lining under the strap tops out just under the cover face, so the
    // press lands above it and the paper never shows through
    const pressY = plane + 0.0010;
    const press = Number.isFinite(raisedX) ? raisedX - size.x * 0.02 : Infinity;

    const keep: number[] = [];
    const uvs: number[] = [];
    const norms: number[] = [];
    const normal = geo.getAttribute("normal") as THREE.BufferAttribute | undefined;
    for (let t = 0; t < triCount; t += 1) {
      if (cut.has(t)) continue;
      const lowX = Math.min(pos.getX(at(t, 0)), pos.getX(at(t, 1)), pos.getX(at(t, 2)));
      const midX = (pos.getX(at(t, 0)) + pos.getX(at(t, 1)) + pos.getX(at(t, 2))) / 3;
      const cy = (pos.getY(at(t, 0)) + pos.getY(at(t, 1)) + pos.getY(at(t, 2))) / 3;
      const pressed = midX >= press;
      for (let k = 0; k < 3; k += 1) {
        const idx = at(t, k);
        const x = pos.getX(idx);
        const y0 = pos.getY(idx);
        const z = pos.getZ(idx);
        let u = uv ? uv.getX(idx) : 0;
        let v = uv ? uv.getY(idx) : 0;
        let nx = normal ? normal.getX(idx) : 0;
        let ny = normal ? normal.getY(idx) : 1;
        let nz = normal ? normal.getZ(idx) : 0;
        // what is left of the strap is pressed flat into the cover and made to
        // wear the cover panel's own artwork, so the band reads as the cover
        if (pressed && y0 > pressY && (!uv || uv.getX(idx) > 0.3)) {
          u = mapU ? mapU(x) : u;
          v = mapV ? mapV(z) : v;
          nx = 0;
          ny = 1;
          nz = 0;
        }
        keep.push(x, pressed && y0 > pressY ? pressY : y0, z);
        uvs.push(u, v);
        norms.push(nx, ny, nz);
      }
    }
    if (keep.length < 3) return;
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3));
    out.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    out.setAttribute("normal", new THREE.Float32BufferAttribute(norms, 3));
    geo.dispose();
    m.geometry = out;
    found = plane;
  });
  return found;
}
