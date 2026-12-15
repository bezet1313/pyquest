import { useEffect, useRef } from "react";
import { maps, type Zone } from "./maps";

const TILE = 24;
const WIDTH = TILE * maps.valley.grid[0].length;
const HEIGHT = TILE * maps.valley.grid.length;
const ink = "#17152f";
const gold = "#ffc760";
const light = "#fff4b1";
const ruby = "#c03d4f";
const blue = "#72eafa";
const stone = ["#2f3156", "#44466a", "#56597e", "#757fa0", "#99a7c3"];

interface WorldMapProps {
  zone: Zone;
  x: number;
  y: number;
  facing: string;
  removed: string[];
  drop?: { x: number; y: number } | null;
}

function brush(ctx: CanvasRenderingContext2D) {
  function box(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function oval(x: number, y: number, w: number, h: number, color: string) {
    for (let i = -h; i <= h; i++) {
      const r = Math.round(w * Math.sqrt(1 - i * i / (h * h)));
      box(x - r, y + i, 2 * r + 1, 1, color);
    }
  }
  function stamp(x: number, y: number, pixels: string[], palette: Record<string, string>, flip = false) {
    pixels.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const color = palette[row[i]];
        if (color) box(x + (flip ? row.length - i - 1 : i), y + j, 1, 1, color);
      }
    });
  }
  function glow(x: number, y: number, r: number, color: string) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  return { box, oval, stamp, glow };
}

type Brush = ReturnType<typeof brush>;

function seed(value: number) {
  return (n: number) => {
    value = Math.imul(value, 1664525) + 1013904223 >>> 0;
    return Math.floor(value * n / 4294967296);
  };
}

function masonry({ box }: Brush, x: number, y: number, w: number, h: number, shade = 0) {
  const rand = seed(x * 13 + y * 39);
  box(x, y, w, h, ink);
  for (let j = 0; j < h - 1; j += 6) {
    for (let i = 0; i < w - 1;) {
      const size = Math.min(w - i, i === 0 && j % 12 ? 6 : 12);
      const c = rand(2) + shade;
      box(x + i, y + j, size - 1, Math.min(5, h - j - 1), stone[c]);
      box(x + i, y + j, size - 1, 1, stone[c + 1]);
      if (size >= 6) box(x + i + 1, y + j, 3, 1, stone[c + 2]);
      i += size;
    }
  }
}

function tree({ box, oval }: Brush, x: number, y: number, variant: number) {
  const rand = seed(x * 123 + y * 91);
  oval(x, y, 13, 3, "#14203480");
  box(x - 4, y - 10, 9, 10, ink);
  box(x - 3, y - 6, 3, 5, "#754353");
  const shades = [
    [ink, "#123447", "#185152", "#25715e", "#589971"],
    [ink, "#152b44", "#164252", "#196165", "#34807b"],
    ["#19203b", "#174350", "#22645b", "#49835d", "#8daf61"],
  ][variant];
  for (let k = 0; k < 3; k++) {
    const base = y - 6 - k * 7;
    const r = 13 - k * 3;
    for (let a = -r; a <= r; a++) {
      const top = base - 4 - Math.floor((r - Math.abs(a)) * 1.15);
      const low = base - Math.floor(Math.abs(a) * 0.28) - rand(3);
      const mid = Math.floor((top + low) / 2);
      box(x + a, top, 1, low - top + 2, shades[0]);
      box(x + a, top + 1, 1, low - top, shades[1]);
      box(x + a, top + 1, 1, mid - top + rand(4), shades[a > 3 ? 1 : 2]);
      box(x + a, top + 1, 1, rand(4) + 1, shades[a > 3 ? 2 : 3]);
      if (rand(3) === 0) box(x + a, top + 2, 1, 2, shades[a > 2 ? 3 : 4]);
    }
  }
}

function fortress(p: Brush) {
  const { box, oval, glow } = p;
  const x = 204;
  // Gate and recessed portcullis.
  box(x - 43, 35, 87, 57, ink);
  masonry(p, x - 35, 36, 71, 54, 1);
  box(x - 26, 42, 52, 4, stone[0]);
  for (let i = -24; i <= 24; i += 12) {
    box(x + i - 4, 28, 9, 10, ink);
    box(x + i - 3, 29, 7, 9, stone[2]);
    box(x + i - 3, 29, 7, 2, stone[4]);
  }
  box(x - 27, 38, 54, 3, stone[3]);
  for (let i = 0; i < 3; i++) {
    const r = 17 - i * 3;
    const c = [stone[0], stone[3], ink][i];
    oval(x, 68, r, r, c);
    box(x - r, 68, r * 2 + 1, 24, c);
  }
  for (let i = -8; i <= 8; i += 4) {
    box(x + i - 1, 59, 2, 6, stone[1]);
    box(x + i, 65, 1, 2, stone[1]);
  }
  box(x - 4, 46, 9, 10, ink);
  box(x - 3, 47, 7, 8, "#bc8949");
  oval(x, 51, 2, 3, blue);
  glow(x, 51, 13, "#50caff6e");
  for (let k = 0; k < 4; k++) {
    box(x - 12 - k, 90 + k * 3, 25 + k * 2, 3, stone[0]);
    box(x - 12 - k, 90 + k * 3, 25 + k * 2, 2, stone[3]);
  }
  for (const dir of [-1, 1]) {
    const a = x + dir * 36;
    // Buttress, turret, slit windows and pennant.
    oval(a, 91, 19, 3, "#18142d84");
    box(a - 15, 23, 31, 69, ink);
    masonry(p, a - 13, 26, 27, 62, 1);
    box(a + 7, 26, 7, 61, "#21183566");
    box(a - 14, 33, 29, 5, "#211835aa");
    for (const y of [42, 69]) {
      box(a - 3, y, 7, 11, ink);
      box(a - 1, y - 2, 3, 14, ink);
      box(a - 1, y + 1, 3, 8, "#dc6951");
      box(a - 1, y + 5, 2, 4, gold);
      glow(a, y + 6, 12, "#ff994958");
    }
    for (const y of [28, 57, 86]) {
      box(a - 17, y, 35, 7, ink);
      box(a - 16, y + 1, 33, 4, stone[2]);
      box(a - 16, y + 1, 32, 1, stone[4]);
    }
    for (let i = -12; i <= 12; i += 12) {
      box(a + i - 5, 18, 11, 11, ink);
      box(a + i - 4, 19, 9, 10, stone[2]);
      box(a + i - 4, 19, 9, 2, stone[4]);
    }
    box(a - 1, 3, 2, 15, ink);
    box(a - 1, 3, 1, 15, gold);
    for (let j = 0; j < 8; j++) {
      box(a + 1, 5 + j, 19 - Math.abs(j - 4), 1, j < 2 ? "#f25c53" : ruby);
    }
    box(a + 5, 6, 2, 5, gold);
    box(a + 4, 8, 4, 1, gold);
  }
}

function village(p: Brush) {
  const { box, oval, glow } = p;
  for (const shop of [false, true]) {
    const x = shop ? 276 : 132;
    oval(x, 190, 37, 5, "#1418317a");
    box(x - 33, 145, 66, 47, ink);
    box(x - 31, 151, 62, 38, "#975148");
    for (let k = 0; k < 4; k++) box(x - 31, 169 + k * 5, 62, 2, "#5f3541");
    for (const i of [-30, -10, 10, 29]) {
      box(x + i - 2, 157, 5, 33, "#45263a");
      box(x + i - 1, 157, 1, 33, "#c67d52");
    }
    if (!shop) {
      for (const dir of [-1, 1]) {
        const a = x + 20 * dir;
        box(a - 6, 167, 13, 13, ink);
        box(a - 4, 169, 9, 9, "#ff963c");
        box(a - 4, 173, 9, 5, gold);
        box(a - 1, 169, 2, 10, "#74363a");
        box(a - 5, 172, 11, 1, "#74363a");
        box(a - 7, 180, 15, 2, "#e29c5c");
        glow(a, 174, 13, "#ffca6366");
      }
      box(x - 8, 168, 17, 24, ink);
      box(x - 6, 170, 13, 20, "#754044");
      box(x - 5, 171, 4, 19, "#9d5451");
      box(x + 3, 181, 2, 2, gold);
      masonry(p, x + 14, 128, 12, 21, 1);
      box(x + 12, 128, 16, 3, stone[4]);
      for (let i = 0; i < 9; i++) {
        const w = 19 + Math.floor(i * .75) * 3;
        const y = 131 + i * 4;
        box(x - w, y, 2 * w, 5, ink);
        for (let a = -w + 1; a < w - 5; a += 6) {
          box(x + a, y + 1, 6, 3, a > w / 2 ? "#963847" : "#c64642");
          box(x + a, y + 1, 5, 1, a > w / 2 ? "#d44b45" : "#ef744e");
          box(x + a + 5, y + 2, 1, 2, "#803343");
        }
      }
      box(x - 25, 129, 50, 5, ink);
      box(x - 24, 130, 48, 2, "#fb9555");
      box(x - 16, 190, 33, 3, "#784047");
    } else {
      box(x - 27, 161, 54, 25, ink);
      box(x - 34, 182, 68, 7, "#673945");
      box(x - 34, 182, 68, 2, "#f7ba62");
      for (let j = -21; j <= 21; j += 7) {
        const color = [blue, "#ff4f67", "#97e93f"][(j + 21) / 7 % 3];
        oval(x + j, 179, 2, 2, color);
        box(x + j - 1, 175, 3, 3, color);
        box(x + j - 1, 174, 3, 1, gold);
        box(x + j - 1, 178, 1, 2, light);
      }
      for (let i = 0; i < 9; i++) {
        const a = x - 36 + i * 8;
        const color = i % 2 ? "#ffe69d" : ruby;
        box(a, 143, 8, 25, ink);
        box(a, 145, 8, 20, color);
        box(a + 1, 165, 6, 2, color);
        box(a, 157, 8, 3, i % 2 ? "#e59d66" : "#903249");
        box(a, 147, 8, 2, i % 2 ? "#fff6c1" : "#fb6a57");
      }
      box(x - 38, 141, 76, 4, "#8c4840");
      box(x - 38, 141, 76, 1, "#e6a862");
      oval(x, 143, 8, 8, ink);
      oval(x, 143, 6, 6, gold);
      oval(x, 143, 4, 4, "#9c5133");
      box(x - 1, 140, 2, 7, light);
    }
  }
}

function valley(p: Brush) {
  const { box, oval } = p;
  const rand = seed(3731);
  box(0, 0, WIDTH, HEIGHT, "#488162");
  for (let i = 0; i < 250; i++) {
    oval(rand(WIDTH), rand(HEIGHT), rand(18) + 3, 5 + rand(5), i % 2 ? "#4c8c65" : "#437b62");
  }
  for (let i = 0; i < 2500; i++) {
    const x = rand(WIDTH), y = rand(HEIGHT);
    const color = ["#39705c", "#599962", "#326456", "#79ab64"][rand(4)];
    box(x, y, 2, 1, color);
    if (i % 5 === 0) {
      box(x + 2, y - 2, 1, 3, color);
      box(x + 4, y - 1, 1, 2, color);
      if (i % 25 === 0) box(x + 3, y - 3, 2, 2, i % 2 ? gold : "#dcb5ff");
    }
  }
  // The paths trace the two unbroken east–west walks and the road to the gate.
  for (let pass = 2; pass >= 0; pass--) {
    const color = ["#cf9b66", "#976350", "#345952"][pass];
    for (let x = 20; x < 355; x++) {
      const w = 9 + pass * 2 + rand(3);
      box(x, 204 - w, 1, w * 2, color);
      if (x >= 114 && x < 303) box(x, 107 - w, 1, w * 2, color);
    }
    for (let y = 84; y < 218; y++) {
      const w = 11 + pass * 2 + rand(3);
      box(204 - w, y, w * 2, 1, color);
    }
    oval(204, 204, 24 + pass, 18 + pass, color);
  }
  for (let i = 0; i < 390; i++) {
    const x = i < 190 ? 22 + rand(330) : i < 300 ? 117 + rand(180) : 194 + rand(20);
    const y = i < 190 ? 195 + rand(19) : i < 300 ? 98 + rand(19) : 86 + rand(118);
    const w = 2 + rand(4);
    box(x, y, w, 1, i % 2 ? "#e6b778" : "#ad7559");
    if (i % 6 === 0) box(x, y - 1, w - 1, 1, "#f5ca87");
  }
  maps.valley.grid.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const x = i * TILE, y = j * TILE;
      if (row[i] === "g") {
        box(x, y, TILE, TILE, "#296055");
        for (let n = 0; n < 6; n++) {
          for (let m = 0; m < 5; m++) {
            const a = x + m * 5 + rand(3) - 1, b = y + n * 4 + rand(4);
            box(a, b - 2, 4, 6, "#245049");
            box(a, b - 3, 1, 6, "#5fac60");
            box(a + 2, b - 1, 1, 5, "#4c9560");
            box(a + 3, b - 3 - rand(3), 1, 6, rand(2) ? "#90c355" : "#6fbb62");
            box(a + 1, b + 1, 1, 2, "#7ca955");
          }
        }
      } else if (row[i] === "#") {
        if (j === 1) {
          masonry(p, x, y, TILE, TILE);
          box(x, y, TILE, 4, "#38735b");
        }
        if (j === 0 || j === 10 || i === 0 || i === 16 || (i >= 14 && j > 1)) {
          box(x, y, TILE, TILE, "#1c3842");
        }
      }
    }
  });
  // River banks, a cataract and a timber bridge over the current.
  for (let y = 0; y < HEIGHT; y++) {
    const w = Math.round(Math.sin(y / 11) * 2) + rand(2);
    const a = 70 + w - Math.max(0, 22 - Math.floor(Math.abs(132 - y) * 1.4));
    for (let pass = 3; pass >= 0; pass--) {
      box(a - pass * 2, y, 28 - w - w - rand(2) + pass * 4, 1,
        ["#287499", "#5dc0c0", "#1a384b", "#845047"][pass]);
    }
  }
  for (let i = 0; i < 150; i++) {
    box(73 + rand(20), rand(HEIGHT), rand(4) + 2, 1, i % 2 ? "#4cacc0" : "#205c83");
  }
  for (let x = 74; x < 95; x++) box(x, 20, 1, 30 + rand(6), ["#85dfe8", "#4cadd9", "#3b8cbd"][rand(3)]);
  for (let i = 0; i < 14; i++) oval(74 + rand(21), 53 + rand(5), 3, 1, i % 2 ? "#bafafa" : blue);
  box(61, 190, 46, 28, ink);
  for (let x = 62; x < 107; x += 5) {
    box(x, 191, 4, 25, "#af6252");
    box(x, 193, 3, 21, "#dfa35f");
  }
  for (const y of [187, 211]) {
    box(61, y, 46, 4, "#4d2e42");
    box(62, y, 44, 1, "#e69056");
    for (const x of [61, 82, 102]) {
      box(x, y - 4, 5, 9, ink);
      box(x + 1, y - 3, 3, 6, "#98504b");
      box(x + 1, y - 3, 3, 2, gold);
    }
  }
  for (let x = 0; x < WIDTH; x += 12) tree(p, x, 20 + rand(9), rand(2));
  for (const [x, y] of [[36, 68], [59, 71], [349, 43], [370, 71], [373, 166], [350, 166], [371, 236]]) {
    tree(p, x, y, rand(3));
  }
  for (let y = 31; y < HEIGHT; y += 18) {
    for (const x of [8, 398]) tree(p, x + rand(4), y, rand(3));
  }
  for (let x = 6; x < WIDTH; x += 15) {
    if (x < 71 || x > 95) tree(p, x, 258 + rand(8), rand(3));
  }
  // Sunlit wildflowers and mushrooms on the forest margins.
  for (const [x, y] of [[108, 61], [126, 78], [284, 54], [367, 83], [376, 178], [327, 159], [111, 226], [185, 164], [40, 156], [342, 221]]) {
    for (let i = 0; i < 5; i++) {
      const a = x - 8 + rand(16), b = y - 5 + rand(10);
      box(a - 2, b, 5, 2, "#295452");
      box(a, b - 4, 1, 5, "#a4db74");
      box(a - 1, b - 5, 3, 2, i % 2 ? "#ea7e88" : "#ffd885");
      box(a, b - 6, 1, 3, light);
    }
  }
  fortress(p);
  village(p);
}

function keep(p: Brush) {
  const { box, oval, glow } = p;
  const rand = seed(2604);
  const grid = maps.keep.grid;
  box(0, 0, WIDTH, HEIGHT, "#100f26");
  for (let i = 0; i < 800; i++) box(rand(WIDTH), rand(HEIGHT), 1 + rand(4), 1, "#1d1838");
  for (const x of [34, 374]) {
    for (const y of [70, 193]) {
      oval(x, y, 22, 6, "#252253");
      oval(x, y, 16, 3, "#454293");
      glow(x, y, 58, "#2679ca88");
      for (let j = 0; j < 5; j++) {
        const a = x + (j - 2) * 6;
        const h = 8 + rand(20);
        for (let k = 1; k < h; k++) {
          const w = Math.min(4, Math.floor(k / 2), h - k);
          box(a - w, y + k - h, w, 1, k < h / 3 ? "#78d8fe" : "#3bace2");
          box(a, y + k - h, w, 1, "#343d8f");
          box(a, y + k - h, 1, 1, blue);
        }
      }
    }
  }
  grid.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== ".") continue;
      const x = i * TILE, y = j * TILE;
      if ((grid[j - 1][i] === "#" && i !== 6 && i !== 10) || j === 1) {
        masonry(p, x, y - TILE, TILE, TILE);
        box(x, y - TILE, TILE, 2, stone[3]);
        if (j === 1) {
          oval(x + 12, 12, 6, 9, ink);
          box(x + 6, 12, 13, 9, ink);
          oval(x + 12, 12, 4, 7, "#3967a7");
          box(x + 8, 12, 9, 7, "#5acdf9");
          box(x + 11, 5, 2, 15, stone[0]);
          box(x + 7, 12, 10, 2, stone[0]);
          glow(x + 12, 14, 25, "#53d0ff50");
        }
      }
      if (grid[j + 1][i] === "#") masonry(p, x, y + TILE, TILE, 18);
      box(x, y, TILE, TILE, "#202039");
      const color = rand(2) ? "#3d4469" : "#43496f";
      box(x + 1, y + 1, 23, 23, color);
      box(x + 1, y + 1, 23, 1, stone[2]);
      box(x + 1, y + 1, 1, 23, stone[2]);
      for (let n = 0; n < 5; n++) box(x + rand(21), y + rand(22), 2, 1, stone[rand(2)]);
      if (grid[j + 1][i] === "#") box(x, y + 22, TILE, 2, stone[3]);
    }
  });
  for (const x of [156, 252]) {
    for (const y of [60, 108, 156, 204]) {
      oval(x, y + 9, 17, 5, "#14102677");
      box(x - 9, y - 16, 18, 26, ink);
      for (const a of [-6, -2, 2, 6]) {
        box(x + a - 1, y - 16, 3, 24, stone[1]);
        box(x + a - 1, y - 16, 1, 24, stone[3]);
      }
      for (const b of [y - 19, y + 5]) {
        box(x - 12, b, 24, 7, ink);
        box(x - 11, b + 1, 22, 4, stone[2]);
        box(x - 11, b + 1, 22, 1, stone[4]);
      }
      box(x - 3, y - 10, 6, 11, ink);
      box(x - 3, y - 8, 6, 2, gold);
    }
  }
  box(185, 29, 39, 203, ink);
  box(186, 30, 37, 201, "#86314d");
  box(190, 30, 29, 201, "#ad3853");
  for (const x of [188, 220]) {
    box(x, 30, 1, 201, gold);
    for (let y = 34; y < 230; y += 12) box(x - 1, y, 3, 3, gold);
  }
  for (let y = 84; y < 226; y += 24) {
    for (let i = -5; i <= 5; i++) {
      box(204 + i, y + Math.abs(i), 1, 2, "#d26455");
      box(204 + i, y - Math.abs(i) + 10, 1, 2, "#d26455");
    }
  }
  for (let i = 0; i < 5; i++) {
    box(184 - i, 225 + i * 5, 41 + i * 2, 5, ink);
    box(184 - i, 225 + i * 5, 41 + i * 2, 3, stone[2]);
    box(184 - i, 225 + i * 5, 41 + i * 2, 1, stone[4]);
  }
  oval(204, 60, 24, 19, stone[0]);
  oval(204, 60, 23, 17, gold);
  oval(204, 60, 22, 16, ink);
  glow(204, 59, 42, "#24c9ed77");
}

const colors: Record<string, string> = {
  k: ink, w: light, o: gold, b: "#a35640", r: ruby, R: "#ff5d52", s: "#ffbe89",
  n: "#343361", p: "#5262b5", P: "#7fb0ea", a: blue, u: "#1d9196", t: "#42e2ac",
  g: stone[1], G: stone[2], L: stone[4], f: "#794872", F: "#ed96aa", l: "#b2ff61",
};

const actors: Record<string, string[]> = {
  sage: [
    "......kkk......",
    "....kkFFfkk....",
    "...kFFssFFfk...",
    "..kFFsFFfFFfk..",
    "..kFffssffffk..",
    "..kffkssskffk..",
    "..kffkssskfkk..",
    "..kfsssbsssfk..",
    "..kffsssssfkk..",
    ".kfkkkbbbkkffk.",
    ".kfkttowottkfk.",
    ".kksuuttuuuskk.",
    "..kkuowowoukk..",
    "..kttutwtuttk..",
    ".kututuwututuk.",
    ".kuuwuwuwuwuuk.",
    ".kkkkkkkkkkkkk.",
    "...kbkk.kkbk...",
    "...kkk...kkk...",
  ],
  wild: [
    "........o.......",
    ".....o.ow.o.....",
    ".....booook.....",
    "....kkbbbbkk....",
    "...kttttttttk...",
    "..ktwwtttttttk..",
    ".ktwwttttttttuk.",
    ".ktttkttttkttuk.",
    "kttttkttttkttuuk",
    "kutttttttttttuuk",
    "kuuuttttttttuuuk",
    ".kuuuuuuuuuuuuk.",
    "..kkkkkkkkkkkk..",
  ],
  guard: [
    ".......kkkkkkk.......",
    "......kLLLLLGGk......",
    ".....kGGGGGGGGgk.....",
    "..kkkkgkkkkkkkgkkkk..",
    ".kLLGkkowkkkwokkGLLk.",
    "kLGGggkgggggggkggGGLk",
    "kGGGgGkkkkkkkkkGgGGGk",
    "kgggkLGGGGGGGGGLkgggk",
    ".kkkggGGGGoGGGgggkkk.",
    "kLLLkkgGGowoGGgkkLLLk",
    "kGGGgkkgggogggkkgGGGk",
    "kGgggk.kgggggk.kgggGk",
    ".kkkk.kkkkkkkkk.kkkk.",
    ".....kGGGgkgGGGk.....",
    "....kgggggkgggggk....",
    "....kkkkkkkkkkkkk....",
  ],
  keeper: [
    "...........o...........",
    "......o...owo...o......",
    "......bo.ooaoo.ob......",
    "......booboabooob......",
    ".......owoaawowo.......",
    ".......bboooooob.......",
    "......kgkkkkkkkgk......",
    "......kgkaakkakgk......",
    "......kgkkkkkkkgk......",
    "....kkogkgggggkgokk....",
    "...kwoobkoogoookboowk..",
    "..kooookkkoakkkkooook..",
    "..kbbbkGGkawakGGkbbbk..",
    ".krrrkkggkkokkggkkrrrk.",
    ".krokkkoGGggGGokkokrk.",
    ".krobk.kgoooogk.kobrk..",
    ".krrkk.kggagggk.kkrrk..",
    "krrk..kgggoggggk..krrk.",
    "krrk..kgGgogGggk..krrk.",
    "krk..koGGgoggGGok..krk.",
    "kk..kbbbbbbbbbbbk...kk.",
    "....kkkkkkkkkkkkk......",
  ],
  chest: [
    "..kkkkkkkkkkkk..",
    ".kowobbbbbbowok.",
    "koookRRRRRRkoook",
    "kobokrrrrrrkobok",
    "kkkkkkoookkkkkkk",
    "koobkowwwokbookk",
    "kobokookookobokk",
    "kobokkobokkobokk",
    "kobkbbkkkbbkbokk",
    "kowooooooooowokk",
    ".kkkkkkkkkkkkkk.",
  ],
  herb: [
    ".......w.....",
    "......wFw....",
    "..a....w..l..",
    ".awa..u..ltl.",
    "..a.l.u.ltl..",
    "...ltlukttk..",
    ".ltlttuttk.l.",
    "..ktktuukltk.",
    "...kltutttk..",
    "....kukutk...",
    ".....kkk.....",
  ],
};

const hood = [
  ".......kkk.......",
  ".....kkPPpkk.....",
  "....kPPpppppk....",
  "...kPpppppppnk...",
  "..kPpppppppnnnk..",
  "..kpppppppnnnnk..",
];
const hero = [
  "...kRrrrrrrrkk...",
  ".kRRrkowwoknnk...",
  "krrknnnaannnpnk..",
  ".kksknawaknkssk..",
  "...kknnaannkkk...",
  "...kppnnnnnpnk...",
  "..kppppnnnnnnnk..",
  "..koooooooooook..",
  "...kkkkkkkkkkk...",
];

function player({ stamp, box, oval }: Brush, x: number, y: number, facing: string, bob: number) {
  oval(x, y, 10, 3, "#11132da0");
  const side = facing === "west" || facing === "east";
  const face = facing === "north" ? [
    "..kppppppnnnnnk..",
    "..kpppppnnnnnnk..",
    "..knpppnnnnnnnk..",
    "..knnnnnnnnnnnk..",
    "...krrrrrrrrrk...",
  ] : side ? [
    "..kppppopooookk..",
    "..kpppookkkkkkk..",
    "..knppokkkkakk...",
    "..knnpokkkkakk...",
    "...krrrrrrrrrk...",
  ] : [
    "..kpppooooopppk..",
    "..knpookkkooknk..",
    "..knoakkkkkakok..",
    "..knoakkkkkakok..",
    "...krrrrrrrrrk...",
  ];
  box(x - 5, y - 3, 4, 4, ink);
  box(x + 2, y - 3, 4, 4, ink);
  stamp(x - 8, y - 21, [...hood, ...face, ...hero], colors, facing === "west");
  stamp(x - 5, y - 31 + bob, [
    "kkkkkkkkkkk",
    "kwwwwwwwwwk",
    ".koooooook.",
    "..koooook..",
    "...koook...",
    "....kok....",
    ".....k.....",
  ], colors);
}

function fire({ oval, box, glow }: Brush, x: number, y: number, frame: number) {
  const d = frame % 3;
  oval(x, y - 6, 4, 5, "#ee4428");
  oval(x + d - 1, y - 8, 2, 5 + d, "#ff903a");
  oval(x, y - 5, 2, 4, light);
  box(x + d - 2, y - 15 - d, 1, 2, gold);
  glow(x, y - 7, 23, "#ff9d375c");
}

function finalGate({ box, oval, glow, stamp }: Brush, x: number, y: number, frame: number, won: boolean) {
  oval(x, y + 12, 10, 3, "#17152f85");
  if (won) {
    glow(x, y, 26, "#ffbc3faf");
    stamp(x - 10, y - 10, [
      "...kkkkkkkkkkkkkkk...",
      "...kwwwwwwwwwwwwwk...",
      "kkkkoooooooooooobkkkk",
      "koookwowooooooobkoook",
      "kok.kwowooooooobk.kok",
      "kbk.kwoooowoooobk.kbk",
      ".kokkwowowawooobkkok.",
      ".kkbokwoooowooobkobk.",
      "..kkokwooooooobkokk..",
      "....kkkoooooobbkk....",
      "......kkboooobkk.....",
      ".......kkkkbkk.......",
      "........kwook........",
      "........kwobk........",
      ".......kowoobk.......",
      "......kwooooobk......",
      "....kkkkkkkkkkkkk....",
      "....kbowwwwwwobok....",
      "....kkkkkkkkkkkkk....",
    ], colors);
  } else {
    glow(x, y, 32, "#c65effc0");
    oval(x, y, 12, 15, ink);
    oval(x, y, 11, 14, "#d29dff");
    oval(x, y, 10, 13, "#863ef0");
    oval(x, y, 9, 12, "#37136d");
    for (let arm = 0; arm < 3; arm++) {
      for (let i = 0; i < 42; i++) {
        const angle = frame * 0.4 + arm * (2 * Math.PI / 3) + i * 0.12;
        const a = Math.round(Math.cos(angle) * i * 0.23);
        const b = Math.round(Math.sin(angle) * i * 0.29);
        box(x + a - 1, y + b - 1, 2, 2, i < 17 ? "#ead4ff" : "#b362ff");
      }
    }
    oval(x, y, 2, 3, "#fff5ff");
  }
  for (const dir of [-1, 1]) {
    const sx = x + dir * 13, sy = y - 4 + dir * 6;
    const size = (frame + dir) % 4 === 0 ? 2 : 1;
    const color = won ? light : "#f2cbff";
    box(sx - size, sy, size * 2 + 1, 1, color);
    box(sx, sy - size, 1, size * 2 + 1, color);
  }
}

function scenery(p: Brush, props: WorldMapProps, frame: number, dx: number, dy: number) {
  const { zone, x, y, drop, removed, facing } = props;
  const { box, oval, stamp, glow } = p;
  const bob = frame % 5 > 1 ? 1 : 0;
  if (zone === "valley") {
    for (let i = 0; i < 8; i++) {
      const wy = 58 + (frame * 2 + i * 27) % 206;
      if (wy < 186 || wy > 218) box(76 + i * 11 % 15, wy, 4, 1, "#8de8eb");
    }
    for (const a of [186, 222]) {
      box(a - 2, 74, 4, 9, ink);
      fire(p, a, 76, frame);
    }
    oval(218, 210, 8, 3, ink);
    for (let i = 0; i < 6; i++) oval(212 + 2 * i, 209 + (i % 2), 2, 1, stone[3]);
    fire(p, 218, 209, frame);
  } else {
    for (const a of [156, 252]) {
      for (const b of [60, 108, 156, 204]) fire(p, a, b - 8, frame + b);
    }
  }
  for (const point of maps[zone].points) {
    const overlap = point.x === x && point.y === y;
    const a = point.x * TILE + 12 + (overlap ? (x === 1 ? 14 : -14) : 0);
    const b = point.y * TILE + 20;
    if (removed.includes(point.id)) {
      if (point.id === "keeper") finalGate(p, a, b - 15, frame, removed.includes("camchee"));
      continue;
    }
    const sprite = actors[point.kind === "chest" ? "chest" : point.id];
    if (!sprite) continue;
    oval(a, b, 10, 3, "#17152f85");
    const still = point.kind === "chest" || point.kind === "herb";
    stamp(a - (sprite[0].length >> 1), b - sprite.length + (still ? 0 : bob), sprite, colors);
    if (still) {
      const sx = a + 5 - 9 * bob, sy = b - sprite.length - 4;
      glow(sx, sy, 9, "#ffdf776b");
      box(sx - 2, sy, 5, 1, light);
      box(sx, sy - 2, 1, 5, light);
    } else if (!overlap) {
      const sy = b - sprite.length - 12 + bob;
      oval(a, sy + 4, 5, 6, ink);
      const color = point.kind === "npc" ? gold : "#ff5966";
      box(a - 1, sy, 3, 5, color);
      box(a - 1, sy + 6, 3, 2, color);
    }
  }
  if (drop) {
    const dx = drop.x * TILE + 20, dy = drop.y * TILE + 14;
    oval(dx, dy, 5, 6, ink);
    oval(dx, dy, 4, 5, "#a45838");
    box(dx - 3, dy - 7, 7, 3, gold);
    box(dx - 1, dy - 2, 2, 5, gold);
    glow(dx, dy, 14, "#ffbd4955");
  }
  const stepping = Math.abs(dx + dy) > 5 && Math.abs(dx + dy) < 18;
  player(p, x * TILE + 12 + dx, y * TILE + 21 + dy - (stepping ? 2 : 0), facing, bob);
}

// Compose the detailed terrain once per zone. The small animation layer only
// redraws moving objects, and falls back to one frame for reduced motion.
export function WorldMap(props: WorldMapProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const background = useRef<HTMLCanvasElement | null>(null);
  const { zone, x, y } = props;
  const previous = useRef({ zone, x, y });
  useEffect(() => {
    const layer = document.createElement("canvas");
    layer.width = WIDTH;
    layer.height = HEIGHT;
    const ctx = layer.getContext("2d");
    if (ctx) {
      (zone === "valley" ? valley : keep)(brush(ctx));
      background.current = layer;
    }
  }, [zone]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    const layer = background.current;
    if (!ctx || !layer) return;
    const old = previous.current;
    previous.current = { zone, x, y };
    const dx = old.x - x;
    const dy = old.y - y;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const walking = !still && old.zone === zone && Math.abs(dx) + Math.abs(dy) === 1;
    const start = performance.now();
    let animation = 0;
    const paint = () => {
      const now = performance.now();
      const distance = walking ? Math.max(0, Math.round(TILE * (1 - (now - start) / 96))) : 0;
      ctx.drawImage(layer, 0, 0);
      scenery(brush(ctx), props, Math.floor(now / 190), dx * distance, dy * distance);
      if (distance) animation = requestAnimationFrame(paint);
    };
    paint();
    if (still) return;
    const clock = window.setInterval(() => { if (!document.hidden) paint(); }, 190);
    return () => {
      window.clearInterval(clock);
      cancelAnimationFrame(animation);
    };
  }, [props, x, y, zone]);

  const gate = zone === "keep" && props.removed.includes("keeper")
    ? (props.removed.includes("camchee") ? " Trofeum zwycięstwa." : " Otwarty portal do Camchee.")
    : "";
  return <canvas ref={canvas} width={WIDTH} height={HEIGHT} role="img"
    aria-label={`Mapa. ${zone === "valley" ? "Dolina" : "Twierdza Początków"}. Gracz na polu ${x}, ${y}.${gate}`}
    style={{ display: "block", width: "100%", height: "auto", imageRendering: "pixelated" }} />;
}
