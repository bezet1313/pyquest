import { useEffect, useRef } from "react";
import { HEIGHT, WIDTH, outfit, paintBattle, paintField } from "./battleArt";

import type { Hero } from "./rules";

type BattleProps = {
  equipment?: Hero["equipment"];
  enemyId: string;
  enemyName: string;
  hp: number;
  maxHp: number;
  foeHp: number;
  foeMaxHp: number;
  level: number;
  foeLevel: number;
  turn: number;
  playerName: string;
};

function Status({ name, hp, max, level, player = false }: {
  name: string; hp: number; max: number; level: number; player?: boolean;
}) {
  const accent = player ? "#68ead4" : "#ff9573";
  const progress = Math.max(0, Math.min(1, hp / max));
  return (
    <div style={{
      position: "absolute", ...(player ? { right: "3%", bottom: "6%" } : { left: "3%", top: "6%" }),
      width: "45%", padding: "1.5cqw 2cqw", color: "#fff2ce", background: "#15152cf7",
      font: "bold 3.1cqw/1.15 ui-monospace, monospace",
      border: "0.5cqw solid #e6ba71", boxShadow: "0 0 0 .75cqw #11102a, 0 1.4cqw 0 .75cqw #10102a77",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: ".9cqw" }}>
        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
        <span style={{ whiteSpace: "nowrap", color: "#ffd27a", fontSize: "2.7cqw" }}>Poz. {level}</span>
      </div>
      <div style={{ background: "#373451", height: "2.3cqw", margin: "1.3cqw 0 1cqw" }}>
        <div style={{
          height: "100%", width: `${progress * 100}%`,
          background: progress <= .2 ? "#ff5864" : accent,
          boxShadow: "inset 0 .65cqw 0 #ffffff60, inset 0 -.5cqw 0 #00000036",
        }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "2.8cqw" }}>
        <span style={{ color: accent }}>HP</span>
        <span>{hp} / {max}</span>
      </div>
    </div>
  );
}

export function BattleScene(props: BattleProps) {
  const { enemyId, enemyName, hp, maxHp, foeHp, foeMaxHp, level, foeLevel, turn, playerName } = props;
  const { armor, focus, charm } = props.equipment ?? {};
  const canvas = useRef<HTMLCanvasElement>(null);
  const prev = useRef({ enemyId, hp, foeHp, turn });

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const field = document.createElement("canvas");
    field.width = WIDTH;
    field.height = HEIGHT;
    const bg = field.getContext("2d");
    if (!bg) return;
    paintField(bg, enemyId === "guardian" || enemyId === "golem");

    const before = prev.current;
    prev.current = { enemyId, hp, foeHp, turn };
    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const exchange = animate && before.enemyId === enemyId && turn > before.turn;
    const gear = outfit({ armor, focus, charm });
    const foeHit = exchange && foeHp < before.foeHp;
    const heroHit = exchange && hp < before.hp;
    let frame = 0;
    const draw = () => {
      ctx.drawImage(field, 0, 0);
      paintBattle(ctx, enemyId, frame++, gear, foeHit, heroHit);
    };
    draw();
    if (!animate) return;
    const timer = window.setInterval(draw, 125);
    return () => window.clearInterval(timer);
  }, [enemyId, hp, foeHp, turn, armor, focus, charm]);

  return (
    <div data-testid="battle-scene" style={{ position: "relative", width: "100%", containerType: "inline-size" }}>
      <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true"
        style={{ display: "block", width: "100%", height: "auto", imageRendering: "pixelated" }} />
      <Status name={enemyName} hp={foeHp} max={foeMaxHp} level={foeLevel} />
      <Status name={playerName} hp={hp} max={maxHp} level={level} player />
    </div>
  );
}
