import type { Hero } from "./rules";

// The battlefield matches the map aspect ratio. Actors use double-sized pixels.
export const WIDTH = 272;
export const HEIGHT = 176;
const ink = "#10102a", gold = "#ffc557", glow = "#fff6bf", cyan = "#59fbf6";
const floor = Math.floor;

class Pixels {
  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  box(x: number, y: number, w: number, h: number, color: string) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  oval(x: number, y: number, rx: number, ry: number, color: string) {
    for (let dy = -ry; dy <= ry; dy++) {
      const dx = Math.round(rx * Math.sqrt(1 - (dy / ry) ** 2));
      this.box(x - dx, y + dy, 2 * dx + 1, 1, color);
    }
  }

  spark(x: number, y: number, color: string, r = 2) {
    this.box(x - r, y, 2 * r + 1, 1, color);
    this.box(x, y - r, 1, 2 * r + 1, color);
    this.box(x, y, 1, 1, "#ffffff");
  }

  jewel(x: number, y: number, r: number, color: string) {
    for (let i = -r; i <= r; i++) {
      const w = r - Math.abs(i);
      this.box(x - w, y + i, 2 * w + 1, 1, color);
    }
  }

  stamp(cx: number, bottom: number, sprite: Sprite, flash = false) {
    const { rows, palette } = sprite;
    const left = cx - Math.max(...rows.map(row => row.length));
    const top = bottom - rows.length * 2;
    rows.forEach((row, i) => {
      for (let j = 0; j < row.length; j++) {
        const c = palette[row[j]];
        if (c) this.box(left + j * 2, top + i * 2, 2, 2, flash ? glow : c);
      }
    });
  }
}

// Freeze all procedural details during animation, including on a re-render.
function sequence() {
  let state = 1729;
  return (size: number) => {
    state = (state * 16807) % 2147483647;
    return state % size;
  };
}

function valley(p: Pixels) {
  const rand = sequence();
  const sky = ["#191939", "#242055", "#332969", "#46327b", "#594287", "#75509a", "#a066a0", "#df8b9b", "#f7b191"];
  sky.forEach((color, i) => p.box(0, i * 8, WIDTH, 8, color));
  for (let i = 0; i < 80; i++) p.box(rand(WIDTH), rand(48), 1, 1, i % 3 ? "#9976bc" : "#ffd2bc");

  // Cratered moon, thin clouds and bands of receding mountains.
  p.oval(147, 25, 21, 21, "#ffc5a524");
  p.oval(147, 25, 18, 18, "#ffc5a53d");
  p.oval(147, 25, 15, 15, "#ffcd96");
  p.oval(148, 24, 14, 14, "#fff3bf");
  p.oval(141, 28, 4, 3, "#ffdfa7");
  p.oval(145, 33, 2, 2, "#ffdfa7");
  p.oval(143, 17, 2, 2, "#ffdfa7");
  for (let i = 0; i < 21; i++) {
    const x = rand(WIDTH), y = 31 + rand(21);
    p.box(x, y, 12 + rand(28), 1, "#fbafa957");
    p.box(x - 9, y + 1, 32 + rand(14), 2, "#f5a1b33b");
  }
  for (const [i, color] of ["#634383", "#40306b"].entries()) {
    let y = 46 + i * 9;
    for (let x = 0; x < WIDTH; x += 2) {
      y = Math.max(34 + i * 14, Math.min(60 + i * 5, y + rand(5) - 2));
      p.box(x, y, 2, 73 - y, color);
    }
  }
  p.box(0, 70, WIDTH, 10, "#332859");
  for (let i = 0; i < 3; i++) {
    const color = ["#353065", "#252652", "#171d40"][i];
    for (let x = -6; x < WIDTH + 8; x += 3 + rand(9)) {
      const base = 72 + i * 6 + rand(4);
      const h = 9 + rand(16) + (x < 19 || x > 249 ? 26 : 0);
      p.box(x, base - h, 1, h, color);
      for (let k = 0; k < h - 4; k++) {
        const w = Math.max(0, floor(k * .23) - floor(k % 7 / 4));
        p.box(x - w, base - h + k, w * 2 + 1, 1, color);
      }
    }
  }
  for (let y = 78; y < 93; y++) {
    p.box(0, y, WIDTH, 1, y < 84 ? "#8f739b" : "#536797");
    p.box(127 + rand(38), y, rand(21) + 1, 1, "#f6b895");
    p.box(rand(WIDTH), y, rand(21) + 1, 1, "#a899bd");
  }
  p.box(0, 93, WIDTH, 83, "#18364a");
  for (let i = 0; i < 360; i++) {
    const x = rand(WIDTH), y = 90 + rand(86);
    const color = y > 155 ? "#102138" : ["#245262", "#276066", "#12293e"][rand(3)];
    p.box(x, y, 2 + rand(11), 1, color);
    if (i % 3) continue;
    p.box(x + 2, y - 2, 1, 2, color);
    p.box(x + 4, y - 3, 1, 3, color);
    if (i % 12 === 0) p.box(x + 4, y - 4, 2, 1, "#ec8c96");
  }
}

const torches = [134, 262];

function keep(p: Pixels) {
  p.box(0, 0, WIDTH, HEIGHT, "#171832");
  const rand = sequence();
  for (let y = 0; y < 86; y += 7) {
    for (let x = rand(19) - 19; x < WIDTH; x += 19)
      p.box(x, y, 18, 6, ["#272441", "#212241", "#282844"][rand(3)]);
  }

  // Pointed lancet windows and carved pillars.
  for (const cx of [4, 56, 108, 160, 212, 264]) {
    for (let y = 6; y < 71; y++) {
      const w = Math.min(14, floor((y - 6) * .75));
      p.box(cx - w - 3, y, w * 2 + 7, 1, "#494467");
      p.box(cx - w - 1, y + 1, w * 2 + 3, 1, ink);
      p.box(cx - w, y + 4, w * 2 + 1, 1,
        ["#7fcbd8", "#488abe", "#3066a3", "#294688", "#27386a"][floor((y - 6) / 13)]);
    }
    p.box(cx - 1, 11, 3, 65, "#1a224b");
    p.box(cx - 14, 32, 29, 2, "#1b224d");
    p.box(cx - 14, 55, 29, 2, "#1b224d");
    p.jewel(cx, 32, 9, "#19234c");
    p.jewel(cx, 32, 6, "#559ccc");
    p.jewel(cx, 32, 3, "#b9fbef");
    p.box(cx - 17, 74, 35, 3, "#494467");
    p.box(cx + 18, 0, 16, 86, ink);
    p.box(cx + 20, 0, 12, 86, "#312e51");
    p.box(cx + 21, 0, 2, 86, "#474465");
    for (const y of [6, 14, 65, 72, 81]) {
      p.box(cx + 17, y, 18, 5, "#373352");
      p.box(cx + 17, y, 18, 1, "#635377");
    }
  }
  p.box(0, 86, WIDTH, 90, "#252141");
  for (let i = 0; i < 3; i++) {
    p.box(0, 86 + i * 4, WIDTH, 2, "#3b3c61");
    p.box(0, 88 + i * 4, WIDTH, 2, "#18162f");
  }
  for (let y = 99; y < 177; y += 10) {
    for (let x = rand(40) - 40; x < WIDTH; x += 40) {
      p.box(x, y, 38, 9, "#303051");
      p.box(x, y, 37, 1, "#494369");
      p.box(x + rand(22), y + 2, 9, 1, "#3f3c60");
    }
  }
  for (const x of torches) {
    p.oval(x, 54, 17, 21, "#ff5b3722");
    p.box(x - 3, 61, 7, 9, ink);
    p.box(x - 6, 58, 13, 5, "#5e3753");
    p.box(x - 7, 58, 15, 2, gold);
  }
}

// The eclipse, its distorted halo and the floating shards form a third battlefield.
function rift(p: Pixels) {
  const rand = sequence();
  p.box(0, 0, WIDTH, HEIGHT, "#160e33");
  const sky = ["#21103e", "#32134f", "#461561", "#5a1a74", "#77278b", "#9d369f", "#b7479c", "#e2649e"];
  sky.forEach((c, i) => p.box(0, i * 10, WIDTH, 10, c));
  for (let i = 0; i < 145; i++) p.box(rand(WIDTH), rand(71), 1, 1, "#fa9df2a8");

  const x = 151, y = 26;
  for (const r of [36, 27, 21, 18]) p.oval(x, y, r, r, "#ff6d9f36");
  p.oval(x, y, 16, 16, "#ff7d9f");
  p.oval(x, y, 15, 15, "#fff3c9");
  p.oval(x, y, 14, 14, "#201037");
  p.oval(x, y, 12, 12, "#140a26");
  for (let i = -48; i <= 76; i++) {
    const bend = y + 2 - floor(i / 5) + Math.max(0, floor(5 - i * i / 65));
    p.box(x + i, bend, 1, 5, "#ff61c56b");
    p.box(x + i, bend + 2, 1, 1, "#ffd2a9");
  }
  p.spark(x + 13, y - 6, "#fff6cb", 4);

  for (let i = 0; i < 2; i++) {
    const color = i ? "#2a133f" : "#6b226c";
    const base = 78 + i * 11;
    for (let x = 0; x < WIDTH; x += 2) {
      const h = floor(4 * Math.sin(x / 12) + rand(4));
      p.box(x, base + h, 2, 104 - base - h, color);
    }
    for (let j = 0; j < 19; j++) {
      const x = rand(WIDTH), h = 6 + rand(25);
      for (let k = 0; k < h; k++) {
        const shift = floor(k / 4) * (j % 2 ? 1 : -1);
        p.box(x + shift, base - k + 5, floor((h - k) / 3) + 1, 1, color);
      }
    }
  }
  for (let i = 0; i < 92; i++) {
    const x = rand(WIDTH), y = 96 + rand(80);
    p.box(x, y, rand(21) + 1, 1, "#a142c72e");
    if (i % 5 === 0) p.jewel(x, y, 1 + rand(3), "#744393");
  }
  for (let i = 0; i < 15; i++) {
    const x = rand(WIDTH), y = 40 + rand(65), size = 2 + rand(4);
    p.jewel(x, y, size, "#ff86db");
    p.jewel(x, y + 1, size, "#37174b");
  }
}

const stone = { dark: "#343050", middle: "#514c75", rim: "#ac91aa", base: "#9b6b5c", sigil: gold };
const grass = { dark: "#154054", middle: "#2b6e63", rim: "#8bc576", base: "#448661", sigil: "#b2e681" };
const obsidian = { dark: "#240f41", middle: "#452166", rim: "#c971e6", base: "#802080", sigil: "#ffbac2" };

function platform(p: Pixels, x: number, y: number, r: number, palette: typeof stone) {
  const h = floor(r / 4);
  const { dark, middle, rim, base, sigil } = palette;
  p.oval(x, y + 8, r + 3, h + 1, ink);
  p.oval(x, y + 6, r, h, dark);
  for (let j = -r + 6; j < r; j += 12) {
    const dy = floor(h * Math.sqrt(1 - (j / r) ** 2));
    p.box(x + j, y + dy, 2, 7, ink);
    p.box(x + j + 2, y + dy, 3, 6, middle);
  }
  p.oval(x, y + 3, r, h, base);
  p.oval(x, y, r, h, rim);
  p.oval(x, y, r - 4, h - 2, middle);
  p.oval(x, y, r - 10, h - 4, dark);
  p.oval(x, y, r - 13, h - 5, middle);
  for (let i = 0; i < 12; i++) {
    const dx = Math.round((r - 11) * Math.cos(i * Math.PI / 6));
    const dy = Math.round((h - 5) * Math.sin(i * Math.PI / 6));
    p.jewel(x + dx, y + dy, 1, sigil);
  }
  p.oval(x, y + 1, floor(r * .55), floor(h * .42), dark);
  p.oval(x, y + 1, floor(r * .42), floor(h * .28), ink);
}

export function paintField(ctx: CanvasRenderingContext2D, enemy: string) {
  const p = new Pixels(ctx);
  const [draw, colors] = enemy === "camchee" ? [rift, obsidian] as const
    : enemy === "guardian" || enemy === "golem" ? [keep, stone] as const
    : [valley, grass] as const;
  draw(p);
  platform(p, 207, 87, 57, colors);
  platform(p, 66, 146, 70, colors);
}

type Sprite = {rows: string[]; palette: Record<string, string>};
function sprite(palette: Sprite["palette"], data: string): Sprite {
  return {
    palette: { "#": ink, y: gold, Y: glow, C: cyan, W: "#ffffff", ...palette },
    rows: data.trim().split("\n"),
  };
}

const hero = sprite({
  a: "#242348", b: "#343361", c: "#44509d", d: "#5262b5", e: "#7fb0ea", f: "#c5e6ff",
  g: "#ad643d", r: "#86203e", s: "#bc2742", t: "#e73d48", u: "#ff9061",
}, `
.....................#########
..................###eeeeeffff###
................##eddccccccdddeff##
...............#edcccbbbbcccccdddef#
..............#edccbbbbbbbbbccccdeef#
.............#edccbbbbbbbbaaabccdeef#
.............#dccbbbbbaaaaabbbcdeyYYg#
............#edcbbbbbaaaabbccdeyYgg###
............#dccbbbaaaabbccdeyggaaa#
............#ccbbbaaaabbbcdgygaaaa##
...........#dcbbbaaabbcddgygaa##CCW#
...........#cbbabbaabbcdgygaaa#####
..........#cbaabccddddcgygaabb##g#
..........#baabbcccccbbgygaa###gg#
..........#bbbccbbbaaaagyg##uuu##
..###......###aabbbaaaa##uuttt#
...#t####.....##a####uuttttss#
....#tstt######uuttttttssrrr#
..###ssttttttttttssssrrrttss#.....##.....#
.#ttttssssssssssrrrrrsttssr#.....#fe#...#e#
#usrrr####rrr##ssttttssrr##c#....#fe####ef#
#############ustssrrrrr##defe#....#deeeddf#
...........#utssrrr###ccdefYYg#..#bcccdde#
..........#tsrrrr##bbccdeyYggg#..#yyggee#
.........#tsrr##dcccbbccyggaaa###gyYygg#
........#tsrr#decccccbbb##bbccddeeeeyg#
........#sr#ddecbbccccbaaa#bcccddddec#
.......#rr#deccbbbccbcbbaaa#abbbcddc#
.......#r#dccbbbbbccbbcbbaa##abbbc##
......#r#dccbbbbbbccbbbcbbaa######
......##dccbbbaabbccbbbbcbbaa#
......#dccbbbaabbbccbbbbbcbaa#
.....#edcbbaaaabbbccbbbaabbbaa#
....#edcbbaaabbbbcddcbbaaabbaaa#
...#edcbaaaabbcccddcccbbaaaabaa#
...#dcbaaaabbcccddeccccbbbaaabbb#
..#dcbaabbbccdddeecccccbbbbbaabb#
.#dcbbccddddeeeYYygggcccbbbbbaabb#
#dyygggyyyyygggggg###gggggggyyygg#
######bbb####aaaaa#..######aaa####
.....#aaabbb##aaaa#.....#bbbaaa###
.....#aaaaaaa#gggg#.....#aaaaggge#
......#############.....##########
`);

const slime = sprite({
  a: "#153e55", b: "#137373", d: "#23b785", e: "#6ae899", f: "#baffae",
  g: "#c36638", z: "#ef526f",
}, `
...........#.....#.....#
..........#Y#...#Y#...#Y#
...........#Y#.#gyg#.#y#
...........#yYygygygyyy#
............#gyyyzyyyg#
...........##ggggggggg##
.........##ffeeeeeeeffee##
........#fWWfeeeeeeeeeefee#
.......#fWWfeeeddddeeeeefe#
......#fWfeeddddddddddeeeef#
......#efeddddbbbbbdddeeeef#
.....#feedd#########bbddeeef#
.....#eddb############bddeef#
.....#eddb#Yy#####yY##bdddef#
....#feddb##Yy###yY###bdddef#
....#eedddb##########bddddfe#
...#feedddeebbbbbbbbddeefeeed#
..#ffeeddddeeeeeeeedddeeefeedb#
.#feeedddbbdddeeedddddddeeeddb#
.#edddddbbbbbdddddddbbbbdddbaa#
.#bdddbbaaaabbbbbbbbbbaaaaabb#
..#baaaabbbbaaaaaaaaaabbbbba#
...#########################
`);

const shade = sprite({
  a: "#221634", b: "#3d2168", c: "#6a36a4", d: "#a456d2", e: "#e991ff",
  m: "#fe3283", M: "#ffb5ce",
}, `
...........................#
..........................#e#
..................#.....##d#
.................#d#..##ddc#
.................#cd##ddcbb#
................#bddddcbbb#
.........#...###ddccbbabc#
........#d###deedccbbabc#....#
.......#cddeedccbbbbbbb#....#e#
.......#ddedccbbbbaaabcc####d#
......#edccbbbaaaaaaabccdddd#
.....#edcbbaaaaaaaaaaabccbb#
.....#dcbba###aaaaaaabbbbc#
....#edcba########aaaabbbb#
....#dcb############aabbbbc#
....#cc#mm######mmm##aaabbc#
....#bb#MMm####mMM###aaabbd#
....#bb##mm####mm###aaabbd#
.....#ab############aabbc#..#
......##bba######aabbccd#..#d#
....##cbdcbbbbbbccccdcb#..#dc#
...#ddbbacccdddddcccbba###dd#
..#dcbb##abccccccbbbaaabbcd#
.#dcbc#.#bbaabbbbaaaaaabbc#
.#b#b#..#cbaaaaaaaaaabbbc#
..#.#...#dcbaa####abbbccd#
.........#cba#...#bcdde##...#
..........#cb#....#ddc#..#.#e#
...........#bc#...#ec#..#d#d#
............###....#c###cdd#
....................#ddddc#
.....................#####
`);

const golem = sprite({
  a: "#30304b", b: "#484764", c: "#6a708d", d: "#969caa", e: "#b8c2c1",
  r: "#a44143", g: "#f08537",
}, `
.................#########
...............##eeeeeeede##
.............##dddcccccbdcbd#
............#edcbbbcccbbdcbd#
............#dccbbbccbbbdcbb#
............#ccccbbcbbaabcbb#
............#bbbbaaaabbbaabb#
............#aaa##########ba#
...........##a##YYy###yYY###d#####
......######a###ggg###ggg#aceddded##
....##eedddc##aa#######aa##edcbbcdee#
...#ddcccbbab#baaaaaaaabb#edcbbaacde#
..#dcbbbbaaaa#cbbyygyyyb#edccbbabccd#
..#cbbaaa##ba#bcbgggggbb#dcbbbbbbccc#
..#baaa##bc#dd#bbbaaaabb#cbbbaaabbbb#
...####cbbb#ddc###bbbb##bbbbbaaaaba#
......#bab#cbbcdgg####ggdccb#######
..#####aa#ccbbbgYYyyyyYYcbbaba##b#
.#eeddc##bcbbaaagYYWWYygbaaabbaaa####
#deccccb#bbaaaaabgyYYygbaaaa##eeddcce#
#dcbbcbb##aabbbbbaagggabbbba#dcccbcced#
#cbaaabb#.#bcddccbaaaaacddcb#ccbbbccdd#
#cccbbba#.#bcccbbbaaaaabcccb#bbbabbccd#
#bcccbb##..#aaaabb###bbaaaa##bbabbbccb#
.#bbbbba#..#bbbbba#.#aabbbb#.#aaabbbb#
..######..#ddccbba#.#bccdcc#.#bbbbbaa#
..........#cbbaaa#...#abbcb#..#######
..........#baaaba#...#aabbb#
.........#babbbb#....#aabbbb#
........#ddccbbc#....#bbccddd#
.......#dccbbbba#....#aabbbbcc#
.......#aaabbbba#....#aaabbbaa#
........########......########
`);

const guardian = sprite({
  a: "#262342", b: "#3a3b65", c: "#506192", d: "#91a4ce", e: "#bfddde",
  g: "#af6138", h: "#733d4a", r: "#711f40", s: "#bf3642", t: "#ff7048",
  v: "#138095", V: "#2ad7de",
}, `
........................#
.................#.....#Y#.....#
................#Y#...#Yyy#...#Y#
............#...#yg#.#Yyggy#.#gy#....#
............#Y#.#yyg#YygCggy#yyg#..#Y#
............#yYyyygyYygCWVggyggyYyyyg#
.............#gyygghygCWCCVgggghggyg#
.............#ggghhggyVCCVgygghhggg#
.............#hyYYYYYyyVVyyYYYYYyyg#
.........#...#ghgggggggyygggggggghg#...#
.........#Y###dcbbbbaahgggaabbbcbbc###Y#
.........#gYyycbaaaaaahggaaaaaaabbbyyYg#
......#...#gyyba#######gga#######aagygg#..#
.....#Y#..#ghg##VCCC########CCCV###ghg#..#Y#
....#yYg###ghg##vvVCC######CCVvv###ghg###gyY#
...#Yyygyy#gyga#######yvyy#######aagy#ygyyyY#
...#YYygggh#gygbaaaaghgyghhgaaaabagyghghggyYY#
..#yYggbbbgg#gygbaaagyghgyhgaaaabgygggbbbbggyY#
.#yYggcddbcgg#gyggagyghhgghggaagyg#ggcddecbggyY#
#yYgcdccbbbcgg#hgyygygghghyggygyg#ggcddcbbbccgyY#
#Yygcbbbaabbcggg#ghgyygghgyyghg#gggbcbbbbaaabcgyY#
#yggbbbaaaabbcggg##gggyyygggg##gggcbbbaaaaaabbggg#
#ghggggggggggyyggggghghgyghghgggggyygggggggggghh#
.#hhgyyyyyyggghbcdghgggYYggghgdcbbhggyyyyyyyghh#
.#shhggghhhh##bcccbgggYCCYgggbcbbb##hhhhgggghhs#
.#tsr#aaaabb#bbbbbbbgYCVWCygbbbbaba#bbaaaaarst#
#tsrr#bccccb#bbbbbaagYCWWCygbaaabbba#bcccbaarst#
#tsr#cddcbbab#abbbbaagYCCygaabbbbab#bbbcbdc#rst#
#sr#gyyyggghb#abbbbaaaagyaaaabbbbaa#ghggyyyg#rs#
#sr#ghgggggghb#acccbbaaaaaaabbccba#hhggggghg#rs#
#rr#gyyyyyggb#b#bbbbbbbbbbbbbbbba#a#gyyyyygg#rr#
#r#gygbcccbbg#ba#gggggggggggggggg#ba#gybcccbbg#r#
#r#ghgcbbbba#bbb#yyygggyyygggyyyy#bba#ghcbbbba#r#
#r#gggbbbba#abbc#ggghgyCCyghggggg#cbb#gggbbbaa#r#
#r#bggggga#bcbcb#srhhhgyyghhhrss#bcbc#bggggga#rr#
#sr######bbccbb#tsrrrhhgghhrrrst#bbcbb#######rs#
#tssrr#gbbcbbba#srrr#rhghr#rrrsr#abbcbbg#rrssst#
#sr#r#gygbbbaa#rrs##.##hg##.##srr#aabbbgyg#rr#rs#
#r#.#cgggyyyyg#r##....#h#....##rr#gyyyygggc#r#..#
.#.#cbbbbgggg###.......#.......###ggggbbbbb##
...#gggggggyg#...................#gygggggggg#
...##########.....................##########
`);

// Mirror the branching antlers and pairs of eyes around the central vertical pupil.
const camchee = sprite({
  a: "#200d33", b: "#321342", c: "#512176", d: "#8541be", e: "#be78f5",
  f: "#ffe0e4", m: "#ff3993", r: "#b1125e", t: "#ff814e", z: "#0f071b",
}, `
............#.......#
...........#f#.....#f#
.......#...#e#.....#e#
......#f#..#fe#...#fd#...#
......#fe#.#ed##..#ec#..#f#
.......#fe##eddf##ed#...#e#
........#feedccdeedc#..#ed#
......#..#eedcbcdcc#..#ed#...m
......#e###ddcbbcda###edc#..#m
......#fedccdcbaabccdecaa##.mt
.......#deedccbaaaaccbaabdc#mY
........###ddcbbaaaaabbcdearmf
...........#cccbbaaaabbbdazrmY
..........#dcccbb#zzzzzzzzzzrm
.......###edccbb#zmmYtzzzzzzzz
.....#edcccbaaa#zzrmmtmzzzzzzz
....#eccbaa##bbazzzzzzzzzzzzzz
....#cbba##.##dcazmmYYtmzzzzzz
...#ca###.##edcbaazrmtttmzzzzz
...#b#..##edcbbaaaazzzzzzzzzzz
...##..#edcbbaaaaaabccazzzzzzz
..#...#dccb#aaa##edcbccdeazzza
.#e#.#ccb#.#ab#.#dcbbaacdeccd
.#fd#cbb#.#bc#.#dcbaaaabccdemr
.#fe#ba###dc#..#cbbaaazzrrmmtY
..#edba#edb#..#cbbaazzrmtYffYz
..#edb#dcb#...#bbaazrmtYfffYtz
.#fdcbbba#....#baaaazrmttYfYtz
.#ecbcbb##...#cbbaaaazzrrmmtYz
#edbcddcba#..#cbbbaaaabccdemmr
#ecbd#edcb#.#dcbbbacabbcddbdem
#fc#e#.#dc##dcbbaabcdccbbaabcd
#f#.#f#.#e#ccbaaaacd#ecbaaaabc
.#..#f#..##cbaaaabde#cbbbaaaab
.....#...#dbb#abaed#.#bbbaaaab
........#cb#.#bcd#...#cbbbaaaa
.......#d#..#ac#......#cbbbaaa
.......#...#c#.........#dcbbbb
...........#.............#dcbb
..........................##dc
............................##
`);
camchee.rows = camchee.rows.map(row => {
  const half = row.padEnd(30, ".");
  return half + half.slice(0, -1).split("").reverse().join("");
});

const enemies: Record<string, Sprite> = { slime, shade, golem, guardian, camchee };

// Resolve gear once per outfit. The body, floating focus and hood clasp vary independently.
export function outfit({ armor, focus, charm }: Hero["equipment"] = {}) {
  const palette = { ...hero.palette };
  if (armor === "mail") {
    Object.assign(palette, { b: "#455061", c: "#617483", d: "#91a4ac", e: "#d0e7e4", f: "#ffffe6" });
  } else if (armor === "mantle") {
    Object.assign(palette, { b: "#42216d", c: "#6d36a2", d: "#a273da", e: "#cbafff", f: "#ffeeff" });
  }
  const rune = focus === "prism" ? "#ffa4ff" : focus === "crystal" ? gold : cyan;
  const clasp = charm === "amber" ? "#ff903b" : charm === "ring" ? "#c3f4ff" : null;
  return { body: { ...hero, palette }, rune, clasp, crowned: charm === "crown" };
}

function bolt(p: Pixels, x: number, y: number, direction: number, color: string) {
  for (let i = 1; i < 5; i++)
    p.box(x - i * 6 * direction, y + i * 2 * direction, 6 - i, 2, color);
  p.jewel(x, y, 5, color);
  p.jewel(x, y, 3, "#ffffff");
  p.spark(x - 9 * direction, y - 5, glow);
}

export function paintBattle(
  ctx: CanvasRenderingContext2D,
  enemy: string,
  frame: number,
  gear: ReturnType<typeof outfit>,
  foeHit: boolean,
  heroHit: boolean,
) {
  const p = new Pixels(ctx);
  const incomingFrame = frame - (foeHit ? 4 : 0);
  const hit = foeHit && frame === 3 ? "enemy"
    : heroHit && incomingFrame === 3 ? "hero" : null;
  const bob = [0, -1, -2, -2, -1, 0, 0, 0][frame % 8];
  if (enemy === "guardian" || enemy === "golem") {
    for (const x of torches) {
      const sway = (frame + x) % 3 - 1;
      p.oval(x, 53, 5, 6, "#e65a34");
      p.jewel(x + sway, 47, 4, "#ff9742");
      p.oval(x, 53, 4, 5, gold);
      p.jewel(x, 54, 3, glow);
      p.box(x + sway * 3, 41 + bob, 1, 2, gold);
    }
  } else if (enemy === "camchee") {
    // Burning fragments orbit the eclipse while the broken chains rise.
    for (let i = 0; i < 9; i++) {
      const angle = frame * .08 + 2 * Math.PI * i / 9;
      const x = 151 + Math.round(21 * Math.cos(angle));
      const y = 26 + Math.round(21 * Math.sin(angle));
      p.jewel(x, y, i % 3 ? 1 : 2, "#ff9ed7");
    }
    for (const sign of [-1, 1]) {
      for (let link = 0; link < 6; link++) {
        const x = 207 + sign * (61 - link * 7);
        const y = 58 + link * 5 + bob;
        p.jewel(x, y, 4, "#ed93ff");
        p.jewel(x, y, 3, "#61296b");
      }
    }
  } else {
    p.spark(186, 16, "#d596bc", frame % 8 === 1 ? 2 : 1);
    p.spark(126, 8, "#d596bc", frame % 8 === 3 ? 2 : 1);
  }
  for (let i = 0; i < 15; i++) {
    const x = (i * 43 + 4) % WIDTH;
    const y = 130 - (i * 197 + frame) % 84;
    if ((i + frame) % 9 === 0) p.spark(x, y, gold, 1);
    else p.box(x, y, 1, 1, "#ffc557c9");
  }
  const foeY = enemy === "shade" ? 77 + bob * 2 : enemy === "camchee" ? 88 + bob * 2 : 89 + bob;
  const foeX = hit === "enemy" ? 210 : 207;
  p.stamp(foeX, foeY, enemies[enemy] ?? slime, hit === "enemy");

  const heroX = hit === "hero" ? 59 : 62;
  p.stamp(heroX, 149, gear.body, hit === "hero");
  if (gear.clasp) {
    p.jewel(heroX + 7, 102, 4, ink);
    p.jewel(heroX + 7, 102, 3, gear.clasp);
    p.spark(heroX + 7, 101, glow, 1);
  }
  if (gear.crowned) {
    for (const x of [heroX - 2, heroX + 5, heroX + 12]) {
      p.jewel(x, 65, 4, ink);
      p.jewel(x, 65, 3, gold);
      p.jewel(x, 64, 1, glow);
    }
    p.box(heroX - 5, 68, 21, 2, gold);
  }

  // A levitating rune lights the hero's hand.
  const x = heroX + 43, y = 89 + bob;
  p.oval(x, y, 14, 14, gear.rune + "1c");
  p.oval(x, y, 10, 10, gear.rune + "42");
  p.jewel(x, y, 8, gear.rune);
  p.jewel(x, y, 6, "#157098");
  p.jewel(x, y, 4, gear.rune);
  p.jewel(x, y, 2, "#ffffff");
  p.spark(x + 10, y + 6, gear.rune, 1);
  p.spark(x - 9, y - 6, gear.rune, bob < 0 ? 2 : 1);

  if (foeHit && frame < 3) bolt(p, 127 + frame * 29, 82 - frame * 10, 1, gear.rune);
  if (heroHit && incomingFrame >= 0 && incomingFrame < 3)
    bolt(p, 176 - incomingFrame * 34, 69 + incomingFrame * 11, -1, enemy === "camchee" ? "#ff55d9" : "#ff775d");
}
