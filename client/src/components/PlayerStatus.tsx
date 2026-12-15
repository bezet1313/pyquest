import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { api } from "@/lib/api";
import { getPlayerId, clearPlayer } from "@/lib/player";

export function usePlayer() {
  const id = getPlayerId();
  return useQuery({
    queryKey: ["/api/players", id],
    queryFn: () => api.getPlayer(id!),
    enabled: !!id,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function PlayerStatus({ error, retry }: { error: Error | null; retry: () => void }) {
  const [, navigate] = useLocation();
  const missing = !getPlayerId() || error?.message.startsWith("404:");
  return (
    <main className="error-screen">
      <p role="status">{missing ? "Nie znaleziono postaci." : error
        ? "Nie udało się wczytać postaci. Sprawdź połączenie."
        : "Ładuję Twoją postać…"}</p>
      {missing ? (
        <button className="btn-primary" onClick={() => {
          clearPlayer();
          navigate("/");
          window.location.reload();
        }}>Utwórz postać</button>
      ) : error && (
        <button className="btn-primary" onClick={retry} data-testid="button-retry-player">Spróbuj ponownie</button>
      )}
    </main>
  );
}
