import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cues } from './audio/lines';
import { sound } from './audio/sound';
import { STARTERS, type CastId } from './characters';
import { decosUnlocked, friendsUnlocked, prizeAt, type Prize } from './logic/gacha';
import {
  dayKey, finishSession, loadSave, noteCount, noteFound, noteWord, openCapsule,
  noteRound, recordOutcome, rollDay, ROUNDS_PER_SESSION, sleep, storeSave, wake, type Save, type Settings,
} from './logic/save';
import { advanceTime, CHECKPOINT_MS, GRACE_MS, remainingMs, WARNING_MS } from './logic/playTime';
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
import { speak } from './ui/fx';
import { HoldButton, Tap } from './ui/Tap';
import { bindIoCloud, ioCloud } from './cloud/ioCloud';
import { CloudLoading, CloudPanel } from './cloud/ui';

type Screen = 'plaza' | GameKind | 'gacha' | 'night';
type NightStage = 'close' | 'tuck' | 'asleep';
type Closing = 'open' | 'yokoku' | 'last';
type Gate = 'none' | 'math' | 'parent';
const sampleClock = () => ({ wall: Date.now(), mono: performance.now() });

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
  const setSave = useCallback((fn: (s: Save) => Save, sync = true) => {
    const next = fn(saveRef.current);
    saveRef.current = next;
    storeSave(next);
    setSaveState(next);
    if (sync) ioCloud.committed('io');
  }, []);

  const [screen, setScreenState] = useState<Screen>(() => (save.today.asleep ? 'night' : save.pendingCapsule ? 'gacha' : 'plaza'));
  const screenRef = useRef(screen);
  const setScreen = (s: Screen) => { screenRef.current = s; setScreenState(s); };
  const [round, setRound] = useState(0);
  const [sessionId, setSessionId] = useState(0);
  const [night, setNight] = useState<NightStage | null>(() => (save.today.asleep ? 'asleep' : null));
  const [showNext, setShowNext] = useState(save.today.asleep);
  const [gate, setGateState] = useState<Gate>('none');
  const gateRef = useRef<Gate>('none');
  const setGate = (value: Gate) => { gateRef.current = value; setGateState(value); };
  const [closing, setClosing] = useState<Closing>('open');
  const [nap, setNap] = useState<'none' | 'waiting' | 'sleeping'>('none');
  const [confirmMoon, setConfirmMoon] = useState(false);
  const [migrated, setMigrated] = useState(false);
  const [assist, setAssist] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const delivery = useRef(false);
  const request = useRef(false);
  const grace = useRef<{ start: number; input: number } | null>(null);
  const nightRun = useRef(0);
  const clock = useRef({ sample: sampleClock(), eligible: !document.hidden && screen !== 'night', checkpoint: performance.now() });
  const [targets, setTargets] = useState<{ daybed?: [number, number]; shutter?: [number, number] }>({});
  const sky: Phase = night === 'tuck' || night === 'asleep' ? 'night' : night === 'close' || closing !== 'open' ? 'evening' : 'day';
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

  const endNap = useCallback(() => {
    setNap('none');
    plaza.current?.endNap();
    sound.setNap(false);
  }, []);

  const finishNight = useCallback(async () => {
    const run = nightRun.current;
    setNight('asleep');
    await speak(cues.allAsleep(), 1500, 'chime');
    if (run !== nightRun.current) return;
    setShowNext(true);
    const next = saveRef.current.settings.nextUp;
    if (next !== 'none') await speak(cues.nextUp(next), 1200);
    if (run === nightRun.current) sound.setMusic('off');
  }, []);

  const beginClose = useCallback(() => {
    if (screenRef.current === 'night' || delivery.current || saveRef.current.pendingCapsule) return false;
    nightRun.current++;
    endNap();
    sound.hush();
    // Persist the lock before showing the shutter. A reload restores sleeping friends.
    setSave(sleep);
    setGate('none');
    setScreen('night');
    setNight('close');
    setShowNext(false);
    setConfirmMoon(false);
    sound.setMusic('night');
    return true;
  }, [endNap, setSave]);

  const shutShop = async () => {
    if (nightBusy.current) return;
    if (screenRef.current !== 'night' && !beginClose()) return;
    nightBusy.current = true;
    const run = nightRun.current;
    plaza.current?.setShutter(false, true);
    await speak(cues.closing(), 820, 'crank');
    if (run !== nightRun.current) return;
    const names = plaza.current?.startBedtime(4) ?? [];
    setNight('tuck');
    nightBusy.current = false;
    if (names.length) void sound.say(cues.tuckIn());
    else void finishNight();
  };

  const resetNight = useCallback(() => {
    nightRun.current++;
    nightBusy.current = false;
    request.current = false;
    grace.current = null;
    setAssist(false);
    setConfirmMoon(false);
    setClosing('open');
    setShowNext(false);
    setNight(null);
    endNap();
    plaza.current?.wake();
    if (screenRef.current === 'night') setScreen(saveRef.current.pendingCapsule ? 'gacha' : 'plaza');
    sound.setMusic('day');
  }, [endNap]);

  const wakeUp = (extra = false) => {
    const wasAsleep = screenRef.current === 'night';
    setSave(s => wake(rollDay(s), extra));
    resetNight();
    setGate('none');
    if (wasAsleep) void sound.say(cues.morning());
  };

  const requestNight = () => {
    setConfirmMoon(false);
    setGate('none');
    request.current = true;
    if (screenRef.current === 'plaza' && !delivery.current) beginClose();
    else setClosing('last');
  };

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
          delivery.current = false;
          setDelivering(false);
          void sound.say(cues.prize(prize), 'pop');
        },
        tucked: (a, remaining) => {
          // ふわっ → おねえさん「こむぎ、おやすみー。とんとん。」→ こむぎ「むにゃむにゃ……」
          if (remaining > 0) void sound.say(cues.goodnight(a.id, false), 'whoosh');
          else void (async () => {
            const run = nightRun.current;
            await speak(cues.goodnight(a.id, true), 900, 'whoosh');
            if (run === nightRun.current) await finishNight();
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
      p.setShutter(false, true, true);
      p.startBedtime(4);
      p.sleepAll();
    }
    return () => {
      p.dispose();
      plaza.current = null;
    };
  }, [finishNight]);

  useEffect(() => {
    const p = plaza.current;
    if (!p) return;
    p.fit(vp.w, vp.h, landscape ? { bottom: 0, right: dock } : { bottom: dock, right: 0 });
    setTargets({ daybed: p.objectPosition('daybed'), shutter: p.objectPosition('shutter') });
  }, [vp, landscape, dock]);

  const shutterReady = screen === 'plaza' && closing === 'last' && !delivering;
  useEffect(() => {
    plaza.current?.setPhase(sky);
    if (!nightBusy.current) plaza.current?.setShutter(shutterReady || night === 'close', night === 'tuck' || night === 'asleep');
  }, [sky, shutterReady, night]);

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
      safe: () => (screenRef.current === 'plaza' && !delivery.current) || screenRef.current === 'night',
      applied: (next) => {
        const local = saveRef.current;
        const current = next.today.day === local.today.day ? { ...next, playTime: local.playTime } : next;
        saveRef.current = current;
        setSaveState(current);
        setShownOpened(next.opened);
        setGachaPrize(prizeAt(next.opened));
        plaza.current?.setRoster([...STARTERS, ...friendsUnlocked(next.opened)], next.settings.crowd);
        plaza.current?.setDecorations(decosUnlocked(next.opened));
        if (next.today.asleep && screenRef.current === 'plaza') {
          endNap();
          setScreen('night'); setNight('asleep'); setShowNext(true);
          plaza.current?.setShutter(false, true, true);
          plaza.current?.startBedtime(4); plaza.current?.sleepAll();
          sound.setMusic('off');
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
  const home = screen === 'plaza' && gate === 'none' && !delivering;
  useEffect(() => { if (home) void ioCloud.syncAll('home'); }, [home]);

  // ---------------------------------------------------------------- sound + lifecycle
  useEffect(() => {
    sound.configure({ volume: save.settings.volume, voice: save.settings.voice, music: save.settings.music });
  }, [save.settings.volume, save.settings.voice, save.settings.music]);

  // Sample on activity boundaries and transitions as well as the periodic checkpoint.
  const tick = (flush = false, input = false) => {
    const next = sampleClock();
    const current = clock.current;
    const wasEligible = current.eligible;
    const eligible = !document.hidden && gateRef.current === 'none' && screenRef.current !== 'night';
    const local = saveRef.current;
    const time = advanceTime(local.playTime, current.sample, next, current.eligible);
    current.sample = next;
    current.eligible = eligible;
    if (local.today.day !== time.day) {
      setSave(s => ({ ...rollDay(s, time.day), playTime: time }));
      resetNight();
      return;
    }
    if (time !== local.playTime) saveRef.current = { ...local, playTime: time };
    if (flush || wasEligible !== eligible || next.mono - current.checkpoint >= CHECKPOINT_MS) {
      current.checkpoint = next.mono;
      storeSave(saveRef.current);
    }
    if (!eligible) {
      setAssist(false);
      return;
    }

    const left = remainingMs(time, local.settings.timeLimit);
    const phase = request.current || left === 0 ? 'last' : left <= WARNING_MS ? 'yokoku' : 'open';
    setClosing(phase);
    if (phase === 'yokoku' && !time.warned && sound.running && !sound.voice.speaking) {
      setSave(s => ({ ...s, playTime: { ...s.playTime, warned: true } }), false);
      void sound.say(cues.sunset());
    }
    if (phase === 'last') {
      const closingGrace = grace.current ??= { start: time.usedMs, input: time.usedMs };
      if (input) closingGrace.input = time.usedMs;
      const idle = time.usedMs - closingGrace.start >= GRACE_MS && time.usedMs - closingGrace.input >= 8000;
      setAssist(idle);
      if (screenRef.current === 'plaza' && !delivery.current && (idle || request.current)) beginClose();
    } else {
      grace.current = null;
      setAssist(false);
    }
  };
  const tickRef = useRef(tick);
  tickRef.current = tick;

  useEffect(() => {
    tickRef.current(true);
    if (gate !== 'none') setConfirmMoon(false);
  }, [gate, screen]);

  useEffect(() => {
    if (!confirmMoon) return;
    const timeout = setTimeout(() => setConfirmMoon(false), 15_000);
    return () => clearTimeout(timeout);
  }, [confirmMoon]);

  useEffect(() => {
    sound.setMusic(saveRef.current.today.asleep ? 'off' : 'day');
    const input = () => {
      sound.unlock();
      if (!greeted.current) {
        greeted.current = true;
        if (screenRef.current === 'plaza' && remainingMs(saveRef.current.playTime, saveRef.current.settings.timeLimit) > WARNING_MS) {
          void sound.say(cues.welcome());
        }
      }
      tickRef.current(false, true);
    };
    const vis = () => {
      sound.setHidden(document.hidden);
      if (document.hidden) setConfirmMoon(false);
      tickRef.current(true);
    };
    const hide = () => {
      tickRef.current(true);
      clock.current.eligible = false;
    };
    const show = () => tickRef.current(true);
    const timer = setInterval(() => tickRef.current(), 250);
    window.addEventListener('pointerdown', input, true);
    window.addEventListener('keydown', input, true);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', show);
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', input, true);
      window.removeEventListener('keydown', input, true);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', show);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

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
    tickRef.current(true);
    const s = saveRef.current;
    if (screenRef.current !== 'plaza' || s.today.asleep || request.current || remainingMs(s.playTime, s.settings.timeLimit) === 0) return;
    endNap();
    setConfirmMoon(false);
    sound.hush();
    setRound(0);
    setSessionId((n) => n + 1);
    setScreen(kind);
  };

  const onRound = (kind: GameKind, r: RoundResult) => {
    if (screenRef.current !== kind) return;
    tickRef.current(false);
    const played = level(kind);
    const reward = round + 1 >= ROUNDS_PER_SESSION;
    setSave((s) => {
      let n = noteRound(recordOutcome(s, kind, r.firstTry), kind, r.firstTry, played);
      for (const w of r.words ?? []) n = noteWord(n, w);
      if (r.count) n = noteCount(n, r.count);
      if (kind === 'peek') n = noteFound(n);
      return reward ? { ...finishSession(n, kind), pendingCapsule: true } : n;
    });
    if (reward) {
      setGachaPrize(prizeAt(saveRef.current.opened));
      setScreen('gacha');
    } else if (request.current || remainingMs(saveRef.current.playTime, saveRef.current.settings.timeLimit) === 0) {
      setScreen('plaza');
    } else setRound(round + 1);
  };

  const onOpened = () => {
    if (screenRef.current !== 'gacha' || !saveRef.current.pendingCapsule) return;
    const prize = prizeAt(saveRef.current.opened);
    delivery.current = !!plaza.current;
    setDelivering(delivery.current);
    setSave(openCapsule);
    setScreen('plaza');
    plaza.current?.setActive(true);
    if (delivery.current) setTimeout(() => plaza.current?.drop(prize), 250);
    else setShownOpened(saveRef.current.opened);
  };

  const friends = useMemo(() => [
    ...roster.filter((c) => c !== 'airship'),
    ...photos.map((p) => `photo:${p.url}`),
  ], [roster, photos]);

  const level = (kind: GameKind) => effectiveLevel(kind, save.zpd[kind], save.settings.level);
  const settings = (patch: Partial<Settings>) => setSave(
    s => ({ ...s, settings: { ...s.settings, ...patch } }),
    patch.level !== undefined || patch.nextUp !== undefined,
  );

  const openParent = () => {
    setMigrated(saveRef.current.migrationNotice === true);
    if (saveRef.current.migrationNotice) setSave(s => ({ ...s, migrationNotice: false }), false);
    else setSave(s => s, false);
    setGate('parent');
  };

  const touchBed = () => {
    if (nap === 'none') {
      plaza.current?.startNap();
      sound.setNap(true);
      setNap('waiting');
    } else {
      const id = plaza.current?.patNap() ?? 'bear';
      setNap('sleeping');
      void sound.say(cues.goodnight(id, false), 'whoosh');
    }
  };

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
  const playable = closing !== 'last' && !cloudLoading && !delivering;
  const targetStyle = (point?: [number, number]) => point ? { left: point[0], top: point[1] } : undefined;

  return (
    <div className={`app sky-${sky}${landscape ? ' landscape' : ' portrait'}`} style={{ ['--dock' as string]: `${dock}px` }} data-screen={screen} data-closing={night ?? closing} data-nap={nap}>
      <div className="sky" aria-hidden="true"><span className="sun" /><span className="stars" /></div>
      <canvas ref={canvas} className="plaza-canvas" aria-label="ぽかぽか ひろば。なかまを たっちすると じゃんぷ するよ" data-testid="plaza" />
      {no3d && <div className="no3d" aria-hidden="true"><HouseIcon /></div>}

      {screen === 'plaza' && (
        <>
          {closing !== 'last' && (
            <Tap className="scene-target daybed-target" label={nap === 'none' ? 'おひるね べっど' : 'おふとんを とんとん'}
              style={targetStyle(targets.daybed)} onTap={touchBed} data-testid="daybed">
              {no3d && <span className="emoji" aria-hidden="true">🛏️</span>}
            </Tap>
          )}
          {nap !== 'none' && closing !== 'last' && (
            <Tap className="nap-sun" label="おはよう" data-testid="nap-sun" onTap={() => {
              endNap();
              void sound.say(cues.napMorning(), 'sparkle');
            }}><span className="emoji" aria-hidden="true">☀️</span></Tap>
          )}
          {closing !== 'last' && (
            <nav className="dock" aria-label="あそび">
              <Tap className="dock-btn word-btn" label="ことば" onTap={() => startGame('word')} disabled={!playable} data-testid="go-word"><WordCardIcon /></Tap>
              <Tap className="dock-btn feed-btn" label="ぱんを どうぞ" onTap={() => startGame('feed')} disabled={!playable} data-testid="go-feed"><Bun /></Tap>
              <Tap className="dock-btn peek-btn" label="いない いない ばあ" onTap={() => startGame('peek')} disabled={!playable} data-testid="go-peek"><PeekIcon /></Tap>
            </nav>
          )}
        </>
      )}

      {inGame && (
        <section className="screen game-screen" data-testid={`game-${screen}`}>
          <div className="tokens round-tokens" aria-hidden="true" data-testid="round-tokens" data-left={ROUNDS_PER_SESSION - round}>
            {Array.from({ length: ROUNDS_PER_SESSION }, (_, i) => <span key={i} className={i < ROUNDS_PER_SESSION - round ? '' : 'used'}><Bun /></span>)}
          </div>
          {screen === 'word' && <WordGame key={`${sessionId}-${round}`} level={level('word')} recent={save.recentWords} first={round === 0} assist={assist && gate === 'none'} onRound={(r) => onRound('word', r)} />}
          {screen === 'feed' && <FeedGame key={`${sessionId}-${round}`} level={level('feed')} eater={friends[(round + sessionId * 3) % friends.length] ?? 'bear'} first={round === 0} assist={assist && gate === 'none'} onRound={(r) => onRound('feed', r)} />}
          {screen === 'peek' && <PeekGame key={`${sessionId}-${round}`} level={level('peek')} friends={friends} first={round === 0} assist={assist && gate === 'none'} onRound={(r) => onRound('peek', r)} />}
        </section>
      )}

      {screen === 'gacha' && (
        <section className="screen gacha-screen" data-testid="gacha">
          <Gacha key={sessionId} prize={gachaPrize} assist={assist && gate === 'none'} onOpened={onOpened} />
        </section>
      )}

      {(shutterReady || night === 'close') && (
        <Tap className="scene-target shutter-target" label="しゃったあを しめる" style={targetStyle(targets.shutter)}
          data-testid="shutter" onTap={() => void shutShop()}>
          {no3d && <HouseIcon />}
        </Tap>
      )}

      {screen === 'night' && night === 'asleep' && showNext && (
        <div className="next-up routine" aria-hidden="true" data-testid="next-up">
          {['🛁', '🍚', '🪥', '🛏️'].map((icon, i) => (
            <span key={icon} className={['bath', 'meal', 'none', 'bed'][i] === save.settings.nextUp && save.settings.nextUp !== 'none' ? 'emoji on' : 'emoji'}>{icon}</span>
          ))}
        </div>
      )}

      {screen !== 'night' && closing !== 'last' && (
        <HoldButton className="moon-btn" label="おやすみ" ms={900} onDone={() => setConfirmMoon(true)} data-testid="moon"><Moon /></HoldButton>
      )}
      {confirmMoon && screen !== 'night' && closing !== 'last' && gate === 'none' && (
        <Tap className="moon-confirm" label="おふとんで おやすみ" onTap={requestNight} data-testid="moon-confirm">
          <span className="emoji" aria-hidden="true">🛌</span>
        </Tap>
      )}
      <HoldButton className="gate-btn" label="おうちの ひと" ms={2000} onDone={() => setGate('math')} data-testid="parent-gate">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="38" cy="50" r="18" fill="none" stroke="currentColor" strokeWidth="9" /><path d="M54 50 H88 M76 50 V64 M86 50 V60" stroke="currentColor" strokeWidth="9" strokeLinecap="round" /></svg>
      </HoldButton>

      <CloudLoading show={cloudLoading} />
      {gate === 'math' && <MathGate onPass={openParent} onCancel={() => setGate('none')} />}
      {gate === 'parent' && (
        <Parent save={save} photos={photos} photoError={photoError}
          cloud={<CloudPanel cloud={ioCloud} names={{ io: 'いおくん' }} />}
          onSettings={settings} migrated={migrated} onWake={() => wakeUp()} onExtra={() => wakeUp(true)} onSleep={requestNight} onClose={() => setGate('none')}
          onAddPhoto={(f) => void addPhoto(f)}
          onRemovePhoto={(slot) => void photoStore.remove(slot).then(refreshPhotos)}
          onClearPhotos={() => void photoStore.clear().then(refreshPhotos)} />
      )}
    </div>
  );
}
