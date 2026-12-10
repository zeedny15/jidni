import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Home, LogIn } from 'lucide-react';
import { Lobby } from './pages/Lobby';
import type { PanelId } from './pages/lobby/Panels';
import { MatchSetup } from './pages/MatchSetup';
import { RoomLobby } from './pages/RoomLobby';
import { GamePage } from './pages/GamePage';
import { go, useRoute } from './lib/router';
import { loadLocal, localAct, newLocalGame, saveLocal } from './lib/local';
import { call, getSession, getSocket, leaveRoom, setSession, useNet } from './lib/net';
import type { GameController } from './lib/controller';
import type { Action, GameState } from '../engine/types';
import { LogoMark } from './components/Brand';
import { Stage } from './shell/Stage';
import { Boot } from './shell/Boot';
import { IntroLayer, playIntro } from './shell/Intro';
import { GameButton } from './ui/Game';

/** Rute → panel lobby. Semua panel tampil di atas lobby 3D yang sama. */
const PANELS: Record<string, PanelId | null> = {
  '/': null,
  '/main': null,
  '/profil': 'profil',
  '/koleksi': 'koleksi',
  '/kartu': 'kartu',
  '/inventaris': 'inventaris',
  '/statistik': 'statistik',
  '/peringkat': 'peringkat',
  '/pengaturan': 'pengaturan',
  '/multiplayer': 'multiplayer',
  '/main/buat': 'multiplayer',
  '/room': 'room',
  '/main/gabung': 'room',
  '/cara-bermain': 'cara-bermain',
  '/tentang': 'tentang',
};

const isGameRoute = (r: string) => r === '/lokal' || /^\/room\/[A-Z0-9]{5}$/i.test(r);

export function App() {
  const route = useRoute();
  const [booted, setBooted] = useState(false);
  const path = route.split('?')[0];

  let screen: { key: string; node: React.ReactNode };
  if (path in PANELS) screen = { key: 'lobby', node: <Lobby panel={PANELS[path]} /> };
  else if (path === '/main/lokal') screen = { key: 'setup', node: <MatchSetup /> };
  else if (path === '/lokal') screen = { key: 'local', node: <LocalGame /> };
  else {
    const m = path.match(/^\/room\/([A-Z0-9]{5})$/i);
    screen = m ? { key: `room-${m[1].toUpperCase()}`, node: <OnlineRoom code={m[1].toUpperCase()} /> } : { key: 'missing', node: <NotFound /> };
  }

  return (
    <Stage>
      {!booted ? (
        <Boot resume={isGameRoute(path)} onDone={() => setBooted(true)} />
      ) : (
        <AnimatePresence mode="popLayout">
          <motion.div key={screen.key} className="absolute inset-0" initial={{ opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.35, ease: 'easeOut' }}>
            {screen.node}
          </motion.div>
        </AnimatePresence>
      )}
      <IntroLayer />
    </Stage>
  );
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
          const players = state.players.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, pawn: p.pawn }));
          playIntro(
            players.map((p) => ({ name: p.name, hero: p.pawn })),
            () => setState(newLocalGame(players, state.settings)),
          );
        },
      },
    [state, dispatch],
  );
  if (!controller) return null;
  return <GamePage key={controller.state.id} controller={controller} />;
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

  // Layar "VS" saat host memulai pertandingan
  const prevStatus = useRef(room?.status);
  useEffect(() => {
    if (!room) return;
    if (prevStatus.current === 'lobby' && room.status === 'playing' && room.game) {
      playIntro(
        room.game.players.map((p) => ({ name: p.name, hero: p.pawn })),
        () => {},
      );
    }
    prevStatus.current = room.status;
  }, [room]);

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
      <CenterMessage title={`Tidak dapat membuka room ${code}`} body={error ?? net.closedReason ?? ''}>
        <GameButton tone="teal" onClick={() => go(`/room?kode=${code}`)} icon={<LogIn size={17} />}>
          Gabung ke room ini
        </GameButton>
        <GameButton tone="ghost" onClick={() => go('/')} icon={<Home size={17} />}>
          Lobby
        </GameButton>
      </CenterMessage>
    );
  }
  if (!room) {
    return (
      <div className="absolute inset-0 grid place-items-center game-bg">
        <div className="text-center">
          <LogoMark size={64} className="mx-auto animate-pulse" />
          <p className="mt-4 font-game font-bold text-slate-300">{net.status === 'offline' ? 'Menghubungkan ulang ke server…' : 'Memuat room…'}</p>
        </div>
      </div>
    );
  }
  if (room.status === 'lobby' || !controller) return <RoomLobby room={room} />;
  return <GamePage key={controller.state.id} controller={controller} />;
}

function CenterMessage({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center game-bg">
      <div className="absolute inset-0 hex-bg opacity-50" />
      <div className="hud clip-hud relative max-w-md p-8 text-center">
        <LogoMark size={56} className="mx-auto" />
        <h1 className="mt-5 font-game text-2xl font-black">{title}</h1>
        <p className="mt-2 text-slate-400">{body}</p>
        <div className="mt-6 flex justify-center gap-2">{children}</div>
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <CenterMessage title="Halaman tidak ditemukan" body="Tautan ini tidak mengarah ke layar mana pun di PATHOPOLY.">
      <GameButton tone="teal" onClick={() => go('/')} icon={<Home size={17} />}>
        Ke lobby
      </GameButton>
    </CenterMessage>
  );
}
