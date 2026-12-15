import { ArenaLink } from "./Arena";
import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { curriculum, getTotalLessons } from "@/data/curriculum";
import { clearProgress, clearPlayer } from "@/lib/player";
import { XP_PER_LEVEL, MAX_LEVEL } from "@shared/game";
import { PlayerStatus, usePlayer } from "@/components/PlayerStatus";

function getLevelTitle(level: number) {
  if (level >= 10) return "Legendarny Arcymag";
  if (level >= 7)  return "Mistrz Zaklęć";
  if (level >= 5)  return "Starszy Adept";
  if (level >= 3)  return "Adept Pythona";
  if (level >= 2)  return "Nowicjusz";
  return "Uczony Czeladnik";
}

export default function Profile() {
  const [, navigate] = useLocation();
  const { data: player, error, refetch } = usePlayer();
  const qc = useQueryClient();
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const resetProgress = useMutation({
    mutationFn: (id: number) => api.resetPlayer(id),
    onSuccess: updated => {
      clearProgress(updated.id);
      qc.setQueryData(["/api/players", updated.id], updated);
      qc.invalidateQueries({ queryKey: ["/api/players"], exact: true });
      qc.invalidateQueries({ queryKey: ["/api/progress"] });
      setShowResetConfirm(false);
      setResetDone(true);
    },
  });

  if (!player) return <PlayerStatus error={error} retry={refetch} />;
  const handleNewGame = () => {
    if (!window.confirm("Odłączyć tę postać? Bez logowania nie przywrócisz jej z poziomu gry. Postać pozostanie w rankingu.")) return;
    clearPlayer();
    navigate("/");
  };

  const completedIds: string[] = player ? JSON.parse(player.completedLessons || "[]") : [];
  const totalLessons = getTotalLessons();
  const lvl = player?.level ?? 1;
  const xpInLevel = (player?.totalXp ?? 0) % XP_PER_LEVEL;
  const xpToNext = XP_PER_LEVEL - xpInLevel;
  const xpProgress = lvl >= MAX_LEVEL ? 100 : (xpInLevel / XP_PER_LEVEL) * 100;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="back-btn" onClick={() => navigate("/")} data-testid="button-back">← Odwrót</button>
        <span className="topbar-title">📜 Karta postaci</span>
        <div style={{ width: 60 }} />
      </header>

      <main className="main-content">
        {/* Reset confirm dialog */}
        {showResetConfirm && (
          <div className="confirm-overlay">
            <div className="confirm-dialog">
              <div className="confirm-icon">⚠️</div>
              <h3 className="confirm-title">Zresetować postęp?</h3>
              <p className="confirm-body">
                Utracisz XP, passę, zaliczenia, historię prób, postęp na arenie, zapis RPG 2.0 wraz z funkcjami, ekwipunek, szkice i kod zapisany w pracowni. Imię oraz klasa postaci pozostaną bez zmian.
              </p>
              {resetProgress.isError && <p role="alert">Reset nie został potwierdzony. Spróbuj ponownie.</p>}
              <div className="confirm-actions">
                <button
                  className="btn-danger"
                  onClick={() => resetProgress.mutate(player.id)}
                  disabled={resetProgress.isPending}
                  data-testid="button-confirm-reset"
                >
                  {resetProgress.isPending ? "Resetuję..." : "✗ Tak, zresetuj postęp"}
                </button>
                <button
                  className="btn-secondary"
                  disabled={resetProgress.isPending}
                  onClick={() => setShowResetConfirm(false)}
                  data-testid="button-cancel-reset"
                >
                  Anuluj
                </button>
              </div>
            </div>
          </div>
        )}

        {resetDone && (
          <div className="reset-banner">
            ✓ Postęp zresetowany — zacznij od nowa, bohaterze!
          </div>
        )}

        <div className="profile-hero">
          <div className="profile-avatar-big">{player?.avatar}</div>
          <h2 className="profile-name" data-testid="text-username">{player?.name}</h2>
          <div className="profile-level-badge">Poziom {lvl} — {getLevelTitle(lvl)}</div>
        </div>

        {/* XP bar */}
        <div className="xp-bar-card">
          <div className="xp-bar-header">
            <span style={{ color: "var(--color-primary)" }}>⚡ {player?.totalXp ?? 0} XP łącznie</span>
            <span className="xp-to-next">{lvl >= MAX_LEVEL ? "Najwyższy poziom" : `${xpToNext} XP do poz. ${lvl + 1}`}</span>
          </div>
          <div className="xp-bar-bg">
            <div className="xp-bar-fill" style={{ width: `${xpProgress}%` }} />
          </div>
        </div>

        {/* Stats */}
        <div className="stats-grid">
          <div className="stats-card">
            <div className="stats-icon">⚔️</div>
            <div className="stats-value" data-testid="text-completed">{completedIds.length}</div>
            <div className="stats-label">Sal ukończonych</div>
          </div>
          <div className="stats-card">
            <div className="stats-icon">🔥</div>
            <div className="stats-value">{player?.streak ?? 0}</div>
            <div className="stats-label">Dni z rzędu</div>
          </div>
          <div className="stats-card">
            <div className="stats-icon">🗺️</div>
            <div className="stats-value">{totalLessons - completedIds.length}</div>
            <div className="stats-label">Sal do odkrycia</div>
          </div>
          <div className="stats-card">
            <div className="stats-icon">💎</div>
            <div className="stats-value">{player?.level ?? 1}</div>
            <div className="stats-label">Poziom bohatera</div>
          </div>
        </div>

        <ArenaLink playerId={player.id} />
        {/* Chapter progress */}
        <div className="section-title">Postęp w lochach</div>
        <div className="chapter-progress-list">
          {curriculum.map((ch) => {
            const done = ch.lessons.filter((l) => completedIds.includes(l.id)).length;
            const pct = ch.lessons.length > 0 ? Math.round((done / ch.lessons.length) * 100) : 0;
            return (
              <div key={ch.id} className="chapter-progress-row">
                <span className="ch-prog-icon">{ch.icon}</span>
                <div className="ch-prog-info">
                  <span>{ch.title}</span>
                  <div className="ch-prog-bar-bg">
                    <div className="ch-prog-bar-fill" style={{ width: `${pct}%`, background: ch.color }} />
                  </div>
                </div>
                <span className="ch-prog-pct" style={{ color: ch.color }}>{done}/{ch.lessons.length}</span>
              </div>
            );
          })}
        </div>

        {/* Danger zone */}
        <div className="section-title" style={{ marginTop: "var(--space-4)" }}>Zarządzanie postępem</div>
        <div className="danger-zone">
          <div className="danger-row">
            <div className="danger-info">
              <span className="danger-title">Resetuj postęp nauki</span>
              <span className="danger-desc">Wyczyść XP, lekcje, misje, RPG i zapisany kod. Postać pozostaje.</span>
            </div>
            <button
              className="btn-danger-outline"
              onClick={() => { setResetDone(false); setShowResetConfirm(true); }}
              data-testid="button-reset-progress"
            >
              Resetuj
            </button>
          </div>
          <div className="danger-divider" />
          <div className="danger-row">
            <div className="danger-info">
              <span className="danger-title">Utwórz inną postać</span>
              <span className="danger-desc">Odłącza postać na tym urządzeniu. Jej wyniki pozostają w rankingu.</span>
            </div>
            <button
              className="btn-danger-outline"
              onClick={handleNewGame}
              data-testid="button-new-game"
            >
              Nowa gra
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
