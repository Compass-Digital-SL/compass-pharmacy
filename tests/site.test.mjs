import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as M from '../src/leaflet-math.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const html = read('index.html');
const js = read('script.js');
const css = read('style.css');

test('one h1, headings present', () => {
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  assert.ok((html.match(/<h2[\s>]/g) || []).length >= 4);
});

test('title and description lengths', () => {
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  assert.ok(title.length >= 30 && title.length <= 60, `title is ${title.length}`);
  const desc = html.match(/<meta name="description" content="([^"]+)"/)[1];
  assert.ok(desc.length >= 120 && desc.length <= 160, `description is ${desc.length}`);
  assert.match(desc, /concept/i);
});

test('canonical matches og:url', () => {
  const canon = html.match(/<link rel="canonical" href="([^"]+)"/)[1];
  const og = html.match(/<meta property="og:url" content="([^"]+)"/)[1];
  assert.equal(canon, og);
});

test('every img has alt, width and height', () => {
  const imgs = html.match(/<img\b[^>]*>/g) || [];
  assert.ok(imgs.length >= 10);
  for (const tag of imgs) {
    assert.match(tag, /\balt="/, tag);
    assert.match(tag, /\bwidth="\d+"/, tag);
    assert.match(tag, /\bheight="\d+"/, tag);
  }
});

test('local asset paths in the HTML exist', () => {
  const refs = [...html.matchAll(/(?:src|href)="([^"#:?]+)(?:\?[^"]*)?"/g)].map((m) => m[1]).filter((p) => !p.startsWith('//') && p.length);
  for (const p of refs) assert.ok(existsSync(join(root, p)), `missing ${p}`);
  assert.ok(existsSync(join(root, 'assets/js/scene.bundle.js')));
  for (const f of css.matchAll(/url\("(assets\/[^"]+)"\)/g)) assert.ok(existsSync(join(root, f[1])), `missing ${f[1]}`);
});

test('no placeholder text or invented contacts', () => {
  const all = html + js;
  assert.doesNotMatch(all, /\bTODO\b|lorem|\[X\]/i);
  const phones = all.match(/\+?94[\s\d]{8,}/g) || [];
  for (const p of phones) assert.equal(p.replace(/\D/g, ''), '94763651998', `unexpected number ${p}`);
  const emails = all.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || [];
  for (const e of emails) assert.equal(e, 'info@compassdigital.space', `unexpected email ${e}`);
  assert.match(js, /whatsapp: '94763651998'/);
});

test('no prices, ratings or reviews on a concept page', () => {
  assert.doesNotMatch(html, /(Rs\.?|LKR)\s?\d/);
  assert.doesNotMatch(html, /review|testimonial|rating|★/i);
});

test('JSON-LD parses and says it is a concept', () => {
  const raw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const data = JSON.parse(raw);
  const org = data['@graph'].find((n) => n['@type'] === 'Organization');
  assert.match(org.description, /fictional/);
  assert.equal(org.address, undefined);
});

test('3D starts only after every constant it uses is declared', () => {
  const call = js.lastIndexOf('\nstart3D();');
  assert.ok(call > 0, 'start3D() call missing');
  const consts = [...js.matchAll(/^const (\w+)/gm)];
  for (const m of consts) assert.ok(m.index < call, `const ${m[1]} is declared after start3D()`);
  assert.equal(js.slice(call).trim(), 'start3D();');
});

test('every chapter has a photo and panel text', () => {
  const panels = html.match(/<li class="panel"[^>]*>/g);
  assert.equal(panels.length, M.CHAPTERS);
  for (const p of panels) {
    assert.match(p, /data-photo="photo-[\w-]+"/);
    assert.match(p, /data-panel="[^"]{20,}"/);
  }
});

// ---- Leaflet maths -------------------------------------------------------
test('panels unfold in order and stay open', () => {
  for (let i = 1; i < M.PANELS; i++) {
    assert.equal(M.unfoldOf(i, i - 0.01), 0);
    assert.equal(M.unfoldOf(i, i + 0.4), 1);
    assert.equal(M.unfoldOf(i, 6), 1);
  }
  assert.equal(M.unfoldOf(0, 0), 1);
});

test('fold angles alternate (accordion) and open to a slight zigzag', () => {
  assert.ok(M.hingeAngle(1, 0) > 3);
  assert.ok(M.hingeAngle(2, 0) < -3);
  assert.ok(Math.abs(M.hingeAngle(1, 1)) < 0.1);
  assert.equal(Math.sign(M.hingeAngle(3, 1)), 1);
  assert.equal(Math.sign(M.hingeAngle(4, 1)), -1);
});

test('camera push is continuous across chapter boundaries', () => {
  // End of chapter k is fully inside the photo; start of the next begins from there.
  assert.equal(M.pushOf(1), 1);
  assert.equal(M.pushOf(0), 0);
  for (let t = 0; t <= 1; t += 0.01) {
    const a = M.pushOf(t); const b = M.pushOf(t + 0.01);
    assert.ok(b >= a && b - a < 0.06, `push jumps at ${t}`);
  }
  assert.ok(M.cameraDistance(1, 1.6) < M.cameraDistance(0, 1.6));
});

test('one capsule pops per chapter', () => {
  for (let k = 0; k < 6; k++) {
    assert.equal(M.capsuleOut(k, k), 0);
    assert.equal(M.capsuleOut(k, k + 0.7), 1);
    if (k < 5) assert.equal(M.capsuleOut(k + 1, k + 0.9), 0);
  }
});
