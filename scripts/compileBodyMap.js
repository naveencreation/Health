#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'docs', 'training', 'prototype', 'js', 'data', 'bodymap.js');
const DEST = path.join(ROOT, 'src', 'features', 'training', 'data', 'bodyMapPaths.ts');

const ctx = { window: { P: {} } };
vm.runInNewContext(fs.readFileSync(SRC, 'utf8'), ctx);
const body = ctx.window.P.BODY;
if (!body || !body.male || !body.female) {
  throw new Error('Failed to load P.BODY from prototype bodymap.js');
}

const ts = `/* eslint-disable */
// Auto-generated from react-native-body-highlighter (MIT License)
// Source license preserved in docs/training/prototype/assets/vendor/body-highlighter/LICENSE
export interface BodyPartPolygon {
  slug: string;
  left: string[];
  right: string[];
  common: string[];
}

export interface BodyMapSideData {
  viewBox: string;
  outline: string;
  parts: BodyPartPolygon[];
}

export interface BodyMapGenderData {
  front: BodyMapSideData;
  back: BodyMapSideData;
}

export const BODY_MAP_PATHS: Record<'male' | 'female', BodyMapGenderData> = ${JSON.stringify(body)};
`;

fs.mkdirSync(path.dirname(DEST), { recursive: true });
fs.writeFileSync(DEST, ts, 'utf8');
console.log('Generated bodyMapPaths.ts successfully.');
