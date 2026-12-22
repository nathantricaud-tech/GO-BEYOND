import { palettes, season, type Look } from "./model";

export type Pose =
  | "idle"
  | "wave"
  | "joy"
  | "walk"
  | "run"
  | "rest"
  | "water"
  | "squat"
  | "press"
  | "plank"
  | "curl"
  | "breathe"
  | "warm"
  | "stretch"
  | "pull"
  | "bench"
  | "push"
  | "crunch"
  | "cook"
  | "think"
  | "surprise";
type Ctx = CanvasRenderingContext2D;
const ink = "#100f2a",
  white = "#fffce9",
  gold = "#ffcb58",
  pink = "#ff6797",
  ice = "#7bffed";
export function pen(c: Ctx) {
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  function line(x: number, y: number, X: number, Y: number, d: number, color: string) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - X), Math.abs(y - Y))));
    for (let i = 0; i <= n; i++)
      box(x + ((X - x) * i) / n - d / 2, y + ((Y - y) * i) / n - d / 2, d, d, color);
  }
  function oval(x: number, y: number, w: number, h: number, color: string) {
    for (let i = -h; i <= h; i++) {
      const k = Math.round(w * Math.sqrt(1 - (i * i) / (h + 0.35) ** 2));
      box(x - k, y + i, k * 2 + 1, 1, color);
    }
  }
  function gem(x: number, y: number, w: number, h: number, col: string) {
    for (let i = -h; i <= h; i++) {
      const k = Math.round(w * (1 - Math.abs(i) / h));
      box(x - k, y + i, 2 * k + 1, 1, col);
    }
  }
  function plate(x: number, y: number, w: number, h: number, col: string, r = 2) {
    box(x + r, y, w - 2 * r, h, col);
    box(x, y + r, w, h - 2 * r, col);
    if (r > 1) box(x + 1, y + 1, w - 2, h - 2, col);
  }
  function star(x: number, y: number, d: number, col: string) {
    box(x - d, y, d * 2 + 1, 1, col);
    box(x, y - d, 1, d * 2 + 1, col);
    box(x, y, 1, 1, white);
  }
  return { box, line, oval, gem, plate, star };
}
// A 64-unit rig. Feet and hands have world targets, equipment inherits the head and spine transforms.
export function paint(c: Ctx, look: Look, t: number, pose: Pose = "idle", weather = season()) {
  const { robot: r, stage: v, gear: g } = look;
  const { box: b, line: l, oval: o, gem, plate, star } = pen(c);
  const [hi, mid, lo, shade, light] =
    g.skin === "mint"
      ? ["#d7ffec", "#64e6c6", "#28928d", "#2b516e", "#ffdb76"]
      : g.skin === "ruby"
        ? ["#ffafbc", "#ff6077", "#bc3270", "#50234e", "#ffe3ae"]
        : g.skin === "prism"
          ? ["#edfbff", "#8ff1fb", "#aa64ef", "#4a307e", "#ffe077"]
          : palettes[r];
  const titan = r === "Titan",
    nova = r === "Nova",
    gaia = r === "Gaia",
    fire = r === "Volcan",
    ghost = r === "Phantom",
    frost = r === "Frost";
  const running = pose === "run",
    breathing = pose === "breathe",
    lifting = pose === "curl";
  const speed = breathing
    ? 0.26
    : lifting
      ? Math.PI / 19
      : pose === "run"
        ? Math.PI / 7
        : pose === "rest"
          ? 0.16
          : ["push", "warm", "stretch", "squat", "press", "pull", "bench", "crunch"].includes(pose)
            ? 0.205
            : 0.31;
  const wave = Math.sin(t * speed + (running ? Math.PI / 2 : 0)),
    u = (wave + 1) / 2,
    drift = Math.sin(t * 0.21);
  const rest = pose === "rest" || breathing,
    pull = pose === "pull",
    push = pose === "push" || pose === "plank",
    squat = pose === "squat",
    press = pose === "press",
    curl = pose === "warm" || lifting,
    bench = pose === "bench",
    sit = pose === "crunch";
  const jog = pose === "run" || pose === "walk",
    dance = g.move === "dance" && pose === "idle";
  const step = jog || (titan && pose === "idle") || dance;
  const jump = pose === "joy" || pose === "surprise";
  const sides = [-1, 1];
  const floating = (nova || ghost) && !breathing && !jog && !squat && !curl && !press;
  const y = breathing
    ? 3 + u * 4
    : running
      ? -2 - 3 * Math.abs(wave)
      : squat
        ? 11 * u
        : curl || press
          ? 0
          : rest
            ? 5
            : pull
              ? 3 - u * 13
              : push
                ? pose === "plank"
                  ? 4
                  : 1 + 9 * u
                : bench
                  ? 3
                  : sit
                    ? 13 - 9 * u
                    : jump
                      ? -Math.abs(wave) * 7
                      : step
                        ? -Math.abs(wave) * 2
                        : floating
                          ? -4 + 3 * drift
                          : fire
                            ? -4 * Math.abs(wave)
                            : gaia
                              ? drift
                              : wave;
  const x = running
    ? 2
    : breathing || lifting
      ? 0
      : push
        ? 6
        : bench
          ? -7
          : sit
            ? -10 + 9 * u
            : pose === "stretch"
              ? wave * 5
              : frost
                ? drift * 4
                : ghost && t % 36 === 5
                  ? -3
                  : dance
                    ? wave * 3
                    : 0;
  const angle = push ? 1.26 + 0.12 * u : bench ? -Math.PI / 2 : sit ? -1.26 + u * 0.88 : 0;
  const head = gaia ? -8 : titan ? -10 : fire ? -5 : nova ? -9 : -7;
  const eye = head + (gaia ? 2 : titan ? 0 : 1);
  const width = titan ? 14 : gaia ? 11 : fire ? 12 : ghost ? 9 : 8;
  function shell(x: number, y: number, w: number, h: number, r = 2) {
    plate(x - 1, y - 1, w + 2, h + 2, ink, r);
    plate(x, y, w, h, shade, r);
    plate(x + 1, y, w - 2, h - 3, lo, r);
    plate(x + 1, y, w - 3, h - 5, mid, r);
    b(x + 2, y, w - 5, 2, hi);
    b(x + 2, y + 2, 2, Math.max(1, h - 8), hi);
    b(x + 3, y, 3, 1, white);
  }
  function joint(x: number, y: number, X: number, Y: number, w = 6) {
    l(x, y, X, Y, w + 2, ink);
    l(x, y, X, Y, w, shade);
    l(x - 1, y - 1, X - 1, Y - 1, 2, lo);
  }
  function leaf(x: number, y: number, d: number) {
    l(x, y, x + 7 * d, y - 5, 5, ink);
    l(x, y, x + 7 * d, y - 5, 4, "#4bb972");
    l(x, y - 1, x + 6 * d, y - 6, 2, "#c6f97d");
  }
  function bloom(x: number, y: number) {
    for (const d of sides) {
      o(x + d * 2, y, 2, 1, pink);
      o(x, y + d * 2, 1, 2, "#ffafc4");
    }
    b(x - 1, y - 1, 3, 3, gold);
  }
  function crystal(x: number, y: number, h: number) {
    gem(x, y, 5, h, ink);
    gem(x, y, 4, h - 2, mid);
    gem(x - 1, y - 2, 2, h - 4, hi);
    l(x, y, x, y + h - 4, 1, lo);
  }
  o(0, 26, 19, 3, "#100e315c");
  if (bench) {
    plate(-29, 15, 50, 6, ink);
    b(-28, 16, 48, 3, lo);
    b(-27, 15, 46, 2, hi);
    for (const d of sides) b(d * 16 - 4, 20, 4, 7, ink);
  }
  if (push || sit) {
    b(-32, 26, 64, 2, mid);
    b(-28, 26, 32, 1, hi);
  }
  if (pull) {
    for (const d of sides) {
      b(d * 30 - 3, -26, 6, 53, ink);
      b(d * 30 - 2, -25, 4, 49, lo);
      b(d * 30 - 2, -23, 1, 44, hi);
      for (let j = 0; j < 7; j++) b(d * 30, -18 + j * 6, 1, 2, ink);
      plate(d * 30 - 6, 24, 12, 4, ink);
    }
    plate(-34, -26, 68, 6, ink);
    b(-32, -25, 64, 3, hi);
    b(-31, -25, 62, 1, white);
  }
  if (dance) {
    const tiles = [ice, gold, pink, hi];
    for (let i = 0; i < 8; i++) {
      const col = tiles[(Math.floor(t / 3) + i) % 4];
      b(i * 7 - 27, 26 + (i % 2), 6, 2, col);
    }
    for (const d of sides) {
      const X = 25 * d,
        Y = -4 - ((t + 8 * d + 16) % 20);
      o(X, Y, 3, 2, pink);
      b(X + 2, Y - 7, 2, 7, gold);
      b(X + 2, Y - 7, 5, 2, ice);
    }
  }
  if (g.skin === "prism") {
    const ray = [gold, pink, "#ab84ff", "#5a9cff", ice];
    for (const d of sides)
      for (let k = 0; k < 5; k++) {
        const X = d * (25 + Math.sin(k * 0.7 + t * 0.18) * 5),
          Y = -15 + 7 * k + 3 * wave;
        gem(X, Y, 4, 6, ink);
        gem(X, Y, 3, 5, ray[k]);
        gem(X - 1, Y - 1, 1, 3, white);
        if ((k + Math.floor(t / 4)) % 5 === 0) star(X, Y, 3, white);
      }
  }
  if (g.skin === "prism" || g.aura === "comet") {
    for (const d of sides)
      for (let k = 0; k < 8; k++) {
        const a = t * 0.08 + k * 0.091,
          xx = d * Math.cos(a) * 29,
          yy = d * Math.sin(a) * 22 - 3;
        gem(xx, yy, k === 7 ? 4 : 1, k === 7 ? 5 : 1, [pink, gold, ice, white][k % 4]);
        if (k === 7) star(xx, yy, 3, gold);
      }
  }
  if (g.aura === "halo") {
    o(x, y - 25, 17, 5, ink);
    o(x, y - 25, 16, 4, gold);
    o(x, y - 25, 13, 2, shade);
    star(x + 11 * wave, y - 28, 3, white);
  }
  if (g.aura === "halo")
    for (let i = 0; i < 42; i++) {
      const a = i * 0.15 + t * 0.035;
      star(28 * Math.cos(a), 30 * Math.sin(a) - 3, i % 6 === 0 ? 2 : 0, i % 3 ? light : gold);
    }
  for (let i = 0; i < (g.aura ? 11 : running || lifting || breathing ? 0 : 5); i++) {
    const a = t + i * 13,
      xx = (i % 2 ? 1 : -1) * (20 + Math.sin(a * 0.2) * 5);
    const yy = 21 - (a % 40);
    if (fire || g.aura === "sparks") {
      b(xx, yy, 2, 3, mid);
      b(xx, yy + 1, 1, 2, gold);
    } else if (ghost) b(xx, yy, a % 8, 1, i % 2 ? pink : ice);
    else if (gaia) gem(xx, -yy, 2, 1, hi);
    else star(xx, yy, a % 17 < 5 ? 2 : 1, light);
    if (g.aura === "comet") l(xx, yy, xx - 3, yy + 4, 1, gold);
  }
  // Propulsion, wing modules and robot-specific upgrades.
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (angle) {
    c.rotate(angle);
    c.scale(0.65, 0.76);
  }
  for (const d of sides) {
    c.save();
    c.scale(d, 1);
    // Evolved back plates retain their outline when the item on top changes.
    if (v === 4) {
      if (fire) {
        for (let i = 0; i < 3; i++) {
          const sx = 12 + i * 6,
            top = -19 + 4 * i + Math.round(Math.sin(t * 0.5 + i) * 2);
          gem(sx, top + 6, 6, 12, ink);
          gem(sx, top + 6, 5, 10, lo);
          gem(sx, top + 4, 3, 7, mid);
          gem(sx - 1, top + 3, 1, 4, light);
          b(sx + 1, top - 6 - ((t + i * 3) % 6), 2, 2, gold);
        }
      } else if (titan) {
        shell(15, -19, 12, 26);
        shell(17, -23, 8, 6);
        for (let j = 0; j < 3; j++) {
          b(18, -15 + j * 4, 7, 3, ink);
          b(19, -15 + j * 4, Math.round(3 + 2 * Math.sin(j + t * 0.45)), 2, light);
        }
        b(17, -23, 8, 2, t % 20 < 9 ? gold : white);
        shell(23, 2, 7, 14);
      } else if (gaia) {
        const lift = Math.round(drift * 2);
        l(10, 4, 23, -14 + lift, 5, shade);
        leaf(21, -13 + lift, 1);
        leaf(19, -17 + lift, -1);
        for (let j = 0; j < 3; j++) bloom(15 + j * 6, -21 + j * 5 + lift);
        gem(24 + wave * 3, ((t * 0.6) % 36) - 16, 2, 3, pink);
      } else if (nova) {
        for (let j = 0; j < 42; j++) {
          const a = j * 0.15,
            xx = 28 * Math.cos(a),
            yy = 11 * Math.sin(a) - xx * 0.55;
          b(xx, yy, 2, 1, j % 5 ? mid : white);
        }
        const orbit = 0.1 * t,
          xx = 27 * Math.cos(orbit),
          yy = 11 * Math.sin(orbit) - xx * 0.55;
        o(xx, yy, 5, 5, ink);
        o(xx, yy, 4, 4, light);
        star(xx, yy, 2, white);
      } else if (frost) {
        for (let j = 0; j < 3; j++) {
          const xx = 12 + j * 7,
            yy = -16 + j * 6;
          crystal(xx, yy, 13 - j);
          if ((t + j * 8) % 24 < 8) star(xx, yy - 6, 3, white);
        }
        crystal(27, 11, 9);
      } else {
        const shift = (t + 3 * d) % 9 === 0 ? 3 : 0;
        for (let j = 0; j < 3; j++) {
          const xx = 13 + 5 * j + shift;
          l(xx, -26 + 3 * j, xx + 4, 10 + 3 * j, 5, ink);
          l(xx, -26 + 3 * j, xx + 4, 10 + 3 * j, 3, shade);
          b(xx, -26 + 3 * j, 2, 5, j % 2 ? ice : pink);
          b(xx - 1, -23 + ((t + j * 4) % 24), 7, 1, light);
        }
      }
    }
    if (v >= 2) {
      if (fire) {
        gem(13, -6, 5, 12, ink);
        gem(13, -7, 4, 10, mid);
        gem(13, -8, 2, 6, gold);
      }
      if (titan) {
        shell(11, -12, 8, 22);
        b(12, -14, 6, 3, ink);
        b(14, -14, 2, 2, light);
      }
      if (gaia) {
        leaf(11, -6, 1);
        bloom(19, -12);
      }
      if (nova) {
        gem(19, -9, 4, 6, ink);
        star(19, -9, 3, light);
      }
      if (frost) crystal(15, -3, 14);
      if (ghost) {
        l(8, 5, 18, -16, 8, ink);
        l(8, 5, 18, -16, 4, lo);
        l(10, 4, 20, -16, 1, light);
      }
    }
    if (v >= 3)
      for (let k = 0; k < v - 1; k++) {
        const yy = k * 6;
        if (gaia) leaf(15, yy, 1);
        else if (frost) crystal(20 + k, yy, 8);
        else if (titan) {
          shell(17, yy - 5, 9, 8);
          b(22, yy - 2, 4, 1, light);
        } else if (nova) gem(24, yy - 5, 3, 4, light);
        else {
          l(10, 9 + yy, 25, -5 + yy, 5, ink);
          l(10, 9 + yy, 25, -5 + yy, 3, mid);
          l(13, 7 + yy, 25, -5 + yy, 1, light);
        }
      }
    if (g.back === "pack") {
      plate(14, -7, 11, 21, ink);
      plate(15, -6, 9, 18, "#873e58");
      b(15, -6, 7, 4, "#ff995d");
      plate(17, 1, 8, 9, ink);
      b(18, 2, 6, 6, "#d96054");
      b(19, 3, 4, 2, gold);
    }
    if (g.back === "jet") {
      const j = 21,
        burn = 4 + Math.round(Math.abs(wave) * 6);
      gem(j, 13, 5, burn + 4, "#f06065");
      gem(j, 11, 3, burn, gold);
      gem(j, 10, 1, burn - 1, white);
      plate(j - 6, -12, 12, 22, ink);
      gem(j, -12, 5, 7, ink);
      gem(j, -12, 4, 5, pink);
      plate(j - 5, -10, 10, 17, "#475482");
      b(j - 4, -9, 4, 14, "#dceaff");
      b(j - 3, -9, 1, 11, white);
      for (const row of [-7, 3, 7]) b(j - 5, row, 10, 2, row === 7 ? ice : gold);
      b(j + 1, -3, 3, 4, ice);
    }
    if (g.back === "wings") {
      // Segmented, gilt flight feathers with a separate moving leading edge.
      for (let i = 4; i >= 0; i--) {
        const X = 32 - i * 2,
          Y = -20 + i * 8 + wave * 3;
        l(10, 4 + i * 2, X, Y, 7, ink);
        l(10, 4 + i * 2, X, Y, 5, "#5845b0");
        l(12, 3 + i * 2, X, Y - 1, 3, i % 2 ? ice : "#e4faff");
        l(12, 2 + i * 2, X, Y - 2, 1, white);
        b(X - 1, Y - 3, 3, 2, gold);
      }
      l(13, 2, 23, -12 + wave * 3, 4, ink);
      l(13, 2, 23, -12 + wave * 3, 2, gold);
      gem(22, -9 + wave * 3, 4, 6, ink);
      gem(22, -9 + wave * 3, 3, 5, gold);
      gem(22, -9 + wave * 3, 2, 3, pink);
    }
    c.restore();
  }
  c.restore();
  // The supporting boot travels back along the belt. The other heel folds up before landing.
  if (running) {
    for (const d of sides) {
      const swing = d * wave,
        lift = Math.max(0, -d * Math.sin(t * speed));
      const hx = x + 4 * d,
        hy = y + 11,
        kx = hx + 3 + 8 * swing + 4 * lift,
        ky = hy + 8 - 3 * lift - 3 * swing;
      const fx = hx + 13 * swing - 6 * lift,
        fy = 23 - 10 * lift - 2 * Math.abs(wave);
      joint(hx, hy, kx, ky, 5);
      joint(kx, ky, fx, fy, 4);
      o(kx, ky, 3, 3, ink);
      b(kx - 1, ky - 1, 3, 2, d === 1 ? hi : mid);
      shell(fx - 4, fy - 3, 11, 7);
      b(fx - 4, fy + 2, 11, 2, d === 1 ? light : mid);
      b(fx + 3, fy, 3, 1, white);
    }
  }
  // Articulated legs.
  if (!running)
    for (const d of sides) {
      const stride = step ? wave * d * 5 : 0;
      const fx = push
        ? -27 + d * 3
        : bench
          ? 23 + d * 4
          : sit
            ? 22 + d * 4
            : x + d * (rest || squat ? 11 : 7) + stride;
      const fy =
        push || bench || sit ? 23 : rest ? 22 : 22 - Math.max(0, stride * 0.9) + (pull || jump ? y : 0);
      if (!floating || push || sit || bench || pull) {
        const hipX = x - 11 * Math.sin(angle) + d * 4 * Math.cos(angle),
          hipY = y + 11 * Math.cos(angle);
        const kneeX = squat ? d * (10 + u * 7) : bench ? fx - 3 : (fx + hipX) / 2 + (sit ? 5 : 0),
          kneeY = sit ? 5 : bench ? 7 : (fy + hipY) / 2;
        joint(hipX, hipY, kneeX, kneeY);
        joint(kneeX, kneeY, fx, fy, 5);
        if (!squat || u > 0.35) {
          o(kneeX, kneeY, 3, 3, ink);
          b(kneeX - 1, kneeY - 1, 3, 3, mid);
        }
        if (frost) {
          crystal(fx, fy - 2, 6);
          b(fx - 6, fy + 2, 13, 2, hi);
        } else shell(fx - (titan ? 6 : 5), fy - 4, titan ? 12 : 10, 8);
      }
    }
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (angle) c.rotate(angle);
  if (nova) {
    gem(0, 8, 10, 13, ink);
    gem(0, 7, 8, 11, lo);
    gem(0, 17, 3, 6, light);
  } else if (ghost) {
    for (let i = 0; i < 18; i++) {
      const w = 11 - i * 0.38;
      b(-w + Math.sin(i * 0.27 + t * 0.29) * i * 0.25, 3 + i, w * 2, 1, i < 11 ? shade : lo);
    }
    for (const d of sides) gem(d * 5, 17 + d * wave * 2, 3, 6, lo);
  } else if (gaia) {
    o(0, 7, 12, 11, ink);
    o(0, 7, 11, 10, lo);
    o(-1, 6, 9, 8, mid);
    o(0, 8, 6, 6, "#ffebae");
  } else if (frost) {
    gem(0, 6, 13, 13, ink);
    gem(0, 5, 12, 12, mid);
    gem(0, 5, 8, 10, lo);
  } else shell(-width, 0, width * 2, 17);
  if (!gaia) {
    plate(-7, 4, 14, 9, shade);
    b(-6, 5, 12, 1, lo);
  }
  gem(0, 9, 4, 4, ink);
  gem(0, 9, 3, 3, light);
  b(-1, 7, 2, 2, white);
  if (v >= 3)
    for (const d of sides) {
      l(d * 10, 4, d * 4, 13, 3, hi);
      b(d * 8 - 1, 8, 3, 2, light);
    }
  for (const d of sides) {
    if (fire) {
      l(6 * d, 13, 10 * d, 9, 2, mid);
      l(10 * d, 9, 9 * d, 5, 1, gold);
    }
    if (titan) {
      for (let j = 0; j < 3; j++) b(9 * d - 1, 7 + 2 * j, 4, 1, ink);
      b(d * 10, 5, 2, 1, gold);
    }
    if (gaia) {
      gem(d * 7, 10, 2, 3, hi);
      b(d * 7, 10, 1, 2, shade);
    }
    if (ghost) {
      l(11 * d, 4, 4 * d, 16, 2, mid);
      b(5 * d, 14, 2, 3, pink);
    }
    if (frost) l(d * 10, 6, d * 2, 16, 1, white);
    if (nova) {
      gem(6 * d, 9, 2, 3, hi);
      b(d * 6, 9, 1, 2, white);
    }
    if (g.skin === "prism") {
      for (let i = 0; i < 4; i++)
        l((11 - i) * d, 4 + 2 * i, (8 - i) * d, 7 + 2 * i, 2, [ice, gold, pink, white][i]);
    }
  }
  if (v >= 2) {
    for (const d of sides) {
      const offset = fire ? 7 : gaia ? 5 : 6;
      l(offset * d, 5, (offset + 2) * d, 11, 2, ink);
      l(offset * d, 5, (offset + 2) * d, 9, 1, hi);
      b(d * offset - 1, 12, 3, 2, light);
    }
    if (titan) {
      b(-7, 15, 14, 2, ink);
      for (let i = 0; i < 4; i++) b(i * 3 - 5, 15, 2, 1, gold);
    }
    if (fire) gem(0, 14, 2, 4, gold);
    if (gaia) bloom(4, 14);
    if (ghost) l(-5, 17, 7, 10, 2, pink);
    if (frost) gem(0, 16, 3, 6, hi);
    if (nova) star(0, 9, 5, white);
  }
  // Helmet silhouettes and face panels.
  if (gaia) {
    o(0, head, 17, 13, ink);
    o(0, head, 16, 12, lo);
    o(-1, head - 2, 15, 10, mid);
    o(-2, head - 3, 13, 9, hi);
    leaf(0, -20, -1);
    leaf(0, -19, 1);
    bloom(11, -16);
  } else if (titan) {
    shell(-12, head - 8, 24, 17);
    for (const d of sides) {
      shell(d * 16 - 6, -6, 12, 14);
      b(d * 16 - 4, 0, 8, 2, light);
      b(d * 16 - 3, 3, 6, 1, ink);
    }
    b(-5, -6, 10, 4, shade);
    for (let i = -3; i < 5; i += 2) b(i, -5, 1, 3, ink);
  } else if (fire) {
    plate(-15, -15, 30, 18, ink, 4);
    plate(-14, -14, 28, 16, shade, 4);
    for (const d of sides) {
      gem(9 * d, -13, 6, 10, ink);
      gem(9 * d, -13, 5, 8, lo);
      l(d * 10, -17, d * 6, -12, 2, mid);
      l(d * 6, -12, d * 10, -9, 2, light);
    }
    gem(0, -15, 6, 9, mid);
    gem(1, -17, 3, 5, gold);
    gem(0, -16, 1, 3, white);
  } else if (nova) {
    o(0, head, 14, 12, ink);
    o(0, head, 13, 11, lo);
    o(-1, head - 2, 12, 9, mid);
    o(-4, head - 5, 7, 5, hi);
    l(3, -19, 6, -24, 2, ink);
    star(6, -25, 3, gold);
    for (const d of sides) {
      o(13 * d, head, 3, 5, ink);
      o(13 * d, head, 2, 4, light);
    }
  } else if (frost) {
    for (let i = -1; i <= 1; i++) crystal(i * 9, -13, 12 - Math.abs(i) * 3);
    gem(0, -5, 17, 12, ink);
    gem(0, -6, 16, 11, mid);
    gem(0, -6, 13, 10, hi);
  } else {
    gem(-2, -8, 17, 16, ink);
    gem(-2, -8, 16, 15, lo);
    l(-1, -18, 12, -21, 5, shade);
    l(4, -17, 14, -20, 1, hi);
    plate(-13, -12, 26, 15, shade, 3);
    l(-12, -7, 0, 4, 3, mid);
    l(0, 4, 12, -7, 3, mid);
  }
  // Contrasting ear modules, visors and side ornaments.
  for (const d of sides) {
    if (titan) {
      plate(d * 15 - 4, -15, 8, 11, ink);
      b(d * 15 - 3, -14, 6, 9, lo);
      b(d * 15 - 2, -13, 4, 2, hi);
      for (let j = 0; j < 3; j++) b(d * 15 - 2, -10 + 2 * j, 4, 1, j === 0 ? gold : ink);
      b(d * 17 - 4, -4, 7, 2, white);
      b(d * 17 + 2, -1, 1, 4, shade);
    } else if (fire) {
      gem(d * 14, -7, 4, 8, ink);
      gem(d * 14, -7, 3, 6, lo);
      l(d * 15, -11, d * 13, -7, 2, mid);
      l(d * 13, -7, d * 15, -4, 1, gold);
      b(8 * d, -15, 2, 2, white);
    } else if (gaia) {
      leaf(12 * d, -7, d);
      b(14 * d, -9, 2, 3, white);
      b(d * 13, -2, 2, 2, pink);
      if (d < 0) bloom(-14, -9);
    } else if (frost) {
      gem(d * 14, -6, 4, 8, ink);
      gem(d * 14, -6, 3, 7, lo);
      gem(d * 14, -8, 2, 4, hi);
      b(d * 14, -11, 1, 5, white);
      l(3 * d, -13, 9 * d, -16, 1, white);
    } else if (nova) {
      l(13 * d, -12, 17 * d, -17, 2, ink);
      gem(17 * d, -17, 2, 3, light);
      b(17 * d, -18, 1, 2, white);
    } else {
      l(9 * d, -12, 16 * d, -16, 4, ink);
      l(9 * d, -13, 16 * d, -17, 2, mid);
      b(14 * d, -16, 3, 1, pink);
      b(12 * d, -1, 3, 2, light);
    }
  }
  if (v >= 2) {
    for (const d of sides) {
      if (fire) {
        l(11 * d, -15, 14 * d, -24, 4, ink);
        l(11 * d, -15, 14 * d, -23, 2, gold);
      }
      if (titan) {
        plate(d * 9 - 3, -22, 7, 6, ink);
        b(d * 9 - 2, -21, 5, 4, lo);
        b(d * 9 - 2, -20, 5, 1, light);
      }
      if (gaia) {
        leaf(8 * d, -15, d);
        bloom(d * 14, -19);
      }
      if (ghost) {
        l(11 * d, -12, 16 * d, -23, 4, ink);
        l(11 * d, -12, 16 * d, -23, 2, light);
      }
      if (nova) {
        gem(d * 11, -20, 3, 5, ink);
        star(d * 11, -20, 2, light);
      }
      if (frost) {
        crystal(d * 12, -16, 10);
        b(12 * d, -23, 1, 4, white);
      }
    }
  }
  const mask = gaia ? 12 : titan ? 10 : 11;
  plate(-mask, eye - 5, mask * 2, 10, ink, 3);
  b(-mask + 3, eye - 4, mask, 1, "#353459");
  for (const d of sides) {
    const xx = d * 5;
    if (rest || t % 47 === 45) b(xx - 2, eye, 5, 1, light);
    else if (g.eyes || jump || pose === "wave") {
      b(xx - 1, eye - 2, 3, 1, light);
      b(xx - 2, eye - 1, 1, 2, light);
      b(xx + 2, eye - 1, 1, 2, light);
    } else if (nova && d === 1) star(xx, eye, 3, light);
    else if (ghost && d === -1) b(xx - 2, eye, 4, 1, light);
    else if (fire || titan) {
      b(xx - 3, eye - 1, 6, 3, light);
      if (fire) b(xx + d * 2 - 1, eye - 2, 3, 2, light);
    } else {
      b(xx - 1, eye - 2, 3, 5, light);
      b(xx - 1, eye - 2, 2, 2, white);
    }
    if (gaia) b(xx + d * 3 - 1, eye + 2, 2, 1, pink);
    if (g.face) {
      plate(xx - 5, eye - 4, 10, 7, g.face === "shades" ? "#271b54" : "#2a9fa9", 2);
      l(xx - 3, eye + 1, xx + 1, eye - 3, 1, white);
      b(-11, eye - 4, 22, 1, gold);
    }
  }
  if (breathing && !g.face) {
    o(0, eye + 2, 2, u > 0.5 ? 2 : 1, hi);
    b(-1, eye + 2, 3, 1, ink);
  } else if (pose === "joy" && !g.face) {
    b(-2, eye + 2, 5, 1, light);
    b(-3, eye + 1, 1, 1, light);
    b(3, eye + 1, 1, 1, light);
  }
  // Half-unit trim becomes a single pixel at the portrait resolution.
  if (!g.face) {
    c.save();
    c.scale(0.5, 0.5);
    for (const d of sides) {
      const pos = 2 * (mask - 2) * d;
      b(pos - 2, eye * 2 - 5, 3, 1, "#88a4db");
      if (!rest && !jump && t % 47 !== 45) b(d * 10 - 1, eye * 2 - 2, 2, 1, white);
      const shellEdge = d * (titan ? 17 : fire ? 14 : 13) * 2;
      if (titan) {
        for (let j = 0; j < 3; j++) b(shellEdge - 2, j * 3 - 5, 5, 1, j === 0 ? white : shade);
      } else if (nova) {
        b(shellEdge - 1, eye * 2 - 3, 1, 6, white);
        b(2 * d, head * 2 - 19, 4, 1, white);
      } else if (gaia) {
        b(20 * d, head * 2 - 10, 2, 2, white);
        b(23 * d, head * 2 - 8, 1, 1, white);
      } else if (ghost) l(8 * d, -28, 20 * d, -31, 1, light);
      else if (frost) l(14 * d, -35, 17 * d, -26, 1, white);
      else l(17 * d, -32, 13 * d, -25, 1, white);
    }
    c.restore();
  }
  if (g.face === "shades") {
    b(-13, eye - 5, 26, 2, gold);
    for (const d of sides) {
      const a = d * 6;
      plate(a - 6, eye - 4, 12, 9, ink);
      plate(a - 5, eye - 3, 10, 7, "#82266f");
      b(a - 4, eye, 8, 3, "#433777");
      l(a - 3, eye + 1, a, eye - 2, 2, pink);
      l(a, eye + 2, a + 4, eye - 2, 1, white);
      b(a - 3, eye + 3, 6, 1, gold);
    }
  }
  if (g.skin === "prism")
    for (const d of sides) {
      gem(d * 13, eye - 2, 3, 6, ink);
      gem(d * 13, eye - 3, 2, 4, gold);
      star(d * 13, eye - 4, 2, ice);
    }
  if (pose === "think") star(18, -22, 3, gold);
  const hatY = head - (titan ? 7 : 10);
  c.save();
  c.translate(0, hatY);
  if (pose === "cook") {
    o(-6, -6, 5, 5, white);
    o(0, -9, 6, 5, white);
    o(6, -6, 5, 5, white);
    b(-8, -6, 16, 8, white);
    b(-8, 0, 16, 2, "#b8c2ee");
  } else if (g.head === "crown") {
    for (let i = -2; i <= 2; i++) {
      const top = i % 2 === 0 ? -10 : -7;
      gem(i * 6, top + 3, 5, 7, ink);
      gem(i * 6, top + 3, 4, 6, "#de7b36");
      gem(i * 6, top + 2, 3, 5, gold);
      gem(i * 6, top + 1, 1, 3, white);
    }
    plate(-14, -5, 28, 9, ink);
    b(-13, -4, 26, 6, "#d47237");
    b(-12, -4, 24, 2, gold);
    b(-12, 1, 24, 1, white);
    for (const d of sides) {
      gem(8 * d, -1, 2, 2, ice);
      star(d * 12, -10, 2 + Math.round(d * wave), white);
    }
    gem(0, -3, 6, 7, ink);
    gem(0, -3, 5, 6, gold);
    gem(0, -3, 3, 4, "#ee407c");
    b(-1, -5, 2, 2, white);
  } else if (g.head === "helmet") {
    shell(-13, -6, 26, 11);
    b(-2, -6, 4, 9, light);
  } else if (g.head === "cap") {
    plate(-9, -5, 18, 8, pink);
    b(-4, 2, 18, 2, gold);
    star(3, -2, 2, white);
  } else if (g.head === "flower") bloom(-7, 0);
  else if (g.head === "sun") {
    o(0, -2, 8, 5, gold);
    b(-14, 1, 28, 3, "#ff996a");
  } else if (g.head === "leaf") leaf(-7, 1, -1);
  else if (g.head === "snow") {
    plate(-9, -6, 18, 9, "#f95c77");
    b(-11, 1, 22, 3, white);
    o(0, -8, 3, 3, white);
  }
  c.restore();
  c.restore();
  if (nova)
    for (let i = 0; i < 48; i++) {
      const a = i * 0.131;
      b(x + Math.cos(a) * 16, y + 11 + Math.sin(a) * 3 + Math.cos(a) * 4, 2, 1, hi);
      if (i === t % 48) star(x + Math.cos(a) * 16, y + 11 + Math.sin(a) * 3 + Math.cos(a) * 4, 2, gold);
    }
  for (const d of sides) {
    let hx = x + d * (width + 4),
      hy = y + 11 + wave * d * 2;
    const sx = angle ? x - 4 * Math.sin(angle) + d * 5 : x + d * width,
      sy = angle ? y + d * 3 : y + 4;
    if (step) {
      hx -= d * wave * 5;
      hy -= d * wave * 6;
    }
    if (running) {
      hx = x + d * (width + 3) - d * wave * 8;
      hy = y + 7 - wave * d * 8;
    }
    if (dance) {
      hx += d * 4;
      hy = y + wave * d * 10;
    }
    if (
      jump ||
      pose === "stretch" ||
      ((pose === "wave" || (g.move === "wave" && pose === "idle")) && d === 1)
    ) {
      hx = x + d * 20 + wave * 3;
      hy = y - 10 + wave * 4;
    }
    if (pull) {
      hx = d * 21;
      hy = -23;
    }
    if (bench) {
      hx = d * 14;
      hy = -9 - 14 * u;
    }
    if (push) {
      hx = 9 + d * 8;
      hy = 23;
    }
    if (sit) {
      hx = x + d * 7;
      hy = y + 4;
    }
    if (rest) {
      hx = x + d * 9;
      hy = 18;
    }
    if (breathing) {
      hx = x + d * 12;
      hy = 16 + 2 * u;
    }
    if (pose === "water" && d === 1) {
      hx = 9;
      hy = 5 - u * 7;
    }
    if (pose === "cook" && d === 1) {
      hx = 17;
      hy = 8 + wave * 3;
    }
    if (squat) {
      hx = d * 13;
      hy = y + 5;
    }
    if (press) {
      hx = d * 21;
      hy = -3 - 20 * u;
    }
    if (curl) {
      hx = d * (22 + 3 * wave);
      hy = 3 - 12 * wave * d;
    }
    if (lifting) {
      // Fixed elbow, one forearm at a time. The weight follows the wrist throughout the arc.
      const bend = 0.46 + 2.55 * (0.5 + 0.5 * d * wave);
      hx = d * (17 + 9 * Math.sin(bend));
      hy = 10 + 12 * Math.cos(bend);
    }
    if (push || pull || curl || press || bench || jog || breathing) {
      const ex = running
          ? sx + 4 * d - d * wave * 7
          : breathing
            ? d * 18
            : lifting
              ? d * 17
              : push
                ? hx - 4 - u * 6
                : bench
                  ? d * (19 - 7 * u)
                  : pull
                    ? d * (20 + 5 * u)
                    : curl
                      ? 18 * d
                      : press
                        ? d * (25 - 6 * u)
                        : sx + d * wave * 6,
        ey = running
          ? y + 13 - 3 * d * wave
          : breathing
            ? y + 10
            : push
              ? (sy + hy) / 2
              : bench
                ? 3 - 12 * u
                : pull
                  ? (sy + hy) / 2 + 4 * u
                  : curl
                    ? y + 10
                    : press
                      ? 7 - 16 * u
                      : y + 10;
      joint(sx, sy, ex, ey);
      joint(ex, ey, hx, hy);
      o(ex, ey, 3, 3, ink);
      o(ex, ey, 2, 2, lo);
      b(ex - 1, ey - 1, 2, 1, hi);
    } else if (!floating || sit) joint(sx, sy, hx, hy, titan ? 8 : 5);
    if (lifting) {
      b(hx - 9, hy - 2, 19, 5, ink);
      b(hx - 9, hy - 1, 19, 2, white);
      for (const side of sides) {
        const edge = hx + side * 7;
        plate(edge - 3, hy - 6, 6, 13, ink);
        b(edge - 2, hy - 5, 4, 10, "#e35e56");
        b(edge - 2, hy - 4, 2, 7, "#ff9861");
        b(edge - 2, hy - 5, 4, 2, gold);
        b(edge - 1, hy - 4, 2, 1, white);
        b(edge + side * 3 - 1, hy - 2, 2, 5, "#acbcdb");
      }
      shell(hx - 3, hy - 3, 7, 7);
      b(hx - 2, hy, 5, 1, light);
      continue;
    }
    if (curl || press) {
      b(hx - 11, hy - 2, 23, 5, ink);
      b(hx - 11, hy - 1, 23, 2, white);
      for (const side of sides) {
        const pos = hx + 8 * side;
        plate(pos - 3, hy - 7, 6, 14, ink);
        b(pos - 2, hy - 5, 4, 10, "#ea515a");
        b(pos - 2, hy - 5, 2, 9, "#ffa15e");
        b(pos - 2, hy - 5, 4, 2, gold);
      }
    }
    if (titan) shell(hx - 5, hy - 5, 11, 11);
    else if (gaia) {
      o(hx, hy, 5, 5, ink);
      o(hx, hy, 4, 4, hi);
    } else if (frost) crystal(hx, hy, 7);
    else {
      shell(hx - 4, hy - 4, 9, 9);
      b(hx - 2, hy, 5, 2, light);
    }
    if (pose === "water" && d === 1) {
      plate(hx - 2, hy - 7, 6, 10, "#6deaff");
      b(hx, hy - 9, 3, 2, white);
    }
    if (pose === "cook" && d === 1) {
      l(hx, hy, hx + 9, hy - 7, 2, gold);
      o(hx + 9, hy - 7, 3, 4, gold);
    }
  }
  if (bench) {
    const bar = -9 - 14 * u;
    b(-33, bar - 1, 66, 3, ink);
    b(-33, bar - 1, 66, 2, white);
    for (const d of sides) {
      for (let j = 0; j < 2; j++) {
        const a = d * (23 + j * 5);
        plate(a - 3, bar - 10 + j * 3, 7, 20 - j * 6, ink);
        b(a - 2, bar - 8 + j * 3, 5, 16 - j * 6, j ? gold : "#ef5974");
        b(a - 2, bar - 8 + j * 3, 2, 13 - j * 6, j ? white : "#ff9884");
      }
      b(14 * d - 3, bar - 2, 6, 3, hi);
    }
  }
  if (breathing) {
    const fall = (t + 4) % 18;
    const dx = -18 - Math.min(4, fall),
      dy = -14 + fall * 1.35;
    gem(dx, dy, 3, 5, ink);
    gem(dx, dy, 2, 4, "#49c4fa");
    b(dx - 1, dy, 1, 2, white);
    const puff = ((t + 6) % 24) / 24;
    if (puff < 0.8) {
      const px = 16 + 17 * puff,
        py = y + eye + 3 - 6 * puff;
      o(px, py, 2 + Math.floor(puff * 4), 2, "#bde5fd");
      o(px + 2, py - 2, 2, 2, white);
      b(px + 4, py + 1, 2, 1, white);
    }
  }
  if (ghost && t % 32 < 3) {
    b(x - 17, y - 5, 9, 1, ice);
    b(x + 8, y - 2, 13, 2, pink);
  }
  if (jump)
    for (let i = 0; i < 9; i++) star(i * 7 - 28, ((i * 17 + t * 2) % 52) - 29, 2, i % 2 ? gold : light);
  const xx = 23 + 4 * drift,
    yy =
      ((t * [2, 1, 0.6, 1.3, 1, 0.9][["Volcan", "Titan", "Gaia", "Nova", "Frost", "Phantom"].indexOf(r)]) %
        41) -
      23;
  if (v === 4 && pose !== "rest") {
    const pulse = 1 + Math.round(2 * u);
    for (const d of sides) star(d * (21 + 4 * drift), -23 - 3 * wave, pulse, light);
  }
  if (weather === 0) star(xx, yy, 2, white);
  if (weather === 1) bloom(xx, yy);
  if (weather === 2) star(xx, -21, 3, gold);
  if (weather === 3) gem(xx, yy, 3, 2, "#ff955b");
}
