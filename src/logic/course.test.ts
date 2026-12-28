import { describe, expect, it } from 'vitest';
import { completeCourseRound, courseWarmup, deliveryStop, planCourse, playedLevel } from './course';
import { emptyStats, freshSave, KINDS, noteRound, openCapsule, visitZone, type Save } from './save';

const practice = () => ({
  ...freshSave(),
  stats: { ...emptyStats(), rounds: 338, kinds: { word: 88, feed: 139, peek: 62, match: 14, wash: 8, bake: 16, ride: 11 } },
});

describe('work sets', () => {
  it('visits all seven games in eight questions and counts each completed set once', () => {
    let s: Save = practice();
    const seen = [];
    for (let set = 0; set < 2; set++) {
      const plan = planCourse(s, 'feed', false);
      for (const [position, k] of plan.entries()) {
        seen.push(k);
        s = completeCourseRound(noteRound(s, k, true, playedLevel(s, k, position)), plan, position);
        expect(s.today.sessions).toBe(set + Number(position === 3));
      }
    }
    expect(seen).toEqual(['feed', 'wash', 'bake', 'ride', 'feed', 'match', 'peek', 'word']);
    expect(s.today.rounds).toEqual({ word: 1, feed: 2, peek: 1, match: 1, wash: 1, bake: 1, ride: 1 });
  });

  it('balances 15 sets, delivering five times to the least-served stops in order', () => {
    let s: Save = practice();
    const stops = [];
    for (let i = 0; i < 15; i++) {
      const plan = planCourse(s, 'feed', false);
      expect(plan[0]).toBe('feed');
      expect(new Set(plan).size).toBe(4);
      expect(plan.includes('ride')).toBe(i % 3 === 0);
      plan.forEach((k, position) => { s = completeCourseRound(noteRound(s, k, true, 1), plan, position); });
      if (plan[3] === 'ride') {
        const to = deliveryStop(s);
        stops.push(to);
        s = openCapsule(visitZone(s, to, true));
      }
    }
    expect(stops).toEqual(['forest', 'harbor', 'camp', 'forest', 'harbor']);
    expect(s.today.sessions).toBe(15);
    expect(s.today.rounds).toEqual({ word: 9, feed: 15, peek: 8, match: 9, wash: 9, bake: 5, ride: 5 });
    expect(KINDS.reduce((n, k) => n + s.today.rounds![k], 0)).toBe(60);
  });

  it('keeps the chosen bake first, falls back with a capsule pending and keeps arrivals to two questions', () => {
    const s = practice();
    expect(planCourse(s, 'bake', false)).toEqual(['bake', 'wash', 'match', 'ride']);
    expect(planCourse({ ...s, pendingCapsule: true }, 'bake', false)).toEqual(['bake', 'wash', 'match', 'feed']);
    expect(planCourse(s, 'match', true)).toEqual(['match', 'wash']);
  });

  it('warms up untried games every time and a struggling game only once that day', () => {
    let s = practice();
    const day = s.today.day;
    s.zpd.wash = { level: 3, hist: [] };
    s.zpd.word = { level: 3, hist: [false, true, false].map(firstTry => ({ day, firstTry })) };
    expect(playedLevel(s, 'wash', 0)).toBe(3);
    expect(playedLevel(s, 'wash', 1)).toBe(2);
    expect(courseWarmup(s, 'match', 1)).toBe(true);
    expect(playedLevel(s, 'match', 1)).toBe(1);
    expect(playedLevel(s, 'word', 1)).toBe(2);
    s = noteRound(noteRound(s, 'wash', true, 2), 'word', true, 2) as typeof s;
    expect(playedLevel(s, 'wash', 2)).toBe(2);
    expect(playedLevel(s, 'word', 2)).toBe(3);
  });
});
