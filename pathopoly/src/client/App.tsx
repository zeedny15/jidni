import { useCallback, useEffect, useMemo, useState } from 'react';
import { Home } from './pages/Home';
import { About, CardLibrary, HowToPlay } from './pages/InfoPages';
import { LocalSetup, OnlineEntry, PlayMenu, RoomLobby } from './pages/Play';
import { GamePage } from './pages/GamePage';
import { go, useRoute } from './lib/router';
import { loadLocal, localAct, newLocalGame, saveLocal } from './lib/local';
import { call, getSession, getSocket, leaveRoom, setSession, useNet } from './lib/net';
import type { GameController } from './lib/controller';
import type { Action, GameState } from '../engine/types';
import { PageShell } from './components/Site';
import { LogoMark } from './components/Brand';
import { syncMusic } from './lib/sound';

export function App() {
  const route = useRoute();
  useEffect(() => {
    const unlock = () => syncMusic();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  if (route === '/' || route === '') return <Home />;
  if (route === '/cara-bermain') return <HowToPlay />;
  if (route === '/kartu') return <CardLibrary />;
  if (route === '/tentang') return <About />;
  if (route === '/main') return <PlayMenu />;
  if (route === '/main/lokal') return <LocalSetup />;
  if (route === '/main/buat') return <OnlineEntry mode="create" />;
  if (route.startsWith('/main/gabung')) return <OnlineEntry mode="join" />;
  if (route === '/lokal') return <LocalGame />;
  const m = route.match(/^\/room\/([A-Z0-9]{5})$/i);
  if (m) return <OnlineRoom code={m[1].toUpperCase()} />;
  return <NotFound />;
}

function LocalGame() {
  const [state, setState] = useState<GameState | null>(() => loadLocal());
  useEffect(() => {
    if (!state) go('/main/lokal');
  }, [state]);

  const dispatch = useCallback(async (actor: string, action: Action) => {
    let err: string | null = null;
    setState((s) => {
      if (!s) return s;
      const r = localAct(s, actor, action);
      if (!r.ok) {
        err = r.error;
        return s;
      }
      saveLocal(r.state);
      return r.state;
    });
    return err;
  }, []);

  const controller = useMemo<GameController | null>(
    () =>
      state && {
        mode: 'local',
        state,
        me: null,
        isHost: true,
        dispatch,
        exit: () => go('/'),
        rematch: () => {
          const g = newLocalGame(
            state.players.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, pawn: p.pawn })),
            state.settings,
          );
          setState(g);
        },
      },
    [state, dispatch],
  );
  if (!controller) return null;
  return <GamePage controller={controller} />;
}

function OnlineRoom({ code }: { code: string }) {
  const net = useNet();
  const session = getSession();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSocket();
    if (!session || session.code !== code) {
      setError('Kamu belum bergabung ke room ini.');
      return;
    }
    // Sambungkan ulang bila socket sudah terhubung tetapi belum terikat ke room ini
    if (getSocket().connected && (!net.room || net.room.code !== code)) {
      call('room:resume', { code, token: session.token }).then((r) => {
        if (!r.ok) {
          setSession(null);
          setError(r.error);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const room = net.room && net.room.code === code ? net.room : null;

  const controller = useMemo<GameController | null>(() => {
    if (!room?.game) return null;
    return {
      mode: 'online',
      state: room.game,
      me: room.you,
      isHost: room.hostId === room.you,
      room,
      dispatch: async (_actor, action) => {
        const r = await call('game:action', { action });
        return r.ok ? null : r.error;
      },
      exit: () => {
        leaveRoom();
        go('/');
      },
      rematch: () => {
        call('room:rematch', {});
      },
    };
  }, [room]);

  if (error || net.closedReason) {
    return (
      <PageShell>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <LogoMark size={56} className="mx-auto" />
          <h1 className="mt-6 font-display text-2xl font-bold">Tidak dapat membuka room {code}</h1>
          <p className="mt-2 text-slate-400">{error ?? net.closedReason}</p>
          <div className="mt-6 flex justify-center gap-2">
            <button className="btn-primary" onClick={() => go(`/main/gabung?kode=${code}`)}>
              Gabung ke room ini
            </button>
            <button className="btn-ghost" onClick={() => go('/main')}>
              Kembali
            </button>
          </div>
        </div>
      </PageShell>
    );
  }
  if (!room) {
    return (
      <div className="grid min-h-dvh place-items-center bg-app">
        <div className="text-center">
          <LogoMark size={64} className="mx-auto animate-pulse" />
          <p className="mt-4 text-slate-300">{net.status === 'offline' ? 'Menghubungkan ulang ke server…' : 'Memuat room…'}</p>
        </div>
      </div>
    );
  }
  if (room.status === 'lobby' || !controller) return <RoomLobby room={room} />;
  return <GamePage controller={controller} />;
}

function NotFound() {
  return (
    <PageShell>
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-bold">Halaman tidak ditemukan</h1>
        <button className="btn-primary mt-6" onClick={() => go('/')}>
          Ke beranda
        </button>
      </div>
    </PageShell>
  );
}
