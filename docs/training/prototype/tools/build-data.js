#!/usr/bin/env node
/**
 * Generates classic-script data files for the file:// interactive prototype:
 *   - js/data/ionicons.js
 *   - js/data/art.js
 *   - js/data/bodymap.js
 * Also prints a concise summary of the 42 manifest exercises and body-map slugs.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'assets');
const OUT_DIR = path.join(ROOT, 'js', 'data');
const REF_BH = 'D:/Code/Naveen/Personal/_reference/HichamELBSI_react-native-body-highlighter';

fs.mkdirSync(OUT_DIR, { recursive: true });

// 1. Ionicons glyphmap -> js/data/ionicons.js
const glyphmap = JSON.parse(
  fs.readFileSync(path.join(ASSETS, 'vendor', 'ionicons-glyphmap.json'), 'utf8')
);
fs.writeFileSync(
  path.join(OUT_DIR, 'ionicons.js'),
  `(function(P){\n  P.ICON = ${JSON.stringify(glyphmap)};\n})(window.P = window.P || {});\n`,
  'utf8'
);
console.log('Generated ionicons.js:', Object.keys(glyphmap).length, 'glyphs');

// 2. Workout Guide SVG frames -> js/data/art.js
const manifest = JSON.parse(
  fs.readFileSync(path.join(ASSETS, 'art', 'manifest.subset.json'), 'utf8')
);
const artMap = {};
const artAttr = [];
for (const entry of manifest) {
  const frames = [];
  for (const idx of [1, 2, 3]) {
    const svgPath = path.join(ASSETS, 'art', entry.slug, `frame-${idx}.svg`);
    const svg = fs.readFileSync(svgPath, 'utf8');
    const matches = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(m => m[1]);
    if (matches.length === 0) {
      throw new Error(`No <path d="..."> found in ${svgPath}`);
    }
    frames.push(matches.join(' '));
  }
  artMap[entry.slug] = frames;
  artAttr.push({
    slug: entry.slug,
    name: entry.name,
    creator: entry.attribution?.creator || 'Bryl Lim',
    license: entry.attribution?.license || 'CC BY-SA 4.0',
    sourceName: entry.attribution?.source?.name || null,
    sourceUrl: entry.attribution?.source?.url || null,
    changes: entry.attribution?.source?.changes || 'Recolored to Calorify ink and cross-faded between frames.',
  });
}

fs.writeFileSync(
  path.join(OUT_DIR, 'art.js'),
  `(function(P){\n  P.ART = ${JSON.stringify(artMap)};\n  P.ART_CREDITS = ${JSON.stringify(artAttr)};\n})(window.P = window.P || {});\n`,
  'utf8'
);
console.log('Generated art.js:', Object.keys(artMap).length, 'exercises × 3 frames');

// Print exercise manifest table for verification
console.log('\n--- Manifest Exercises ---');
manifest.forEach((e, i) => {
  console.log(
    `${i + 1}. ${e.slug} | ${e.name} | ${e.exerciseType} | ${e.equipment} | ${e.primaryMuscle} | [${(e.secondaryMuscles || []).join(', ')}] | stretch=${!!e.isStretch}`
  );
});

// 3. Body highlighter TS paths + wrapper outlines -> js/data/bodymap.js
function parseBodyPartsTs(tsPath, varName) {
  let code = fs.readFileSync(tsPath, 'utf8');
  code = code.replace(/import\s+[^;]+;\s*/g, '');
  code = code.replace(new RegExp(`export\\s+const\\s+${varName}\\s*:\\s*BodyPart\\[\\]\\s*=`), `var ${varName} =`);
  const sandbox = {};
  vm.runInNewContext(code, sandbox);
  const arr = sandbox[varName];
  if (!Array.isArray(arr)) throw new Error(`Failed to parse ${tsPath}`);
  return arr.map(part => ({
    slug: part.slug,
    left: part.path?.left || [],
    right: part.path?.right || [],
    common: part.path?.common || [],
  }));
}

const outlines = JSON.parse(fs.readFileSync(path.join(__dirname, 'body-outlines.json'), 'utf8'));
const bhDir = path.join(ASSETS, 'vendor', 'body-highlighter');

const bodyData = {
  male: {
    front: {
      viewBox: '0 0 724 1448',
      outline: outlines.male.front,
      parts: parseBodyPartsTs(path.join(bhDir, 'bodyFront.ts'), 'bodyFront'),
    },
    back: {
      viewBox: '724 0 724 1448',
      outline: outlines.male.back,
      parts: parseBodyPartsTs(path.join(bhDir, 'bodyBack.ts'), 'bodyBack'),
    },
  },
  female: {
    front: {
      viewBox: '-50 -40 734 1538',
      outline: outlines.female.front,
      parts: parseBodyPartsTs(path.join(bhDir, 'bodyFemaleFront.ts'), 'bodyFemaleFront'),
    },
    back: {
      viewBox: '756 0 774 1448',
      outline: outlines.female.back,
      parts: parseBodyPartsTs(path.join(bhDir, 'bodyFemaleBack.ts'), 'bodyFemaleBack'),
    },
  },
};

fs.writeFileSync(
  path.join(OUT_DIR, 'bodymap.js'),
  `(function(P){\n  P.BODY = ${JSON.stringify(bodyData)};\n})(window.P = window.P || {});\n`,
  'utf8'
);
console.log(
  '\nGenerated bodymap.js:',
  'male.front=', bodyData.male.front.parts.length,
  'male.back=', bodyData.male.back.parts.length,
  'female.front=', bodyData.female.front.parts.length,
  'female.back=', bodyData.female.back.parts.length,
  'outlines=', [
    !!bodyData.male.front.outline,
    !!bodyData.male.back.outline,
    !!bodyData.female.front.outline,
    !!bodyData.female.back.outline,
  ].join('/')
);
