import { QuestSession, QuestLink, QuestStart } from "../quest/Quest";
import { ArenaLink } from "./Arena";
import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { curriculum, getTotalLessons, getLessonById } from "@/data/curriculum";
import { Terminal } from "lucide-react";
import { completedMissions, setPlayerId, getLastLesson, clearLastLesson } from "@/lib/player";
import { usePlayer, PlayerStatus } from "@/components/PlayerStatus";

const CLASSES = [
  { emoji: "⚔️", name: "Wojownik" },
  { emoji: "🧙", name: "Mag" },
  { emoji: "🗡️", name: "Łotrzyk" },
];

function DungeonLogo({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 80 80" width={size} height={size} aria-label="PyQuest logo" fill="none">
      <rect x="4" y="4" width="72" height="72" rx="4" fill="none" stroke="#2e1e24" strokeWidth="1" />
      <path d="M20 60 L20 36 Q20 20 40 20 Q60 20 60 36 L60 60 Z" fill="#110d0f" stroke="#c9962a" strokeWidth="1.5" />
      <line x1="32" y1="60" x2="32" y2="38" stroke="#6b2d3e" strokeWidth="1.5" />
      <line x1="40" y1="60" x2="40" y2="34" stroke="#6b2d3e" strokeWidth="1.5" />
      <line x1="48" y1="60" x2="48" y2="38" stroke="#6b2d3e" strokeWidth="1.5" />
      <line x1="22" y1="46" x2="58" y2="46" stroke="#6b2d3e" strokeWidth="1" />
      <circle cx="34" cy="44" r="2.5" fill="#c9962a" opacity="0.9" />
      <circle cx="46" cy="44" r="2.5" fill="#c9962a" opacity="0.9" />
      <circle cx="34" cy="44" r="1" fill="#ff8c00" />
      <circle cx="46" cy="44" r="1" fill="#ff8c00" />
      <path d="M30 20 L40 12 L50 20" fill="none" stroke="#c9962a" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="40" cy="12" r="2" fill="#7c3aed" />
    </svg>
  );
}

export default function Home({ openQuest = false }: { openQuest?: boolean }) {
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const { data: player, isLoading, error, refetch } = usePlayer();
  const [playerName, setPlayerName] = useState("");
  const [selectedClass, setSelectedClass] = useState(0);

  const createPlayer = useMutation({
    mutationFn: (data: { name: string; avatar: string }) => api.createPlayer(data),
    onSuccess: p => {
      setPlayerId(p.id);
      clearLastLesson();
      qc.setQueryData(["/api/players", p.id], p);
      qc.invalidateQueries({ queryKey: ["/api/players"], exact: true });
    },
  });
  if (isLoading || (error && !player)) return <PlayerStatus error={error} retry={refetch} />;

  const lastLesson = getLastLesson();
  const completedIds: string[] = player ? JSON.parse(player.completedLessons || "[]") : [];
  const totalLessons = getTotalLessons();
  const progress = totalLessons > 0 ? Math.round((completedIds.length / totalLessons) * 100) : 0;

  if (openQuest) {
    if (player) return <QuestSession key={player.id} playerId={player.id} name={player.name} />;
    return <QuestStart name={playerName} change={setPlayerName} busy={createPlayer.isPending}
      error={createPlayer.isError} start={() => createPlayer.mutate({ name: playerName.trim(), avatar: CLASSES[0].emoji })} />;
  }
  if (!player) {
    return (
      <div className="onboarding-overlay">
        <div className="onboarding-card">
          <div className="onboarding-logo"><DungeonLogo size={72} /></div>
          <div className="onboarding-eyebrow">✦ Nowa przygoda ✦</div>
          <h1>PyQuest</h1>
          <p>Wejdź do lochu i opanuj magię Pythona. Każda lekcja to potyczka z kodem.</p>

          <div className="choose-class-label">⚔ Wybierz swoją klasę</div>
          <div className="avatar-grid">
            {CLASSES.map((cls, i) => (
              <button
                key={i}
                className={`avatar-btn ${selectedClass === i ? "selected" : ""}`}
                onClick={() => setSelectedClass(i)}
                title={cls.name}
                data-testid={`avatar-${i}`}
              >
                {cls.emoji}
              </button>
            ))}
          </div>
          <div style={{ fontSize: "var(--text-xs)", color: "var(--color-primary)", fontFamily: "var(--font-display)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            Klasa: {CLASSES[selectedClass].name}
          </div>

          <input
            className="name-input"
            type="text"
            maxLength={64}
            placeholder="Imię bohatera..."
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !createPlayer.isPending && playerName.trim()) createPlayer.mutate({ name: playerName.trim(), avatar: CLASSES[selectedClass].emoji }); }}
            data-testid="input-name"
            autoFocus
          />
          {createPlayer.isError && <p role="alert">Nie udało się utworzyć postaci. Spróbuj ponownie.</p>}
          <button
            className="btn-primary"
            disabled={!playerName.trim() || createPlayer.isPending}
            onClick={() => createPlayer.mutate({ name: playerName.trim(), avatar: CLASSES[selectedClass].emoji })}
            data-testid="button-start"
          >
            {createPlayer.isPending ? "Wchodzę do lochu..." : "⚔ Wejdź do lochu"}
          </button>
        </div>
      </div>
    );
  }

  // ── HOME ─────────────────────────────────────────────────────────
  const levelMap: Record<string, string> = { beginner: "Nowicjusz", intermediate: "Adept", advanced: "Mistrz" };
  const streak = player.streak;
  const dailyCount = player.dailyCount ?? 0;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-logo">
          <DungeonLogo size={28} />
          <span className="topbar-title">PyQuest</span>
        </div>
        <div className="topbar-stats">
          <div className="stat-chip xp-chip" data-testid="text-xp"><span>⚡</span><span>{player?.totalXp ?? 0} XP</span></div>
          <div className="stat-chip streak-chip" data-testid="text-streak"><span>🔥</span><span>{player?.streak ?? 0}</span></div>
          <button className="avatar-topbar" onClick={() => navigate("/profile")} data-testid="button-profile">{player?.avatar}</button>
        </div>
      </header>

      <main className="main-content">
        <QuestLink />
        {/* Resume banner if there's a last lesson */}
        {lastLesson && (() => {
          const found = getLessonById(lastLesson.lessonId);
          return found ? (
            <button className="resume-banner" onClick={() => navigate(`/lesson/${lastLesson.lessonId}`)} data-testid="banner-resume">
              <span className="resume-banner-icon">📍</span>
              <div className="resume-banner-text">
                <span className="resume-banner-label">Wznów lekcję</span>
                <span className="resume-banner-lesson">{found.lesson.icon} {found.lesson.title} — {found.chapter.title}</span>
              </div>
              <span className="resume-banner-arrow">→</span>
            </button>
          ) : null;
        })()}

        <section className="hero-section">
          <div className="hero-text">
            <span className="hero-greeting">⚔ {player?.name} powraca</span>
            <h2 className="hero-title">Eksploruj Loch</h2>
            <p className="hero-sub">Poziom {player?.level} · {completedIds.length}/{totalLessons} skarbów zdobytych</p>
          <div className="daily-goal-row">
            <div className={`daily-goal-chip ${dailyCount >= 1 ? "daily-done" : ""}`}>
              {dailyCount >= 1 ? `✓ Ukończone dziś: ${dailyCount}` : "Cel dzienny: 1 lekcja"}
            </div>
            {streak > 0 && (
              <div className="streak-chip-home">
                🔥 Passa: {streak} {streak === 1 ? "dzień" : "dni"}
              </div>
            )}
          </div>
          </div>
          <div className="hero-progress-ring">
            <svg viewBox="0 0 80 80" width="80" height="80">
              <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-border)" strokeWidth="5" />
              <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-primary)" strokeWidth="5"
                strokeDasharray={`${2 * Math.PI * 34 * progress / 100} ${2 * Math.PI * 34}`}
                strokeLinecap="butt" transform="rotate(-90 40 40)"
                style={{ filter: "drop-shadow(0 0 4px var(--color-primary))" }}
              />
              <text x="40" y="38" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--color-primary)" fontFamily="var(--font-display)">{progress}%</text>
              <text x="40" y="52" textAnchor="middle" fontSize="8" fill="var(--color-text-muted)" fontFamily="var(--font-display)">UKOŃCZONO</text>
            </svg>
          </div>
        </section>

        <button className="resume-banner lab-banner" onClick={() => navigate("/lab")} data-testid="button-lab">
          <Terminal size={24} aria-hidden />
          <span className="resume-banner-text">
            <span className="resume-banner-label">Pracownia Pythona</span>
            <span className="resume-banner-lesson">Własny kod · {completedMissions(player.id).length}/{totalLessons} misji</span>
          </span>
          <span aria-hidden>→</span>
        </button>
        <ArenaLink playerId={player.id} />
        <div className="section-title">Poziomy lochu</div>
        <div className="chapters-grid">
          {curriculum.map((chapter) => {
            const chapterLessons = chapter.lessons.map((l) => l.id);
            const done = chapterLessons.filter((id) => completedIds.includes(id)).length;
            const pct = chapterLessons.length > 0 ? Math.round((done / chapterLessons.length) * 100) : 0;
            return (
              <button key={chapter.id} className="chapter-card"
                style={{ "--chapter-color": chapter.color, "--chapter-accent": chapter.accent } as any}
                onClick={() => navigate(`/chapter/${chapter.id}`)} data-testid={`card-chapter-${chapter.id}`}>
                <div className="chapter-icon">{chapter.icon}</div>
                <div className="chapter-info">
                  <div className="chapter-level-badge">{levelMap[chapter.level] ?? chapter.level}</div>
                  <h4 className="chapter-name">{chapter.title}</h4>
                  <p className="chapter-desc">{chapter.description}</p>
                  <div className="chapter-bar"><div className="chapter-bar-fill" style={{ width: `${pct}%` }} /></div>
                  <span className="chapter-stats">{done}/{chapterLessons.length} sal · {pct}%</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="quick-actions">
          <button className="action-btn" onClick={() => navigate("/leaderboard")} data-testid="button-leaderboard">🏆 Tablica chwały</button>
          <button className="action-btn" onClick={() => navigate("/profile")} data-testid="button-profile-2">📜 Karta postaci</button>
        </div>
      </main>
    </div>
  );
}
