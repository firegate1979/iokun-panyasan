// v2.0.1: every bread target is giant on a phone held either way and on an iPad.
// The CSS sizing formulas are evaluated at each screen size (the browser test then
// measures the real pixels on the GPU).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = ['style.css', 'adventure.css'].map(f => readFileSync(join(__dirname, f), 'utf8')).join('\n');
type View = { w: number; h: number; vars?: Record<string, number> };

/** The value of `prop` in the first rule whose selector list is exactly `selector`. */
function decl(selector: string, prop: string): string {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const m of css.matchAll(new RegExp(`(?:^|[}\\n])\\s*${esc}\\s*\\{([^}]*)\\}`, 'g'))) {
    const v = m[1].match(new RegExp(`(?:^|;|\\s)${prop.replace(/[-]/g, '\\-')}\\s*:\\s*([^;]+)`));
    if (v) return v[1].trim();
  }
  throw new Error(`${selector} { ${prop} } not found`);
}

/** A tiny evaluator for px / vw / vh / vmin with min() max() clamp() calc() and var(). */
function px(expr: string, v: View): number {
  let i = 0;
  const s = expr.replace(/\s+/g, ' ').trim();
  const ws = () => { while (s[i] === ' ') i++; };
  const args = (): number[] => {
    const out: number[] = [];
    ws();
    if (s[i] !== '(') throw new Error(`( expected in ${s}`);
    i++;
    for (;;) {
      out.push(sum());
      ws();
      if (s[i] === ',') { i++; continue; }
      if (s[i] === ')') { i++; return out; }
      throw new Error(`bad args in ${s} at ${i}`);
    }
  };
  const atom = (): number => {
    ws();
    if (s[i] === '(') { i++; const x = sum(); ws(); i++; return x; }
    const fn = s.slice(i).match(/^(min|max|clamp|calc|var)(?=\()/);
    if (fn) {
      i += fn[1].length;
      if (fn[1] === 'var') {
        const name = s.slice(i + 1).match(/^--[\w-]+/)![0];
        i += 1 + name.length;
        ws();
        if (s[i] === ',') { i++; const fallback = sum(); ws(); i++; return v.vars?.[name] ?? fallback; }
        i++;
        if (v.vars?.[name] === undefined) throw new Error(`unknown ${name}`);
        return v.vars[name];
      }
      const a = args();
      if (fn[1] === 'min') return Math.min(...a);
      if (fn[1] === 'max') return Math.max(...a);
      if (fn[1] === 'clamp') return Math.max(a[0], Math.min(a[1], a[2]));
      return a[0];
    }
    const m = s.slice(i).match(/^(-?\d*\.?\d+)(px|vw|vh|vmin|%)?/);
    if (!m) throw new Error(`number expected in ${s} at ${i}`);
    i += m[0].length;
    const n = Number(m[1]);
    switch (m[2]) {
      case 'vw': return n * v.w / 100;
      case 'vh': return n * v.h / 100;
      case 'vmin': return n * Math.min(v.w, v.h) / 100;
      default: return n;
    }
  };
  const product = (): number => {
    let x = atom();
    for (;;) {
      ws();
      if (s[i] === '*') { i++; x *= atom(); } else if (s[i] === '/') { i++; x /= atom(); } else return x;
    }
  };
  const sum = (): number => {
    let x = product();
    for (;;) {
      ws();
      if (s[i] === '+' && s[i + 1] === ' ') { i++; x += product(); } else if (s[i] === '-' && s[i + 1] === ' ') { i++; x -= product(); } else return x;
    }
  };
  return sum();
}

const phonePortrait: View = { w: 390, h: 844 };
const phoneLandscape: View = { w: 844, h: 390 };
const ipad: View = { w: 1024, h: 768 };

describe('giant bread (v2.0.1 sizes)', () => {
  it('the CSS evaluator understands the formulas', () => {
    expect(px('clamp(100px, 28vw, 136px)', phonePortrait)).toBeCloseTo(109.2);
    expect(px('min(calc((94vw - 40px) / 3), 150px)', phonePortrait)).toBeCloseTo(108.87, 1);
  });

  it('パンを どうぞ: buns are 130–210px on every screen (phones: two across, iPad: three in a row)', () => {
    const portrait = px(decl('.buns', '--bun'), phonePortrait);
    const landscape = px(decl('.landscape .buns', '--bun'), phoneLandscape);
    const tablet = px(decl('.landscape .buns', '--bun'), ipad);
    const single = px(decl('.buns-1', '--bun'), phonePortrait);
    expect(portrait).toBeGreaterThanOrEqual(160);
    expect(landscape).toBeGreaterThanOrEqual(130);
    expect(tablet).toBeGreaterThanOrEqual(170);
    expect(single).toBeGreaterThanOrEqual(180);
    for (const size of [portrait, landscape, tablet, single]) expect(size).toBeLessThanOrEqual(230);
    // two across a 390px phone fit between the 20px edges
    expect(2 * portrait + 12).toBeLessThanOrEqual(390 - 40);
    // before v2.0.1 they were 100–101px on phones
    expect(px('clamp(100px, 26vw, 140px)', phonePortrait)).toBeLessThan(portrait - 60);
  });

  it('わけっこ: the shared bread is one big target', () => {
    expect(px(decl('.share-tray', 'width'), phonePortrait)).toBeGreaterThanOrEqual(300);
    expect(px(decl('.share-tray', 'height'), phonePortrait)).toBeGreaterThanOrEqual(136);
    expect(px(decl('.landscape .share-tray', 'height'), phoneLandscape)).toBeGreaterThanOrEqual(136);
  });

  it('パンづくり: shapes three across a phone, big toppings, dough and oven', () => {
    const tile = (v: View, sel: string) => px(decl(sel, '--tile'), v);
    expect(tile(phonePortrait, '.pan-work')).toBeGreaterThanOrEqual(104);
    expect(3 * tile(phonePortrait, '.pan-work') + 16).toBeLessThanOrEqual(0.94 * 390 - 20);
    expect(tile(phoneLandscape, '.landscape .pan-work')).toBeGreaterThanOrEqual(104);
    expect(tile(ipad, '.landscape .pan-work')).toBeGreaterThanOrEqual(150);
    expect(px(decl('.pan-work', '--top-w'), phonePortrait)).toBeGreaterThanOrEqual(150);
    expect(px(decl('.pan-work', '--top-h'), phonePortrait)).toBeGreaterThanOrEqual(84);
    expect(px(decl('.dough', 'height'), phoneLandscape)).toBeGreaterThanOrEqual(150);
    expect(px(decl('.oven-bread', 'width'), phoneLandscape)).toBeGreaterThanOrEqual(160);
    expect(px(decl('.adventure-action', 'width'), phonePortrait)).toBeGreaterThanOrEqual(116);
  });

  it('のりもの and ぴったんこ: loading bread and trays are giant', () => {
    for (const v of [phonePortrait, phoneLandscape]) expect(px(decl('.route-action', 'width'), v)).toBeGreaterThanOrEqual(136);
    expect(px(decl('.route-action', 'width'), ipad)).toBeGreaterThanOrEqual(180);
    expect(px(decl('.matching', '--tray'), phonePortrait)).toBeGreaterThanOrEqual(160);
    expect(px(decl('.landscape .matching', '--tray'), phoneLandscape)).toBeGreaterThanOrEqual(130);
    expect(px(decl('.landscape .matching', '--tray'), ipad)).toBeGreaterThanOrEqual(170);
    expect(px(decl('.match-sample', 'width'), phonePortrait)).toBeGreaterThanOrEqual(120);
  });

  it('the dock パン button grew and has an invisible margin', () => {
    expect(px(decl('.dock-btn', 'width'), phonePortrait)).toBeGreaterThanOrEqual(108);
    expect(px(decl('.landscape .dock-btn', 'width'), ipad)).toBeGreaterThanOrEqual(136);
    expect(css).toMatch(/\.dock-btn::after[^{]*\{[^}]*inset: -4px/);
  });

  it('the bread stop button fits on a 390px phone (it used to start at x = -6px)', () => {
    const w = px(decl('.portrait .stop-btn', 'width'), phonePortrait);
    expect(4 * w + 3 * 6).toBeLessThanOrEqual(390 - 40);
    expect(w).toBeGreaterThanOrEqual(80);
  });
});
