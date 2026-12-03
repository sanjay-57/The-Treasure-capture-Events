import { useEffect, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import {
  PALETTE,
  canvasTexture,
  createMaterials,
  glowTexture,
  kolamTexture,
  ornamentTextures,
  palmLeafTexture,
  textileTexture,
} from "./materials"
import { buildCourtyard, buildGateway, buildLamp, buildMandapam, buildStrand, buildTextile } from "./world"
import { cameraAt, mix, span, type MasterClock, type Quality } from "./timeline"
import { createCinema, displayedAs, type FilmLook } from "../cinema/post"

/** Warm temple gold: lifted contrast, amber highlights, slightly cool shade, soft lamp bloom. */
const MADURAI_LOOK: FilmLook = {
  contrast: 0.42,
  saturation: 1.1,
  shadowTint: [0.93, 0.95, 1.03],
  highlightTint: [1.05, 1.0, 0.92],
  vignette: 0.6,
  grain: 0.03,
  bloom: { strength: 0.32, radius: 0.42, threshold: 2.3 },
  ao: { radius: 2.4, intensity: 1, thickness: 2.5 },
}

/*
 * The real-time film. Loaded lazily, only after a guest presses play, so no other
 * page and no direct reader ever downloads Three.js. The scene is built once, and
 * `apply(t)` poses everything from story time alone; nothing here keeps its own time.
 */

export interface FilmCopy {
  names: [string, string]
  dateLine: string
  ta: boolean
  /** The couple's own image, if one was supplied. */
  photo?: string
}

const c = (hex: string) => new THREE.Color(hex)

/** Draws the keepsake's cover: the photograph uncropped in an ivory frame, or an equally complete typographic cover. */
function drawCover(g: CanvasRenderingContext2D, copy: FilmCopy, photo: HTMLImageElement | null) {
  const W = g.canvas.width
  const H = g.canvas.height
  g.fillStyle = PALETTE.ivory
  g.fillRect(0, 0, W, H)
  g.strokeStyle = PALETTE.ruby
  g.lineWidth = 3
  g.strokeRect(26, 26, W - 52, H - 52)
  g.lineWidth = 1
  g.strokeRect(38, 38, W - 76, H - 76)
  g.textAlign = "center"
  g.textBaseline = "middle"
  const font = (px: number, italic = false) =>
    copy.ta ? `600 ${px}px 'Noto Serif Tamil', serif` : `${italic ? "italic " : ""}500 ${px}px 'Cormorant Garamond', serif`
  /** Long names shrink to fit; Tamil is always drawn as whole strings, so its clusters stay intact. */
  const fit = (text: string, px: number, y: number) => {
    let size = px
    g.font = font(size, true)
    while (g.measureText(text).width > W - 130 && size > 26) {
      size -= 2
      g.font = font(size, true)
    }
    g.fillText(text, W / 2, y)
  }
  g.fillStyle = PALETTE.charcoal
  if (photo) {
    const boxW = W - 130
    const boxH = H - 290
    // Contain, never stretch: faces keep their proportions.
    const k = Math.min(boxW / photo.naturalWidth, boxH / photo.naturalHeight)
    const dw = photo.naturalWidth * k
    const dh = photo.naturalHeight * k
    g.fillStyle = PALETTE.blush
    g.fillRect((W - boxW) / 2, 65, boxW, boxH)
    g.drawImage(photo, (W - dw) / 2, 65 + (boxH - dh) / 2, dw, dh)
    g.fillStyle = PALETTE.charcoal
    fit(`${copy.names[0]}  &  ${copy.names[1]}`, 46, H - 165)
  } else {
    fit(copy.names[0], 74, H * 0.36)
    g.fillStyle = PALETTE.ruby
    g.font = font(46, true)
    g.fillText("&", W / 2, H * 0.48)
    g.fillStyle = PALETTE.charcoal
    fit(copy.names[1], 74, H * 0.6)
  }
  g.fillStyle = PALETTE.ruby
  g.font = copy.ta ? font(28) : "500 30px 'Cormorant Garamond', serif"
  g.fillText(copy.dateLine, W / 2, H - 95)
}

function buildScene(gl: THREE.WebGLRenderer, quality: Quality, copy: FilmCopy, invalidate: () => void) {
  const scene = new THREE.Scene()
  const mats = createMaterials(quality)
  const shadow = quality !== "low"
  const glow = glowTexture()
  const disposables: { dispose: () => void }[] = [glow]

  // A small procedural environment gives metal something to reflect.
  const envScene = new THREE.Scene()
  const envMesh = new THREE.Mesh(
    new THREE.SphereGeometry(10, 16, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: "varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
      fragmentShader: "varying vec3 v; void main(){ float h=v.y*0.5+0.5; vec3 c=mix(vec3(0.62,0.56,0.48),vec3(0.98,1.0,1.04),h); c+=vec3(1.6,1.3,0.95)*pow(max(dot(normalize(v),normalize(vec3(-0.6,0.5,0.6))),0.0),10.0); gl_FragColor=vec4(c,1.0);} ",
    }),
  )
  envScene.add(envMesh)
  const pmrem = new THREE.PMREMGenerator(gl)
  const envRT = pmrem.fromScene(envScene, 0.05)
  scene.environment = envRT.texture
  pmrem.dispose()
  disposables.push(envRT)

  // Sky dome: a two-colour gradient the story relights.
  // Plus a warm halo around the sun and a glow along the horizon, which the story fades in after dawn.
  const skyU = {
    uTop: { value: c("#f6ecdd") },
    uLow: { value: c("#fbf4ea") },
    uSun: { value: new THREE.Vector3(-70, 110, 50).normalize() },
    uHalo: { value: 0 },
  }
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(640, 24, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: skyU,
      vertexShader: "varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
      fragmentShader: `uniform vec3 uTop; uniform vec3 uLow; uniform vec3 uSun; uniform float uHalo; varying vec3 v;
        void main(){
          vec3 d = normalize(v);
          vec3 col = mix(uLow, uTop, smoothstep(-0.02, 0.38, d.y));
          float s = max(dot(d, uSun), 0.0);
          // Broad warm scatter, a tighter corona, and haze banked low on the horizon.
          col += uHalo * (vec3(1.0, 0.78, 0.5) * 0.22 * pow(s, 5.0) + vec3(1.0, 0.9, 0.72) * 0.35 * pow(s, 48.0));
          col += uHalo * vec3(1.0, 0.86, 0.66) * 0.1 * (1.0 - smoothstep(0.0, 0.18, abs(d.y)));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  )
  scene.add(sky)
  scene.fog = new THREE.FogExp2("#fbf4ea", 0.0012)
  const fog = scene.fog as THREE.FogExp2

  // Two grounds in one place: the giant dark desk, then human-scale slabs.
  const plane = new THREE.PlaneGeometry(1000, 1000)
  plane.rotateX(-Math.PI / 2)
  const desk = new THREE.Mesh(plane, mats.desk)
  desk.receiveShadow = shadow
  scene.add(desk)
  const groundMat = mats.ground
  groundMat.transparent = true
  const ground = new THREE.Mesh(plane, groundMat)
  ground.position.y = 0.02
  ground.receiveShadow = shadow
  scene.add(ground)

  // ── The architecture ──
  const detail = quality === "high" ? 2 : 1
  const gateway = buildGateway(mats, shadow, detail)
  scene.add(gateway.group)
  const mandapam = buildMandapam(mats, shadow, quality)
  scene.add(mandapam)
  const courtyard = buildCourtyard(mats, quality === "high", quality)
  scene.add(courtyard)

  // Short lamp-posts line the causeway: the ornament's dots become column bases.
  const postGeo = new THREE.CylinderGeometry(0.42, 0.56, 1, 8)
  const posts = new THREE.InstancedMesh(postGeo, mats.granite, 16)
  posts.frustumCulled = false
  posts.castShadow = shadow
  const postM = new THREE.Matrix4()
  const setPosts = (k: number) => {
    for (let i = 0; i < 16; i++) {
      const z = 8 + (i >> 1) * 8
      const local = span(k, (i >> 1) * 0.07, 0.5 + (i >> 1) * 0.07)
      const h = 3 * local
      const w = local > 0 ? 1 : 0
      postM.makeScale(w, Math.max(0.001, h), w)
      postM.setPosition(i % 2 ? 7 : -7, h / 2, z)
      posts.setMatrixAt(i, postM)
    }
    posts.instanceMatrix.needsUpdate = true
  }
  scene.add(posts)

  // ── The manuscript ──
  const palm = palmLeafTexture()
  const { groove, order } = ornamentTextures()
  const leafU = { uTrace: { value: 0 }, uStone: { value: 0 }, uOrder: { value: order }, uGroove: { value: groove } }
  const leafMat = new THREE.MeshStandardMaterial({ map: palm, roughness: 0.78, metalness: 0 })
  leafMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, leafU)
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTrace; uniform float uStone; uniform sampler2D uOrder; uniform sampler2D uGroove;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec4 gr = texture2D(uGroove, vMapUv);
        diffuseColor.rgb = mix(diffuseColor.rgb, gr.rgb, gr.a);
        // Palm leaf gives way to stone; the ornament stays as a carved line.
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.58,0.52,0.44) * (0.8 + 0.3 * diffuseColor.r), uStone);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float ord = texture2D(uOrder, vMapUv).r;
        if (ord > 0.003) {
          float head = smoothstep(uTrace - 0.09, uTrace, ord) * (1.0 - smoothstep(uTrace, uTrace + 0.005, ord));
          float tail = (1.0 - smoothstep(uTrace - 0.34, uTrace, ord)) * step(ord, uTrace) * 0.0 + smoothstep(uTrace-0.5, uTrace, ord) * step(ord, uTrace) * 0.26;
          totalEmissiveRadiance += vec3(1.0, 0.56, 0.2) * (head * 3.2 + tail) * (1.0 - uStone);
        }`,
      )
  }
  const LEAVES = 6
  const LEAF_LEN = 64
  const LEAF_W = 11
  const leafGeo = new THREE.BoxGeometry(LEAF_LEN, 1, LEAF_W)
  const leaves = Array.from({ length: LEAVES }, () => {
    const m = new THREE.Mesh(leafGeo, leafMat)
    m.castShadow = m.receiveShadow = shadow
    scene.add(m)
    return m
  })
  const cords = new THREE.Group()
  for (const x of [-20, 20]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1, 8), mats.cord)
    cord.position.x = x
    cords.add(cord)
    const knot = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.26, 8, 18), mats.cord)
    knot.rotation.x = Math.PI / 2
    knot.position.set(x, 0.5, 0)
    knot.name = "knot"
    cords.add(knot)
  }
  cords.position.z = 34
  scene.add(cords)

  const dressing = new THREE.Group()
  scene.add(dressing)

  // ── The giant lamp beside the manuscript, and human-scale lamps in the hall ──
  const giant = buildLamp(mats, false)
  giant.group.scale.setScalar(42)
  giant.group.position.set(-46, 0, 26)
  scene.add(giant.group)
  const flameMat = new THREE.SpriteMaterial({ map: glow, color: "#ffb65c", opacity: 0.5, depthWrite: false, toneMapped: false, transparent: true })
  const coreMat = new THREE.SpriteMaterial({ map: glow, color: "#ff8a1e", depthWrite: false, toneMapped: false, transparent: true })
  const flames: { core: THREE.Sprite; halo: THREE.Sprite; base: number; phase: number }[] = []
  const addFlames = (lamp: ReturnType<typeof buildLamp>, parentScale: number) => {
    lamp.flames.forEach((p, i) => {
      const core = new THREE.Sprite(coreMat)
      const halo = new THREE.Sprite(flameMat)
      core.position.copy(p)
      halo.position.copy(p)
      lamp.group.add(core, halo)
      flames.push({ core, halo, base: 1 / parentScale, phase: i * 1.7 })
    })
  }
  addFlames(giant, 1)
  const hallLamps: THREE.Group[] = []
  const pools: THREE.Mesh[] = []
  const poolMat = new THREE.MeshBasicMaterial({ map: glow, color: "#ffc27a", transparent: true, depthWrite: false, opacity: 0.2 })
  const poolGeo = new THREE.PlaneGeometry(1, 1)
  poolGeo.rotateX(-Math.PI / 2)
  for (const [x, z] of [[-2.9, -12], [2.9, -18.5], [-2.9, -25], [2.9, -31.5], [-5.4, -76], [5.4, -76]]) {
    const lamp = buildLamp(mats, false)
    lamp.group.scale.setScalar(1.9)
    lamp.group.position.set(x, 0, z)
    dressing.add(lamp.group)
    addFlames(lamp, 1)
    hallLamps.push(lamp.group)
    const pool = new THREE.Mesh(poolGeo, poolMat)
    pool.scale.setScalar(7.4)
    pool.position.set(x, 0.05, z)
    dressing.add(pool)
    pools.push(pool)
  }

  // ── Jasmine ──
  const n = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const giantStrand = buildStrand(
    mats,
    new THREE.CatmullRomCurve3([n(-42, 1, 40), n(-37, 1, 60), n(-28, 1, 73), n(-14, 1, 76)]),
    quality === "low" ? 36 : 64,
    1.15,
    quality === "low" ? 4 : 9,
  )
  scene.add(giantStrand.group)
  const fore = buildStrand(mats, new THREE.CatmullRomCurve3([n(-3.6, 5.6, -3), n(-1.6, 3.5, -2.8), n(0.4, 3.1, -2.8), n(2.2, 3.6, -2.7), n(3.6, 5.6, -3)]), quality === "low" ? 34 : 62, 0.1, 5)
  dressing.add(fore.group)
  const hang = (x: number, z: number, len: number) => new THREE.LineCurve3(n(x, 6.3, z), n(x, 6.3 - len, z))
  const hallCount = quality === "low" ? 10 : 22
  for (const [x, z, len] of [[-4.3, -9, 3.2], [4.3, -9, 2.6], [-4.3, -22, 2.9], [4.3, -22, 3.2], [-4.3, -35, 3], [4.3, -35, 2.8]] as const) {
    dressing.add(buildStrand(mats, hang(x + Math.sign(x) * -0.6, z, len), hallCount, 0.085).group)
  }
  const swag = (x0: number, x1: number, y: number, z: number) => new THREE.CatmullRomCurve3([n(x0, y + 2, z), n((x0 + x1) / 2, y, z), n(x1, y + 2, z)])
  for (const z of [-46, -92]) {
    for (const [a, b] of [[-21, -7], [-7, 7], [7, 21]]) {
      dressing.add(buildStrand(mats, swag(a, b, 2.9, z), quality === "low" ? 20 : 44, 0.11, 4).group)
    }
  }

  // ── Kolam on the courtyard floor ──
  const kolamTex = kolamTexture()
  const kolam = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 13),
    new THREE.MeshStandardMaterial({ map: kolamTex, transparent: true, roughness: 0.9, depthWrite: false }),
  )
  kolam.rotation.x = -Math.PI / 2
  kolam.position.set(0, 0.06, -63)
  dressing.add(kolam)

  // ── The ceremonial textile ──
  const texTile = textileTexture()
  const clothU = { uFade: { value: 0 }, uFadeColor: { value: c(PALETTE.blush) } }
  const withFade = (m: THREE.MeshStandardMaterial) => {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, clothU)
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uFade; uniform vec3 uFadeColor;")
        .replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, uFadeColor, uFade);")
    }
    return m
  }
  const clothFront = withFade(new THREE.MeshStandardMaterial({ map: texTile, roughness: 0.46, metalness: 0.05, side: THREE.FrontSide, emissive: "#5a0814", emissiveIntensity: 0.5 }))
  const clothBack = withFade(new THREE.MeshStandardMaterial({ map: texTile, color: "#f0c8ca", roughness: 0.7, side: THREE.BackSide, emissive: "#5a0814", emissiveIntensity: 0.5 }))
  const clothPath = new THREE.CatmullRomCurve3([n(-20, 9.6, -43), n(-9, 7.2, -50), n(6, 6.6, -57), n(11, 6, -67), n(1, 6.1, -74), n(-5.5, 5.8, -79), n(-3.4, 7.4, -85.6), n(4, 7.8, -85.8), n(16, 10, -88)])
  const textile = buildTextile(clothPath, 3, quality === "low" ? 110 : 240, quality === "low" ? 8 : 18, clothFront, clothBack)
  dressing.add(textile.group)

  // ── The photographic keepsake ──
  const keepsake = new THREE.Group()
  keepsake.position.set(0, 2.5, -84)
  dressing.add(keepsake)
  const PAGE_W = 3.2
  const PAGE_H = 4.4
  /** Clears the frame at every aspect by the time the camera is close. */
  const COVER_LIFT = 6.2
  // The page ends exactly the HTML ivory on screen, after the film's tone mapping.
  const ivoryShown = displayedAs(PALETTE.ivory)
  const pageMat = new THREE.MeshBasicMaterial({ color: ivoryShown.clone(), toneMapped: false })
  const page = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_W * 1.8, PAGE_H * 1.8), pageMat)
  page.scale.set(1 / 1.8, 1 / 1.8, 1)
  page.position.z = 0.09
  keepsake.add(page)
  const backing = new THREE.Mesh(new THREE.BoxGeometry(PAGE_W + 0.2, PAGE_H + 0.2, 0.16), mats.ivoryCard)
  backing.castShadow = shadow
  keepsake.add(backing)
  const coverTex = canvasTexture(640, 880, g => drawCover(g, copy, null))
  const coverEdge = mats.ivoryCard
  const coverFront = new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.75 })
  const coverPrint = new THREE.Group()
  coverPrint.position.z = 0.16
  const cover = new THREE.Mesh(new THREE.BoxGeometry(PAGE_W + 0.2, PAGE_H + 0.2, 0.09), [coverEdge, coverEdge, coverEdge, coverEdge, coverFront, coverEdge])
  cover.castShadow = shadow
  coverPrint.add(cover)
  keepsake.add(coverPrint)
  // Fonts and the photo may arrive late; redraw then. A photo that cannot load (or has no CORS) leaves the typographic cover.
  void document.fonts?.ready.then(() => {
    drawCover(coverTex.image.getContext("2d"), copy, null)
    coverTex.needsUpdate = true
    invalidate()
    if (!copy.photo) return
    const im = new Image()
    im.crossOrigin = "anonymous"
    im.onload = () => {
      try {
        const g = coverTex.image.getContext("2d") as CanvasRenderingContext2D
        drawCover(g, copy, im)
        g.getImageData(0, 0, 1, 1)
        coverTex.needsUpdate = true
        invalidate()
      } catch {
        drawCover(coverTex.image.getContext("2d"), copy, null)
      }
    }
    im.src = copy.photo
  })

  // ── Light: one soft daylight the whole way, with warm lamps as accents ──
  const hemi = new THREE.HemisphereLight("#fffaf2", "#d9c8b0", 1.7)
  scene.add(hemi)
  // A low, warm Madurai sun.
  const sun = new THREE.DirectionalLight("#ffe4bd", 3.1)
  sun.position.set(-70, 110, 50)
  sun.target.position.set(0, 0, -20)
  if (shadow) {
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(quality === "high" ? 4096 : 2048)
    Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 340 })
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.06
    sun.shadow.radius = 4
  }
  scene.add(sun, sun.target)
  const hallLights = ([[-3, -14], [3, -24], [-2, -33]] as const).slice(0, quality === "low" ? 2 : 3).map(([x, z]) => {
    const p = new THREE.PointLight("#ffc98a", 0, 26, 1.5)
    p.position.set(x, 2.6, z)
    scene.add(p)
    return p
  })

  // Sky colour per story beat: warm paper, clear morning, then the studio's ivory.
  const skyStops: [number, string, string][] = [
    [0, "#f6ecdd", "#fbf4ea"],
    [13, "#e4eef5", "#fbf3e8"],
    [24, "#cfe4f4", "#fdf3e6"],
    [33, "#e6eef3", "#fdf5ec"],
    [37, "#f8f1ee", PALETTE.blush],
    [39.5, PALETTE.ivory, PALETTE.ivory],
  ]
  const ca = new THREE.Color()
  const cb = new THREE.Color()
  const paint = (t: number, idx: 1 | 2, out: THREE.Color) => {
    let i = 0
    while (i < skyStops.length - 2 && t >= skyStops[i + 1][0]) i++
    const a = skyStops[i]
    const b = skyStops[i + 1]
    // The final ivory is the tone-mapping-corrected one, so sky and fog land on the page colour too.
    if (a[idx] === PALETTE.ivory) ca.copy(ivoryShown)
    else ca.set(a[idx])
    if (b[idx] === PALETTE.ivory) cb.copy(ivoryShown)
    else cb.set(b[idx])
    return out.copy(ca).lerp(cb, span(t, a[0], b[0]))
  }

  const camOut = { pos: [0, 0, 0], look: [0, 0, 0] }
  const look = new THREE.Vector3()
  const shadedPage = c("#f3eadf")
  const ivoryPage = ivoryShown

  /** Pose everything for story time `t`. No hidden state: any `t` can be jumped to. */
  const apply = (t: number, camera: THREE.PerspectiveCamera, aspect: number) => {
    cameraAt(t, camOut)
    camera.position.set(camOut.pos[0], camOut.pos[1], camOut.pos[2])
    look.set(camOut.look[0], camOut.look[1], camOut.look[2])
    // Ch. V: the page grows to cover the screen, so the HTML invitation takes over the same ivory surface.
    const cover = span(t, 37.5, 41.5)
    if (cover > 0) {
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const d = Math.min(PAGE_H / (2 * tan), PAGE_W / (2 * tan * aspect)) * 0.96
      camera.position.z = mix(camera.position.z, -84 + d + 0.09, cover)
      camera.position.y = mix(camera.position.y, 2.5, cover)
    }
    camera.near = t < 15 ? 1.5 : 0.12
    camera.far = 900
    camera.updateProjectionMatrix()
    camera.lookAt(look)

    // Sky, fog: darkness to indigo to dawn to the studio's ivory.
    paint(t, 1, skyU.uTop.value)
    paint(t, 2, skyU.uLow.value)
    fog.color.copy(skyU.uLow.value)
    // The sun's halo arrives with the daylight and is gone before the page lands.
    skyU.uHalo.value = span(t, 12, 17) * (1 - span(t, 34, 37))
    fog.density = mix(mix(0.0042, 0.0016, span(t, 13, 20)), 0.0035, span(t, 22, 30))
    fog.density = mix(fog.density, 0.11, span(t, 35, 39))

    // Ch. I–II: light runs along the ornament, the leaves part and become terraces.
    leafU.uTrace.value = mix(-0.1, 1.12, span(t, 2.4, 7.6))
    leafU.uStone.value = span(t, 10, 14)
    leaves.forEach((m, i) => {
      const side = i % 2 ? 1 : -1
      const rank = i >> 1
      const stagger = span(t, 7.2, 11)
      const parted = span(t, 3.6, 6.8)
      const closedY = 0.55 + i * (0.86 + 0.82 * parted)
      const rx = (6 - i) * 0.008 * parted
      const finalH = 0.7 + rank * 1.1
      const h = mix(0.72, finalH, span(t, 10, 13))
      m.scale.set(1, h, 1)
      m.position.set(
        mix(0, side * (12.9 + rank * 5.6), stagger),
        mix(closedY, h / 2, stagger),
        mix(34, 36, stagger),
      )
      m.rotation.set(rx * (1 - stagger), side * mix(0, Math.PI / 2, stagger), 0)
    })
    const stackH = 0.55 + 5 * (0.86 + 0.82 * span(t, 3.6, 6.8))
    cords.visible = t < 8.6
    cords.children.forEach(ch => {
      if (ch.name === "knot") ch.position.y = stackH + 0.8
      else {
        ch.scale.y = stackH + 0.8
        ch.position.y = (stackH + 0.8) / 2
      }
    })
    cords.scale.setScalar(1 - span(t, 7.3, 8.5) * 0.98)
    const keepLeaves = t < 45
    for (const m of leaves) m.visible = keepLeaves

    setPosts(span(t, 8.4, 12.2))
    dressing.visible = t > 14

    // Ch. II: the gateway telescopes up from the desk, crown first, each tier lifted by the one beneath.
    const tiers = gateway.tiers
    const lifts = tiers.map((_, i) => span(t, 8.4 + (tiers.length - 1 - i) * 0.32, 11.4 + (tiers.length - 1 - i) * 0.32))
    // Every tier sits on top of the visible heights of those below it.
    let run = 0
    tiers.forEach((tr, i) => {
      tr.group.position.y = run - (tr.height + 1.6) * (1 - lifts[i])
      tr.group.visible = lifts[i] > 0
      run += tr.height * lifts[i]
    })
    mandapam.position.y = mix(-12, 0, span(t, 10.6, 13.6))
    courtyard.position.y = mix(-8, 0, span(t, 11.4, 14))
    mandapam.visible = t > 9
    courtyard.visible = t > 10

    giantStrand.reveal(span(t, 9.5, 14))
    giantStrand.group.visible = t > 9.5 && t < 18.5
    giant.group.visible = t < 20.5

    // Ch. III: the doors swing on their pivots as the camera nears. Ground becomes slabs.
    const swing = span(t, 15.8, 19.2) * 1.62
    gateway.doors[0].rotation.y = -swing
    gateway.doors[1].rotation.y = swing
    groundMat.opacity = span(t, 15.6, 18.6)
    ground.visible = groundMat.opacity > 0.002
    groundMat.transparent = groundMat.opacity < 0.999
    desk.visible = groundMat.opacity < 0.999

    // Ch. IV: the cloth grows along its path and takes the studio's colour.
    textile.group.visible = t > 23 && t < 41
    if (textile.group.visible) textile.update(t, span(t, 23, 31))
    clothU.uFade.value = span(t, 33, 37.5)

    // Ch. V: the cover lifts away with the scroll, and the page brightens to exact page ivory.
    coverPrint.position.y = span(t, 34.8, 38) * COVER_LIFT
    pageMat.color.copy(shadedPage).lerp(ivoryPage, span(t, 33.8, 37.8))
    const quiet = 1 - span(t, 36, 39)
    fore.group.visible = t > 15 && t < 25

    // Daylight stays steady; only the lamps' warmth and the final ivory change it.
    // Less flat fill and a stronger sun on the way, so stone gets shape and real shadows;
    // both meet the original landing values (hemi 2.7, no sun) exactly as before.
    hemi.intensity = mix(1.05, 2.7, span(t, 35, 39))
    sun.intensity = 3.1 * quiet
    scene.environmentIntensity = mix(0.75, 1, span(t, 28, 38))
    for (const p of hallLights) p.intensity = span(t, 18, 21) * (1 - span(t, 26, 29)) * 16
    poolMat.opacity = 0.2 * span(t, 18, 21) * quiet
    kolam.visible = t > 20

    // Flames are alive but calm: no flicker that could read as flashing.
    for (const f of flames) {
      const s = 1 + Math.sin(t * 2 + f.phase) * 0.03
      f.core.scale.set(0.06 * s, 0.12 * s, 1)
      f.core.position.y = 0.74 + 0.005 * Math.sin(t * 3 + f.phase)
      f.halo.scale.setScalar(0.17 * s)
    }
  }

  const dispose = () => {
    scene.traverse(o => {
      const m = o as THREE.Mesh
      m.geometry?.dispose?.()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      for (const each of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        const anyMat = each as THREE.MeshStandardMaterial
        anyMat.map?.dispose()
        each.dispose()
      }
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose()
    })
    for (const d of disposables) d.dispose()
    groove.dispose()
    order.dispose()
    envMesh.geometry.dispose()
    ;(envMesh.material as THREE.Material).dispose()
  }

  return { scene, apply, dispose }
}

function Director({ clock, quality, copy, onReady, onError }: FilmProps) {
  const gl = useThree(s => s.gl)
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera
  const invalidate = useThree(s => s.invalidate)
  const setDpr = useThree(s => s.setDpr)
  const size = useThree(s => s.size)
  const world = useMemo(() => buildScene(gl, quality, copy, invalidate), [gl, quality, copy, invalidate])
  const dpr = useThree(s => s.viewport.dpr)
  const cinema = useMemo(() => createCinema(gl, world.scene, camera, quality, MADURAI_LOOK), [gl, world, camera, quality])
  useEffect(() => () => cinema.dispose(), [cinema])
  useEffect(() => {
    cinema.setSize(size.width, size.height, dpr)
    invalidate()
  }, [cinema, size, dpr, invalidate])

  useEffect(() => {
    camera.fov = size.width / size.height < 0.8 ? 64 : 38
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size, invalidate])

  useEffect(() => {
    const off = clock.subscribe(() => invalidate())
    return () => {
      off()
    }
  }, [clock, invalidate])

  useEffect(() => {
    const canvas = gl.domElement
    const lost = (e: Event) => {
      e.preventDefault()
      onError()
    }
    canvas.addEventListener("webglcontextlost", lost)
    return () => canvas.removeEventListener("webglcontextlost", lost)
  }, [gl, onError])

  useEffect(() => () => world.dispose(), [world])

  // Pose first, render, then report ready after the first frame has really drawn.
  const perf = useMemo(() => ({ frames: 0, time: 0, level: 0, last: 0, told: false }), [])
  useFrame(({ camera: cam, size: s }) => {
    world.apply(clock.time, cam as THREE.PerspectiveCamera, s.width / s.height)
    // The filmic look eases away as the page covers the screen, so the HTML invitation takes over the plain render.
    cinema.render(1 - span(clock.time, 37.5, 41.5), Math.floor(clock.time * 24))
    if (!perf.told) {
      perf.told = true
      onReady()
    }
    // If frames run slow, lower the pixel ratio: fewer pixels, same film.
    const now = performance.now()
    if (clock.state === "playing" && clock.time !== clock.target && perf.last) {
      perf.time += now - perf.last
      perf.frames++
      if (perf.frames >= 60) {
        if (perf.time / perf.frames > 42 && perf.level < 2) {
          perf.level++
          setDpr(perf.level === 1 ? Math.min(1.25, window.devicePixelRatio) : 0.85)
        }
        perf.frames = 0
        perf.time = 0
      }
    }
    perf.last = now
  }, 1)

  return null
}

export interface FilmProps {
  clock: MasterClock
  quality: Quality
  copy: FilmCopy
  onReady: () => void
  onError: () => void
}

export default function Film(props: FilmProps) {
  const dpr: [number, number] = props.quality === "high" ? [1, 2] : props.quality === "medium" ? [1, 1.5] : [0.85, 1]
  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      shadows={props.quality !== "low"}
      // Antialiasing happens in the film pipeline's multisampled buffer instead.
      gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
      camera={{ fov: 38, position: [0, 20, 90], near: 1.5, far: 900 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = 1
      }}
      style={{ position: "absolute", inset: 0 }}
      aria-hidden="true"
    >
      <Director {...props} />
    </Canvas>
  )
}
