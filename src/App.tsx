import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cues } from './audio/lines';
import { sound } from './audio/sound';
import { STARTERS, type CastId } from './characters';
import { decosUnlocked, friendsUnlocked, prizeAt, type Prize } from './logic/gacha';
import {
  bedtimeDue, canPlay, dayKey, finishSession, loadSave, noteCount, noteFound, noteWord, openCapsule,
  noteRound, recordOutcome, rollDay, ROUNDS_PER_SESSION, sessionsLeft, sleep, storeSave, wake, type Save, type Settings,
} from './logic/save';
import { effectiveLevel, type GameKind } from './logic/zpd';
import { processPhoto } from './photo/process';
import { firstFreeSlot, PhotoStore } from './photo/photoStore';
import { Gacha } from './screens/Gacha';
import { FeedGame } from './screens/FeedGame';
import { MathGate, Parent, type PhotoSlot } from './screens/Parent';
import { PeekGame } from './screens/PeekGame';
import { WordGame, type RoundResult } from './screens/WordGame';
import { Plaza, type Phase } from './three/plaza';
import { Bun, HouseIcon, Moon, PeekIcon, WordCardIcon } from './ui/art';
import { speak, wait } from './ui/fx';
import { HoldButton, Tap } from './ui/Tap';
import { bindIoCloud, ioCloud } from './cloud/ioCloud';
import { CloudLoading, CloudPanel } from './cloud/ui';

type Screen = 'plaza' | GameKind | 'gacha' | 'night';
type NightStage = 'sunset' | 'tuck' | 'asleep';

const photoStore = new PhotoStore();

function useViewport() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [vp, setVp] = useState(read);
  useEffect(() => {
    const on = () => setVp(read());
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('orientationchange', on);
    };
  }, []);
  return vp;
}

export default function App() {
  const [save, setSaveState] = useState<Save>(() => loadSave());
  const saveRef = useRef(save);
  const setSave = useCallback((fn: (s: Save) => Save) => {
    const next = fn(saveRef.current);
    saveRef.current = next;
    storeSave(next);
    setSaveState(next);
    ioCloud.committed('io'); // push after every finished round / capsule / bedtime
  }, []);

  const [screen, setScreenState] = useState<Screen>(() => (save.today.asleep ? 'night' : 'plaza'));
  const screenRef = useRef(screen);
  const setScreen = (s: Screen) => { screenRef.current = s; setScreenState(s); };
  const [round, setRound] = useState(0);
  const [sessionId, setSessionId] = useState(0);
  const [sky, setSky] = useState<Phase>(() => (save.today.asleep ? 'night' : 'day'));
  const [night, setNight] = useState<NightStage | null>(() => (save.today.asleep ? 'asleep' : null));
  const [showNext, setShowNext] = useState(false);
  const [gate, setGate] = useState<'none' | 'math' | 'parent'>('none');
  const [photos, setPhotos] = useState<PhotoSlot[]>([]);
  const [photoError, setPhotoError] = useState<string>();
  const [no3d, setNo3d] = useState(false);
  const [shownOpened, setShownOpened] = useState(save.opened);
  const [gachaPrize, setGachaPrize] = useState<Prize>(() => prizeAt(save.opened));
  const canvas = useRef<HTMLCanvasElement>(null);
  const plaza = useRef<Plaza | null>(null);
  const nightBusy = useRef(false);
  const greeted = useRef(false);
  const vp = useViewport();
  const landscape = vp.w > vp.h * 1.1;
  const dock = landscape ? Math.min(168, Math.max(132, vp.h * 0.36)) : Math.min(176, Math.max(136, vp.h * 0.2));

  // ---------------------------------------------------------------- night ritual
  const finishNight = useCallback(async () => {
    setSave(sleep);
    setNight('asleep');
    await speak(cues.allAsleep(), 1500, 'chime');
    const next = saveRef.current.settings.nextUp;
    if (next !== 'none') {
      setShowNext(true);
      await speak(cues.nextUp(next), 1200);
    }
    sound.setMusic('off');
  }, [setSave]);

  const beginNight = useCallback(async () => {
    if (nightBusy.current || screenRef.current === 'night') return;
    nightBusy.current = true;
    sound.hush();
    setGate('none');
    setScreen('night');
    setNight('sunset');
    setShowNext(false);
    plaza.current?.setActive(true);
    setSky('evening');
    plaza.current?.setPhase('evening');
    sound.setMusic('night');
    await speak(cues.sunset(), 2800);
    setSky('night');
    plaza.current?.setPhase('night');
    const names = plaza.current?.startBedtime(4) ?? [];
    setNight('tuck');
    nightBusy.current = false;
    if (!names.length) {
      void finishNight();
      return;
    }
    await wait(400);
    void sound.say(cues.tuckIn());
  }, [finishNight]);

  const wakeUp = useCallback(() => {
    setSave((s) => wake(rollDay(s, dayKey())));
    setShowNext(false);
    setNight(null);
    setSky('day');
    plaza.current?.setPhase('day');
    plaza.current?.wake();
    setScreen('plaza');
    setGate('none');
    sound.setMusic('day');
    void sound.say(cues.morning());
  }, [setSave]);

  // ---------------------------------------------------------------- plaza
  useEffect(() => {
    if (!canvas.current) return;
    let p: Plaza;
    try {
      p = new Plaza(canvas.current, {
        tap: (a) => {
          // ぽよん → the friend answers in its own voice
          void sound.say(cues.greet(a.id as CastId | 'photo'), 'boing');
        },
        landed: (prize) => {
          setShownOpened(saveRef.current.opened);
          void (async () => {
            await speak(cues.prize(prize), 1800, 'pop');
            if (bedtimeDue(saveRef.current) && screenRef.current === 'plaza') {
              await wait(1200);
              void beginNight();
            }
          })();
        },
        tucked: (a, remaining) => {
          // ふわっ → おねえさん「こむぎ、おやすみー。とんとん。」→ こむぎ「むにゃむにゃ……」
          if (remaining > 0) void sound.say(cues.goodnight(a.id, false), 'whoosh');
          else void (async () => {
            await speak(cues.goodnight(a.id, true), 900, 'whoosh');
            await finishNight();
          })();
        },
      });
    } catch {
      setNo3d(true);
      return;
    }
    plaza.current = p;
    const s = saveRef.current;
    p.setRoster([...STARTERS, ...friendsUnlocked(s.opened)], s.settings.crowd);
    p.setDecorations(decosUnlocked(s.opened));
    if (s.today.asleep) {
      p.setPhase('night');
      p.startBedtime(4);
      p.sleepAll();
    }
    return () => {
      p.dispose();
      plaza.current = null;
    };
  }, [beginNight, finishNight]);

  useEffect(() => {
    plaza.current?.fit(vp.w, vp.h, landscape ? { bottom: 0, right: dock } : { bottom: dock, right: 0 });
  }, [vp, landscape, dock]);

  const roster = useMemo<CastId[]>(() => [...STARTERS, ...friendsUnlocked(shownOpened)], [shownOpened]);
  useEffect(() => {
    plaza.current?.setRoster(roster, save.settings.crowd);
  }, [roster, save.settings.crowd]);
  useEffect(() => {
    plaza.current?.setPhotos(photos.map((p) => p.url));
  }, [photos]);
  useEffect(() => {
    const on = screen === 'plaza' || screen === 'night';
    plaza.current?.setActive(on);
  }, [screen]);

  // ---------------------------------------------------------------- family cloud
  // Opening the app (and coming back to it) pulls the latest progress from the
  // cloud first, so another iPad's play continues here. Remote changes are only
  // applied on the plaza or at night, never in the middle of a round.
  const [cloudLoading, setCloudLoading] = useState(false);
  useEffect(() => {
    bindIoCloud({
      safe: () => screenRef.current === 'plaza' || screenRef.current === 'night',
      applied: (next) => {
        saveRef.current = next;
        setSaveState(next);
        setShownOpened(next.opened);
        setGachaPrize(prizeAt(next.opened));
        plaza.current?.setRoster([...STARTERS, ...friendsUnlocked(next.opened)], next.settings.crowd);
        plaza.current?.setDecorations(decosUnlocked(next.opened));
        if (next.today.asleep && screenRef.current === 'plaza') {
          setScreen('night'); setNight('asleep'); setSky('night');
          plaza.current?.setPhase('night'); plaza.current?.startBedtime(4); plaza.current?.sleepAll();
        }
      },
    });
    let live = true;
    void ioCloud.status().then((st) => {
      if (!live || st.device !== 'active') return;
      setCloudLoading(true);
      // shown 0.3–1.5 s: long enough not to flicker, never longer than the budget
      const shown = new Promise((r) => setTimeout(r, 300));
      void Promise.all([ioCloud.syncBeforeStart('io', 1500).catch(() => undefined), shown])
        .finally(() => { if (live) setCloudLoading(false); });
    });
    const stop = ioCloud.listen();
    return () => { live = false; stop(); };
  }, []);
  // Every return to the plaza (after a round + capsule, or closing the parent
  // screen) pushes this device's play and picks up a deferred remote change.
  const home = screen === 'plaza' && gate === 'none';
  useEffect(() => { if (home) void ioCloud.syncAll('home'); }, [home]);

  // ---------------------------------------------------------------- sound + lifecycle
  useEffect(() => {
    sound.configure({ volume: save.settings.volume, voice: save.settings.voice, music: save.settings.music });
  }, [save.settings.volume, save.settings.voice, save.settings.music]);

  useEffect(() => {
    sound.setMusic(saveRef.current.today.asleep ? 'off' : 'day');
    const first = () => {
      sound.unlock();
      if (greeted.current) return;
      greeted.current = true;
      if (screenRef.current === 'plaza') {
        if (bedtimeDue(saveRef.current)) void beginNight();
        else void sound.say(cues.welcome());
      }
    };
    const vis = () => {
      sound.setHidden(document.hidden);
      if (!document.hidden && saveRef.current.today.day !== dayKey()) {
        const wasAsleep = saveRef.current.today.asleep;
        setSave((s) => rollDay(s));
        if (wasAsleep) wakeUp();
      }
    };
    window.addEventListener('pointerdown', first, true);
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('pointerdown', first, true);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [beginNight, setSave, wakeUp]);

  // ---------------------------------------------------------------- photos (device-only)
  const refreshPhotos = useCallback(async () => {
    if (!photoStore.available) return;
    try {
      const recs = await photoStore.list();
      setPhotos((old) => {
        old.forEach((p) => URL.revokeObjectURL(p.url));
        return recs.map((r) => ({ slot: r.slot, url: URL.createObjectURL(new Blob([r.data], { type: r.type })) }));
      });
    } catch {
      /* storage unavailable: play continues without photos */
    }
  }, []);
  useEffect(() => { void refreshPhotos(); }, [refreshPhotos]);

  const addPhoto = async (file: File) => {
    setPhotoError(undefined);
    try {
      const slot = firstFreeSlot(photos);
      if (slot < 0) throw new Error('full');
      const jpeg = await processPhoto(file);
      await photoStore.put(slot, jpeg);
      await refreshPhotos();
    } catch {
      setPhotoError('この画像は読み込めませんでした。別の写真でお試しください。');
    }
  };

  // ---------------------------------------------------------------- sessions
  const startGame = (kind: GameKind) => {
    if (!canPlay(saveRef.current) || screenRef.current !== 'plaza') return;
    sound.hush();
    setRound(0);
    setSessionId((n) => n + 1);
    setScreen(kind);
  };

  const onRound = (kind: GameKind, r: RoundResult) => {
    const played = level(kind);
    setSave((s) => {
      let n = noteRound(recordOutcome(s, kind, r.firstTry), kind, r.firstTry, played);
      for (const w of r.words ?? []) n = noteWord(n, w);
      if (r.count) n = noteCount(n, r.count);
      if (kind === 'peek') n = noteFound(n);
      return n;
    });
    if (round + 1 >= ROUNDS_PER_SESSION) {
      setSave((s) => finishSession(s, kind));
      setGachaPrize(prizeAt(saveRef.current.opened));
      setScreen('gacha');
    } else setRound(round + 1);
  };

  const onOpened = () => {
    const prize = prizeAt(saveRef.current.opened);
    setSave(openCapsule);
    setScreen('plaza');
    plaza.current?.setActive(true);
    setTimeout(() => plaza.current?.drop(prize), 250);
  };

  const friends = useMemo(() => [
    ...roster.filter((c) => c !== 'airship'),
    ...photos.map((p) => `photo:${p.url}`),
  ], [roster, photos]);

  const level = (kind: GameKind) => effectiveLevel(kind, save.zpd[kind], save.settings.level);
  const settings = (patch: Partial<Settings>) => setSave((s) => ({ ...s, settings: { ...s.settings, ...patch } }));

  // test & diagnostics hook (no personal data)
  useEffect(() => {
    (window as unknown as { __iokun: unknown }).__iokun = {
      plaza: () => plaza.current?.debug(),
      screenOf: (i: number) => plaza.current?.screenOf(i),
      tap: (i: number) => plaza.current?.tapIndex(i),
      count: () => plaza.current?.count ?? 0,
      screen: () => screenRef.current,
      save: () => saveRef.current,
      spoken: () => [...sound.spoken],
      voiceStarted: () => sound.voice.started,
      audio: () => sound.context?.state ?? 'none',
    };
  }, []);

  const inGame = screen === 'word' || screen === 'feed' || screen === 'peek';
  const left = sessionsLeft(save);
  const playable = canPlay(save) && screen === 'plaza' && !cloudLoading;

  return (
    <div className={`app sky-${sky}${landscape ? ' landscape' : ' portrait'}`} style={{ ['--dock' as string]: `${dock}px` }} data-screen={screen}>
      <div className="sky" aria-hidden="true"><span className="sun" /><span className="stars" /></div>
      <canvas ref={canvas} className="plaza-canvas" aria-label="ぽかぽか ひろば。なかまを たっちすると じゃんぷ するよ" data-testid="plaza" />
      {no3d && <div className="no3d" aria-hidden="true"><HouseIcon /></div>}

      {screen === 'plaza' && (
        <>
          {Number.isFinite(left) && (
            <div className="tokens" aria-hidden="true" data-testid="tokens" data-left={left}>
              {Array.from({ length: Math.min(5, save.settings.sessionsPerDay || 0) }, (_, i) => (
                <span key={i} className={i < left ? '' : 'used'}><Bun /></span>
              ))}
            </div>
          )}
          <nav className="dock" aria-label="あそび">
            <Tap className="dock-btn word-btn" label="ことば" onTap={() => startGame('word')} disabled={!playable} data-testid="go-word"><WordCardIcon /></Tap>
            <Tap className="dock-btn feed-btn" label="ぱんを どうぞ" onTap={() => startGame('feed')} disabled={!playable} data-testid="go-feed"><Bun /></Tap>
            <Tap className="dock-btn peek-btn" label="いない いない ばあ" onTap={() => startGame('peek')} disabled={!playable} data-testid="go-peek"><PeekIcon /></Tap>
          </nav>
        </>
      )}

      {inGame && (
        <section className="screen game-screen" data-testid={`game-${screen}`}>
          <div className="tokens round-tokens" aria-hidden="true" data-testid="round-tokens" data-left={ROUNDS_PER_SESSION - round}>
            {Array.from({ length: ROUNDS_PER_SESSION }, (_, i) => <span key={i} className={i < ROUNDS_PER_SESSION - round ? '' : 'used'}><Bun /></span>)}
          </div>
          {screen === 'word' && <WordGame key={`${sessionId}-${round}`} level={level('word')} recent={save.recentWords} first={round === 0} onRound={(r) => onRound('word', r)} />}
          {screen === 'feed' && <FeedGame key={`${sessionId}-${round}`} level={level('feed')} eater={friends[(round + sessionId * 3) % friends.length] ?? 'bear'} first={round === 0} onRound={(r) => onRound('feed', r)} />}
          {screen === 'peek' && <PeekGame key={`${sessionId}-${round}`} level={level('peek')} friends={friends} first={round === 0} onRound={(r) => onRound('peek', r)} />}
        </section>
      )}

      {screen === 'gacha' && (
        <section className="screen gacha-screen" data-testid="gacha">
          <Gacha key={sessionId} prize={gachaPrize} onOpened={onOpened} />
        </section>
      )}

      {screen === 'night' && night === 'asleep' && showNext && save.settings.nextUp !== 'none' && (
        <div className="next-up" aria-hidden="true" data-testid="next-up">
          <span className="emoji">{{ bath: '🛁', meal: '🍚', bed: '🛏️', none: '' }[save.settings.nextUp]}</span>
        </div>
      )}

      {screen !== 'night' && (
        <HoldButton className="moon-btn" label="おやすみ" ms={900} onDone={() => void beginNight()} data-testid="moon"><Moon /></HoldButton>
      )}
      <HoldButton className="gate-btn" label="おうちの ひと" ms={2000} onDone={() => setGate('math')} data-testid="parent-gate">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="38" cy="50" r="18" fill="none" stroke="currentColor" strokeWidth="9" /><path d="M54 50 H88 M76 50 V64 M86 50 V60" stroke="currentColor" strokeWidth="9" strokeLinecap="round" /></svg>
      </HoldButton>

      <CloudLoading show={cloudLoading} />
      {gate === 'math' && <MathGate onPass={() => setGate('parent')} onCancel={() => setGate('none')} />}
      {gate === 'parent' && (
        <Parent save={save} photos={photos} photoError={photoError}
          cloud={<CloudPanel cloud={ioCloud} names={{ io: 'いおくん' }} />}
          onSettings={settings} onWake={wakeUp} onClose={() => setGate('none')}
          onAddPhoto={(f) => void addPhoto(f)}
          onRemovePhoto={(slot) => void photoStore.remove(slot).then(refreshPhotos)}
          onClearPhotos={() => void photoStore.clear().then(refreshPhotos)} />
      )}
    </div>
  );
}
