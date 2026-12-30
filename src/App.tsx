import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cues } from './audio/lines';
import { bakeryMusic, sound } from './audio/sound';
import { CHIBI, STARTERS, type CastId, type ChibiId } from './characters';
import { decosUnlocked, friendsUnlocked, prizeAt, PRIZES, type Prize } from './logic/gacha';
import {
  addBread, canDiscoverBread, dayKey, discoverBread, learnWord, finishSession, loadSave, loadWorkSets, noteCount, noteFound, noteWord, openCapsule,
  nextPlazaPickup, PLAZA_PICKUPS, plazaPickupIndex, replenishBasket, showcaseBread, noteRound, prizeProgress, recordOutcome, rollDay, ROUNDS_PER_SESSION, SAVE_KEY, sleep, storeSave, storeWorkSets, visitZone, wake, KINDS, type Save, type Settings,
} from './logic/save';
import { completeCourseRound, courseWarmup, deliveryStop, favorite, planCourse, playedLevel, roundSeed } from './logic/course';
import { advanceTime, CHECKPOINT_MS, remainingMs, WARNING_MS } from './logic/playTime';
import { adaptiveBaseline, clampLevel, type GameKind } from './logic/zpd';
import { processPhoto } from './photo/process';
import { firstFreeSlot, PhotoStore } from './photo/photoStore';
import { BreadShelf, BreadShelfIcon, BreadTouch } from './screens/BreadShelf';
import { Gacha } from './screens/Gacha';
import { FeedGame } from './screens/FeedGame';
import { MathGate, Parent, type PhotoSlot } from './screens/Parent';
import { PeekGame } from './screens/PeekGame';
import { WordGame, type RoundResult } from './screens/WordGame';
import { BandIcon, MusicBand, NightTrain, TentIcon } from './screens/Camp';
import { arrivalGames, bakingToppings, BreadArt, Kitchen, Munch, MatchGame, Ride, StopButtons, WashGame } from './screens/Journey';
import { BakeOlder, CaseFeed, MatchOlder, NumberFeed, WashOlder, WordOlder } from './screens/OlderSteps';
import { ARRIVAL_GUEST, bakeOrder, journey, orderMatched, type Bread, type Journey, type JourneyAction, type Vehicle } from './logic/journey';
import { prefetchVoicePack } from './audio/packs';
import { WorldHost, type Phase } from './three/plaza';
import { Bun, HouseIcon, Moon, PeekIcon, PickupIcon, WordCardIcon } from './ui/art';
import { HoldButton, HomeButton, Tap } from './ui/Tap';
import { bindIoCloud, ioCloud } from './cloud/ioCloud';
import { CloudLoading, CloudPanel } from './cloud/ui';
import { usePwaUpdate } from './pwaUpdate';
import { Picnic, PicnicInvite } from './screens/Picnic';
import { eligiblePicnic, finishPicnic, observeRound, picnicForm, skipPicnic } from './picnic/local';
import { useIdleBeckon } from './screens/useIdleAssist';
import { instantOk } from './input/guard';
import type { Form, Probe } from './picnic/protocol';

type Screen = 'plaza' | GameKind | 'gacha' | 'night' | 'music' | 'picnic' | 'serve' | 'shelf';
type NightStage = 'close' | 'shutting' | 'train' | 'tuck' | 'asleep';
type Closing = 'open' | 'yokoku' | 'last';
type Gate = 'none' | 'math' | 'parent';
const sampleClock = () => ({ wall: Date.now(), mono: performance.now() });
const rotatePickup = (s: Save): Save => s.zone === 'plaza'
  ? { ...s, plazaPickup: nextPlazaPickup(s.plazaPickup) } : s;
const deliveryVehicle = { forest: 'train', harbor: 'truck', camp: 'airship' } as const;

const guests = ['rabbit', 'bear', 'elephant', 'chick', 'frog'] as const;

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

  const [screen, setScreenState] = useState<Screen>(() => {
    if (save.today.asleep) return 'night';
    return prizeProgress(save) < PRIZES.length && save.pendingCapsule && !save.capsuleDeferred && remainingMs(save.playTime, save.settings.timeLimit) > 0
      ? 'gacha' : 'plaza';
  });
  const screenRef = useRef(screen);
  const setScreen = (s: Screen) => { screenRef.current = s; setScreenState(s); };
  const [round, setRound] = useState(0);
  const [picnicOffer, setPicnicOffer] = useState(false);
  const [picnic, setPicnic] = useState<{ save: Save; form: Form; hasPrize: boolean }>();
  const [workSets, setWorkSets] = useState(loadWorkSets);
  const [course, setCourse] = useState<GameKind[] | null>(null);
  const [roundLimit, setRoundLimit] = useState(ROUNDS_PER_SESSION);
  const [arrivalPlay, setArrivalPlay] = useState(false);
  const [trip, setTrip] = useState<Journey>({ stage: 'yard' });
  const tripRef = useRef(trip);
  const [serving, setServing] = useState<{ bread: Bread; guest: ChibiId }>();
  const deliveryDone = useRef(false);
  const [munching, setMunching] = useState(false);
  const baked = useRef<(bread: Bread) => void>(() => {});
  const advance = useCallback((action: JourneyAction) => {
    const before = tripRef.current;
    const after = journey(before, action);
    if (before === after) return;
    tripRef.current = after;
    setTrip(after);
    if (after.stage === 'baked') baked.current(after.bread);
    if (after.stage === 'travel') prefetchVoicePack(after.to);
  }, []);
  const sessionRef = useRef(0);
  const [sessionId, setSessionId] = useState(0);
  const [night, setNight] = useState<NightStage | null>(() => (save.today.asleep ? 'asleep' : null));
  const [gate, setGateState] = useState<Gate>('none');
  const gateRef = useRef<Gate>('none');
  const setGate = (value: Gate) => { gateRef.current = value; setGateState(value); };
  const [closing, setClosing] = useState<Closing>('open');
  const [nap, setNap] = useState<'none' | 'waiting' | 'sleeping'>('none');
  const [confirmMoon, setConfirmMoon] = useState(false);
  const [migrated, setMigrated] = useState(false);
  const [finale, setFinale] = useState(false);
  const [bandFinale, setBandFinale] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const delivery = useRef(false);
  const request = useRef(false);
  const grace = useRef<number | null>(null);
  const lastInput = useRef(performance.now());
  const clock = useRef({ sample: sampleClock(), eligible: !document.hidden && screen !== 'night', checkpoint: performance.now() });
  const [zoneTargets, setZoneTargets] = useState<ReturnType<WorldHost['zoneTargets']>>([]);
  const [targets, setTargets] = useState<{ daybed?: [number, number]; shutter?: [number, number]; showcase?: [number, number] }>({});
  const sky: Phase = night === 'tuck' || night === 'asleep' || night === 'train' || (save.zone === 'camp' && !night) ? 'night' : night || closing !== 'open' ? 'evening' : 'day';
  const [photos, setPhotos] = useState<PhotoSlot[]>([]);
  const [photoError, setPhotoError] = useState<string>();
  const [no3d, setNo3d] = useState(false);
  const [shownOpened, setShownOpened] = useState(prizeProgress(save));
  const [gachaPrize, setGachaPrize] = useState<Prize>(() => prizeAt(prizeProgress(save)));
  const canvas = useRef<HTMLCanvasElement>(null);
  const plaza = useRef<WorldHost | null>(null);
  const nightBusy = useRef(false);
  const cancelNightTimers = useRef(() => {});
  const greeted = useRef(false);
  const vp = useViewport();
  const landscape = vp.w > vp.h * 1.1;
  const dock = landscape ? Math.min(168, Math.max(132, vp.h * 0.36)) : Math.min(176, Math.max(136, vp.h * 0.2));

  const endNap = useCallback(() => {
    setNap('none');
    plaza.current?.endNap();
    sound.setNap(false);
  }, []);

  const finishNight = useCallback((lastFriend?: string) => {
    setNight('asleep');
    const next = saveRef.current.settings.nextUp;
    void sound.say([...(lastFriend ? cues.goodnight(lastFriend, true) : []), ...cues.allAsleep(),
      ...(next !== 'none' ? cues.nextUp(next) : [])], 'chime');
  }, []);

  const beginClose = useCallback(() => {
    if (screenRef.current === 'night' || delivery.current) return false;
    endNap();
    sound.hush();
    advance({ type: 'yard' });
    setCourse(null);
    setArrivalPlay(false);
    setServing(undefined);
    setMunching(false);
    // Persist the lock before showing the shutter. A reload restores sleeping friends.
    setSave(sleep);
    setGate('none');
    setScreen('night');
    setNight('close');
    setConfirmMoon(false);
    return true;
  }, [advance, endNap, setSave]);

  const shutShop = () => {
    if (nightBusy.current) return;
    if (screenRef.current !== 'night' && !beginClose()) return;
    nightBusy.current = true;
    plaza.current?.setShutter(false, true);
    setNight('shutting');
    void sound.say(cues.closing(), 'crank');
  };

  const startNightTrain = () => {
    prefetchVoicePack('camp');
    setNight('train');
    void sound.say(['night.train'], 'chime');
  };

  const arriveAtBed = () => {
    plaza.current?.setZone('camp');
    const guest = saveRef.current.lastGuest;
    const names = plaza.current?.startBedtime(4, guest) ?? [];
    setNight('tuck');
    nightBusy.current = false;
    if (names.length) void sound.say([...cues.tuckIn(), ...(guest ? cues.goodnight(guest, false) : [])]);
    else void finishNight();
  };

  const resetNight = useCallback(() => {
    cancelNightTimers.current();
    sound.hush();
    nightBusy.current = false;
    request.current = false;
    grace.current = null;
    setConfirmMoon(false);
    setClosing('open');
    setNight(null);
    endNap();
    plaza.current?.wake();
    if (screenRef.current === 'night') setScreen(prizeProgress(saveRef.current) < PRIZES.length && saveRef.current.pendingCapsule && !saveRef.current.capsuleDeferred ? 'gacha' : 'plaza');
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
    if (screenRef.current === 'night') return;
    setClosing('last');
    if (!deliveryDone.current && screenRef.current !== 'serve') beginClose();
  };

  // ---------------------------------------------------------------- plaza
  useLayoutEffect(() => {
    if (!canvas.current) return;
    let p: WorldHost;
    try {
      p = new WorldHost(canvas.current, {
        tap: (a) => {
          // ぽよん → the friend answers in its own voice
          if (a.id === 'robot' && saveRef.current.zone === 'plaza' && screenRef.current === 'plaza' &&
              !request.current && !delivery.current && remainingMs(saveRef.current.playTime, saveRef.current.settings.timeLimit) > 0) {
            endNap();
            sound.hush();
            advance({ type: 'kitchen' });
            setRound(0);
            setRoundLimit(1);
            setSessionId(++sessionRef.current);
            setScreen('bake');
          } else if (a.id === 'airship') sound.effect('propeller');
          else void sound.say(cues.greet(a.id as CastId | 'photo'), 'boing');
        },
        landed: (prize) => {
          setShownOpened(prizeProgress(saveRef.current));
          delivery.current = false;
          setDelivering(false);
          void sound.say(cues.prize(prize), 'pop');
          if (prize.type === 'parade' || prizeProgress(saveRef.current) === PRIZES.length) setFinale(true);
        },
        tucked: (a, remaining) => {
          // ふわっ → おねえさん「こむぎ、おやすみー。とんとん。」→ こむぎ「むにゃむにゃ……」
          if (remaining > 0) void sound.say(cues.goodnight(a.id, false), 'whoosh');
          else void finishNight(a.id);
        },
      });
    } catch {
      setNo3d(true);
      return;
    }
    plaza.current = p;
    const s = saveRef.current;
    p.setRoster([...STARTERS, ...friendsUnlocked(prizeProgress(s))], s.settings.crowd);
    p.setDecorations(decosUnlocked(prizeProgress(s)));
    if (s.today.asleep) {
      p.setZone('camp');
      p.setPhase('night');
      p.setShutter(false, true, true);
      p.startBedtime(4, s.lastGuest);
      p.sleepAll();
    }
    return () => {
      p.dispose();
      plaza.current = null;
    };
  }, [advance, endNap, finishNight]);

  const zone = night === 'tuck' || night === 'asleep' || night === 'train' ? 'camp' : save.zone;
  const worldZone = screen === 'ride' && 'vehicle' in trip && (trip.stage === 'travel' || trip.stage === 'arrived') ? trip.to : zone;
  useLayoutEffect(() => {
    const p = plaza.current;
    if (!p) return;
    p.setZone(worldZone);
    p.setDecorations(decosUnlocked(shownOpened));
    p.fit(vp.w, vp.h, landscape ? { bottom: 0, right: dock } : { bottom: dock, right: 0 });
    const areaW = vp.w - (landscape ? dock : 0);
    const areaH = vp.h - (landscape ? 0 : dock);
    setZoneTargets(p.zoneTargets().map(({ point: [x, y], ...target }) => ({
      ...target, point: [Math.max(48, Math.min(areaW - 48, x)), Math.max(48, Math.min(areaH - 48, y))],
    })));
    setTargets({ daybed: p.objectPosition('daybed'), shutter: p.objectPosition('shutter'), showcase: p.objectPosition('showcase') });
  }, [vp, landscape, dock, worldZone, screen, shownOpened]);

  const shutterReady = screen === 'plaza' && closing === 'last' && !delivering;
  useEffect(() => {
    plaza.current?.setPhase(sky);
    plaza.current?.setShutter(shutterReady || night === 'close', night === 'shutting' || night === 'train' || night === 'tuck' || night === 'asleep');
  }, [sky, shutterReady, night]);

  const roster = useMemo<CastId[]>(() => {
    const visiting: CastId[] = save.zone === 'forest' ? ['deer'] : save.zone === 'harbor' ? ['seal'] : save.zone === 'camp' ? ['wolf', 'goat'] : [];
    return [...visiting, ...STARTERS, ...friendsUnlocked(shownOpened)];
  }, [shownOpened, save.zone]);
  useEffect(() => {
    plaza.current?.setRoster(roster, save.settings.crowd);
  }, [roster, save.settings.crowd, shownOpened, save.zone]);
  useEffect(() => {
    plaza.current?.setPhotos(photos.map((p) => p.url));
  }, [photos]);
  useEffect(() => {
    const on = (screen === 'plaza' || (screen === 'night' && (night === 'close' || night === 'shutting' || night === 'tuck'))) && gate === 'none';
    plaza.current?.setActive(on);
  }, [screen, night, gate]);

  const playedToday = KINDS.some(k => (save.today.rounds?.[k] ?? 0) > 0);
  useEffect(() => {
    sound.setMusic(screen === 'music' || night === 'asleep'
      ? 'off' : bakeryMusic(sky !== 'day', Number(playedToday || screen !== 'plaza' && screen !== 'shelf')));
  }, [screen, sky, night, playedToday]);

  // ---------------------------------------------------------------- family cloud
  // Opening the app (and coming back to it) pulls the latest progress from the
  // cloud first, so another iPad's play continues here. Remote changes are only
  // applied on the plaza or at night, never in the middle of a round.
  const [cloudLoading, setCloudLoading] = useState(false);
  // Persist the one-time save update before the first sync reads this device's progress.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const previous = JSON.parse(raw);
        if (previous?.zpdBoostV21 !== true || saveRef.current.zpdBoostV22 && previous?.zpdBoostV22 !== true) {
          storeSave(saveRef.current);
          ioCloud.committed('io');
        }
      }
    } catch { /* storage unavailable: play continues in memory */ }
  }, []);
  useEffect(() => {
    bindIoCloud({
      safe: () => (screenRef.current === 'plaza' && !delivery.current) || screenRef.current === 'night',
      applied: (next) => {
        const previous = saveRef.current;
        const current = next.today.day === previous.today.day && previous.playTime.usedMs > next.playTime.usedMs ?
          { ...next, playTime: { ...next.playTime, usedMs: previous.playTime.usedMs } } : next;
        saveRef.current = current;
        setSaveState(current);
        if (current !== next) storeSave(current);
        if (current.zpdBoostV22 && !previous.zpdBoostV22) ioCloud.committed('io');
        setShownOpened(prizeProgress(next));
        setGachaPrize(prizeAt(prizeProgress(next)));
        plaza.current?.setDecorations(decosUnlocked(prizeProgress(next)));
        if (!next.today.asleep && screenRef.current === 'night') resetNight();
        if (next.today.asleep && screenRef.current === 'plaza') {
          endNap();
          setScreen('night'); setNight('asleep');
          plaza.current?.setZone('camp');
          plaza.current?.setShutter(false, true, true);
          plaza.current?.startBedtime(4, next.lastGuest); plaza.current?.sleepAll();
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
  const tick = (flush = false) => {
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
      if (flush || !document.hidden) ioCloud.committed('io');
    }
    if (!eligible) return;

    const left = remainingMs(time, local.settings.timeLimit);
    const phase = request.current || left === 0 ? 'last' : left <= WARNING_MS ? 'yokoku' : 'open';
    if (screenRef.current === 'plaza' && local.zone === 'plaza') {
      setPicnicOffer(!request.current && eligiblePicnic(local, next.wall, left));
    }
    setClosing(phase);
    if (phase === 'yokoku' && !time.warned && sound.running && !sound.voice.speaking) {
      setSave(s => ({ ...s, playTime: { ...s.playTime, warned: true } }), false);
      void sound.say(cues.sunset());
    }
    if (phase === 'last') {
      const started = grace.current ??= next.mono;
      const inPlaza = screenRef.current === 'plaza';
      const inMeal = deliveryDone.current || screenRef.current === 'serve';
      const inMotion = tripRef.current.stage === 'travel' || tripRef.current.stage === 'oven';
      const idle = next.mono - Math.max(started, lastInput.current) >= 8000;
      if (!inMeal && (request.current || (inPlaza ? next.mono - started >= 3200 : idle && !inMotion))) beginClose();
    } else grace.current = null;
  };
  const tickRef = useRef(tick);
  tickRef.current = tick;
  usePwaUpdate(home && !cloudLoading && closing === 'open', () => tickRef.current(true));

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
    const input = () => {
      lastInput.current = performance.now();
      sound.unlock();
      if (!greeted.current) {
        greeted.current = true;
        if (screenRef.current === 'plaza' && remainingMs(saveRef.current.playTime, saveRef.current.settings.timeLimit) > WARNING_MS) {
          void sound.say(cues.welcome());
        }
      }
      tickRef.current();
    };
    const vis = () => {
      sound.setHidden(document.hidden);
      if (document.hidden) setConfirmMoon(false);
      tickRef.current(true);
    };
    const moving = (e: PointerEvent) => {
      if (e.buttons && instantOk(e.clientX, e.clientY)) lastInput.current = performance.now();
    };
    const hide = () => {
      tickRef.current(true);
      clock.current.eligible = false;
    };
    const show = () => tickRef.current(true);
    const timer = setInterval(() => tickRef.current(), 250);
    window.addEventListener('pointerdown', input, true);
    window.addEventListener('pointermove', moving, true);
    window.addEventListener('keydown', input, true);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', show);
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', input, true);
      window.removeEventListener('pointermove', moving, true);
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
  const startRound = (kind: GameKind, position: number) => {
    setRound(position);
    setScreen(kind);
    const s = saveRef.current;
    if (kind === 'bake') advance({ type: 'kitchen' });
    if (kind === 'ride') {
      const to = deliveryStop(s);
      advance({ type: 'board', from: s.zone, to, vehicle: deliveryVehicle[to], cargo: s.basket[0] });
    }
  };

  const startGame = (kind: GameKind, mixed = workSets) => {
    tickRef.current(true);
    const s = saveRef.current;
    if (screenRef.current !== 'plaza' || s.today.asleep || request.current || remainingMs(s.playTime, s.settings.timeLimit) === 0) return;
    endNap();
    setConfirmMoon(false);
    sound.hush();
    setCourse(mixed ? planCourse(s, kind, arrivalPlay) : null);
    setRoundLimit(mixed || kind !== 'bake' ? (arrivalPlay ? 2 : ROUNDS_PER_SESSION) : 1);
    if (mixed || kind !== 'bake') setArrivalPlay(false);
    setSessionId(++sessionRef.current);
    startRound(kind, 0);
  };

  const lastRound = round + 1 === roundLimit;
  const position = course ? round : 0;
  const recordRound = (s: Save, kind: GameKind, result: RoundResult, trackFirstTry = true) => {
    const level = playedLevel(s, kind, position);
    const played = result.level ?? level;
    const assisted = result.assisted || request.current;
    const firstTry = assisted ? undefined : result.firstTry;
    const practiced = assisted || courseWarmup(s, kind, position) || played !== level
      ? s : recordOutcome(s, kind, result.firstTry);
    return noteRound(practiced, kind, trackFirstTry ? firstTry : undefined, played);
  };

  const exitTrip = () => {
    advance({ type: 'yard' });
    setServing(undefined);
    setMunching(false);
    deliveryDone.current = false;
    setCourse(null);
    setScreen('plaza');
  };

  const nextRound = (kind: GameKind) => {
    if (!lastRound && !request.current && remainingMs(saveRef.current.playTime, saveRef.current.settings.timeLimit) > 0) {
      const s = saveRef.current;
      let next = course?.[round + 1] ?? kind;
      if (next === 'ride' && (!s.basket.length || s.pendingCapsule && prizeProgress(s) < PRIZES.length)) next = favorite(s, course!.slice(0, round + 1));
      advance({ type: 'yard' });
      startRound(next, round + 1);
    } else exitTrip();
  };

  const leavePicnic = useCallback(() => {
    if (screenRef.current !== 'picnic') return;
    screenRef.current = 'plaza';
    setScreenState('plaza');
    setPicnic(undefined);
  }, []);
  const startPicnic = () => {
    tickRef.current(true);
    const s = saveRef.current;
    if (screenRef.current !== 'plaza' || s.zone !== 'plaza' || request.current || !eligiblePicnic(s, Date.now())) return;
    endNap();
    sound.hush();
    setConfirmMoon(false);
    setPicnic({ save: s, form: picnicForm(s.cloudEpoch), hasPrize: prizeProgress(s) < PRIZES.length });
    setScreen('picnic');
  };
  const completePicnic = (probe: Probe) => {
    const s = saveRef.current;
    if (screenRef.current !== 'picnic' || !picnic || s.cloudEpoch !== picnic.save.cloudEpoch || !finishPicnic(s.cloudEpoch, probe)) return;
    setPicnicOffer(false);
    if (prizeProgress(s) < PRIZES.length) {
      // Unlock the regular next capsule without adding a daily activity or work-set event.
      setSave(previous => ({ ...openCapsule(previous), today: previous.today }));
      setShownOpened(prizeProgress(saveRef.current));
    } else ioCloud.committed('io');
  };

  const onRound = (kind: GameKind, r: RoundResult) => {
    if (screenRef.current !== kind || sessionRef.current !== sessionId) return;
    tickRef.current(false);
    setSave((s) => {
      const assisted = r.assisted || request.current;
      observeRound(s.cloudEpoch, kind, r.level ?? playedLevel(s, kind, position), assisted ? undefined : r.firstTry, assisted ? undefined : r.observation);
      let n = recordRound(s, kind, r);
      for (const w of r.words ?? []) n = learnWord(noteWord(n, w), w, 'touch');
      if (r.count) n = noteCount(n, r.count);
      if (kind === 'peek') n = noteFound(n);
      if (kind === 'feed' && Object.hasOwn(CHIBI, eater)) n = { ...n, lastGuest: eater as ChibiId };
      if (!lastRound) return n;
      n = course ? completeCourseRound(n, course, round) : finishSession(n, kind);
      return rotatePickup(roundLimit === ROUNDS_PER_SESSION ? replenishBasket(n) : n);
    });
    nextRound(kind);
    if (lastRound && roundLimit === ROUNDS_PER_SESSION) void sound.say(['bake.done']);
  };

  const finishBake = (breads: Bread[], firstTry?: boolean, observed = firstTry) => setSave(s => {
    if (!request.current) observeRound(s.cloudEpoch, 'bake', playedLevel(s, 'bake', position), observed);
    const n = recordRound(s, 'bake', { firstTry });
    const baked = breads.reduce(showcaseBread, course ? completeCourseRound(n, course, round) : finishSession(n, 'bake', false));
    if (!course) return baked;
    if (course[round + 1] !== 'ride') return baked;
    // The fresh bread goes on the delivery vehicle before the rest of the basket.
    return { ...baked, basket: [baked.basket.at(-1)!, ...baked.basket.slice(0, -1)] };
  });
  baked.current = bread => {
    const s = saveRef.current;
    const level = playedLevel(s, 'bake', position);
    const matched = orderMatched(level, bread, bakeOrder(level, roundSeed(s, 'bake'), bakingToppings(decosUnlocked(shownOpened))));
    finishBake([bread], matched ? true : undefined, level >= 2 ? matched : undefined);
  };

  const onOpened = () => {
    if (screenRef.current !== 'gacha' || prizeProgress(saveRef.current) >= PRIZES.length || request.current || !saveRef.current.pendingCapsule) return;
    const prize = prizeAt(prizeProgress(saveRef.current));
    delivery.current = !!plaza.current;
    setDelivering(delivery.current);
    setSave(s => {
      const next = openCapsule(s);
      return prize.type === 'parade' ? addBread(next, { shape: 'round', topping: 'celebration' }) : next;
    });
    setScreen('plaza');
    plaza.current?.setActive(true);
    if (delivery.current) setTimeout(() => plaza.current?.drop(prize), 250);
    else {
      setShownOpened(prizeProgress(saveRef.current));
      if (prize.type === 'parade' || prizeProgress(saveRef.current) === PRIZES.length) setFinale(true);
    }
  };

  const board = (vehicle: Vehicle) => {
    if (!playable || screenRef.current !== 'plaza') return;
    const s = saveRef.current;
    endNap();
    sound.hush();
    advance({ type: 'board', from: s.zone, vehicle, cargo: s.pendingCapsule && prizeProgress(s) < PRIZES.length ? undefined : s.basket[0] });
    setScreen('ride');
  };

  const deliverBread = () => {
    const state = tripRef.current;
    if (state.stage !== 'arrived' || screenRef.current !== 'ride' || deliveryDone.current) return;
    const delivered = !!state.cargo;
    deliveryDone.current = delivered;
    setSave(s => {
      const level = playedLevel(s, 'ride', position);
      // L0 counts the trip itself; L1/L2 a horn or crossing on the way; L3/L4 packing the marked boxes right away
      const firstTry = level <= 0 ? true : level >= 3 ? (state.packed ? state.packMisses === 0 : undefined) :
        state.signals >= 1 ? true : undefined;
      if (!request.current) observeRound(s.cloudEpoch, 'ride', level, firstTry);
      const n = recordRound(s, 'ride', { firstTry }, false);
      const practiced = course ? completeCourseRound(n, course, round) : finishSession(n, 'ride', false);
      const visited = visitZone(delivered ? { ...practiced, lastGuest: ARRIVAL_GUEST[state.to] } : practiced, state.to, delivered);
      return course ? rotatePickup({ ...visited, zone: s.zone }) : visited;
    });
    if (!course) setArrivalPlay(state.to !== 'plaza');
    if (delivered) setMunching(true);
    else exitTrip();
  };

  const openShelf = () => {
    if (screenRef.current !== 'plaza' || !playable || request.current) return;
    endNap();
    sound.hush();
    setScreen('shelf');
  };

  const showCapsule = () => {
    if (!saveRef.current.pendingCapsule || screenRef.current !== 'plaza' || closing === 'last' || request.current || remainingMs(saveRef.current.playTime, saveRef.current.settings.timeLimit) === 0) return;
    endNap();
    if (prizeProgress(saveRef.current) >= PRIZES.length) {
      if (canDiscoverBread(saveRef.current)) openShelf();
      return;
    }
    setGachaPrize(prizeAt(prizeProgress(saveRef.current)));
    setScreen('gacha');
  };

  const afterMeal = useRef(() => {});
  afterMeal.current = () => {
    const delivered = deliveryDone.current;
    exitTrip();
    plaza.current?.wave();
    if (delivered && !request.current && closing !== 'last' && prizeProgress(saveRef.current) < PRIZES.length) void sound.say(cues.gachaOut(), 'pop');
  };

  const nightStep = useRef(shutShop);
  nightStep.current = shutShop;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let rails: ReturnType<typeof setInterval> | undefined;
    if (night === 'close') {
      timer = setTimeout(() => nightStep.current(), 2200);
    } else if (night === 'shutting') {
      timer = setTimeout(startNightTrain, 820);
    } else if (night === 'train') {
      rails = setInterval(() => sound.effect('rail'), 1300);
      timer = setTimeout(arriveAtBed, 2500);
    } else if (night === 'tuck') {
      timer = setTimeout(() => {
        plaza.current?.sleepAll();
        finishNight();
      }, 6200);
    }
    const cancel = () => { clearInterval(rails); clearTimeout(timer); };
    cancelNightTimers.current = cancel;
    return cancel;
  }, [night, finishNight]);

  const friends = useMemo(() => [
    ...roster.filter((c) => c !== 'airship'),
    ...photos.map((p) => `photo:${p.url}`),
  ], [roster, photos]);

  const knownWords = useMemo(() => new Set(Object.keys(save.stats?.words ?? {})), [save.stats?.words]);
  const level = (kind: GameKind) => playedLevel(save, kind, position);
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
      music: () => sound.musicMode,
      audio: () => sound.context?.state ?? 'none',
    };
  }, []);

  const inGame = screen === 'word' || screen === 'feed' || screen === 'peek';
  const pickup = PLAZA_PICKUPS[plazaPickupIndex(save.plazaPickup)];
  const dockGames = zone === 'plaza' ? ['word', 'feed', pickup] as const : arrivalGames(zone);
  const playLabel = { word: 'ことば', feed: 'ぱんを どうぞ', peek: 'いない いない ばあ', match: 'ぴったんこ', wash: 'ごしごし', bake: 'ぱんづくり', music: 'ぽかぽか おんがくたい' };
  const playArt = { word: <WordCardIcon />, feed: <Bun />, peek: zone === 'camp' ? <TentIcon /> : <PeekIcon />,
    match: <PickupIcon play="match" />, wash: <PickupIcon play="wash" />,
    bake: <PickupIcon play="bake" />, music: <BandIcon /> };
  const roundKey = `${sessionId}-${round}`;
  const first = round === 0 || !!course && course[round - 1] !== screen;
  const stepAssist = false;
  const guest = guests[Math.floor(Date.parse(save.today.day) / 86_400_000) % guests.length] ?? 'rabbit';
  const eater = friends[(round + sessionId * 3) % friends.length] ?? 'bear';
  const recordWord = (id: string, outcome: Parameters<typeof learnWord>[2]) => {
    if (screenRef.current !== 'word' || sessionRef.current !== sessionId) return;
    setSave(s => learnWord(s, id, request.current ? 'touch' : outcome), false);
  };
  const playable = closing !== 'last' && !cloudLoading && !delivering;
  const openBand = (isFinale = false) => {
    if (!playable || screenRef.current !== 'plaza' || request.current) return;
    sound.hush();
    endNap();
    setBandFinale(isFinale);
    if (isFinale) setFinale(false);
    setScreen('music');
  };
  const targetStyle = (point?: [number, number]) => point ? { left: point[0], top: point[1] } : undefined;

  const returnHome = () => {
    sound.hush();
    setConfirmMoon(false);
    if (screen === 'picnic') leavePicnic();
    else exitTrip();
  };
  const chooseBreadTrip = () => {
    if (tripRef.current.stage !== 'baked' || screenRef.current !== 'bake' || request.current) return;
    if (remainingMs(saveRef.current.playTime, saveRef.current.settings.timeLimit) === 0) return;
    const bread = tripRef.current.bread;
    const to = deliveryStop(saveRef.current);
    setSave(s => {
      const index = s.basket.lastIndexOf(bread);
      return index < 0 ? s : { ...s, basket: [bread, ...s.basket.filter((_, i) => i !== index)] };
    }, false);
    advance({ type: 'yard' });
    advance({ type: 'board', from: saveRef.current.zone, vehicle: deliveryVehicle[to], to,
      cargo: saveRef.current.basket[0] });
    if (course?.[round + 1] === 'ride') setRound(round + 1);
    else setCourse(null);
    setScreen('ride');
  };
  const serveBread = () => {
    if (tripRef.current.stage !== 'baked' || screenRef.current !== 'bake' || request.current) return;
    const bread = tripRef.current.bread;
    setSave(s => {
      const index = s.basket.lastIndexOf(bread);
      return { ...s, lastGuest: guest, basket: s.basket.filter((_, i) => i !== index) };
    });
    setServing({ bread, guest });
    setScreen('serve');
  };
  const appRef = useRef<HTMLDivElement>(null);
  useIdleBeckon(appRef, `${screen}-${roundKey}-${trip.stage}`, gate === 'none' && screen !== 'night' && (screen !== 'plaza' || closing === 'open'));

  return (
    <div ref={appRef} className={`app sky-${sky}${landscape ? ' landscape' : ' portrait'}`} style={{ ['--dock' as string]: `${dock}px` }} data-screen={screen} data-zone={zone} data-closing={night ?? closing} data-nap={nap}>
      <div className="sky" aria-hidden="true"><span className="sun" /><span className="stars" /></div>
      <canvas ref={canvas} className="plaza-canvas" aria-label={zone === 'plaza' ? 'ぱんこうじょう ひろば' : zone === 'forest' ? 'もりの ぴくにっく えき' : zone === 'camp' ? 'ほしぞら きゃんぷ' : 'うみべの みなと'} data-testid="plaza" />
      {no3d && <div className="no3d" aria-hidden="true"><HouseIcon /></div>}

      {home && zone === 'plaza' && picnicOffer && playable && closing === 'open' && nap === 'none' && !confirmMoon &&
        <PicnicInvite start={startPicnic} skip={() => { skipPicnic(saveRef.current.cloudEpoch, dayKey()); setPicnicOffer(false); }} />}
      {screen === 'picnic' && picnic && <Picnic {...picnic} complete={completePicnic} leave={leavePicnic} />}

      {screen === 'plaza' && (
        <>
          {zone === 'plaza' && closing !== 'last' && (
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
            <>
              <nav className="dock" aria-label="あそび">
                {dockGames.map((k, i) => <Tap key={k} instant className={`dock-btn ${k}-btn${zone === 'plaza' && i === 2 && save.plazaPickup !== undefined ? ' pickup' : ''}`}
                  label={playLabel[k]} onTap={() => k === 'music' ? openBand() : startGame(k)} disabled={!playable} data-testid={`go-${k}`}>{playArt[k]}</Tap>)}
              </nav>
              {playable && <>
                <StopButtons zone={zone} basket={save.basket} earnedCapsule={save.pendingCapsule === true && prizeProgress(save) < PRIZES.length} onKitchen={() => startGame('bake', false)} onBoard={board} />
                {zoneTargets.map(target => <Tap className="scene-target zone-target" key={target.id} quiet label={target.label} style={targetStyle(target.point)}
                  data-testid={`feature-${target.id}`} onTap={() => {
                    plaza.current?.playFeature(target.id);
                    if (target.id === 'band') { openBand(); return; }
                    if (target.id === 'tent') { startGame('peek'); return; }
                    const effect = target.id === 'crossing' ? 'crossing' : target.id === 'fire' ? 'crackle' : target.id === 'star' ? 'sparkle' : undefined;
                    void sound.say([target.id.startsWith('deco.') ? target.id : `yard.${target.id}`], effect);
                    if (target.id === 'shower') startGame('wash');
                  }}><span className="zone-dot" aria-hidden="true" /></Tap>)}
                {finale && <Tap className="band-finale invite" label="おいわいの おんがくたい" data-testid="band-finale"
                  onTap={() => openBand(true)}><span className="emoji" aria-hidden="true">🎺</span></Tap>}
                {(zone === 'plaza' || canDiscoverBread(save)) && <Tap className="shelf-entry" label="ぱんずかん"
                  data-testid="open-bread-shelf" onTap={openShelf}><BreadShelfIcon /></Tap>}
                {save.pendingCapsule && prizeProgress(save) < PRIZES.length && <Tap className="delivery-capsule invite" label="かぷせる" data-testid="delivery-capsule" onTap={showCapsule}><span aria-hidden="true" /></Tap>}
              </>}
            </>
          )}
        </>
      )}

      {(course && KINDS.some(k => k === screen) || inGame || screen === 'match' || screen === 'wash') && (
        <div className="tokens round-tokens" aria-hidden="true" data-testid="round-tokens" data-left={roundLimit - round}>
          {Array.from({ length: roundLimit }, (_, i) => <span key={i} className={i < roundLimit - round ? '' : 'used'}><Bun /></span>)}
        </div>
      )}
      {home && zone === 'plaza' && !!save.todayShowcase?.length && <div className="bread-showcase"
        style={targetStyle(targets.showcase)} data-testid="bread-showcase">
        {save.todayShowcase.map((bread, i) => <BreadTouch key={i} label="やきたての ぱん"><BreadArt bread={bread} /></BreadTouch>)}
      </div>}
      {screen === 'shelf' && <BreadShelf save={save} onDiscover={() => {
        if (request.current || screenRef.current !== 'shelf' || !canDiscoverBread(saveRef.current)) return;
        setSave(discoverBread);
        void sound.say(['bake.done'], 'sparkle');
      }} />}
      {inGame && (
        <section className="screen game-screen" data-testid={`game-${screen}`}>
          {screen === 'word' && (level('word') >= 5
            ? <WordOlder key={roundKey} onWord={recordWord} first={first} assist={stepAssist} onRound={r => onRound('word', r)} />
            : <WordGame key={roundKey} onWord={recordWord} level={level('word')} known={knownWords} recent={save.recentWords} first={first} assist={stepAssist} onRound={r => onRound('word', r)} />)}
          {screen === 'feed' && (level('feed') === 6
            ? <NumberFeed key={roundKey} seed={roundSeed(save, 'feed')} first={first} bread={save.basket[0]} eater={eater} assist={stepAssist} onRound={r => onRound('feed', r)} />
            : level('feed') === 5
              ? <CaseFeed bread={save.basket[0]} key={roundKey} seed={roundSeed(save, 'feed')} first={first} eater={eater} assist={stepAssist} onRound={r => onRound('feed', r)} />
              : <FeedGame key={roundKey} level={level('feed')} round={roundSeed(save, 'feed')} bread={save.basket[0]} eater={eater} first={first} assist={stepAssist} onRound={r => onRound('feed', r)} />)}
          {screen === 'peek' && <PeekGame key={roundKey} level={level('peek')} friends={friends} tent={zone === 'camp'} first={first} assist={stepAssist} onRound={(r) => onRound('peek', r)} />}
        </section>
      )}

      {screen === 'music' && <MusicBand friends={zone === 'camp' ? friends : ['bear', 'rabbit', 'elephant']} finale={bandFinale} />}
      {night === 'train' && <NightTrain />}
      {screen === 'bake' && trip.stage === 'top' && level('bake') >= 5 && <BakeOlder
        guest={guest} seed={roundSeed(save, 'bake')} assist={stepAssist}
        onRound={({ firstTry }, breads) => {
          finishBake(breads, firstTry);
          const finished: Journey = { stage: 'baked', bread: breads.at(-1)! };
          tripRef.current = finished;
          setTrip(finished);
        }} />}
      {screen === 'bake' && (trip.stage === 'knead' || (trip.stage === 'top' && level('bake') < 5) || trip.stage === 'oven' || trip.stage === 'baked') &&
        <Kitchen state={trip} unlocked={decosUnlocked(shownOpened)} level={level('bake')} visit={roundSeed(save, 'bake')} act={advance} guest={guest} onServe={serveBread} onDeliver={closing === 'last' ? undefined : chooseBreadTrip}
          close={() => course && trip.stage === 'baked' ? nextRound('bake') : exitTrip()} assist={stepAssist} />}
      {screen === 'ride' && 'vehicle' in trip &&
        <Ride state={trip} level={level('ride')} seed={roundSeed(save, 'ride')} travelMs={course ? 8000 : undefined} act={advance} close={exitTrip} deliver={deliverBread} assist={stepAssist} munching={munching} onMunched={() => afterMeal.current()} />}
      {screen === 'serve' && serving && <section className="screen game-screen serving">
        <Munch {...serving} done={() => afterMeal.current()} />
      </section>}
      {gate === 'none' && screen !== 'plaza' && screen !== 'night' &&
        <HomeButton className="play-home" label="ひろばへ もどる"
          data-testid={screen === 'music' || screen === 'gacha' ? 'adventure-exit' : 'journey-back'} onDone={returnHome} />}
      {screen === 'match' && (level('match') >= 5
        ? <MatchOlder key={roundKey} level={level('match')} seed={roundSeed(save, 'match')} first={first} assist={stepAssist} onRound={r => onRound('match', r)} />
        : <MatchGame key={roundKey} level={level('match')} round={roundSeed(save, 'match')} assist={stepAssist} done={(firstTry, observation) => onRound('match', { firstTry, observation })} />)}
      {screen === 'wash' && (level('wash') >= 5
        ? <WashOlder key={roundKey} seed={roundSeed(save, 'wash')} assist={stepAssist} onRound={r => onRound('wash', r)} />
        : <WashGame key={roundKey} level={level('wash')} index={roundSeed(save, 'wash')} firstToday={!save.today.rounds?.wash} assist={stepAssist} done={firstTry => onRound('wash', { firstTry })} />)}

      {screen === 'gacha' && (
        <section className="screen gacha-screen" data-testid="gacha">
          <Gacha key={sessionId} prize={gachaPrize} assist={false} onOpened={onOpened} />
        </section>
      )}

      {(shutterReady || night === 'close') && (
        <Tap className="scene-target shutter-target" label="しゃったあを しめる" style={targetStyle(targets.shutter)}
          data-testid="shutter" onTap={() => void shutShop()}>
          {(no3d || zone !== 'plaza') && <HouseIcon />}
        </Tap>
      )}

      {screen === 'night' && night === 'asleep' && (
        <div className="next-up routine" aria-hidden="true" data-testid="next-up">
          <span className="bedtime-hands">🤲</span>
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
          workSets={workSets} onWorkSets={enabled => { setWorkSets(enabled); storeWorkSets(enabled); }}
          cloud={<CloudPanel cloud={ioCloud} names={{ io: 'いおくん' }} />}
          onSettings={settings} migrated={migrated} onWake={() => wakeUp()} onExtra={() => wakeUp(true)} onSleep={requestNight} onClose={() => setGate('none')}
          onLevel={(kind, next) => setSave(s => ({ ...s, settings: { ...s.settings, level: 'auto' },
            zpd: { ...adaptiveBaseline(s.zpd, s.settings.level), [kind]: { level: clampLevel(kind, next), hist: [] } } }))}
          onPreset={(preset) => setSave(s => {
            const settings: Settings = { ...s.settings, level: 'auto' };
            if (preset === 'auto') return { ...s, settings };
            const zpd = { ...adaptiveBaseline(s.zpd, s.settings.level) };
            const [min, max] = preset === 'step' ? [2, 2] : [3, 4];
            for (const k of KINDS) {
              const next = clampLevel(k, Math.max(min, Math.min(max, zpd[k].level)));
              if (zpd[k].level !== next) zpd[k] = { level: next, hist: [] };
            }
            return { ...s, settings, zpd };
          })}
          onAddPhoto={(f) => void addPhoto(f)}
          onRemovePhoto={(slot) => void photoStore.remove(slot).then(refreshPhotos)}
          onClearPhotos={() => void photoStore.clear().then(refreshPhotos)} />
      )}
    </div>
  );
}
