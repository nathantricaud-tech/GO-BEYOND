import { paint, pen, type Pose } from "./pixel";
import { palettes, season, type Look } from "./model";
export type Scene = "sprite" | "lab" | "gym" | "sky" | "annual";
export function scene(
  c: CanvasRenderingContext2D,
  s: Look,
  t: number,
  pose: Pose,
  mode: Scene,
  install = false,
) {
  const { box: b, oval: o, line: l, plate, star } = pen(c);
  const w = mode === "gym" ? 160 : mode === "sprite" ? 72 : 240,
    h = mode === "gym" ? 90 : mode === "sprite" ? 72 : 120;
  c.clearRect(0, 0, w, h);
  const [hi, mid, lo, shade, light] = palettes[s.robot],
    night = "#0e1028",
    deep = "#191e43",
    steel = "#3e497c",
    rim = "#818acd",
    milk = "#fff4e3",
    gold = "#ffcb58";
  const q = season(),
    leaves = ["#99e3fe", "#f794b9", "#4de7a4", "#ff975c"][q];
  const sides = [-1, 1];
  function bot(x: number, y: number) {
    c.save();
    c.translate(x, y);
    paint(c, s, t, pose, q);
    c.restore();
  }
  if (mode === "sprite") {
    bot(36, 38);
    return;
  }
  if (mode === "gym") {
    const run = pose === "run",
      done = pose === "joy";
    // A clear silhouette against the sky. Only the scenery moves along the track.
    const sky = done
      ? ["#2b2350", "#493262", "#714279", "#b4547e", "#eb817a", "#ffcd8b"]
      : ["#121736", "#192449", "#203164", "#2d4478", "#475c8a", "#767ba0"];
    sky.forEach((v, i) => b(0, 12 * i, 160, 12, v));
    o(130, 24, 11, 11, done ? milk : "#ffe6ad");
    b(117, 28, 30, 1, sky[3]);
    b(119, 31, 24, 1, sky[4]);
    for (let i = 0; i < 13; i++) b((i * 37 + 3) % 156, 4 + ((i * 19) % 35), 1, 1, rim);
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 17; i++) {
        const x = i * 10 - ((run ? Math.floor(t / (j ? 2 : 4)) : 0) % 170);
        const h = 7 + ((i * 37 + j * 19) % 17);
        for (const pos of [x, x + 170]) {
          b(pos, 64 - h + j * 6, 10, h, j ? deep : "#303d6b");
          if (j) for (let k = 0; k < 2; k++) b(pos + 2 + k * 4, 72 - h, 2, 1, i % 3 ? steel : gold);
        }
      }
    }
    b(0, 64, 160, 26, night);
    b(0, 66, 160, 1, steel);
    b(0, 68, 160, 11, deep);
    b(0, 78, 160, 2, lo);
    b(0, 79, 160, 1, mid);
    if (run) {
      for (let i = 0; i < 8; i++) {
        const x = 24 * i - ((t * 4) % 24);
        b(x, 71, 11, 1, steel);
        b(x - 3, 84, 15, 2, hi);
      }
      for (let i = 0; i < 3; i++) b(19 + ((i * 13 + 80 - (t % 40)) % 40), 45 + i * 6, 10 - i * 2, 1, hi);
      for (let k = 0; k < 3; k++) {
        const f = (t + 3 * k) % 8;
        b(61 - f * 2, 75 - f, 4 - f / 2, 2, milk);
      }
    } else {
      plate(36, 73, 88, 10, lo);
      b(38, 75, 84, 5, shade);
      b(40, 81, 80, 1, hi);
      for (const d of sides) {
        // Low racks leave the weights in the robot's hands easy to identify.
        const x = d < 0 ? 5 : 132;
        b(x + 1, 60, 21, 12, night);
        b(x + 3, 62, 17, 5, steel);
        b(x, 58, 23, 2, rim);
        for (let i = 0; i < 3; i++) {
          const a = x + 5 + i * 6;
          plate(a - 2, 49 + i * 2, 5, 9 - i * 2, night);
          b(a - 1, 50 + i * 2, 3, 7 - i * 2, steel);
          b(a, 51 + i * 2, 1, 5 - i * 2, rim);
        }
      }
    }
    if (done) {
      for (let i = 0; i < 25; i++) {
        const x = (i * 41 + 12) % 160;
        if (Math.abs(x - 80) > 32) b(x, (i * 7 + t * 2) % 77, 2, 3, [gold, light, hi, milk][i % 4]);
      }
      for (const d of sides) star(80 + 43 * d, 25 + 5 * Math.sin(t * 0.3), 3, gold);
    }
    bot(80, 51);
    return;
  }
  if (mode === "sky" || mode === "annual") {
    // Dusk skyline with three parallax depths.
    const sky = [night, deep, "#282b61", "#454086", "#7250a0", "#b560a7", "#fe9291", "#ffc98d"];
    sky.forEach((v, i) => b(0, i * 12, w, 12, v));
    for (let i = 0; i < 60; i++)
      star((i * 83) % w, (i * 23) % 68, (i + t) % 35 < 3 ? 1 : 0, i % 3 ? hi : milk);
    o(178, 49, 22, 22, "#ffdd9e");
    o(175, 46, 18, 18, "#fff1c1");
    for (let i = 0; i < 5; i++) b(151, 53 + i * 4, 51, 1 + i * 0.5, sky[4 + (i % 2)]);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 24; i++) {
        const x = i * 11 - j * 3,
          y = 53 + ((i * 37 + j * 21) % 31) + j * 12;
        const color = ["#663f83", "#363065", "#1d1b44"][j];
        b(x, y, 11, h - y, color);
        b(x + 3, y - 3, 6, 4, color);
        if (i % 3 === 0) {
          b(x + 5, y - 12, 1, 13, color);
          b(x + 5, y - 12, 1, 1, gold);
        }
        for (let k = 0; k < 8; k++)
          if ((i + k) % 3) b(x + 2 + (k % 2) * 4, y + k * 3, 2, 2, (i * k) % 4 ? steel : light);
      }
    b(0, 102, w, h - 102, night);
    for (let i = 0; i < (mode === "annual" ? 6 : 2); i++)
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6,
          f = ((t + i * 7) % 28) / 28;
        star(
          25 + i * 39 + Math.cos(a) * 25 * f,
          28 + (i % 3) * 13 + Math.sin(a) * 26 * f,
          1,
          i % 2 ? light : gold,
        );
      }
    for (let j = 0; j < 5; j++) b(0, 104 + j * 3, 240, 1, steel);
    bot(120, 76);
    return;
  }
  // The workshop is a wide shot. At rest both jaws clear even the flight gear.
  b(0, 0, w, h, night);
  for (let y = 0; y < 8; y++)
    b(
      36,
      y * 12,
      168,
      12,
      ["#11152f", "#171e40", "#1d2650", "#222e5d", "#293869", "#314274", "#44518a", "#57598e"][y],
    );
  for (let i = 0; i < 22; i++) {
    const x = 42 + ((i * 61) % 156);
    const y = 15 + ((i * 23) % 58);
    b(x, y, 1, 1, (i + t) % 19 < 5 ? milk : rim);
  }
  // Holographic light centred on the turntable.
  b(86, 12, 68, 82, mid + "16");
  b(95, 13, 50, 80, mid + "13");
  b(82, 5, 76, 6, steel);
  b(88, 10, 64, 3, mid);
  b(93, 10, 54, 2, hi);
  b(103, 10, 34, 1, milk);
  b(0, 88, 240, 32, night);
  for (const d of sides) {
    c.save();
    c.translate(120, 0);
    c.scale(d, 1);
    // Quiet background, two side consoles and recessed ceiling sockets.
    b(79, 0, 41, 90, deep);
    b(78, 2, 3, 84, steel);
    b(79, 53, 1, 23, mid);
    b(0, 86, 120, 5, deep);
    b(0, 87, 120, 1, steel);
    b(0, 93, 120, 1, steel);
    b(0, 109, 120, 1, deep);
    for (let i = 1; i < 5; i++) l(22 * i, 94, 34 * i, 120, 1, deep);
    b(81, 0, 27, 19, night);
    b(84, 0, 21, 16, steel);
    b(87, 0, 15, 12, rim);
    plate(85, 49, 32, 25, night);
    plate(87, 51, 28, 21, steel);
    b(88, 52, 26, 19, deep);
    for (let i = 0; i < 7; i++) {
      const height = 3 + Math.round(7 * Math.abs(Math.sin(t * 0.09 + i * 0.65)));
      b(91 + i * 3, 67 - height, 2, height, i === 1 ? light : mid);
    }
    b(89, 77, 12, 2, rim);
    b(104, 77, 7, 2, lo);
    const reach = install ? Math.sin(Math.min(1, t / 12) * Math.PI) : 0;
    const X = 59 - 22 * reach,
      Y = 39 + Math.round(2 * Math.sin(t * 0.11)) + 12 * reach;
    // Two separately articulated links and the open pincer.
    for (const [color, size] of [
      [night, 10],
      [steel, 7],
      [rim, 3],
    ] as const) {
      l(94, 13, 68, 21, size, color);
      l(68, 21, X, Y, size, color);
    }
    for (const [xx, yy] of [
      [94, 13],
      [68, 21],
      [X, Y],
    ]) {
      o(xx, yy, 7, 7, night);
      o(xx, yy, 5, 5, rim);
      o(xx, yy, 4, 4, steel);
      o(xx, yy, 2, 2, xx === X ? gold : hi);
    }
    for (const [color, size] of [
      [night, 6],
      [rim, 4],
      [milk, 2],
    ] as const) {
      l(X - 5, Y, X - 14, Y + 3, size, color);
      l(X - 14, Y + 3, X - 16, Y + 10 - reach * 3, size, color);
      l(X + 1, Y + 6, X - 3, Y + 15, size, color);
      l(X - 3, Y + 15, X - 10, Y + 16 - reach * 3, size, color);
    }
    b(X - 18, Y + 8 - reach * 3, 4, 3, gold);
    b(X - 11, Y + 14 - reach * 3, 3, 4, gold);
    if (reach > 0.68) star(X - 15, Y + 13, 3, milk);
    c.restore();
  }
  o(120, 103, 48, 11, night);
  o(120, 101, 46, 10, steel);
  o(120, 99, 46, 10, lo);
  o(120, 96, 46, 10, hi);
  o(120, 96, 44, 9, deep);
  o(120, 96, 31, 6, mid);
  o(120, 96, 29, 5, shade);
  for (let i = 0; i < 7; i++) {
    const x = 90 + ((i * 17) % 61);
    b(x, 92 - ((i * 11 + t) % 58), 1, 3, hi + "99");
  }
  for (const d of sides) star(120 + d * 34, 72 + Math.sin(0.13 * t) * 3, 1, leaves);
  bot(120, 70);
}
