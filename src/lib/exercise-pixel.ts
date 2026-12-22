import { pen } from "./connected/pixel";

type Point = [number, number];
const dark = "#10132a",
  teal = "#50f2d2",
  mint = "#c9ffea",
  shadow = "#218e9e",
  ice = "#7acddd",
  metal = "#687faa",
  light = "#d5e4ff",
  gold = "#ffbc68",
  coral = "#ec7257";
const pi = Math.PI;
const mix = (a: number, b: number, q: number) => a + (b - a) * q;
const add = ([x, y]: Point, dx: number, dy: number): Point => [x + dx, y + dy];
const polar = ([x, y]: Point, r: number, a: number): Point => [x + r * Math.cos(a), y + r * Math.sin(a)];
const between = ([x, y]: Point, [X, Y]: Point, f: number): Point => [mix(x, X, f), mix(y, Y, f)];
const both = [-1, 1] as const;
const tempo: Record<string, number> = {
  ca1: 0.92,
  ca2: 1.55,
  ca3: 1.07,
  ca4: 1.75,
  ca5: 2.9,
  ca6: 1.65,
  ca7: 1.5,
  ca8: 2,
  h1: 4.2,
  h2: 2.15,
  h3: 1.12,
  h4: 3.4,
  h5: 0.86,
  co5: 1.35,
  co6: 4,
  co7: 2,
  b4: 4,
  co1: 4.5,
  l8: 4,
  f1: 5,
  f2: 5,
  f3: 3.2,
  a3: 3.8,
};

/** A single 64 x 64 frame, shared by the library, the guide and the daily quest.
 * Coordinates are joint centres. Ground contacts stay fixed through loaded movements. */
export function drawExercise(ctx: CanvasRenderingContext2D, id: string, seconds: number) {
  const { box: b, line: l, oval: o, plate, gem } = pen(ctx);
  const phase = (seconds / (tempo[id] ?? 2.6) + 0.36) % 1,
    a = phase * 2 * pi,
    sin = Math.sin(a),
    cos = Math.cos(a),
    u = (1 - cos) / 2;
  const path = (p: Point, q: Point, w: number, color: string) => l(...p, ...q, w, color);
  function rail(p: Point, q: Point, width = 3, color = metal) {
    path(p, q, width + 2, dark);
    path(p, q, width, color);
    path(p, q, 1, light);
  }
  function block(x: number, y: number, w: number, h: number) {
    plate(x, y, w, h, dark);
    b(x + 1, y + 1, w - 2, h - 2, "#485687");
    b(x + 1, y + 1, w - 2, 2, gold);
    if(h>5) b(x + 2, y + 4, 2, h - 5, metal);
  }
  function disc(p: Point, r = 4) {
    o(...p, r + 1, r + 1, dark);
    o(...p, r, r, coral);
    o(...p, r - 1, r - 1, gold);
    o(...p, 1, 1, dark);
  }
  function weight(p: Point, vertical = false) {
    const [x, y] = p;
    const axis = (s: number) => (vertical ? add(p, 0, s) : add(p, s, 0));
    rail(axis(-5), axis(5), 2, light);
    for (const d of both) {
      const [X, Y] = axis(d * 4);
      if (vertical) {
        b(X - 3, Y - 2, 7, 5, dark);
        b(X - 2, Y - 1, 5, 3, gold);
        b(X - 2, Y + 1, 5, 1, coral);
      } else {
        b(X - 2, Y - 3, 5, 7, dark);
        b(X - 1, Y - 2, 3, 5, gold);
        b(X, Y - 2, 2, 5, coral);
      }
    }
    b(x - 1, y - 1, 3, 3, mint);
  }
  function bar(x: number, y: number, w: number) {
    rail([x - w - 2, y], [x + w + 2, y], 2, light);
    for (const d of both) {
      b(x + d * w - 3, y - 6, 7, 13, dark);
      b(x + d * w - 2, y - 5, 5, 11, coral);
      b(x + d * w - 2, y - 5, 2, 10, gold);
      b(x + d * w - 1, y - 4, 2, 1, light);
    }
  }
  function limb(p: Point, q: Point, r: Point, far = false, foot = 0) {
    const c = far ? shadow : teal;
    for (const [w, color] of [
      [6, dark],
      [4, c],
    ] as const) {
      path(p, q, w, color);
      path(q, r, w, color);
    }
    o(...q, 2, 2, c);
    path(add(p, -1, -1), add(q, -1, -1), 1, far ? ice : mint);
    if (foot) {
      const x = r[0] + (foot > 0 ? -2 : -5);
      plate(x - 1, r[1] - 2, 10, 6, dark);
      b(x, r[1] - 1, 8, 3, far ? ice : mint);
      b(x, r[1] + 1, 8, 1, far ? shadow : gold);
    } else {
      o(...r, 2, 2, far ? ice : mint);
    }
  }
  function trunk(hip: Point, shoulder: Point) {
    path(hip, shoulder, 10, dark);
    path(hip, shoulder, 8, shadow);
    path(add(hip, 0, -1), shoulder, 6, teal);
    path(add(between(hip, shoulder, 0.35), -2, -1), add(shoulder, -2, -1), 2, mint);
    o(...hip, 4, 4, "#264575");
    b(hip[0] - 3, hip[1] - 2, 7, 2, "#568dc7");
  }
  function head([x, y]: Point, face = 1) {
    plate(x - 5, y - 5, 11, 11, dark, 3);
    plate(x - 4, y - 4, 9, 9, teal);
    b(x - 3, y - 4, 6, 2, mint);
    b(x - 4, y - 2, 9, 1, light);
    b(x - 3, y + 3, 7, 1, shadow);
    b(x - 3 + face, y, 7, 2, dark);
    if (face === 0) {
      b(x - 2, y, 1, 1, mint);
      b(x + 2, y, 1, 1, mint);
    } else b(x + face * 2, y, 2, 1, mint);
    b(x - face * 4, y - 1, 1, 2, shadow);
  }
  function body(hip: Point, shoulder: Point, h: Point, dir = 1) {
    trunk(hip, shoulder);
    path(shoulder, h, 4, shadow);
    head(h, dir);
  }
  const stand = (x = 32, y = 32) => {
    const hip: Point = [x, y],
      s = add(hip, 0, -14);
    return { hip, s, h: add(s, 0, -8) };
  };
  function front(x = 32, y = 32, width = 7, lift = 0) {
    const { hip, s, h } = stand(x, y);
    for (const d of both) limb(add(hip, d * 2, 0), [x + d * 5, y + 10], [x + d * width, 52 - lift], d < 0, d);
    body(hip, s, h, 0);
    return s;
  }
  function mat() {
    b(4, 55, 56, 2, metal);
    b(5, 55, 54, 1, ice);
  }
  ctx.clearRect(0, 0, 64, 64);
  // Reserve headroom for overhead pulls, jumps and the raised step.
  ctx.save();
  if (["l10", "ca7", "h4"].includes(id)) ctx.translate(0, 5);
  o(32, 55, 26, 2, "#0c1028");
  switch (id) {
    // Chest. Side view for incline, head-on for narrow hand placement.
    case "c1":
    case "c4": {
      const incline = id === "c4";
      if (incline) block(39, 39, 22, 17);
      else mat();
      const shoulder: Point = [44 + u * 2, (incline ? 23 : 35) + 11 * u],
        foot: Point = [9, 52],
        hip = between(shoulder, foot, 0.43),
        hand: Point = [45, incline ? 38 : 53];
      limb(shoulder, [35, shoulder[1] + 8], hand, true);
      limb(hip, between(hip, foot, 0.47), foot, false, -1);
      body(hip, shoulder, add(shoulder, 7, incline ? -4 : -2));
      limb(shoulder, [43 - u * 7, shoulder[1] + 8], hand);
      break;
    }
    case "c5": {
      mat();
      const y = 28 + 9 * u;
      for (const d of both) limb([32, 23], [32 + d * 3, 16], [32 + d * 3, 11], true, d);
      trunk([32, 23], [32, y]);

      for (const d of both) limb([32 + d * 4, y], [32 + d * (11 + 5 * u), y + 7], [32 + d * 3, 52], d < 0);
      head([32, y + 4], 0);
      gem(32, 52, 3, 3, gold);
      gem(32, 52, 1, 1, dark);
      break;
    }
    case "c2": {
      for (const x of [11, 34]) rail([x, 39], [x, 54]);
      block(5, 37, 35, 6);
      rail([9, 16], [9, 36]);
      rail([9, 18], [15, 18]);
      const s: Point = [19, 32],
        hand: Point = [21, 15 + 12 * u];
      limb([35, 32], [47, 34], [49, 52], false, 1);
      body([35, 32], s, [11, 31], -1);
      limb(s, [17 - 6 * u, 23 + 9 * u], hand);
      bar(21, hand[1], 11);
      break;
    }
    case "c3": {
      block(24, 28, 16, 27);
      for (const d of both) limb([32, 44], [32 + d * 9, 43], [32 + d * 10, 52], d < 0, d);
      trunk([32, 44], [32, 34]);
      head([32, 28], 0);
      for (const d of both) {
        const s: Point = [32 + d * 4, 34],
          theta = pi * 0.46 * u;
        const elbow = add(s, d * 11 * Math.sin(theta), -11 * Math.cos(theta)),
          hand = add(elbow, d * 8 * Math.sin(theta - 0.15), -8 * Math.cos(theta - 0.15));
        limb(s, elbow, hand, d < 0);
        weight(hand, true);
      }
      break;
    }
    case "b1": {
      rail([4, 12], [60, 12], 3, gold);
      const y = 28 - 13 * u;
      for (const d of both) {
        limb([32 + d * 3, y + 13], [32 + d * 6, y + 22], [32 + d * 2, y + 27], d < 0, d);
        limb([32 + d * 4, y], [32 + d * (10 + 6 * u), y - 6 + 10 * u], [32 + d * 13, 12], d < 0);
      }
      body([32, y + 14], [32, y], [32, y - 8], 0);
      break;
    }
    case "b2": {
      const s: Point = [36, 24],
        hand: Point = [35 - 5 * u, 43 - 11 * u];
      limb([22, 32], [29, 40], [25, 52], false, 1);
      body([22, 32], s, [43, 20]);
      limb(s, [33 - 10 * u, 34 - 4 * u], hand);
      bar(hand[0], hand[1], 12);
      break;
    }
    case "b3": {
      block(51, 11, 9, 45);
      rail([54, 7], [20, 7]);
      disc([28, 7], 3);
      const h = 12 + 15 * u;
      rail([28, 7], [28, h], 1);
      b(53, 34 - 12 * u, 5, 9, ice);
      rail([28, 41], [28, 53]);
      block(16, 39, 23, 5);
      for (const d of both) limb([28 + d * 3, 35], [28 + d * 9, 39], [28 + d * 10, 52], d < 0, d);
      body([28, 35], [28, 22], [28, 16], 0);
      bar(28, h, 17);
      for (const d of both) limb([28 + d * 4, 24], [28 + d * 12, 18 + 15 * u], [28 + d * 13, h], d < 0);
      break;
    }
    case "b4": {
      mat();
      const rise = Math.min(1, 1.8 * u);
      const h: Point = [31, 49],
        s: Point = [40, 48 - 6 * rise];
      limb(h, [20, 49 - 4 * rise], [10, 51 - 12 * rise], false, -1);
      body(h, s, add(s, 7, -4));
      limb(s, add(s, 8, -2), add(s, 17, -3 - 5 * rise));
      break;
    }
    case "b5": {
      rail([20, 20], [20, 54]);
      rail([10, 20], [29, 20], 3, gold);
      const s: Point = [17 + 4 * u, 38 - 11 * u],
        feet: Point = [54, 52],
        hip = between(s, feet, 0.43);
      limb(hip, between(hip, feet, 0.5), feet, false, 1);
      body(hip, s, add(s, -7, -4), -1);
      limb(s, [13 - 3 * u, 29 + 3 * u], [20, 20]);
      break;
    }
    case "l1":
    case "l2":
    case "h2": {
      const jump = id === "h2",
        squat = jump ? Math.max(0, sin) : u,
        up = jump ? Math.max(0, -sin) * 4 : 0;
      const hip: Point = [30 - 9 * squat, 32 + 9 * squat - up],
        s = add(hip, 7 * squat, -14 + 2 * squat);
      limb(hip, [32 + 6 * squat, 42 - up], [31, 52 - up], false, 1);
      body(hip, s, add(s, 2, -7));
      if (id === "l2") {
        limb(s, add(s, 4, 7), add(s, 6, -1));
        bar(s[0], s[1] - 2, 15);
      } else if (jump) {
        limb(s, add(s, 7 - 13 * squat, 4 - up), add(s, 13 - 25 * squat, 6 - up * 2));
        if (up > 2) {
          b(21, 48, 1, 6, gold);
          b(44, 45, 1, 7, ice);
        }
      } else limb(s, add(s, 9, -1), add(s, 18, -2));
      break;
    }
    case "l3":
    case "l4": {
      const split = id === "l4",
        stride = split ? 1 : Math.min(1, 2 * u);
      const down = split ? u : Math.max(0, 2 * u - 1);
      if (split) block(3, 40, 15, 16);
      const { hip, s, h } = stand(30, 31 + 10 * down);
      limb(hip, [28 - 7 * stride, 42 + 8 * down], [26 - 15 * stride, split ? 37 : 52], true, -1);
      limb(hip, [34 + 10 * stride, 42], [34 + 11 * stride, 52], false, 1);
      body(hip, s, h);
      limb(s, add(s, -5, 9), add(s, 2, 12));
      break;
    }
    case "l5": {
      const hip: Point = [30 - 8 * u, 32 + 6 * u],
        s = add(hip, 14 * u, -14 + 6 * u);
      limb(hip, [31 + 5 * u, 42], [31, 52], false, 1);
      body(hip, s, add(s, 2 + 4 * u, -7 + 2 * u));
      const hand = add(s, 2, 18);
      limb(s, between(s, hand, 0.5), hand);
      bar(hand[0], hand[1], 16);
      break;
    }
    case "l6": {
      rail([20, 53], [56, 17], 5);
      rail([6, 29], [17, 48], 6);
      block(15, 46, 16, 6);
      const foot: Point = [46 - 10 * u, 21 + 10 * u];
      rail(add(foot, -6, -8), add(foot, 9, 7), 4, gold);
      limb([20, 42], [34 - 9 * u, 33 - 5 * u], foot, false, 1);
      body([20, 42], [13, 30], [10, 22]);
      limb([13, 30], [12, 39], [21, 43]);
      break;
    }
    case "l7": {
      block(33, 49, 22, 7);
      const foot: Point = [36, 47],
        { hip, s, h } = stand(32 + 4 * u, 32 - 4 * u);
      limb(hip, [hip[0], hip[1] + 10], [31 + 2 * u, 49 - 6 * u]);
      rail([29 + 3 * u, 49 - 6 * u], foot, 3, gold);
      body(hip, s, h);
      limb(s, add(s, -4, 8), add(hip, 2, -2));
      b(23, 44, 1, 5, ice);
      b(22, 44, 3, 1, ice);
      break;
    }
    case "l8": {
      block(10, 9, 7, 47);
      const slide = Math.min(1, u * 2.6);
      const { hip, s, h } = stand(21, 31 + 10 * slide);
      limb(hip, [26 + 10 * slide, 42], [36, 52], false, 1);
      body(hip, s, h);
      limb(s, add(s, 9, 0), add(s, 18, 0));
      break;
    }
    case "l9": {
      mat();
      const hip: Point = [31, 49 - 10 * u];
      limb(hip, [42, 34], [49, 52], false, 1);
      body(hip, [16, 49], [8, 48], -1);
      limb([16, 49], [23, 52], [32, 52]);
      break;
    }
    case "l10": {
      block(30, 43, 27, 13);
      const x = 22 + 14 * u,
        { hip, s, h } = stand(x, 33 - 9 * u);
      limb(hip, [20 + 10 * u, 43 - 10 * u], [16 + 15 * u, 52 - 12 * u], true, 1);
      limb(hip, [36, 31 + 2 * u], [37, 40], false, 1);
      body(hip, s, h);
      limb(s, add(s, -4, 8), add(s, 4, 10));
      break;
    }
    case "s1": {
      const s = front(32, 37);
      const y = 21 - 13 * u;
      for (const d of both)
        limb(add(s, d * 4, 0), [32 + d * (14 - 4 * u), 29 - 14 * u], [32 + d * 12, y], d < 0);
      bar(32, y, 19);
      break;
    }
    case "s2": {
      const s = front();
      for (const d of both) {
        const p = add(s, d * 4, 1),
          theta = 1.48 * u + 0.12;
        const elbow = add(p, d * 10 * Math.sin(theta), 10 * Math.cos(theta)),
          hand = add(elbow, d * 9 * Math.sin(theta - 0.12), 9 * Math.cos(theta - 0.12));
        limb(p, elbow, hand, d < 0);
        weight(hand, true);
      }
      break;
    }
    case "s3": {
      mat();
      const s: Point = [43 + 4 * u, 36 + 7 * u];
      limb([27, 22], [20, 37], [11, 52], false, -1);
      body([27, 22], s, add(s, 6, 4));
      limb(s, [44 - 7 * u, 44], [45, 52]);
      break;
    }
    case "a1":
    case "a3": {
      const hammer = id === "a3",
        s = front();
      for (const d of both) {
        const elbow = add(s, d * 9, 10),
          theta = 0.2 + 2.55 * (hammer ? (1 + d * cos) / 2 : u);
        const hand = add(elbow, d * 9 * Math.sin(theta), 10 * Math.cos(theta));
        limb(add(s, d * 4, 0), elbow, hand, d < 0);
        weight(hand, hammer);
      }
      break;
    }
    case "a2": {
      block(4, 34, 18, 7);
      rail([8, 42], [8, 53]);
      const hip: Point = [28, 34 + 9 * u],
        s = add(hip, -2, -14);
      limb(hip, [40, 42 + 3 * u], [52, 52], false, 1);
      body(hip, s, add(s, 0, -8));
      limb(s, [18 - 5 * u, 26 + 4 * u], [19, 33]);
      break;
    }
    case "co1": {
      mat();
      const s: Point = [43, 43 + u],
        foot: Point = [9, 52],
        hip = between(s, foot, 0.46);
      limb(hip, between(hip, foot, 0.5), foot, false, -1);
      body(hip, s, add(s, 8, 0));
      limb(s, [43, 52], [53, 52]);
      for (let j = 0; j < 3; j++) b(37 + j * 4, 32 - u * 3, 2, 2, ice);
      break;
    }
    case "co2": {
      mat();
      const s: Point = [16 + 3 * u, 49 - 7 * u];
      limb([31, 50], [41, 36], [50, 52], false, 1);
      body([31, 50], s, add(s, -6, -3 - 3 * u), -1);
      limb(s, add(s, 7, -6), add(s, -3, -5));
      break;
    }
    case "co3": {
      mat();
      const hip: Point = [32, 47],
        s: Point = [32 + 3 * sin, 32];
      for (const d of both) limb(hip, [32 + d * 6, 42], [32 + d * 9, 52], true, d);
      body(hip, s, add(s, 0, -8), 0);
      const hand: Point = [32 + 16 * sin, 37 + 9 * Math.abs(sin)];
      for (const d of both) limb(add(s, d * 4, 1), [32 + 7 * sin + d * 8, 40], hand, d < 0);
      disc(hand);
      break;
    }
    case "co4": {
      mat();
      const hip: Point = [29, 49],
        heel = polar(hip, 24, -0.1 - 1.42 * u);
      body(hip, [15, 49], [8, 48], -1);
      limb([15, 49], [22, 52], [30, 52]);
      limb(hip, between(hip, heel, 0.5), heel, false, 1);
      break;
    }
    case "co5": {
      mat();
      const s: Point = [45, 35],
        hip: Point = [29, 41];
      for (const d of both) {
        const knee = (d * sin + 1) / 2;
        limb(hip, [19 + 20 * knee, 46], [9 + 18 * knee, 52 - 2 * knee], d < 0, -1);
      }
      body(hip, s, add(s, 7, -2));
      limb(s, [45, 44], [45, 52]);
      break;
    }
    case "co6": {
      mat();
      const hip: Point = [33, 49],
        s: Point = [19, 49];
      body(hip, s, [12, 47], -1);
      for (const d of both) {
        const f = Math.max(0, d * sin),
          dir = Math.PI / 2 + f * 1.35;
        const hand = polar(s, 15, -dir);
        limb(s, between(s, hand, 0.5), hand, d < 0);
        const knee = polar(hip, 11, -pi / 2 + f * 1.37),
          toe = polar(knee, 11, -f * 0.15);
        limb(hip, knee, toe, d === 1, 1);
      }
      break;
    }
    case "co7": {
      mat();
      const hip: Point = [32, 50],
        s: Point = [20, 41];
      for (const d of both) {
        const f = (1 + d * sin) / 2;
        limb(hip, [43 - f * 15, 44 - 7 * f], [54 - 15 * f, 39 + 2 * f], d < 0, 1);
      }
      body(hip, s, [14, 35], -1);
      for (const d of both) limb(s, [23 + 6 * sin * d, 33 + 4 * d * sin], [15, 34], d < 0);
      break;
    }
    case "ca1":
    case "ca6":
    case "h3": {
      const run = id === "ca1",
        high = id === "h3";
      const hip: Point = [30, 32 - Math.abs(sin) * (run ? 4 : 1)],
        s = add(hip, run ? 5 : 1, -14);
      for (const d of both) {
        const stride = sin * d,
          up = Math.max(0, cos * d),
          swing = high ? 3 : run ? 14 : 10;
        const knee = add(hip, high ? 2 + 10 * up : stride * 8 + 3, 10 - up * (high ? 12 : 5));
        const foot: Point = [
          30 + stride * swing - up * (run ? 10 : high ? -9 : 3),
          52 - up * (high ? 13 : run ? 12 : 3),
        ];
        limb(hip, knee, foot, d < 0, 1);
        const elbow = add(s, -8 * stride, 8);
        limb(s, elbow, add(elbow, run || high ? 7 : 2 - stride * 4, run || high ? stride * 7 : 8), d < 0);
      }
      body(hip, s, add(s, run ? 3 : 0, -8));
      if (high) {
        b(40, 31, 9, 1, gold);
        b(51, 31, 3, 1, gold);
      } else for (let j = 0; j < 3; j++) b(5 + ((j * 21 + 63 - phase * 63) % 63) * 0.8, 56, 7, 1, metal);
      if (run) for (let k = 0; k < 2; k++) b(10 - k * 4, 19 + k * 6, 7, 1, ice);
      break;
    }
    case "ca2": {
      for (const x of [13, 51]) {
        o(x, 44, 11, 11, metal);
        o(x, 44, 9, 9, dark);
        o(x, 44, 2, 2, gold);
        for (let i = 0; i < 4; i++) path([x, 44], polar([x, 44], 9, a + (i * pi) / 2), 1, "#49537c");
      }
      const axle: Point = [31, 44];
      for (const [p, q] of [
        [
          [13, 44],
          [25, 32],
        ],
        [[13, 44], axle],
        [[25, 32], axle],
        [
          [25, 32],
          [44, 30],
        ],
        [[44, 30], axle],
        [
          [51, 44],
          [42, 24],
        ],
      ] as [Point, Point][])
        path(p, q, 2, gold);
      const hip: Point = [24, 28],
        s: Point = [36, 17];
      rail([18, 31], [27, 31]);
      rail([42, 24], [49, 23]);
      for (const d of both) {
        const foot = polar(axle, 6, a + (d < 0 ? pi : 0));
        limb(hip, [33 + 3 * cos * d, 31 + 5 * sin * d], foot, d < 0, 1);
      }
      body(hip, s, [41, 10]);
      limb(s, [41, 23], [48, 23]);
      break;
    }
    case "ca3": {
      const up = Math.max(0, cos);
      const s = front(32, 33 - up * 4, 4, up * 5);
      for (const d of both) {
        limb(add(s, d * 4, 0), [32 + d * 8, 26 - up * 4], [32 + d * 14, 32 + cos * 2], d < 0);
        b(30 + d * 14, 30 + cos * 2, 4, 5, gold);
      }
      let last: Point = [18, 32 + cos * 2];
      for (let i = 1; i <= 28; i++) {
        const f = (i * pi) / 28;
        const pos: Point = [32 - 14 * Math.cos(f) + sin * 4 * Math.sin(f), 32 + cos * (2 + 25 * Math.sin(f))];
        path(last, pos, 1.5, gold);
        last = pos;
      }
      break;
    }
    case "ca4": {
      for (let j = 0; j < 2; j++)
        for (let x = 3; x < 61; x++) b(x, 43 + j * 7 + Math.sin(0.36 * x + a) * 2, 1, 2, j ? shadow : ice);
      for (const d of both) {
        limb([25, 37], [17, 36 + 3 * sin * d], [8, 37 + 5 * sin * d], d < 0, -1);
        const s: Point = [38, 35],
          elbow = polar(s, 10, a + pi * (d < 0 ? 1 : 0));
        limb(s, elbow, polar(elbow, 10, a - 0.63 + pi * (d < 0 ? 1 : 0)), d < 0);
      }
      body([25, 37], [38, 35], [46, 33]);
      b(45, 28, 5, 2, gold);
      b(8, 27 + sin * 3, 2, 2, mint);
      b(12, 24 - sin, 2, 2, ice);
      break;
    }
    case "ca5": {
      rail([4, 53], [60, 53]);
      disc([53, 42], 7);
      const hip: Point = [34 - u * 18, 44],
        s = add(hip, 6 - 12 * u, -14),
        hand: Point = [46 - 27 * u, 35];
      rail([53, 36], hand, 1);
      block(hip[0] - 5, 47, 10, 5);
      limb(hip, [39 - 8 * u, 33 + 10 * u], [45, 47], false, 1);
      body(hip, s, add(s, 0, -7));
      limb(s, [43 - 34 * u, 33 + 4 * u], hand);
      rail(add(hand, 0, -3), add(hand, 0, 3), 2, gold);
      break;
    }
    case "ca7": {
      for (let i = 0; i < 4; i++) block(7 + i * 13, 55 - 6 * i, 13, 2 + 6 * i);
      rail([54, 45], [55, 21]);
      rail([41, 21], [55, 21]);
      const { hip, s, h } = stand(30, 26 - 2 * Math.abs(sin));
      for (const d of both) {
        const f = (1 + d * sin) / 2;
        limb(hip, [35 + 6 * f, 36 - 7 * f], [24 + 15 * f, 46 - 6 * f - 5 * Math.max(0, cos * d)], d < 0, 1);
      }
      body(hip, s, add(h, 2, 0));
      limb(s, [36, 21], [45, 21]);
      break;
    }
    case "ca8": {
      const x = 32 + 6 * sin,
        hip: Point = [x, 33 + Math.abs(cos) * 2],
        s = add(hip, 3 * sin, -14);
      for (const d of both) {
        limb(hip, [x + 7 * d + 3 * sin, 43], [32 + d * (8 + 5 * Math.abs(sin)) + 5 * sin, 52], d < 0, d);
        const f = (1 + d * sin) / 2;
        limb(s, add(s, 11 * d, 8 - 14 * f), add(s, d * 16, 13 - 25 * f), d < 0);
      }
      body(hip, s, add(s, 1, -7), 0);
      for (const d of both) {
        const y = 17 + d * 3 * sin;
        o(32 + d * 24, y, 2, 2, gold);
        b(33 + d * 24, y - 7, 2, 7, gold);
        b(34 + d * 24, y - 8, 4, 2, gold);
      }
      break;
    }
    case "h1": {
      // Stand, squat, kick back to plank, return, jump. Interpolate corresponding joints.
      const keys = [
        [27, 32, 28, 18, 29, 10, 31, 42, 28, 52, 29, 27, 30, 35],
        [24, 43, 35, 34, 41, 29, 34, 44, 27, 52, 39, 43, 40, 52],
        [26, 39, 42, 35, 50, 33, 16, 46, 7, 52, 41, 44, 40, 52],
        [26, 39, 42, 35, 50, 33, 16, 46, 7, 52, 41, 44, 40, 52],
        [24, 43, 35, 34, 41, 29, 34, 44, 27, 52, 39, 43, 40, 52],
        [27, 28, 28, 14, 29, 8, 29, 38, 29, 48, 35, 9, 40, 5],
        [27, 32, 28, 18, 29, 10, 31, 42, 28, 52, 29, 27, 30, 35],
      ];
      const i = Math.floor(phase * 6),
        q = (1 - Math.cos(pi * (phase * 6 - i))) / 2;
      const at = (k: number): Point =>
        between([keys[i][k], keys[i][k + 1]], [keys[i + 1][k], keys[i + 1][k + 1]], q);
      limb(at(0), at(6), at(8), false, 1);
      body(at(0), at(2), at(4));
      limb(at(2), at(10), at(12));
      break;
    }
    case "h4": {
      block(35, 42, 23, 14);
      // Land on the box, step down one foot at a time.
      const rise = phase < 0.47,
        across = rise ? Math.min(1, phase / 0.41) : Math.min(1,Math.max(0, 1 - (phase - 0.57) / 0.38));
      const leap = rise ? Math.sin(across * pi) : 0,
        x = 15 + 29 * across;
      const hip: Point = [x, 39 - 9 * across - leap * 11],
        s = add(hip, 5 * (1 - leap), -12);
      for (const d of both) {
        const f = rise ? across : Math.min(1, Math.max(0, 2 * across - (d < 0 ? 1 : 0)));
        const foot: Point = [15 + 29 * f + d * 2, 52 - 13 * f - 13 * leap];
        limb(hip, add(between(hip, foot, 0.5), 6, -2 * leap), foot, d < 0, 1);
      }
      body(hip, s, add(s, 3, -7));
      limb(s, add(s, 6, 6 - 10 * leap), add(s, 10, 10 - 17 * leap));
      break;
    }
    case "h5": {
      limb([15, 34], [13, 43], [6, 52], true, 1);
      limb([15, 34], [26, 42], [21, 52], false, 1);
      body([15, 34], [19, 20], [23, 13]);
      for (const d of both) {
        const hand: Point = [33, 30 + d * 8 * sin];
        let last = hand;
        for (let i = 1; i <= 27; i++) {
          const p: Point = [33 + i, 30 + i * 0.75 + d * 8 * Math.sin(a - i * 0.32) * (1 - i / 30)];
          path(last, p, 2, d === 1 ? gold : coral);
          last = p;
        }
        limb([19, 20], [23, 29 + 3 * d * sin], hand, d < 0);
      }
      break;
    }
    case "f1": {
      const stance = Math.min(1, 1.5 * u),
        { hip, s, h } = stand(32 + 4 * stance, 32 + 7 * stance);
      limb(hip, [27 - 3 * stance, 42 + 4 * stance], [26 - 13 * stance, 52], true, -1);
      limb(hip, [37 + 12 * stance, 42], [38 + 11 * stance, 52], false, 1);
      body(hip, s, h);
      for (const d of both)
        limb(s, add(s, 10 * d, 9 * (1 - stance)), add(s, 19 * d, 18 * (1 - stance)), d < 0);
      mat();
      break;
    }
    case "f2": {
      mat();
      const hip: Point = [22, 50],
        angle = -1.52 + 0.91 * Math.min(1, 1.6 * u),
        s = polar(hip, 15, angle);
      limb(hip, [36, 51], [51, 51]);
      rail([51, 51], [51, 45], 3, mint);
      body(hip, s, polar(s, 8, angle));
      limb(s, add(s, 9, 5), add(s, 17, 7));
      break;
    }
    case "f3": {
      mat();
      disc([36, 48], 5);
      path([36, 48], polar([36, 48], 4, u * pi), 1, light);
      const x = 18 + u * 7,
        hip: Point = [x, 40],
        s: Point = [x - 6, 26];
      limb(hip, [x + 15, 41], [x + 29, 44], false, 1);
      body(hip, s, add(s, 1, -7));
      limb(s, [x - 9, 38], [x - 11, 52]);
      break;
    }
    default:
      ctx.restore();
      return false;
  }
  ctx.restore();
  return true;
}
