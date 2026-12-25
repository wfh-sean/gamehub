'use strict';
// Loads the built-in question files plus family.json, and checks them.
// Re-read at the start of every game, so edits apply without a restart.

const fs = require('fs');
const path = require('path');
const { normalize } = require('./text');

const P = require('./paths');

const CONTENT_DIR = P.CONTENT;

function readJson(file, fallback) {
  try {
    const raw = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
    return { data: JSON.parse(raw), error: null };
  } catch (err) {
    if (err.code === 'ENOENT') return { data: fallback, error: null };
    return { data: fallback, error: `${path.basename(file)}: ${err.message}` };
  }
}

const strList = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim()) : []);

function loadAll() {
  const problems = [];
  const intake = readJson(path.join(CONTENT_DIR, 'intake.json'), []);
  const naughty = readJson(path.join(CONTENT_DIR, 'naughty.json'), []);
  const quips = readJson(path.join(CONTENT_DIR, 'quips.json'), { prompts: [], safety: [] });
  const sketches = readJson(path.join(CONTENT_DIR, 'sketches.json'), { prompts: [], decoys: [] });
  const fam = readJson(P.familyFile(), {});
  for (const r of [intake, naughty, quips, sketches, fam]) if (r.error) problems.push(r.error);

  const family = fam.data && typeof fam.data === 'object' ? fam.data : {};

  const people = (Array.isArray(family.people) ? family.people : [])
    .filter((p, i) => {
      if (!p || typeof p.name !== 'string' || !p.name.trim()) {
        problems.push(`family.json people #${i + 1} has no name, skipped`);
        return false;
      }
      return true;
    })
    .map((p) => ({
      name: p.name.trim(),
      aliases: strList(p.aliases),
      greetings: strList(p.greetings),
      roasts: strList(p.roasts),
    }));

  const intakeQs = (Array.isArray(intake.data) ? intake.data : []).filter((q, i) => {
    const ok = q && q.id && typeof q.me === 'string' && q.me.includes('___') && typeof q.them === 'string' && q.them.includes('___');
    if (!ok) problems.push(`intake.json item #${i + 1} needs id, and "me" and "them" each with ___`);
    return ok;
  }).map((q) => ({ id: String(q.id), me: q.me, them: q.them, decoys: strList(q.decoys) }));

  // Extra personal questions from family.json
  (Array.isArray(family.intake) ? family.intake : []).forEach((q, i) => {
    if (q && typeof q.me === 'string' && q.me.includes('___') && typeof q.them === 'string' && q.them.includes('___')) {
      intakeQs.push({ id: `family-${i}`, me: q.me, them: q.them, decoys: strList(q.decoys), family: true });
    } else problems.push(`family.json intake #${i + 1} needs "me" and "them", each with ___`);
  });

  const naughtyQs = strList(naughty.data).map((text) => ({ text, family: false, requires: [] }));
  (Array.isArray(family.naughty) ? family.naughty : []).forEach((q, i) => {
    const text = typeof q === 'string' ? q : q && q.text;
    if (typeof text !== 'string' || !text.trim()) return problems.push(`family.json naughty #${i + 1} has no text`);
    naughtyQs.push({ text: text.trim(), family: true, requires: strList(q && q.requires) });
  });

  const quipPrompts = strList(quips.data && quips.data.prompts).map((text) => ({ text, family: false }));
  strList(family.quips).forEach((text) => quipPrompts.push({ text, family: true }));
  const safety = strList(quips.data && quips.data.safety);

  const sketchPrompts = strList(sketches.data && sketches.data.prompts).map((text) => ({ text, family: false }));
  strList(family.sketches).forEach((text) => sketchPrompts.push({ text, family: true }));
  const sketchDecoys = strList(sketches.data && sketches.data.decoys);

  const facts = [];
  (Array.isArray(family.facts) ? family.facts : []).forEach((f, i) => {
    const label = `family.json facts #${i + 1}`;
    if (!f || typeof f.them !== 'string' || !f.them.includes('___')) return problems.push(`${label}: "them" needs a ___ blank`);
    if (typeof f.truth !== 'string' || !f.truth.trim()) return problems.push(`${label}: needs a "truth"`);
    facts.push({
      about: typeof f.about === 'string' ? f.about.trim() : '',
      them: f.them.trim(),
      truth: f.truth.trim(),
      alts: strList(f.alts),
      decoys: strList(f.decoys),
    });
  });

  return {
    problems,
    familyName: typeof family.familyName === 'string' ? family.familyName.trim() : '',
    people,
    intake: intakeQs,
    naughty: naughtyQs,
    quips: quipPrompts,
    safety: safety.length ? safety : ['Fruitcake. Always fruitcake.'],
    sketches: sketchPrompts,
    sketchDecoys,
    facts,
    banter: strList(family.banter),
    board: {
      landmarks: (family.board && Array.isArray(family.board.landmarks) ? family.board.landmarks : [])
        .filter((l) => l && typeof l.label === 'string' && l.label.trim())
        .map((l) => ({ emoji: typeof l.emoji === 'string' && l.emoji.trim() ? l.emoji.trim().slice(0, 8) : '📍', label: l.label.trim().slice(0, 28) })),
    },
  };
}

// Finds the family.json person a player's typed name belongs to.
function findPerson(content, name) {
  const n = normalize(name);
  if (!n) return null;
  for (const p of content.people) {
    if ([p.name, ...p.aliases].some((a) => normalize(a) === n)) return p;
  }
  return null;
}

module.exports = { loadAll, findPerson, get FAMILY_FILE() { return P.familyFile(); } };
