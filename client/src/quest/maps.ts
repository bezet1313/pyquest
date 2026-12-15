export type Zone = "valley" | "keep";
export type Point = {
  id: string;
  x: number;
  y: number;
  kind: "camp" | "npc" | "shop" | "herb" | "chest" | "enemy" | "boss" | "entrance" | "exit";
  name: string;
};

type Region = {
  grid: string[];
  spawn: { x: number; y: number };
  points: Point[];
};

// Coordinates count from the top left. Only # blocks travel, g is tall grass.
export const maps: Record<Zone, Region> = {
  valley: {
    grid: [
      "#################",
      "#################",
      "####..#####..gg##",
      "#..#..##.##..gg.#",
      "#gg#.........gg.#",
      "#g##.........g..#",
      "#..####...###..##",
      "#..####...###...#",
      "#...............#",
      "#gg#..g.....g..##",
      "#################",
    ],
    spawn: { x: 8, y: 8 },
    points: [
      { id: "camp", kind: "camp", x: 8, y: 8, name: "Ognisko" },
      { id: "gate", kind: "entrance", x: 8, y: 3, name: "Twierdza Początków" },
      { id: "sage", kind: "npc", x: 6, y: 8, name: "Mira" },
      { id: "market", kind: "shop", x: 11, y: 8, name: "Kram" },
      { id: "herb", kind: "herb", x: 13, y: 8, name: "Zioła" },
      { id: "cache", kind: "chest", x: 1, y: 8, name: "Skrzynia" },
      { id: "wild", kind: "enemy", x: 12, y: 4, name: "Śluz" },
    ],
  },
  keep: {
    grid: [
      "#################",
      "#####.......#####",
      "###...#...#...###",
      "###...........###",
      "####..#...#..####",
      "##.............##",
      "##....#...#....##",
      "###...........###",
      "####..#...#..####",
      "######.....######",
      "#################",
    ],
    spawn: { x: 8, y: 9 },
    points: [
      { id: "exit", kind: "exit", x: 8, y: 9, name: "Wyjście" },
      { id: "guard", kind: "enemy", x: 8, y: 5, name: "Golem" },
      { id: "keeper", kind: "boss", x: 8, y: 2, name: "Strażnik Typów" },
      { id: "vault", kind: "chest", x: 12, y: 5, name: "Skarbiec" },
    ],
  },
};
