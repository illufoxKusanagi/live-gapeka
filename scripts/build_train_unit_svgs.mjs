#!/usr/bin/env node
/**
 * build_train_unit_svgs.mjs
 *
 * Generates 51 standalone, self-contained, orthographic top-down SVG assets
 * for Indonesian railway rolling stock in Live GAPEKA 2026.
 *
 * Canonical orientation: vertical nose-up (0 deg = North, nose at y=0, rear at y=H).
 * Output directory: public/images/train-units/<assetId>.svg (chmod 0644)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'images', 'train-units');

// ---------------------------------------------------------------------------
// Geometry & XML Helpers
// ---------------------------------------------------------------------------

const f = (n) => Number(n.toFixed(2));

/** Flip a rectangle's y coordinate vertically inside height H */
const ry = (y, h, H, mirror) => (mirror ? f(H - y - h) : f(y));

/** Flip a point's y coordinate vertically inside height H */
const py = (y, H, mirror) => (mirror ? f(H - y) : f(y));

function svgDoc(w, h, defs, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
${defs.join('\n')}
  </defs>
${body.join('\n')}
</svg>
`;
}

function horizGrad(id, stops) {
  const s = stops
    .map(([offset, color, opacity]) =>
      opacity !== undefined
        ? `      <stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`
        : `      <stop offset="${offset}" stop-color="${color}"/>`
    )
    .join('\n');
  return `    <linearGradient id="${id}" x1="0%" y1="0%" x2="100%" y2="0%">\n${s}\n    </linearGradient>`;
}

function vertGrad(id, stops) {
  const s = stops
    .map(([offset, color, opacity]) =>
      opacity !== undefined
        ? `      <stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`
        : `      <stop offset="${offset}" stop-color="${color}"/>`
    )
    .join('\n');
  return `    <linearGradient id="${id}" x1="0%" y1="0%" x2="0%" y2="100%">\n${s}\n    </linearGradient>`;
}

function radialGrad(id, stops) {
  const s = stops
    .map(([offset, color, opacity]) =>
      opacity !== undefined
        ? `      <stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`
        : `      <stop offset="${offset}" stop-color="${color}"/>`
    )
    .join('\n');
  return `    <radialGradient id="${id}" cx="50%" cy="50%" r="50%">\n${s}\n    </radialGradient>`;
}

// Common 7-stop cylindrical metallic gradients
const GRADS = {
  pearlWhite: [
    ['0%', '#8b9bb0'],
    ['12%', '#cbd5e1'],
    ['30%', '#f1f5f9'],
    ['50%', '#ffffff'],
    ['70%', '#f1f5f9'],
    ['88%', '#cbd5e1'],
    ['100%', '#8b9bb0'],
  ],
  brushedSteel: [
    ['0%', '#64748b'],
    ['12%', '#94a3b8'],
    ['28%', '#cbd5e1'],
    ['50%', '#f1f5f9'],
    ['72%', '#cbd5e1'],
    ['88%', '#94a3b8'],
    ['100%', '#64748b'],
  ],
  coolSilver: [
    ['0%', '#6b7280'],
    ['14%', '#9ca3af'],
    ['32%', '#d1d5db'],
    ['50%', '#e5e7eb'],
    ['68%', '#d1d5db'],
    ['86%', '#9ca3af'],
    ['100%', '#6b7280'],
  ],
  slateHood: [
    ['0%', '#475569'],
    ['16%', '#64748b'],
    ['35%', '#94a3b8'],
    ['50%', '#cbd5e1'],
    ['65%', '#94a3b8'],
    ['84%', '#64748b'],
    ['100%', '#475569'],
  ],
  komodoRed: [
    ['0%', '#991b1b'],
    ['20%', '#b91c1c'],
    ['50%', '#dc2626'],
    ['80%', '#b91c1c'],
    ['100%', '#991b1b'],
  ],
  darkGlass: [
    ['0%', '#020617'],
    ['35%', '#0f172a'],
    ['55%', '#1e293b'],
    ['100%', '#020617'],
  ],
  tankWhite: [
    ['0%', '#64748b'],
    ['12%', '#94a3b8'],
    ['28%', '#e2e8f0'],
    ['46%', '#ffffff'],
    ['66%', '#e2e8f0'],
    ['86%', '#94a3b8'],
    ['100%', '#475569'],
  ],
  ochreWood: [
    ['0%', '#78350f'],
    ['18%', '#92400e'],
    ['38%', '#b45309'],
    ['50%', '#d97706'],
    ['62%', '#b45309'],
    ['82%', '#92400e'],
    ['100%', '#78350f'],
  ],
  cementGrey: [
    ['0%', '#475569'],
    ['18%', '#64748b'],
    ['38%', '#94a3b8'],
    ['50%', '#cbd5e1'],
    ['62%', '#94a3b8'],
    ['82%', '#64748b'],
    ['100%', '#475569'],
  ],
};

// ---------------------------------------------------------------------------
// Reusable Mechanical Component Builders
// ---------------------------------------------------------------------------

/** Corrugated rubber gangway diaphragm / bellows */
function bellows(x, y, w, h) {
  const ribs = [];
  const count = Math.max(3, Math.floor(w / 3.2));
  for (let i = 1; i < count; i++) {
    const rxPos = f(x + (w * i) / count);
    ribs.push(`    <line x1="${rxPos}" y1="${f(y + 0.4)}" x2="${rxPos}" y2="${f(y + h - 0.4)}" stroke="#334155" stroke-width="0.55"/>`);
  }
  return [
    `  <g>`,
    `    <rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="0.8" fill="#1e293b" stroke="#0f172a" stroke-width="0.7"/>`,
    ...ribs,
    `  </g>`,
  ].join('\n');
}

/** Mechanical knuckle coupler + draft gear */
function coupler(cx, y, isBottom) {
  const y0 = isBottom ? y : y;
  const dir = isBottom ? 1 : -1;
  const baseY = isBottom ? y0 : y0 + 3.2;
  return [
    `  <g>`,
    `    <rect x="${f(cx - 2.4)}" y="${f(isBottom ? baseY - 0.4 : baseY - 2.2)}" width="4.8" height="2.6" rx="0.5" fill="#1e293b" stroke="#0f172a" stroke-width="0.6"/>`,
    `    <path d="M ${f(cx - 1.7)} ${f(baseY + dir * 2)} L ${f(cx + 1.7)} ${f(baseY + dir * 2)} L ${f(cx + 1.3)} ${f(baseY + dir * 3.4)} L ${f(cx - 1.3)} ${f(baseY + dir * 3.4)} Z" fill="#334155" stroke="#0f172a" stroke-width="0.6"/>`,
    `  </g>`,
  ].join('\n');
}

/** Detailed radial radiator/HVAC fan with recessed shroud, blades, hub, and wire grille */
function radialFan(cx, cy, r, blades = 8) {
  const lines = [];
  for (let i = 0; i < blades; i++) {
    const a = (i * Math.PI * 2) / blades;
    const x2 = f(cx + Math.cos(a) * (r - 0.6));
    const y2 = f(cy + Math.sin(a) * (r - 0.6));
    lines.push(`    <line x1="${f(cx)}" y1="${f(cy)}" x2="${x2}" y2="${y2}" stroke="#475569" stroke-width="0.75" stroke-linecap="round"/>`);
  }
  return [
    `  <g>`,
    `    <circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="#0f172a" stroke="#334155" stroke-width="0.6"/>`,
    `    <circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r - 0.7)}" fill="#1e293b"/>`,
    ...lines,
    `    <circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.62)}" fill="none" stroke="#64748b" stroke-width="0.35" stroke-opacity="0.75"/>`,
    `    <circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.34)}" fill="#64748b" stroke="#0f172a" stroke-width="0.45"/>`,
    `    <circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.16)}" fill="#cbd5e1"/>`,
    `  </g>`,
  ].join('\n');
}

/** Fine louver grille rectangle (horizontal or vertical slats) */
function louverGrille(x, y, w, h, horizontal = true, slatStep = 1.6, bg = '#1e293b', slatColor = '#64748b') {
  const slats = [];
  if (horizontal) {
    for (let sy = y + 1.1; sy < y + h - 0.6; sy += slatStep) {
      slats.push(`    <line x1="${f(x + 0.7)}" y1="${f(sy)}" x2="${f(x + w - 0.7)}" y2="${f(sy)}" stroke="${slatColor}" stroke-width="0.45"/>`);
    }
  } else {
    for (let sx = x + 1.1; sx < x + w - 0.6; sx += slatStep) {
      slats.push(`    <line x1="${f(sx)}" y1="${f(y + 0.7)}" x2="${f(sx)}" y2="${f(y + h - 0.7)}" stroke="${slatColor}" stroke-width="0.45"/>`);
    }
  }
  return [
    `  <g>`,
    `    <rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="0.7" fill="${bg}" stroke="#334155" stroke-width="0.5"/>`,
    ...slats,
    `  </g>`,
  ].join('\n');
}

/** Recessed SSNG/Lokal end HVAC bay with side louver grilles + central circular blower fan */
function hvacBayEnd(x, y, w, h, hasFan = true) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pad = 1.5;
  const parts = [
    `  <g>`,
    `    <rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="1.4" fill="#94a3b8" stroke="#334155" stroke-width="0.65"/>`,
    `    <rect x="${f(x + 0.9)}" y="${f(y + 0.9)}" width="${f(w - 1.8)}" height="${f(h - 1.8)}" rx="1" fill="#cbd5e1" stroke="#64748b" stroke-width="0.4"/>`,
  ];
  if (hasFan) {
    const sideW = (w - 12.6) / 2;
    parts.push(louverGrille(x + pad, y + pad, sideW, h - pad * 2, true, 1.5, '#334155', '#94a3b8'));
    parts.push(louverGrille(x + w - pad - sideW, y + pad, sideW, h - pad * 2, true, 1.5, '#334155', '#94a3b8'));
    parts.push(radialFan(cx, cy, 4.1, 8));
  } else {
    const gW = (w - pad * 3) / 2;
    parts.push(louverGrille(x + pad, y + pad, gW, h - pad * 2, true, 1.5, '#334155', '#94a3b8'));
    parts.push(louverGrille(x + pad * 2 + gW, y + pad, gW, h - pad * 2, true, 1.5, '#334155', '#94a3b8'));
  }
  parts.push(`  </g>`);
  return parts.join('\n');
}

/** Longitudinal hairline roof corrugation ribs */
function roofCorrugations(xStart, xEnd, y1, y2, count, color = '#64748b', opacity = 0.4) {
  const lines = [];
  for (let i = 0; i < count; i++) {
    const x = f(xStart + ((xEnd - xStart) * i) / (count - 1));
    lines.push(`    <line x1="${x}" y1="${f(y1)}" x2="${x}" y2="${f(y2)}" stroke="${color}" stroke-width="0.45" stroke-opacity="${opacity}"/>`);
    lines.push(`    <line x1="${f(x + 0.4)}" y1="${f(y1)}" x2="${f(x + 0.4)}" y2="${f(y2)}" stroke="#ffffff" stroke-width="0.35" stroke-opacity="${f(opacity * 0.65)}"/>`);
  }
  return `  <g>\n${lines.join('\n')}\n  </g>`;
}

/** Thin 1.6-1.8px outer cantrail eave strips along both sides of a coach */
function cantrailEaves(bodyX, bodyW, y, h, color, stripeW = 1.7, innerColor = null, innerW = 0.65) {
  const parts = [
    `  <g>`,
    `    <rect x="${f(bodyX + 0.45)}" y="${f(y)}" width="${f(stripeW)}" height="${f(h)}" rx="0.4" fill="${color}"/>`,
    `    <rect x="${f(bodyX + bodyW - 0.45 - stripeW)}" y="${f(y)}" width="${f(stripeW)}" height="${f(h)}" rx="0.4" fill="${color}"/>`,
  ];
  if (innerColor) {
    parts.push(`    <rect x="${f(bodyX + 0.45 + stripeW + 0.2)}" y="${f(y)}" width="${f(innerW)}" height="${f(h)}" fill="${innerColor}"/>`);
    parts.push(`    <rect x="${f(bodyX + bodyW - 0.45 - stripeW - 0.2 - innerW)}" y="${f(y)}" width="${f(innerW)}" height="${f(h)}" fill="${innerColor}"/>`);
  }
  parts.push(`  </g>`);
  return parts.join('\n');
}

/** Single-arm Z-pantograph inside recessed dark slate well */
function singleArmPantograph(x, y, w, h, flipArm = false) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const insPos = [
    [x + 4, y + 7],
    [x + w - 4, y + 7],
    [x + 4, y + h - 7],
    [x + w - 4, y + h - 7],
  ];
  const insulators = insPos
    .map(
      ([ix, iy]) =>
        `    <circle cx="${f(ix)}" cy="${f(iy)}" r="1.6" fill="#f8fafc" stroke="#475569" stroke-width="0.45"/>` +
        `<circle cx="${f(ix)}" cy="${f(iy)}" r="0.65" fill="#94a3b8"/>`
    )
    .join('\n');

  const headY = flipArm ? y + h - 13 : y + 13;
  const baseY = flipArm ? y + 11 : y + h - 11;
  const kneeY = cy;

  return [
    `  <g>`,
    `    <rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="1.8" fill="#334155" stroke="#0f172a" stroke-width="0.7"/>`,
    `    <rect x="${f(x + 1.2)}" y="${f(y + 1.2)}" width="${f(w - 2.4)}" height="${f(h - 2.4)}" rx="1.2" fill="#1e293b"/>`,
    `    <line x1="${f(x + 4)}" y1="${f(y + 7)}" x2="${f(x + w - 4)}" y2="${f(y + 7)}" stroke="#64748b" stroke-width="0.8"/>`,
    `    <line x1="${f(x + 4)}" y1="${f(y + h - 7)}" x2="${f(x + w - 4)}" y2="${f(y + h - 7)}" stroke="#64748b" stroke-width="0.8"/>`,
    `    <line x1="${f(cx)}" y1="${f(y + 4)}" x2="${f(cx)}" y2="${f(y + h - 4)}" stroke="#94a3b8" stroke-width="0.7" stroke-dasharray="2 1.5"/>`,
    insulators,
    // Z-arm linkage
    `    <path d="M ${f(cx - 3.5)} ${f(baseY)} L ${f(cx + 3)} ${f(kneeY)} L ${f(cx - 2.5)} ${f(headY)} M ${f(cx + 3.5)} ${f(baseY)} L ${f(cx + 3)} ${f(kneeY)}" fill="none" stroke="#cbd5e1" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>`,
    `    <circle cx="${f(cx + 3)}" cy="${f(kneeY)}" r="1.2" fill="#e2e8f0" stroke="#0f172a" stroke-width="0.45"/>`,
    // Twin horizontal carbon collector strips + curved horns
    `    <path d="M ${f(cx - 9)} ${f(headY - 2.2)} Q ${f(cx - 7.5)} ${f(headY - 1.2)} ${f(cx - 6)} ${f(headY - 1.2)} L ${f(cx + 6)} ${f(headY - 1.2)} Q ${f(cx + 7.5)} ${f(headY - 1.2)} ${f(cx + 9)} ${f(headY - 2.2)}" fill="none" stroke="#f8fafc" stroke-width="1.15" stroke-linecap="round"/>`,
    `    <path d="M ${f(cx - 9)} ${f(headY + 1.8)} Q ${f(cx - 7.5)} ${f(headY + 0.8)} ${f(cx - 6)} ${f(headY + 0.8)} L ${f(cx + 6)} ${f(headY + 0.8)} Q ${f(cx + 7.5)} ${f(headY + 0.8)} ${f(cx + 9)} ${f(headY + 1.8)}" fill="none" stroke="#94a3b8" stroke-width="1.05" stroke-linecap="round"/>`,
    `    <line x1="${f(cx - 5)}" y1="${f(headY - 1.2)}" x2="${f(cx - 5)}" y2="${f(headY + 0.8)}" stroke="#cbd5e1" stroke-width="0.8"/>`,
    `    <line x1="${f(cx + 5)}" y1="${f(headY - 1.2)}" x2="${f(cx + 5)}" y2="${f(headY + 0.8)}" stroke="#cbd5e1" stroke-width="0.8"/>`,
    `  </g>`,
  ].join('\n');
}

/** Classic KRL diamond/lozenge pantograph */
function diamondPantograph(x, y, w, h) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const insPos = [
    [x + 3.5, y + 5.5],
    [x + w - 3.5, y + 5.5],
    [x + 3.5, y + h - 5.5],
    [x + w - 3.5, y + h - 5.5],
  ];
  return [
    `  <g>`,
    `    <rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="1.4" fill="#475569" stroke="#1e293b" stroke-width="0.65"/>`,
    `    <rect x="${f(x + 1.4)}" y="${f(y + 1.4)}" width="${f(w - 2.8)}" height="${f(h - 2.8)}" rx="0.9" fill="#334155"/>`,
    // HV busbar
    `    <line x1="${f(cx)}" y1="${f(y + 2)}" x2="${f(cx)}" y2="${f(y + h - 2)}" stroke="#cbd5e1" stroke-width="0.7"/>`,
    // Ceramic insulators
    ...insPos.map(
      ([ix, iy]) =>
        `    <circle cx="${f(ix)}" cy="${f(iy)}" r="1.45" fill="#f8fafc" stroke="#334155" stroke-width="0.45"/>`
    ),
    // Base frame
    `    <rect x="${f(x + 3.5)}" y="${f(y + 5.5)}" width="${f(w - 7)}" height="${f(h - 11)}" fill="none" stroke="#94a3b8" stroke-width="0.7"/>`,
    // Diamond arms
    `    <polygon points="${f(cx)},${f(y + 5)} ${f(cx + 6.5)},${f(cy)} ${f(cx)},${f(y + h - 5)} ${f(cx - 6.5)},${f(cy)}" fill="none" stroke="#e2e8f0" stroke-width="1.1" stroke-linejoin="round"/>`,
    // Collector pan
    `    <path d="M ${f(cx - 8.5)} ${f(cy - 1.5)} L ${f(cx + 8.5)} ${f(cy - 1.5)} M ${f(cx - 8.5)} ${f(cy + 1.5)} L ${f(cx + 8.5)} ${f(cy + 1.5)}" stroke="#f8fafc" stroke-width="1.05" stroke-linecap="round"/>`,
    `    <path d="M ${f(cx - 9.8)} ${f(cy - 2.4)} L ${f(cx - 8.3)} ${f(cy - 1.5)} L ${f(cx - 8.3)} ${f(cy + 1.5)} L ${f(cx - 9.8)} ${f(cy + 2.4)}" fill="none" stroke="#cbd5e1" stroke-width="0.85"/>`,
    `    <path d="M ${f(cx + 9.8)} ${f(cy - 2.4)} L ${f(cx + 8.3)} ${f(cy - 1.5)} L ${f(cx + 8.3)} ${f(cy + 1.5)} L ${f(cx + 9.8)} ${f(cy + 2.4)}" fill="none" stroke="#cbd5e1" stroke-width="0.85"/>`,
    `  </g>`,
  ].join('\n');
}

/** Standard AU75 / commuter central rectangular AC unit with dual blower ends */
function commuterAcPod(cx, y, w, h, bodyColor = '#cbd5e1', fanStyle = 'mesh') {
  const x = cx - w / 2;
  const parts = [
    `  <g>`,
    `    <rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="1.6" fill="#94a3b8" stroke="#334155" stroke-width="0.7"/>`,
    `    <rect x="${f(x + 1)}" y="${f(y + 1)}" width="${f(w - 2)}" height="${f(h - 2)}" rx="1.1" fill="${bodyColor}" stroke="#64748b" stroke-width="0.4"/>`,
    `    <line x1="${f(x + 1)}" y1="${f(y + h * 0.34)}" x2="${f(x + w - 1)}" y2="${f(y + h * 0.34)}" stroke="#475569" stroke-width="0.5"/>`,
    `    <line x1="${f(x + 1)}" y1="${f(y + h * 0.66)}" x2="${f(x + w - 1)}" y2="${f(y + h * 0.66)}" stroke="#475569" stroke-width="0.5"/>`,
  ];
  if (fanStyle === 'mesh') {
    parts.push(louverGrille(x + 2.2, y + 2.4, w - 4.4, h * 0.34 - 3.6, true, 1.4, '#334155', '#94a3b8'));
    parts.push(louverGrille(x + 2.2, y + h * 0.66 + 1.2, w - 4.4, h * 0.34 - 3.6, true, 1.4, '#334155', '#94a3b8'));
    parts.push(radialFan(cx, y + h * 0.5, 4.3, 6));
  } else {
    parts.push(radialFan(cx, y + h * 0.22, 4.2, 7));
    parts.push(radialFan(cx, y + h * 0.78, 4.2, 7));
    parts.push(louverGrille(x + 2.5, y + h * 0.4, w - 5, h * 0.2, true, 1.4, '#475569', '#cbd5e1'));
  }
  parts.push(`  </g>`);
  return parts.join('\n');
}

/** Small square roof ventilator */
function smallVent(x, y, size = 3.2) {
  return `  <rect x="${f(x)}" y="${f(y)}" width="${f(size)}" height="${f(size)}" rx="0.5" fill="#64748b" stroke="#334155" stroke-width="0.5"/>`;
}

// ---------------------------------------------------------------------------
// 1. WHOOSH (KCIC400AF) — 4 Files
// ---------------------------------------------------------------------------

function buildWhooshEnd(isTail) {
  const W = 40;
  const H = 168;
  const defs = [
    horizGrad('pearl', GRADS.pearlWhite),
    horizGrad('crimson', GRADS.komodoRed),
    horizGrad('glass', GRADS.darkGlass),
    `<clipPath id="hullClip">
      <path d="M 20 ${py(2, H, isTail)}
        C 25.5 ${py(2, H, isTail)}, 31.5 ${py(16, H, isTail)}, 34.2 ${py(38, H, isTail)}
        C 35.6 ${py(50, H, isTail)}, 36 ${py(62, H, isTail)}, 36 ${py(74, H, isTail)}
        L 36 ${py(163, H, isTail)} L 4 ${py(163, H, isTail)} L 4 ${py(74, H, isTail)}
        C 4 ${py(62, H, isTail)}, 4.4 ${py(50, H, isTail)}, 5.8 ${py(38, H, isTail)}
        C 8.5 ${py(16, H, isTail)}, 14.5 ${py(2, H, isTail)}, 20 ${py(2, H, isTail)} Z"/>
    </clipPath>`,
  ];

  const body = [];
  // Rear rubber diaphragm
  body.push(bellows(9, ry(163, 4, H, isTail), 22, 4));

  // Hull base
  const hullPath = `M 20 ${py(2, H, isTail)}
    C 25.5 ${py(2, H, isTail)}, 31.5 ${py(16, H, isTail)}, 34.2 ${py(38, H, isTail)}
    C 35.6 ${py(50, H, isTail)}, 36 ${py(62, H, isTail)}, 36 ${py(74, H, isTail)}
    L 36 ${py(163, H, isTail)} L 4 ${py(163, H, isTail)} L 4 ${py(74, H, isTail)}
    C 4 ${py(62, H, isTail)}, 4.4 ${py(50, H, isTail)}, 5.8 ${py(38, H, isTail)}
    C 8.5 ${py(16, H, isTail)}, 14.5 ${py(2, H, isTail)}, 20 ${py(2, H, isTail)} Z`;

  body.push(`  <path d="${hullPath}" fill="url(#pearl)"/>`);

  // Clipped crimson Komodo livery + nose cone details
  body.push(`  <g clip-path="url(#hullClip)">`);
  // Swept Komodo crimson nose cowling splitting around white central spine x=12.5..27.5
  const crimsonCowling = `M 4 ${py(15, H, isTail)}
    L 36 ${py(15, H, isTail)}
    L 36 ${py(72, H, isTail)}
    L 32.5 ${py(72, H, isTail)}
    L 32.5 ${py(163, H, isTail)}
    L 27.5 ${py(163, H, isTail)}
    L 27.5 ${py(64, H, isTail)}
    C 27.5 ${py(50, H, isTail)}, 24.5 ${py(42, H, isTail)}, 20 ${py(42, H, isTail)}
    C 15.5 ${py(42, H, isTail)}, 12.5 ${py(50, H, isTail)}, 12.5 ${py(64, H, isTail)}
    L 12.5 ${py(163, H, isTail)}
    L 7.5 ${py(163, H, isTail)}
    L 7.5 ${py(72, H, isTail)}
    L 4 ${py(72, H, isTail)} Z`;
  body.push(`    <path d="${crimsonCowling}" fill="url(#crimson)"/>`);

  // Silver-white outer shoulder taper along y=34..163
  body.push(`    <path d="M 4 ${py(40, H, isTail)} C 6.2 ${py(52, H, isTail)}, 7.5 ${py(60, H, isTail)}, 7.5 ${py(72, H, isTail)} L 7.5 ${py(163, H, isTail)} L 4 ${py(163, H, isTail)} Z" fill="url(#pearl)" fill-opacity="0.92"/>`);
  body.push(`    <path d="M 36 ${py(40, H, isTail)} C 33.8 ${py(52, H, isTail)}, 32.5 ${py(60, H, isTail)}, 32.5 ${py(72, H, isTail)} L 32.5 ${py(163, H, isTail)} L 36 ${py(163, H, isTail)} Z" fill="url(#pearl)" fill-opacity="0.92"/>`);

  // Thin dark lower skirt accent along outer edge
  body.push(`    <rect x="4" y="${ry(56, 107, H, isTail)}" width="1.1" height="107" fill="#334155" fill-opacity="0.7"/>`);
  body.push(`    <rect x="34.9" y="${ry(56, 107, H, isTail)}" width="1.1" height="107" fill="#334155" fill-opacity="0.7"/>`);

  // Nose cone radome seam arc near y=14
  body.push(`    <path d="M 10.5 ${py(14.5, H, isTail)} Q 20 ${py(11.2, H, isTail)} 29.5 ${py(14.5, H, isTail)}" fill="none" stroke="#64748b" stroke-width="0.65"/>`);
  body.push(`    <path d="M 11 ${py(15.2, H, isTail)} Q 20 ${py(12, H, isTail)} 29 ${py(15.2, H, isTail)}" fill="none" stroke="#e2e8f0" stroke-width="0.5"/>`);

  // Subtle LED headlights (head) or crimson tail-light slits (tail)
  const lightColor = isTail ? '#ef4444' : '#fef08a';
  const lightStroke = isTail ? '#7f1d1d' : '#94a3b8';
  body.push(`    <path d="M 10.5 ${py(11.5, H, isTail)} Q 13 ${py(9.2, H, isTail)} 15.2 ${py(9.5, H, isTail)}" fill="none" stroke="${lightColor}" stroke-width="1.2" stroke-linecap="round"/>`);
  body.push(`    <path d="M 29.5 ${py(11.5, H, isTail)} Q 27 ${py(9.2, H, isTail)} 24.8 ${py(9.5, H, isTail)}" fill="none" stroke="${lightColor}" stroke-width="1.2" stroke-linecap="round"/>`);
  body.push(`    <path d="M 10.5 ${py(11.5, H, isTail)} Q 13 ${py(9.2, H, isTail)} 15.2 ${py(9.5, H, isTail)}" fill="none" stroke="${lightStroke}" stroke-width="0.25"/>`);
  body.push(`    <path d="M 29.5 ${py(11.5, H, isTail)} Q 27 ${py(9.2, H, isTail)} 24.8 ${py(9.5, H, isTail)}" fill="none" stroke="${lightStroke}" stroke-width="0.25"/>`);

  // Fine transverse roof panel seams
  for (const sy of [78, 103, 127]) {
    body.push(`    <line x1="4" y1="${py(sy, H, isTail)}" x2="36" y2="${py(sy, H, isTail)}" stroke="#94a3b8" stroke-width="0.45" stroke-opacity="0.75"/>`);
  }
  body.push(`  </g>`);

  // Glossy dark teardrop wrap-around cockpit windshield (y=20..39)
  const windshield = `M 20 ${py(20, H, isTail)}
    C 25.2 ${py(20, H, isTail)}, 28.5 ${py(25.5, H, isTail)}, 28.2 ${py(33.5, H, isTail)}
    C 28 ${py(37.5, H, isTail)}, 24.5 ${py(39, H, isTail)}, 20 ${py(39, H, isTail)}
    C 15.5 ${py(39, H, isTail)}, 12 ${py(37.5, H, isTail)}, 11.8 ${py(33.5, H, isTail)}
    C 11.5 ${py(25.5, H, isTail)}, 14.8 ${py(20, H, isTail)}, 20 ${py(20, H, isTail)} Z`;
  body.push(`  <path d="${windshield}" fill="url(#glass)" stroke="#0f172a" stroke-width="0.75"/>`);
  // Glass specular highlight
  body.push(`  <path d="M 14.5 ${py(26, H, isTail)} Q 20 ${py(22.5, H, isTail)} 25.5 ${py(26, H, isTail)} Q 20 ${py(24.8, H, isTail)} 14.5 ${py(26, H, isTail)} Z" fill="#94a3b8" fill-opacity="0.4"/>`);

  // Twin dark triangular side cheek windows (y=27..46)
  body.push(`  <path d="M 9.2 ${py(27.5, H, isTail)} L 11.4 ${py(35, H, isTail)} L 9.8 ${py(45.5, H, isTail)} L 7.6 ${py(38, H, isTail)} Z" fill="#0f172a" stroke="#334155" stroke-width="0.35"/>`);
  body.push(`  <path d="M 30.8 ${py(27.5, H, isTail)} L 28.6 ${py(35, H, isTail)} L 30.2 ${py(45.5, H, isTail)} L 32.4 ${py(38, H, isTail)} Z" fill="#0f172a" stroke="#334155" stroke-width="0.35"/>`);

  // Recessed silver-grey dual-louver HVAC bay near rear (x=11..29, y=129..155)
  const hvacY = ry(129, 26, H, isTail);
  body.push(`  <rect x="11" y="${hvacY}" width="18" height="26" rx="1.4" fill="#cbd5e1" stroke="#475569" stroke-width="0.65"/>`);
  body.push(louverGrille(12.2, hvacY + 1.5, 15.6, 10.5, true, 1.6, '#334155', '#94a3b8'));
  body.push(louverGrille(12.2, hvacY + 14, 15.6, 10.5, true, 1.6, '#334155', '#94a3b8'));

  // Crisp outer hull stroke
  body.push(`  <path d="${hullPath}" fill="none" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>`);

  return svgDoc(W, H, defs, body);
}

function buildWhooshMid(hasPanto) {
  const W = 40;
  const H = 152;
  const defs = [
    horizGrad('pearl', GRADS.pearlWhite),
    horizGrad('crimson', GRADS.komodoRed),
  ];
  const body = [];

  body.push(bellows(9, 1, 22, 3));
  body.push(bellows(9, 148, 22, 3));

  // Cylindrical pearl-white body
  body.push(`  <rect x="4" y="4" width="32" height="144" rx="1.5" fill="url(#pearl)" stroke="#0f172a" stroke-width="0.95"/>`);
  // Twin crimson longitudinal bands (x=7.5..12.5, x=27.5..32.5)
  body.push(`  <rect x="7.5" y="4.5" width="5" height="143" fill="url(#crimson)"/>`);
  body.push(`  <rect x="27.5" y="4.5" width="5" height="143" fill="url(#crimson)"/>`);
  // Subtle dark outer skirt edge
  body.push(`  <rect x="4.4" y="4.5" width="0.9" height="143" fill="#334155" fill-opacity="0.7"/>`);
  body.push(`  <rect x="34.7" y="4.5" width="0.9" height="143" fill="#334155" fill-opacity="0.7"/>`);

  // Fine transverse roof panel seams
  for (const sy of [42, 64, 88, 110]) {
    body.push(`  <line x1="4.5" y1="${sy}" x2="35.5" y2="${sy}" stroke="#94a3b8" stroke-width="0.45" stroke-opacity="0.8"/>`);
  }

  // Front recessed dual-louver HVAC bay (x=11..29, y=10..34)
  body.push(`  <rect x="11" y="10" width="18" height="24" rx="1.4" fill="#cbd5e1" stroke="#475569" stroke-width="0.65"/>`);
  body.push(louverGrille(12.2, 11.4, 15.6, 9.6, true, 1.5, '#334155', '#94a3b8'));
  body.push(louverGrille(12.2, 23, 15.6, 9.6, true, 1.5, '#334155', '#94a3b8'));

  if (hasPanto) {
    // Recessed dark slate pantograph well (x=9..31, y=92..142)
    body.push(singleArmPantograph(9, 92, 22, 50, false));
    // Small roof hatch / antenna mid-car
    body.push(`  <rect x="17.5" y="72" width="5" height="6" rx="0.8" fill="#94a3b8" stroke="#475569" stroke-width="0.5"/>`);
  } else {
    // Rear recessed dual-louver HVAC bay (x=11..29, y=118..142)
    body.push(`  <rect x="11" y="118" width="18" height="24" rx="1.4" fill="#cbd5e1" stroke="#475569" stroke-width="0.65"/>`);
    body.push(louverGrille(12.2, 119.4, 15.6, 9.6, true, 1.5, '#334155', '#94a3b8'));
    body.push(louverGrille(12.2, 131, 15.6, 9.6, true, 1.5, '#334155', '#94a3b8'));
    // Small roof hatches/antennas
    body.push(`  <circle cx="20" cy="54" r="1.4" fill="#64748b" stroke="#334155" stroke-width="0.45"/>`);
    body.push(`  <rect x="18" y="95" width="4" height="5" rx="0.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.45"/>`);
  }

  // Re-stroke hull crisp
  body.push(`  <rect x="4" y="4" width="32" height="144" rx="1.5" fill="none" stroke="#0f172a" stroke-width="0.95"/>`);

  return svgDoc(W, H, defs, body);
}

// ---------------------------------------------------------------------------
// 2. KAI LOCOMOTIVES — 2 Files
// ---------------------------------------------------------------------------

function buildCC206() {
  const W = 40;
  const H = 124;
  const defs = [
    horizGrad('cabWhite', GRADS.pearlWhite),
    horizGrad('hoodSlate', GRADS.slateHood),
    horizGrad('glass', GRADS.darkGlass),
  ];
  const body = [];

  // Front & rear couplers
  body.push(coupler(20, 1, false));
  body.push(coupler(20, 120, true));

  // Full underframe deck (x=5..35, y=4..120, rx=3)
  body.push(`  <rect x="5" y="4" width="30" height="116" rx="3" fill="#334155" stroke="#0f172a" stroke-width="0.95"/>`);
  // Subtle red buffer end beams
  body.push(`  <rect x="7" y="4.2" width="26" height="1.8" rx="0.6" fill="#dc2626"/>`);
  body.push(`  <rect x="7" y="118" width="26" height="1.8" rx="0.6" fill="#dc2626"/>`);

  // KAI orange outer side sills & dark-grey textured walkways (y=28..96)
  body.push(`  <rect x="5.4" y="28" width="4.1" height="68" fill="#1e293b"/>`);
  body.push(`  <rect x="30.5" y="28" width="4.1" height="68" fill="#1e293b"/>`);
  body.push(`  <rect x="5.3" y="28" width="1.6" height="68" fill="#ea580c"/>`);
  body.push(`  <rect x="33.1" y="28" width="1.6" height="68" fill="#ea580c"/>`);
  // Crisp handrail lines
  body.push(`  <line x1="6.4" y1="29" x2="6.4" y2="95" stroke="#e2e8f0" stroke-width="0.5"/>`);
  body.push(`  <line x1="33.6" y1="29" x2="33.6" y2="95" stroke="#e2e8f0" stroke-width="0.5"/>`);

  // Front & rear full-width chamfered white cabs (y=5..28 & y=96..119)
  const buildCab = (isRear) => {
    const y0 = isRear ? 96 : 5;
    const tipY = isRear ? 119 : 5;
    const shoulderY = isRear ? 112 : 12;
    const backY = isRear ? 96 : 28;
    const cabPath = `M 8.5 ${tipY} L 31.5 ${tipY} L 35 ${shoulderY} L 35 ${backY} L 5 ${backY} L 5 ${shoulderY} Z`;
    const g = [`  <g>`];
    g.push(`    <path d="${cabPath}" fill="url(#cabWhite)" stroke="#0f172a" stroke-width="0.85" stroke-linejoin="round"/>`);
    // Subtle orange/navy nose chevron flash
    const chevY = isRear ? 116 : 8;
    g.push(`    <path d="M 8.5 ${tipY} L 31.5 ${tipY} L 33 ${chevY} L 7 ${chevY} Z" fill="#ea580c"/>`);
    g.push(`    <path d="M 7 ${chevY} L 33 ${chevY} L 33.8 ${isRear ? 114.2 : 9.8} L 6.2 ${isRear ? 114.2 : 9.8} Z" fill="#1e3a8a"/>`);
    // Subtle dark cab side eave trim
    g.push(`    <rect x="5.2" y="${isRear ? 96.5 : 13}" width="1.1" height="14.5" fill="#64748b"/>`);
    g.push(`    <rect x="33.7" y="${isRear ? 96.5 : 13}" width="1.1" height="14.5" fill="#64748b"/>`);
    // 3-pane angled dark panoramic windshields with silver mullions
    const wsTop = isRear ? 112.5 : 11.5;
    const wsBot = isRear ? 108 : 16;
    g.push(`    <polygon points="8.5,${wsTop} 31.5,${wsTop} 30,${wsBot} 10,${wsBot}" fill="url(#glass)" stroke="#0f172a" stroke-width="0.6"/>`);
    g.push(`    <line x1="16" y1="${wsTop}" x2="16.5" y2="${wsBot}" stroke="#cbd5e1" stroke-width="0.7"/>`);
    g.push(`    <line x1="24" y1="${wsTop}" x2="23.5" y2="${wsBot}" stroke="#cbd5e1" stroke-width="0.7"/>`);
    // Glass glare
    g.push(`    <line x1="11.5" y1="${(wsTop + wsBot) / 2}" x2="15" y2="${(wsTop + wsBot) / 2}" stroke="#94a3b8" stroke-width="0.6" stroke-opacity="0.6"/>`);
    // Cab roof AC / hatch + air horn
    const hatchY = isRear ? 99 : 19;
    g.push(`    <rect x="14.5" y="${hatchY}" width="11" height="5.5" rx="0.9" fill="#94a3b8" stroke="#475569" stroke-width="0.5"/>`);
    g.push(`    <circle cx="10.5" cy="${hatchY + 2.7}" r="0.9" fill="#475569"/>`);
    g.push(`    <circle cx="29.5" cy="${hatchY + 2.7}" r="0.9" fill="#475569"/>`);
    g.push(`  </g>`);
    return g.join('\n');
  };

  body.push(buildCab(false));
  body.push(buildCab(true));

  // Stepped-in narrow central diesel engine hood (x=9.5..30.5, y=28..96)
  body.push(`  <rect x="9.5" y="28" width="21" height="68" rx="0.8" fill="url(#hoodSlate)" stroke="#0f172a" stroke-width="0.8"/>`);

  // Engine-access door seams & panel hatches
  for (const sy of [35, 42, 56, 64]) {
    body.push(`  <line x1="9.8" y1="${sy}" x2="30.2" y2="${sy}" stroke="#334155" stroke-width="0.5"/>`);
  }
  body.push(`  <rect x="11.5" y="30" width="17" height="10" rx="0.6" fill="#94a3b8" fill-opacity="0.45" stroke="#475569" stroke-width="0.45"/>`);
  // Louvers on forward dynamic brake / engine bay
  body.push(louverGrille(11.5, 57, 4.5, 6, false, 1.2, '#334155', '#94a3b8'));
  body.push(louverGrille(24, 57, 4.5, 6, false, 1.2, '#334155', '#94a3b8'));

  // Dark exhaust stack (x=17.5..22.5, y=44..53)
  body.push(`  <rect x="17.5" y="44" width="5" height="9" rx="1" fill="#334155" stroke="#0f172a" stroke-width="0.6"/>`);
  body.push(`  <ellipse cx="20" cy="48.5" rx="1.6" ry="2.8" fill="#0f172a" stroke="#64748b" stroke-width="0.4"/>`);

  // Raised dark radiator cooling section (x=10.5..29.5, y=64..93) housing 2 large radial fans
  body.push(`  <rect x="10.5" y="64" width="19" height="29" rx="1.2" fill="#334155" stroke="#0f172a" stroke-width="0.7"/>`);
  body.push(`  <rect x="11.5" y="65" width="17" height="27" rx="0.8" fill="#475569"/>`);
  body.push(radialFan(20, 72, 5.5, 8));
  body.push(radialFan(20, 85, 5.5, 8));

  return svgDoc(W, H, defs, body);
}

function buildCC201() {
  const W = 40;
  const H = 122;
  const defs = [
    horizGrad('cabWhite', GRADS.pearlWhite),
    horizGrad('hoodSlate', GRADS.slateHood),
    horizGrad('glass', GRADS.darkGlass),
  ];
  const body = [];

  body.push(coupler(20, 1, false));
  body.push(coupler(20, 118, true));

  // Underframe deck (x=5.5..34.5, y=4..118)
  body.push(`  <rect x="5.5" y="4" width="29" height="114" rx="2.5" fill="#334155" stroke="#0f172a" stroke-width="0.95"/>`);
  // Red buffer beams
  body.push(`  <rect x="7" y="4.2" width="26" height="1.6" rx="0.5" fill="#dc2626"/>`);
  body.push(`  <rect x="7" y="116.2" width="26" height="1.6" rx="0.5" fill="#dc2626"/>`);

  // KAI orange side walkway sills & handrail lines
  body.push(`  <rect x="5.8" y="6" width="4.2" height="110" fill="#1e293b"/>`);
  body.push(`  <rect x="30" y="6" width="4.2" height="110" fill="#1e293b"/>`);
  body.push(`  <rect x="5.8" y="6" width="1.5" height="110" fill="#ea580c"/>`);
  body.push(`  <rect x="32.7" y="6" width="1.5" height="110" fill="#ea580c"/>`);
  body.push(`  <line x1="6.6" y1="7" x2="6.6" y2="115" stroke="#e2e8f0" stroke-width="0.45"/>`);
  body.push(`  <line x1="33.4" y1="7" x2="33.4" y2="115" stroke="#e2e8f0" stroke-width="0.45"/>`);

  // Narrowed short front hood (x=10..30, y=6..22) with white/orange/navy nose chevron
  body.push(`  <rect x="10" y="6" width="20" height="16" rx="1.5" fill="url(#cabWhite)" stroke="#0f172a" stroke-width="0.8"/>`);
  body.push(`  <path d="M 10.5 6.5 L 29.5 6.5 L 29.5 9.5 L 10.5 9.5 Z" fill="#ea580c"/>`);
  body.push(`  <rect x="10.5" y="9.5" width="19" height="1.8" fill="#1e3a8a"/>`);
  body.push(`  <rect x="15" y="13" width="10" height="6" rx="0.6" fill="#94a3b8" stroke="#475569" stroke-width="0.45"/>`);

  // Full-width asymmetric white/silver cab (x=5.5..34.5, y=22..42)
  body.push(`  <rect x="5.5" y="22" width="29" height="20" rx="1.4" fill="url(#cabWhite)" stroke="#0f172a" stroke-width="0.85"/>`);
  body.push(`  <rect x="5.8" y="22.5" width="1.1" height="19" fill="#64748b"/>`);
  body.push(`  <rect x="33.1" y="22.5" width="1.1" height="19" fill="#64748b"/>`);
  // Front 2-pane dark windshield
  body.push(`  <rect x="8.5" y="23.2" width="10.5" height="3.2" rx="0.6" fill="url(#glass)" stroke="#0f172a" stroke-width="0.5"/>`);
  body.push(`  <rect x="21" y="23.2" width="10.5" height="3.2" rx="0.6" fill="url(#glass)" stroke="#0f172a" stroke-width="0.5"/>`);
  // Cab roof hatch & horns
  body.push(`  <rect x="14" y="29" width="12" height="9" rx="0.9" fill="#cbd5e1" stroke="#475569" stroke-width="0.55"/>`);
  body.push(`  <circle cx="9.5" cy="33" r="0.85" fill="#475569"/>`);
  body.push(`  <circle cx="30.5" cy="33" r="0.85" fill="#475569"/>`);

  // Long narrow diesel hood (x=10.5..29.5, y=42..115)
  body.push(`  <rect x="10.5" y="42" width="19" height="73" rx="0.9" fill="url(#hoodSlate)" stroke="#0f172a" stroke-width="0.8"/>`);
  for (const sy of [49, 60, 71, 82, 91]) {
    body.push(`  <line x1="10.8" y1="${sy}" x2="29.2" y2="${sy}" stroke="#334155" stroke-width="0.5"/>`);
  }
  // Side engine louvers
  body.push(louverGrille(11.8, 62, 3.2, 7.5, true, 1.3, '#334155', '#94a3b8'));
  body.push(louverGrille(25, 62, 3.2, 7.5, true, 1.3, '#334155', '#94a3b8'));
  body.push(louverGrille(11.8, 73, 3.2, 7.5, true, 1.3, '#334155', '#94a3b8'));
  body.push(louverGrille(25, 73, 3.2, 7.5, true, 1.3, '#334155', '#94a3b8'));

  // Exhaust stack (y=51..57)
  body.push(`  <rect x="17.5" y="51" width="5" height="6.5" rx="0.9" fill="#334155" stroke="#0f172a" stroke-width="0.55"/>`);
  body.push(`  <ellipse cx="20" cy="54.2" rx="1.5" ry="2.2" fill="#0f172a"/>`);

  // Rear dark crisscross radiator grille + circular fan (x=12..28, y=92..112)
  body.push(`  <rect x="12" y="92" width="16" height="20" rx="1" fill="#1e293b" stroke="#0f172a" stroke-width="0.65"/>`);
  body.push(louverGrille(13, 93, 14, 18, true, 1.8, '#1e293b', '#475569'));
  body.push(radialFan(20, 102, 5.2, 8));

  return svgDoc(W, H, defs, body);
}

// ---------------------------------------------------------------------------
// 3. KAI PASSENGER COACHES — 7 Files
// ---------------------------------------------------------------------------

function buildSsngCoach(variant) {
  const W = 40;
  const H = 144;
  const defs = [horizGrad('steel', GRADS.brushedSteel)];
  const body = [];

  body.push(bellows(12, 1, 16, 3));
  body.push(bellows(12, 140, 16, 3));

  // Main brushed stainless shell
  body.push(`  <rect x="4" y="4" width="32" height="136" rx="2.2" fill="url(#steel)" stroke="#0f172a" stroke-width="0.95"/>`);

  if (variant === 'k1') {
    body.push(roofCorrugations(10.5, 29.5, 30, 114, 9));
    body.push(cantrailEaves(4, 32, 5, 134, '#1e40af', 1.8));
    body.push(hvacBayEnd(8.5, 8, 23, 20, true));
    body.push(hvacBayEnd(8.5, 116, 23, 20, true));
  } else if (variant === 'lux') {
    // Smooth flush crown panels, subtle seam joints + sleek skylight panels
    for (const sy of [32, 58, 86, 112]) {
      body.push(`  <line x1="6.5" y1="${sy}" x2="33.5" y2="${sy}" stroke="#64748b" stroke-width="0.45"/>`);
    }
    body.push(`  <rect x="13" y="42" width="14" height="12" rx="1" fill="#334155" stroke="#475569" stroke-width="0.55"/>`);
    body.push(`  <rect x="14" y="43" width="12" height="10" rx="0.6" fill="#475569" stroke="#94a3b8" stroke-width="0.35"/>`);
    body.push(`  <rect x="13" y="90" width="14" height="12" rx="1" fill="#334155" stroke="#475569" stroke-width="0.55"/>`);
    body.push(`  <rect x="14" y="91" width="12" height="10" rx="0.6" fill="#475569" stroke="#94a3b8" stroke-width="0.35"/>`);
    body.push(cantrailEaves(4, 32, 5, 134, '#d97706', 1.8));
    body.push(hvacBayEnd(8.5, 8, 23, 20, true));
    body.push(hvacBayEnd(8.5, 116, 23, 20, true));
  } else if (variant === 'k3') {
    body.push(roofCorrugations(10.5, 29.5, 30, 114, 9));
    body.push(cantrailEaves(4, 32, 5, 134, '#ea580c', 1.8, '#1e3a8a', 0.7));
    // Tiny orange corner door-step ticks
    for (const ty of [7, 133]) {
      body.push(`  <rect x="4.4" y="${ty}" width="2.8" height="3.8" rx="0.4" fill="#ea580c"/>`);
      body.push(`  <rect x="32.8" y="${ty}" width="2.8" height="3.8" rx="0.4" fill="#ea580c"/>`);
    }
    body.push(hvacBayEnd(8.5, 8, 23, 20, true));
    body.push(hvacBayEnd(8.5, 116, 23, 20, true));
  } else if (variant === 'm1') {
    body.push(roofCorrugations(10.5, 29.5, 30, 42, 7));
    body.push(roofCorrugations(10.5, 29.5, 98, 114, 7));
    body.push(cantrailEaves(4, 32, 5, 134, '#1e40af', 1.6, '#d97706', 0.65));
    body.push(hvacBayEnd(8.5, 8, 23, 20, true));
    body.push(hvacBayEnd(8.5, 116, 23, 20, true));
    // Central galley roof suite (y=44..96)
    body.push(`  <rect x="10" y="44" width="20" height="52" rx="1.2" fill="#94a3b8" fill-opacity="0.35" stroke="#475569" stroke-width="0.5"/>`);
    // Rectangular exhaust hood with twin dark louver grilles
    body.push(`  <rect x="12" y="54" width="16" height="22" rx="1.2" fill="#cbd5e1" stroke="#334155" stroke-width="0.65"/>`);
    body.push(louverGrille(13.2, 55.5, 13.6, 8.5, true, 1.5, '#1e293b', '#94a3b8'));
    body.push(louverGrille(13.2, 66, 13.6, 8.5, true, 1.5, '#1e293b', '#94a3b8'));
    // Twin skylight hatches + circular water-tank filler cap
    body.push(`  <rect x="13" y="46.5" width="6" height="5" rx="0.6" fill="#475569" stroke="#1e293b" stroke-width="0.45"/>`);
    body.push(`  <rect x="21" y="46.5" width="6" height="5" rx="0.6" fill="#475569" stroke="#1e293b" stroke-width="0.45"/>`);
    body.push(`  <circle cx="20" cy="84" r="3.4" fill="#64748b" stroke="#1e293b" stroke-width="0.6"/>`);
    body.push(`  <circle cx="20" cy="84" r="1.4" fill="#cbd5e1"/>`);
  } else if (variant === 'p') {
    // Pure industrial brushed stainless roof
    body.push(cantrailEaves(4, 32, 5, 134, '#334155', 1.4));
    for (const sy of [28, 47, 98, 118]) {
      body.push(`  <line x1="4.8" y1="${sy}" x2="35.2" y2="${sy}" stroke="#475569" stroke-width="0.5"/>`);
    }
    // End technical hatches
    body.push(`  <rect x="12" y="10" width="16" height="14" rx="1" fill="#94a3b8" stroke="#475569" stroke-width="0.55"/>`);
    body.push(louverGrille(13.5, 11.5, 13, 11, true, 1.7, '#334155', '#94a3b8'));
    body.push(`  <rect x="12" y="120" width="16" height="14" rx="1" fill="#94a3b8" stroke="#475569" stroke-width="0.55"/>`);
    body.push(louverGrille(13.5, 121.5, 13, 11, true, 1.7, '#334155', '#94a3b8'));
    // Twin circular diesel exhaust ports (y=35..45)
    body.push(`  <circle cx="15.5" cy="40" r="2.7" fill="#1e293b" stroke="#475569" stroke-width="0.6"/>`);
    body.push(`  <circle cx="15.5" cy="40" r="1.3" fill="#020617"/>`);
    body.push(`  <circle cx="24.5" cy="40" r="2.7" fill="#1e293b" stroke="#475569" stroke-width="0.6"/>`);
    body.push(`  <circle cx="24.5" cy="40" r="1.3" fill="#020617"/>`);
    // Recessed dual fine-slatted generator radiator grilles (x=10..30, y=50..94, 8 slats per bank)
    body.push(`  <rect x="10" y="50" width="20" height="44" rx="1.2" fill="#94a3b8" stroke="#334155" stroke-width="0.7"/>`);
    body.push(louverGrille(11.5, 52, 17, 18.5, true, 2.2, '#1e293b', '#94a3b8'));
    body.push(louverGrille(11.5, 73.5, 17, 18.5, true, 2.2, '#1e293b', '#94a3b8'));
  }

  body.push(`  <rect x="4" y="4" width="32" height="136" rx="2.2" fill="none" stroke="#0f172a" stroke-width="0.95"/>`);
  return svgDoc(W, H, defs, body);
}

function buildLokalCoach(hasGen) {
  const W = 40;
  const H = 140;
  const defs = [horizGrad('pearl', GRADS.pearlWhite)];
  const body = [];

  body.push(bellows(12, 1, 16, 3));
  body.push(bellows(12, 136, 16, 3));

  body.push(`  <rect x="4" y="4" width="32" height="132" rx="2" fill="url(#pearl)" stroke="#0f172a" stroke-width="0.95"/>`);
  body.push(cantrailEaves(4, 32, 5, 130, '#1e3a8a', 1.8));
  // 4 subtle orange door-corner ticks
  for (const ty of [7, 129]) {
    body.push(`  <rect x="4.4" y="${ty}" width="2.4" height="3.5" rx="0.4" fill="#ea580c"/>`);
    body.push(`  <rect x="33.2" y="${ty}" width="2.4" height="3.5" rx="0.4" fill="#ea580c"/>`);
  }

  if (hasGen) {
    body.push(roofCorrugations(10.5, 29.5, 30, 110, 9));
    // Generator louver mesh bay (y=40..66)
    body.push(`  <rect x="10.5" y="40" width="19" height="26" rx="1.2" fill="#94a3b8" stroke="#334155" stroke-width="0.65"/>`);
    body.push(louverGrille(12, 41.5, 16, 23, true, 1.8, '#1e293b', '#94a3b8'));
    body.push(`  <circle cx="15" cy="74" r="1.8" fill="#1e293b" stroke="#475569" stroke-width="0.5"/>`);
    body.push(`  <circle cx="25" cy="74" r="1.8" fill="#1e293b" stroke="#475569" stroke-width="0.5"/>`);
  } else {
    for (const sy of [34, 70, 106]) {
      body.push(`  <line x1="6.2" y1="${sy}" x2="33.8" y2="${sy}" stroke="#94a3b8" stroke-width="0.45"/>`);
    }
    // 4 small square flank roof vents
    for (const vy of [44, 92]) {
      body.push(smallVent(10, vy, 3.2));
      body.push(smallVent(26.8, vy, 3.2));
    }
  }

  // Dual end AC fan boxes
  body.push(hvacBayEnd(9, 8, 22, 19, true));
  body.push(hvacBayEnd(9, 113, 22, 19, true));

  body.push(`  <rect x="4" y="4" width="32" height="132" rx="2" fill="none" stroke="#0f172a" stroke-width="0.95"/>`);
  return svgDoc(W, H, defs, body);
}

// ---------------------------------------------------------------------------
// 4. KRL COMMUTER LINE (Jabodetabek & Jogja-Solo) — 8 Files (ALL 40x144)
// ---------------------------------------------------------------------------

function buildKrl(role, scheme) {
  const W = 40;
  const H = 144;
  const isJogja = scheme === 'jogja';
  const primary = isJogja ? '#881337' : '#dc2626';
  const accent = isJogja ? '#d97706' : '#facc15';
  const isEnd = role === 'head' || role === 'tail';
  const isTail = role === 'tail';

  const defs = [
    horizGrad('silver', GRADS.coolSilver),
    horizGrad('glass', GRADS.darkGlass),
  ];
  const body = [];

  if (isEnd) {
    body.push(coupler(20, ry(0.8, 3.2, H, isTail), isTail));
    body.push(bellows(12, ry(140, 3, H, isTail), 16, 3));
  } else {
    body.push(bellows(12, 1, 16, 3));
    body.push(bellows(12, 140, 16, 3));
  }

  const hullPath = isEnd
    ? `M 6 ${py(4, H, isTail)} Q 20 ${py(2.8, H, isTail)} 34 ${py(4, H, isTail)} Q 36 ${py(4.5, H, isTail)} 36 ${py(7.5, H, isTail)} L 36 ${py(140, H, isTail)} L 4 ${py(140, H, isTail)} L 4 ${py(7.5, H, isTail)} Q 4 ${py(4.5, H, isTail)} 6 ${py(4, H, isTail)} Z`
    : `M 4 4 L 36 4 L 36 140 L 4 140 Z`;

  body.push(`  <path d="${hullPath}" fill="url(#silver)" stroke="#0f172a" stroke-width="0.95"/>`);

  // Ribbed commuter roof
  body.push(roofCorrugations(9.5, 30.5, 16, 130, 10, '#475569', 0.35));

  // 1.8px side cantrail line with 4 silver door breaks
  const drawSideBreaks = (x, w, color) => {
    const segs = [
      [10, 20],
      [36, 22],
      [64, 22],
      [92, 22],
      [120, 15],
    ];
    return segs
      .map(([sy, sh]) => `  <rect x="${f(x)}" y="${ry(sy, sh, H, isTail)}" width="${f(w)}" height="${f(sh)}" fill="${color}"/>`)
      .join('\n');
  };
  body.push(drawSideBreaks(4.4, 1.7, primary));
  body.push(drawSideBreaks(33.9, 1.7, primary));
  body.push(drawSideBreaks(6.2, 0.6, accent));
  body.push(drawSideBreaks(33.2, 0.6, accent));

  if (isEnd) {
    // KCI / Jogja brow + slim dark front visor
    body.push(`  <path d="M 5 ${py(4.5, H, isTail)} Q 20 ${py(3.3, H, isTail)} 35 ${py(4.5, H, isTail)} L 35.5 ${py(10, H, isTail)} L 4.5 ${py(10, H, isTail)} Z" fill="${primary}"/>`);
    body.push(`  <rect x="4.5" y="${ry(10, 1.6, H, isTail)}" width="31" height="1.6" fill="${accent}"/>`);
    body.push(`  <rect x="8.5" y="${ry(5.5, 2.8, H, isTail)}" width="23" height="2.8" rx="0.8" fill="url(#glass)" stroke="#0f172a" stroke-width="0.45"/>`);
    // Tiny headlights/taillights
    const lc = isTail ? '#ef4444' : '#fef08a';
    body.push(`  <circle cx="6.8" cy="${py(6.8, H, isTail)}" r="0.85" fill="${lc}"/>`);
    body.push(`  <circle cx="33.2" cy="${py(6.8, H, isTail)}" r="0.85" fill="${lc}"/>`);
  }

  // Large central AU75 AC unit (x=9.5..30.5, y=50..94)
  body.push(commuterAcPod(20, ry(50, 44, H, isTail), 21, 44, '#e2e8f0', 'mesh'));

  // 6 small square flank roof vents
  for (const vy of [26, 42, 100, 118]) {
    body.push(smallVent(10, ry(vy, 3, H, isTail), 3));
    body.push(smallVent(27, ry(vy, 3, H, isTail), 3));
  }

  if (role === 'panto') {
    body.push(diamondPantograph(10, 11, 20, 30));
  }

  body.push(`  <path d="${hullPath}" fill="none" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>`);
  return svgDoc(W, H, defs, body);
}

// ---------------------------------------------------------------------------
// 5. MRT JAKARTA & LRT — 11 Files
// ---------------------------------------------------------------------------

function buildMrt(role) {
  const W = 40;
  const H = 144;
  const isEnd = role === 'head' || role === 'tail';
  const isTail = role === 'tail';

  const defs = [
    horizGrad('silver', GRADS.brushedSteel),
    horizGrad('glass', GRADS.darkGlass),
    horizGrad('mrtBlue', [
      ['0%', '#0369a1'],
      ['50%', '#0284c7'],
      ['100%', '#0369a1'],
    ]),
  ];
  const body = [];

  if (isEnd) {
    body.push(bellows(12, ry(140, 3, H, isTail), 16, 3));
  } else {
    body.push(bellows(12, 1, 16, 3));
    body.push(bellows(12, 140, 16, 3));
  }

  const hullPath = isEnd
    ? `M 20 ${py(2, H, isTail)} C 28 ${py(2, H, isTail)}, 35 ${py(8, H, isTail)}, 36 ${py(22, H, isTail)} L 36 ${py(140, H, isTail)} L 4 ${py(140, H, isTail)} L 4 ${py(22, H, isTail)} C 5 ${py(8, H, isTail)}, 12 ${py(2, H, isTail)}, 20 ${py(2, H, isTail)} Z`
    : `M 4 4 L 36 4 L 36 140 L 4 140 Z`;

  body.push(`  <path d="${hullPath}" fill="url(#silver)"/>`);

  // 1.8px ocean-blue & turquoise-teal cantrail stripes
  body.push(cantrailEaves(4, 32, isEnd ? ry(18, 121, H, isTail) : 5, isEnd ? 121 : 134, '#0284c7', 1.3, '#0d9488', 0.7));

  if (isEnd) {
    // Aerodynamic MRT turquoise-teal & ocean-blue nose cowl
    body.push(`  <path d="M 20 ${py(2, H, isTail)} C 28 ${py(2, H, isTail)}, 35 ${py(8, H, isTail)}, 36 ${py(22, H, isTail)} L 33 ${py(25, H, isTail)} C 28 ${py(16, H, isTail)}, 12 ${py(16, H, isTail)}, 7 ${py(25, H, isTail)} L 4 ${py(22, H, isTail)} C 5 ${py(8, H, isTail)}, 12 ${py(2, H, isTail)}, 20 ${py(2, H, isTail)} Z" fill="url(#mrtBlue)"/>`);
    body.push(`  <path d="M 20 ${py(3.5, H, isTail)} C 27 ${py(3.5, H, isTail)}, 32.5 ${py(8.5, H, isTail)}, 33.5 ${py(19, H, isTail)} L 30 ${py(21, H, isTail)} C 25 ${py(14, H, isTail)}, 15 ${py(14, H, isTail)}, 10 ${py(21, H, isTail)} L 6.5 ${py(19, H, isTail)} C 7.5 ${py(8.5, H, isTail)}, 13 ${py(3.5, H, isTail)}, 20 ${py(3.5, H, isTail)} Z" fill="#0d9488"/>`);
    // Curved dark windshield
    body.push(`  <path d="M 10 ${py(11.5, H, isTail)} Q 20 ${py(6.5, H, isTail)} 30 ${py(11.5, H, isTail)} L 28.5 ${py(18, H, isTail)} Q 20 ${py(15, H, isTail)} 11.5 ${py(18, H, isTail)} Z" fill="url(#glass)" stroke="#0f172a" stroke-width="0.6"/>`);
    body.push(`  <path d="M 12.5 ${py(12.2, H, isTail)} Q 20 ${py(8.8, H, isTail)} 27.5 ${py(12.2, H, isTail)}" fill="none" stroke="#94a3b8" stroke-width="0.6" stroke-opacity="0.55"/>`);
  }

  // Elongated central 4-fan HVAC unit (x=10.5..29.5, y=44..100)
  const hvacY = ry(44, 56, H, isTail);
  body.push(`  <rect x="10.5" y="${hvacY}" width="19" height="56" rx="1.6" fill="#94a3b8" stroke="#334155" stroke-width="0.7"/>`);
  body.push(`  <rect x="11.5" y="${hvacY + 1.2}" width="17" height="53.6" rx="1.1" fill="#cbd5e1"/>`);
  body.push(`  <line x1="11.5" y1="${f(hvacY + 28)}" x2="28.5" y2="${f(hvacY + 28)}" stroke="#475569" stroke-width="0.6"/>`);
  // 2x2 paired circular fans
  for (const fy of [hvacY + 10, hvacY + 20, hvacY + 36, hvacY + 46]) {
    body.push(radialFan(16, fy, 3.2, 6));
    body.push(radialFan(24, fy, 3.2, 6));
  }

  // Subtle panel seams & small vents
  for (const vy of [32, 110]) {
    body.push(smallVent(12, ry(vy, 3.2, H, isTail), 3.2));
    body.push(smallVent(24.8, ry(vy, 3.2, H, isTail), 3.2));
  }

  body.push(`  <path d="${hullPath}" fill="none" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>`);
  return svgDoc(W, H, defs, body);
}

function buildLrtJb(role) {
  const W = 38;
  const H = 134;
  const isEnd = role === 'head' || role === 'tail';
  const isTail = role === 'tail';
  const defs = [
    horizGrad('pearl', GRADS.pearlWhite),
    horizGrad('glass', GRADS.darkGlass),
  ];
  const body = [];

  if (isEnd) {
    body.push(bellows(11, ry(130, 3, H, isTail), 16, 3));
  } else {
    body.push(bellows(11, 1, 16, 3));
    body.push(bellows(11, 130, 16, 3));
  }

  const hullPath = isEnd
    ? `M 19 ${py(2, H, isTail)} C 26.5 ${py(2, H, isTail)}, 33 ${py(10, H, isTail)}, 34 ${py(24, H, isTail)} L 34 ${py(130, H, isTail)} L 4 ${py(130, H, isTail)} L 4 ${py(24, H, isTail)} C 5 ${py(10, H, isTail)}, 11.5 ${py(2, H, isTail)}, 19 ${py(2, H, isTail)} Z`
    : `M 4 4 L 34 4 L 34 130 L 4 130 Z`;

  body.push(`  <path d="${hullPath}" fill="url(#pearl)"/>`);

  // Maroon-crimson (#9f1239) + charcoal (#1e293b) side shoulders (x=4.5..8, x=30..33.5)
  const sy = isEnd ? ry(22, 107.5, H, isTail) : 4.5;
  const sh = isEnd ? 107.5 : 125;
  body.push(`  <rect x="4.4" y="${sy}" width="1.6" height="${sh}" fill="#1e293b"/>`);
  body.push(`  <rect x="6" y="${sy}" width="2" height="${sh}" fill="#9f1239"/>`);
  body.push(`  <rect x="32" y="${sy}" width="1.6" height="${sh}" fill="#1e293b"/>`);
  body.push(`  <rect x="30" y="${sy}" width="2" height="${sh}" fill="#9f1239"/>`);

  if (isEnd) {
    // Deep curved dark glass canopy (y=3..21)
    body.push(`  <path d="M 19 ${py(2.8, H, isTail)} C 25.5 ${py(2.8, H, isTail)}, 31.2 ${py(9.5, H, isTail)}, 32.5 ${py(21.5, H, isTail)} L 28.5 ${py(23.5, H, isTail)} C 24 ${py(16, H, isTail)}, 14 ${py(16, H, isTail)}, 9.5 ${py(23.5, H, isTail)} L 5.5 ${py(21.5, H, isTail)} C 6.8 ${py(9.5, H, isTail)}, 12.5 ${py(2.8, H, isTail)}, 19 ${py(2.8, H, isTail)} Z" fill="url(#glass)" stroke="#0f172a" stroke-width="0.6"/>`);
    body.push(`  <path d="M 11 ${py(10, H, isTail)} Q 19 ${py(6, H, isTail)} 27 ${py(10, H, isTail)}" fill="none" stroke="#94a3b8" stroke-width="0.65" stroke-opacity="0.5"/>`);
  }

  // Central dual-fan HVAC pod (y=46..88)
  body.push(commuterAcPod(19, ry(46, 42, H, isTail), 17, 42, '#cbd5e1', 'dual'));

  for (const vy of [32, 98]) {
    body.push(smallVent(11, ry(vy, 3, H, isTail), 3));
    body.push(smallVent(24, ry(vy, 3, H, isTail), 3));
  }

  body.push(`  <path d="${hullPath}" fill="none" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>`);
  return svgDoc(W, H, defs, body);
}

function buildLrtJkt(role) {
  const W = 38;
  const H = 128;
  const isTail = role === 'tail';
  const defs = [
    horizGrad('pearl', GRADS.pearlWhite),
    horizGrad('redShoulder', GRADS.komodoRed),
    horizGrad('glass', GRADS.darkGlass),
    `<clipPath id="hullClip">
      <path d="M 19 ${py(2, H, isTail)} C 27 ${py(2, H, isTail)}, 33.5 ${py(9, H, isTail)}, 34 ${py(24, H, isTail)} L 34 ${py(124, H, isTail)} L 4 ${py(124, H, isTail)} L 4 ${py(24, H, isTail)} C 4.5 ${py(9, H, isTail)}, 11 ${py(2, H, isTail)}, 19 ${py(2, H, isTail)} Z"/>
    </clipPath>`,
  ];
  const body = [];

  body.push(bellows(11, ry(124, 3, H, isTail), 16, 3));

  const hullPath = `M 19 ${py(2, H, isTail)} C 27 ${py(2, H, isTail)}, 33.5 ${py(9, H, isTail)}, 34 ${py(24, H, isTail)} L 34 ${py(124, H, isTail)} L 4 ${py(124, H, isTail)} L 4 ${py(24, H, isTail)} C 4.5 ${py(9, H, isTail)}, 11 ${py(2, H, isTail)}, 19 ${py(2, H, isTail)} Z`;
  body.push(`  <path d="${hullPath}" fill="url(#pearl)"/>`);

  // Wide vibrant crimson-red (#dc2626) painted upper roof shoulders (x=5..12, x=26..33)
  body.push(`  <g clip-path="url(#hullClip)">`);
  body.push(`    <rect x="4.8" y="${ry(26, 98, H, isTail)}" width="7.2" height="98" fill="url(#redShoulder)"/>`);
  body.push(`    <rect x="26" y="${ry(26, 98, H, isTail)}" width="7.2" height="98" fill="url(#redShoulder)"/>`);
  // Dark curved windshield inside white-silver nose cap (y=2..26)
  body.push(`    <path d="M 9 ${py(11.5, H, isTail)} Q 19 ${py(6.5, H, isTail)} 29 ${py(11.5, H, isTail)} L 27.5 ${py(18.5, H, isTail)} Q 19 ${py(15, H, isTail)} 10.5 ${py(18.5, H, isTail)} Z" fill="url(#glass)" stroke="#0f172a" stroke-width="0.6"/>`);
  body.push(`    <path d="M 11.5 ${py(12, H, isTail)} Q 19 ${py(8.5, H, isTail)} 26.5 ${py(12, H, isTail)}" fill="none" stroke="#94a3b8" stroke-width="0.55" stroke-opacity="0.55"/>`);
  body.push(`  </g>`);

  // Central equipment channel dual-fan HVAC pod (y=48..84)
  body.push(commuterAcPod(19, ry(48, 36, H, isTail), 13.2, 36, '#e2e8f0', 'dual'));
  body.push(`  <rect x="15.5" y="${ry(34, 7, H, isTail)}" width="7" height="7" rx="0.8" fill="#94a3b8" stroke="#475569" stroke-width="0.5"/>`);
  body.push(`  <rect x="15.5" y="${ry(93, 7, H, isTail)}" width="7" height="7" rx="0.8" fill="#94a3b8" stroke="#475569" stroke-width="0.5"/>`);

  body.push(`  <path d="${hullPath}" fill="none" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>`);
  return svgDoc(W, H, defs, body);
}

function buildLrtPlg(role) {
  const W = 38;
  const H = 128;
  const isEnd = role === 'head' || role === 'tail';
  const isTail = role === 'tail';
  const defs = [
    horizGrad('pearl', GRADS.pearlWhite),
    horizGrad('redCowl', GRADS.komodoRed),
    horizGrad('glass', GRADS.darkGlass),
  ];
  const body = [];

  if (isEnd) {
    body.push(bellows(11, ry(124, 3, H, isTail), 16, 3));
  } else {
    body.push(bellows(11, 1, 16, 3));
    body.push(bellows(11, 124, 16, 3));
  }

  const hullPath = isEnd
    ? `M 19 ${py(2, H, isTail)} C 26 ${py(2, H, isTail)}, 32.5 ${py(10, H, isTail)}, 34 ${py(26, H, isTail)} L 34 ${py(124, H, isTail)} L 4 ${py(124, H, isTail)} L 4 ${py(26, H, isTail)} C 5.5 ${py(10, H, isTail)}, 12 ${py(2, H, isTail)}, 19 ${py(2, H, isTail)} Z`
    : `M 4 4 L 34 4 L 34 124 L 4 124 Z`;

  body.push(`  <path d="${hullPath}" fill="url(#pearl)"/>`);
  body.push(cantrailEaves(4, 30, isEnd ? ry(24, 99.5, H, isTail) : 4.5, isEnd ? 99.5 : 119, '#dc2626', 1.2, '#0284c7', 0.7));

  if (isEnd) {
    // Streamlined crimson-red tapered nose cowl (y=2..28)
    body.push(`  <path d="M 19 ${py(2, H, isTail)} C 26 ${py(2, H, isTail)}, 32.5 ${py(10, H, isTail)}, 34 ${py(26, H, isTail)} L 30 ${py(28, H, isTail)} C 26 ${py(19, H, isTail)}, 12 ${py(19, H, isTail)}, 8 ${py(28, H, isTail)} L 4 ${py(26, H, isTail)} C 5.5 ${py(10, H, isTail)}, 12 ${py(2, H, isTail)}, 19 ${py(2, H, isTail)} Z" fill="url(#redCowl)"/>`);
    body.push(`  <path d="M 9.5 ${py(12, H, isTail)} Q 19 ${py(7, H, isTail)} 28.5 ${py(12, H, isTail)} L 27 ${py(19.5, H, isTail)} Q 19 ${py(16, H, isTail)} 11 ${py(19.5, H, isTail)} Z" fill="url(#glass)" stroke="#0f172a" stroke-width="0.6"/>`);
    body.push(`  <path d="M 12 ${py(12.5, H, isTail)} Q 19 ${py(9, H, isTail)} 26 ${py(12.5, H, isTail)}" fill="none" stroke="#94a3b8" stroke-width="0.55" stroke-opacity="0.55"/>`);
  }

  body.push(commuterAcPod(19, ry(46, 36, H, isTail), 16, 36, '#e2e8f0', 'dual'));
  for (const vy of [34, 92]) {
    body.push(smallVent(11, ry(vy, 2.8, H, isTail), 2.8));
    body.push(smallVent(24.2, ry(vy, 2.8, H, isTail), 2.8));
  }

  body.push(`  <path d="${hullPath}" fill="none" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>`);
  return svgDoc(W, H, defs, body);
}

// ---------------------------------------------------------------------------
// 6. AIRPORT RAILINK & FEEDER — 7 Files (ALL 40x144)
// ---------------------------------------------------------------------------

function buildEa203(role) {
  const W = 40;
  const H = 144;
  const isEnd = role === 'head' || role === 'tail';
  const isTail = role === 'tail';
  const defs = [
    horizGrad('pearl', GRADS.pearlWhite),
    horizGrad('glass', GRADS.darkGlass),
  ];
  const body = [];

  if (isEnd) {
    body.push(bellows(12, ry(140, 3, H, isTail), 16, 3));
  } else {
    body.push(bellows(12, 1, 16, 3));
    body.push(bellows(12, 140, 16, 3));
  }

  const hullPath = isEnd
    ? `M 20 ${py(2.2, H, isTail)} C 27.5 ${py(2.2, H, isTail)}, 34.5 ${py(10, H, isTail)}, 36 ${py(24, H, isTail)} L 36 ${py(140, H, isTail)} L 4 ${py(140, H, isTail)} L 4 ${py(24, H, isTail)} C 5.5 ${py(10, H, isTail)}, 12.5 ${py(2.2, H, isTail)}, 20 ${py(2.2, H, isTail)} Z`
    : `M 4 4 L 36 4 L 36 140 L 4 140 Z`;

  body.push(`  <path d="${hullPath}" fill="url(#pearl)"/>`);

  // Railink royal-blue (#1d4ed8) + orange (#f97316) door-zone cantrail bands
  body.push(cantrailEaves(4, 32, isEnd ? ry(22, 117, H, isTail) : 5, isEnd ? 117 : 134, '#1d4ed8', 1.6));
  for (const dy of isEnd ? [26, 70, 114] : [18, 66, 114]) {
    body.push(`  <rect x="4.4" y="${ry(dy, 10, H, isTail)}" width="1.6" height="10" fill="#f97316"/>`);
    body.push(`  <rect x="34" y="${ry(dy, 10, H, isTail)}" width="1.6" height="10" fill="#f97316"/>`);
  }

  if (isEnd) {
    // Navy trim around nose + curved dark glass
    body.push(`  <path d="M 10 ${py(10, H, isTail)} Q 20 ${py(4.5, H, isTail)} 30 ${py(10, H, isTail)} L 28.5 ${py(18, H, isTail)} Q 20 ${py(14.5, H, isTail)} 11.5 ${py(18, H, isTail)} Z" fill="url(#glass)" stroke="#1e3a8a" stroke-width="0.95"/>`);
    body.push(`  <path d="M 12.5 ${py(10.5, H, isTail)} Q 20 ${py(7, H, isTail)} 27.5 ${py(10.5, H, isTail)}" fill="none" stroke="#94a3b8" stroke-width="0.55" stroke-opacity="0.55"/>`);
  }

  if (role === 'panto') {
    body.push(commuterAcPod(20, 40, 18, 34, '#e2e8f0', 'dual'));
    body.push(singleArmPantograph(10, 92, 20, 42, false));
  } else {
    body.push(commuterAcPod(20, ry(54, 36, H, isTail), 18, 36, '#e2e8f0', 'dual'));
    for (const vy of [34, 106]) {
      body.push(smallVent(12, ry(vy, 3, H, isTail), 3));
      body.push(smallVent(25, ry(vy, 3, H, isTail), 3));
    }
  }

  body.push(`  <path d="${hullPath}" fill="none" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>`);
  return svgDoc(W, H, defs, body);
}

function buildMe204(role) {
  const W = 40;
  const H = 144;
  const isEnd = role === 'head' || role === 'tail';
  const isTail = role === 'tail';
  const defs = [
    horizGrad('pearl', GRADS.pearlWhite),
    horizGrad('glass', GRADS.darkGlass),
  ];
  const body = [];

  if (isEnd) {
    body.push(bellows(12, ry(140, 3, H, isTail), 16, 3));
  } else {
    body.push(bellows(12, 1, 16, 3));
    body.push(bellows(12, 140, 16, 3));
  }

  const hullPath = isEnd
    ? `M 20 ${py(2, H, isTail)} C 26 ${py(2, H, isTail)}, 32.5 ${py(14, H, isTail)}, 36 ${py(32, H, isTail)} L 36 ${py(140, H, isTail)} L 4 ${py(140, H, isTail)} L 4 ${py(32, H, isTail)} C 7.5 ${py(14, H, isTail)}, 14 ${py(2, H, isTail)}, 20 ${py(2, H, isTail)} Z`
    : `M 4 4 L 36 4 L 36 140 L 4 140 Z`;

  body.push(`  <path d="${hullPath}" fill="url(#pearl)"/>`);
  body.push(cantrailEaves(4, 32, isEnd ? ry(30, 109, H, isTail) : 5, isEnd ? 109 : 134, '#1e3a8a', 1.4, '#ea580c', 0.65));

  if (isEnd) {
    // Swept orange-red (#ea580c) + deep-navy (#1e3a8a) chevron wings
    body.push(`  <path d="M 4.5 ${py(30, H, isTail)} L 12.5 ${py(20, H, isTail)} L 12.5 ${py(27, H, isTail)} L 6 ${py(38, H, isTail)} Z" fill="#ea580c"/>`);
    body.push(`  <path d="M 35.5 ${py(30, H, isTail)} L 27.5 ${py(20, H, isTail)} L 27.5 ${py(27, H, isTail)} L 34 ${py(38, H, isTail)} Z" fill="#ea580c"/>`);
    body.push(`  <path d="M 6 ${py(38, H, isTail)} L 12.5 ${py(27, H, isTail)} L 12.5 ${py(32, H, isTail)} L 7 ${py(42, H, isTail)} Z" fill="#1e3a8a"/>`);
    body.push(`  <path d="M 34 ${py(38, H, isTail)} L 27.5 ${py(27, H, isTail)} L 27.5 ${py(32, H, isTail)} L 33 ${py(42, H, isTail)} Z" fill="#1e3a8a"/>`);
    // Angled dark windshield
    body.push(`  <path d="M 11.5 ${py(15, H, isTail)} Q 20 ${py(10.5, H, isTail)} 28.5 ${py(15, H, isTail)} L 26.5 ${py(22.5, H, isTail)} Q 20 ${py(19.5, H, isTail)} 13.5 ${py(22.5, H, isTail)} Z" fill="url(#glass)" stroke="#0f172a" stroke-width="0.6"/>`);
    body.push(`  <path d="M 13.5 ${py(15.5, H, isTail)} Q 20 ${py(12.2, H, isTail)} 26.5 ${py(15.5, H, isTail)}" fill="none" stroke="#94a3b8" stroke-width="0.55" stroke-opacity="0.55"/>`);
  }

  // Two dark-slate diesel-electric radiator/HVAC fan pods (y=44..68, y=82..108)
  const buildPod = (yTop, h) => {
    const pyTop = ry(yTop, h, H, isTail);
    return [
      `  <g>`,
      `    <rect x="11" y="${pyTop}" width="18" height="${h}" rx="1.2" fill="#475569" stroke="#1e293b" stroke-width="0.65"/>`,
      `    <rect x="12" y="${f(pyTop + 1)}" width="16" height="${f(h - 2)}" rx="0.8" fill="#334155"/>`,
      radialFan(16.2, pyTop + h / 2, 3.6, 6),
      radialFan(23.8, pyTop + h / 2, 3.6, 6),
      `  </g>`,
    ].join('\n');
  };
  body.push(buildPod(44, 24));
  body.push(buildPod(82, 26));
  // Exhaust port between pods
  body.push(`  <circle cx="20" cy="${py(75, H, isTail)}" r="2" fill="#1e293b" stroke="#64748b" stroke-width="0.5"/>`);

  body.push(`  <path d="${hullPath}" fill="none" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>`);
  return svgDoc(W, H, defs, body);
}

// ---------------------------------------------------------------------------
// 7. FREIGHT WAGONS — 12 Files
// ---------------------------------------------------------------------------

/** Common skeletal flatcar underframe for container / tanker / cement wagons */
function flatcarFrame(W, H) {
  const cx = W / 2;
  const parts = [];
  parts.push(coupler(cx, 1, false));
  parts.push(coupler(cx, H - 4, true));
  // Main frame (x=4.5..33.5, y=4..H-4)
  parts.push(`  <rect x="4.5" y="4" width="${W - 9}" height="${H - 8}" rx="1.2" fill="#1e293b" stroke="#0f172a" stroke-width="0.95"/>`);
  // Side sills
  parts.push(`  <rect x="5.2" y="4.8" width="1.6" height="${H - 9.6}" fill="#334155"/>`);
  parts.push(`  <rect x="${W - 6.8}" y="4.8" width="1.6" height="${H - 9.6}" fill="#334155"/>`);
  // Open-grate end brake walkways
  parts.push(louverGrille(7.2, 5.2, W - 14.4, 4.2, false, 2.0, '#0f172a', '#475569'));
  parts.push(louverGrille(7.2, H - 9.4, W - 14.4, 4.2, false, 2.0, '#0f172a', '#475569'));
  return parts.join('\n');
}

function buildContainerWagon(colorKey) {
  const W = 38;
  const H = 116;
  const palettes = {
    red: {
      stops: [['0%', '#7f1d1d'], ['15%', '#b91c1c'], ['50%', '#dc2626'], ['85%', '#b91c1c'], ['100%', '#7f1d1d']],
      hi: '#f87171',
      sh: '#7f1d1d',
      rail: '#991b1b',
    },
    blue: {
      stops: [['0%', '#1e3a8a'], ['15%', '#1d4ed8'], ['50%', '#2563eb'], ['85%', '#1d4ed8'], ['100%', '#1e3a8a']],
      hi: '#60a5fa',
      sh: '#1e3a8a',
      rail: '#1e40af',
    },
    green: {
      stops: [['0%', '#14532d'], ['15%', '#15803d'], ['50%', '#16a34a'], ['85%', '#15803d'], ['100%', '#14532d']],
      hi: '#4ade80',
      sh: '#14532d',
      rail: '#166534',
    },
    orange: {
      stops: [['0%', '#9a3412'], ['15%', '#c2410c'], ['50%', '#ea580c'], ['85%', '#c2410c'], ['100%', '#9a3412']],
      hi: '#fb923c',
      sh: '#9a3412',
      rail: '#9a3412',
    },
    white: {
      stops: [['0%', '#94a3b8'], ['15%', '#cbd5e1'], ['50%', '#f8fafc'], ['85%', '#cbd5e1'], ['100%', '#94a3b8']],
      hi: '#ffffff',
      sh: '#94a3b8',
      rail: '#cbd5e1',
    },
  };
  const pal = palettes[colorKey];
  const defs = [horizGrad('cont', pal.stops)];
  const body = [];

  body.push(flatcarFrame(W, H));

  // 40ft ISO shipping container (x=5.5..32.5, y=9..107)
  body.push(`  <rect x="5.5" y="9" width="27" height="98" rx="0.8" fill="url(#cont)" stroke="#0f172a" stroke-width="0.9"/>`);
  // Beveled side rails
  body.push(`  <rect x="5.8" y="9.5" width="1.7" height="97" fill="${pal.rail}"/>`);
  body.push(`  <rect x="30.5" y="9.5" width="1.7" height="97" fill="${pal.rail}"/>`);
  // 18 crisp transverse corrugation ribs (highlight + shadow bevel lines)
  const ribStart = 13.5;
  const ribEnd = 102.5;
  for (let i = 0; i < 18; i++) {
    const ryPos = f(ribStart + ((ribEnd - ribStart) * i) / 17);
    body.push(`  <line x1="7.8" y1="${ryPos}" x2="30.2" y2="${ryPos}" stroke="${pal.sh}" stroke-width="1.15"/>`);
    body.push(`  <line x1="7.8" y1="${f(ryPos + 0.9)}" x2="30.2" y2="${f(ryPos + 0.9)}" stroke="${pal.hi}" stroke-width="0.65" stroke-opacity="0.7"/>`);
  }
  // 4 corner twist-lock castings
  for (const [tx, ty] of [
    [5.5, 9],
    [30.2, 9],
    [5.5, 104.7],
    [30.2, 104.7],
  ]) {
    body.push(`  <rect x="${tx}" y="${ty}" width="2.3" height="2.3" fill="#334155" stroke="#0f172a" stroke-width="0.45"/>`);
  }
  // Re-stroke container
  body.push(`  <rect x="5.5" y="9" width="27" height="98" rx="0.8" fill="none" stroke="#0f172a" stroke-width="0.9"/>`);

  return svgDoc(W, H, defs, body);
}

function buildTankerBbm() {
  const W = 38;
  const H = 112;
  const defs = [
    horizGrad('tank', GRADS.tankWhite),
    `<clipPath id="tankClip"><rect x="6.5" y="9" width="25" height="94" rx="12.5"/></clipPath>`,
  ];
  const body = [];

  body.push(flatcarFrame(W, H));

  // Tank cradle saddles
  body.push(`  <rect x="7" y="18" width="24" height="3" fill="#334155" stroke="#0f172a" stroke-width="0.5"/>`);
  body.push(`  <rect x="7" y="91" width="24" height="3" fill="#334155" stroke="#0f172a" stroke-width="0.5"/>`);

  // 3D cylindrical horizontal white/silver tank barrel (x=6.5..31.5, y=9..103, rx=12.5)
  body.push(`  <rect x="6.5" y="9" width="25" height="94" rx="12.5" fill="url(#tank)" stroke="#0f172a" stroke-width="0.9"/>`);

  body.push(`  <g clip-path="url(#tankClip)">`);
  // End-dome circumferential seam arcs
  body.push(`    <path d="M 6.5 22 Q 19 25 31.5 22" fill="none" stroke="#64748b" stroke-width="0.65"/>`);
  body.push(`    <path d="M 6.5 90 Q 19 87 31.5 90" fill="none" stroke="#64748b" stroke-width="0.65"/>`);
  // Mid-barrel weld rings
  body.push(`    <line x1="6.5" y1="40" x2="31.5" y2="40" stroke="#94a3b8" stroke-width="0.45"/>`);
  body.push(`    <line x1="6.5" y1="72" x2="31.5" y2="72" stroke="#94a3b8" stroke-width="0.45"/>`);

  // Diagonal Pertamina red / blue / green parallelogram decals at front-left & rear-right corners
  // Front-left
  body.push(`    <polygon points="7.5,24 12,24 9.5,29 5,29" fill="#dc2626"/>`);
  body.push(`    <polygon points="8.5,29.5 13,29.5 10.5,34.5 6,34.5" fill="#1d4ed8"/>`);
  body.push(`    <polygon points="12.5,24 15.5,24 13,29 10,29" fill="#16a34a"/>`);
  // Rear-right
  body.push(`    <polygon points="28.5,77.5 33,77.5 30.5,82.5 26,82.5" fill="#dc2626"/>`);
  body.push(`    <polygon points="26,83 30.5,83 28,88 23.5,88" fill="#1d4ed8"/>`);
  body.push(`    <polygon points="24.5,77.5 28,77.5 25.5,82.5 22,82.5" fill="#16a34a"/>`);
  body.push(`  </g>`);

  // Side ladder rungs leading to catwalk
  body.push(`  <rect x="29.5" y="51" width="4" height="10" fill="none" stroke="#475569" stroke-width="0.7"/>`);
  for (const ly of [53, 56, 59]) {
    body.push(`  <line x1="29.5" y1="${ly}" x2="33.5" y2="${ly}" stroke="#94a3b8" stroke-width="0.6"/>`);
  }

  // Central square catwalk grating + circular bolted manway dome (r=6.2)
  body.push(`  <rect x="11.5" y="48.5" width="15" height="15" rx="1" fill="#334155" stroke="#0f172a" stroke-width="0.65"/>`);
  body.push(louverGrille(12.2, 49.2, 13.6, 13.6, true, 1.8, '#1e293b', '#64748b'));
  body.push(`  <circle cx="19" cy="56" r="6.2" fill="#94a3b8" stroke="#0f172a" stroke-width="0.75"/>`);
  body.push(`  <circle cx="19" cy="56" r="4.4" fill="#cbd5e1" stroke="#475569" stroke-width="0.5"/>`);
  body.push(`  <circle cx="19" cy="56" r="2.1" fill="#475569" stroke="#0f172a" stroke-width="0.45"/>`);

  // Re-stroke tank outline
  body.push(`  <rect x="6.5" y="9" width="25" height="94" rx="12.5" fill="none" stroke="#0f172a" stroke-width="0.9"/>`);

  return svgDoc(W, H, defs, body);
}

function buildCementHopper() {
  const W = 38;
  const H = 112;
  const defs = [horizGrad('cement', GRADS.cementGrey)];
  const body = [];

  body.push(flatcarFrame(W, H));

  // Faceted cool-grey covered cement hopper (x=6.5..31.5, y=9..103)
  body.push(`  <rect x="6.5" y="9" width="25" height="94" rx="1.2" fill="url(#cement)" stroke="#0f172a" stroke-width="0.9"/>`);
  // Hopper slope facet lines & side buttresses
  body.push(`  <line x1="11.5" y1="9.5" x2="11.5" y2="102.5" stroke="#475569" stroke-width="0.65"/>`);
  body.push(`  <line x1="26.5" y1="9.5" x2="26.5" y2="102.5" stroke="#475569" stroke-width="0.65"/>`);
  for (const by of [24, 45, 67, 88]) {
    body.push(`  <line x1="6.8" y1="${by}" x2="11.5" y2="${by}" stroke="#334155" stroke-width="1"/>`);
    body.push(`  <line x1="26.5" y1="${by}" x2="31.2" y2="${by}" stroke="#334155" stroke-width="1"/>`);
  }
  // Central grating walkway
  body.push(louverGrille(15.5, 13, 7, 86, true, 2.2, '#334155', '#64748b'));
  // 3 circular top hatches
  for (const hy of [26, 56, 86]) {
    body.push(`  <circle cx="19" cy="${hy}" r="4.8" fill="#cbd5e1" stroke="#0f172a" stroke-width="0.7"/>`);
    body.push(`  <circle cx="19" cy="${hy}" r="3.1" fill="#64748b" stroke="#334155" stroke-width="0.45"/>`);
    body.push(`  <line x1="16" y1="${hy}" x2="22" y2="${hy}" stroke="#e2e8f0" stroke-width="0.7"/>`);
  }

  return svgDoc(W, H, defs, body);
}

function buildCementSilo() {
  const W = 38;
  const H = 112;
  const defs = [
    radialGrad('siloCone', [
      ['0%', '#ffffff'],
      ['45%', '#cbd5e1'],
      ['80%', '#64748b'],
      ['100%', '#334155'],
    ]),
  ];
  const body = [];

  body.push(flatcarFrame(W, H));

  // Light-grey cradle framing 3 vertical silos (x=7..31, y=10..102)
  body.push(`  <rect x="7" y="10" width="24" height="92" rx="1.2" fill="#475569" stroke="#0f172a" stroke-width="0.85"/>`);
  body.push(`  <rect x="8.2" y="11.2" width="21.6" height="89.6" rx="0.8" fill="#64748b"/>`);

  // Connecting discharge piping along centerline
  body.push(`  <rect x="17.5" y="14" width="3" height="84" fill="#cbd5e1" stroke="#334155" stroke-width="0.5"/>`);

  // 3 vertical 3D-shaded circular bulk-cement silos
  for (const sy of [26, 56, 86]) {
    body.push(`  <circle cx="19" cy="${sy}" r="10.2" fill="url(#siloCone)" stroke="#0f172a" stroke-width="0.85"/>`);
    body.push(`  <circle cx="19" cy="${sy}" r="7.2" fill="none" stroke="#94a3b8" stroke-width="0.45"/>`);
    body.push(`  <circle cx="19" cy="${sy}" r="3.4" fill="#475569" stroke="#0f172a" stroke-width="0.55"/>`);
    body.push(`  <circle cx="19" cy="${sy}" r="1.4" fill="#e2e8f0"/>`);
  }

  return svgDoc(W, H, defs, body);
}

function buildParcelWagon() {
  const W = 40;
  const H = 138;
  const defs = [horizGrad('steel', GRADS.brushedSteel)];
  const body = [];

  body.push(bellows(12, 1, 16, 3));
  body.push(bellows(12, 134, 16, 3));

  body.push(`  <rect x="4" y="4" width="32" height="130" rx="2" fill="url(#steel)" stroke="#0f172a" stroke-width="0.95"/>`);
  body.push(roofCorrugations(10, 30, 12, 126, 9));

  // Thin continuous cantrail pinstripe
  body.push(cantrailEaves(4, 32, 5, 128, '#1e3a8a', 0.9, '#ea580c', 0.65));

  // KAI Logistik bright orange (#ea580c) + royal-navy (#1e3a8a) corner cantrail blocks
  for (const [by, col] of [
    [6, '#ea580c'],
    [16, '#1e3a8a'],
    [112, '#1e3a8a'],
    [122, '#ea580c'],
  ]) {
    body.push(`  <rect x="4.5" y="${by}" width="2.2" height="9.5" rx="0.4" fill="${col}"/>`);
    body.push(`  <rect x="33.3" y="${by}" width="2.2" height="9.5" rx="0.4" fill="${col}"/>`);
  }

  // End vents & subtle roof access panels
  body.push(louverGrille(12, 10, 16, 12, true, 1.8, '#334155', '#94a3b8'));
  body.push(louverGrille(12, 116, 16, 12, true, 1.8, '#334155', '#94a3b8'));
  for (const sy of [34, 69, 104]) {
    body.push(`  <line x1="7" y1="${sy}" x2="33" y2="${sy}" stroke="#475569" stroke-width="0.5"/>`);
  }
  body.push(`  <rect x="4" y="4" width="32" height="130" rx="2" fill="none" stroke="#0f172a" stroke-width="0.95"/>`);

  return svgDoc(W, H, defs, body);
}

function buildPupukWagon() {
  const W = 38;
  const H = 112;
  const defs = [horizGrad('pearl', GRADS.pearlWhite)];
  const body = [];

  body.push(coupler(19, 1, false));
  body.push(coupler(19, 108, true));

  // Dark flatcar end sills
  body.push(`  <rect x="5.5" y="4" width="27" height="104" rx="1.2" fill="#1e293b" stroke="#0f172a" stroke-width="0.95"/>`);
  // Pitched off-white ribbed boxcar roof (x=5..33, y=7..105)
  body.push(`  <rect x="5" y="7" width="28" height="98" rx="1" fill="url(#pearl)" stroke="#0f172a" stroke-width="0.95"/>`);

  // Emerald-green (#15803d) outer side eaves
  body.push(cantrailEaves(5, 28, 7.6, 96.8, '#15803d', 2.2));

  // 10 transverse panel seams
  for (let i = 1; i <= 10; i++) {
    const sy = f(7 + (98 * i) / 11);
    body.push(`  <line x1="7.5" y1="${sy}" x2="30.5" y2="${sy}" stroke="#64748b" stroke-width="0.55"/>`);
  }
  // Central ridge seam
  body.push(`  <line x1="19" y1="7.5" x2="19" y2="104.5" stroke="#475569" stroke-width="0.85"/>`);
  body.push(`  <line x1="19.6" y1="7.5" x2="19.6" y2="104.5" stroke="#ffffff" stroke-width="0.5" stroke-opacity="0.7"/>`);
  // Center sliding door top track hints
  body.push(`  <rect x="5" y="49" width="1.2" height="14" fill="#0f172a"/>`);
  body.push(`  <rect x="31.8" y="49" width="1.2" height="14" fill="#0f172a"/>`);

  body.push(`  <rect x="5" y="7" width="28" height="98" rx="1" fill="none" stroke="#0f172a" stroke-width="0.95"/>`);
  return svgDoc(W, H, defs, body);
}

function buildTernakWagon() {
  const W = 38;
  const H = 112;
  const defs = [horizGrad('ochre', GRADS.ochreWood)];
  const body = [];

  body.push(coupler(19, 1, false));
  body.push(coupler(19, 108, true));

  body.push(`  <rect x="5.5" y="4" width="27" height="104" rx="1.2" fill="#1e293b" stroke="#0f172a" stroke-width="0.95"/>`);
  // Pitched weathered ochre-brown ventilated livestock roof (x=5..33, y=7..105)
  body.push(`  <rect x="5" y="7" width="28" height="98" rx="1" fill="url(#ochre)" stroke="#0f172a" stroke-width="0.95"/>`);

  // Slatted side vents along cantrails
  body.push(louverGrille(5.4, 8.5, 2.2, 95, true, 2.0, '#451a03', '#b45309'));
  body.push(louverGrille(30.4, 8.5, 2.2, 95, true, 2.0, '#451a03', '#b45309'));

  // 11 transverse plank/rib seams
  for (let i = 1; i <= 11; i++) {
    const sy = f(7 + (98 * i) / 12);
    body.push(`  <line x1="7.8" y1="${sy}" x2="30.2" y2="${sy}" stroke="#451a03" stroke-width="0.6"/>`);
    body.push(`  <line x1="7.8" y1="${f(sy + 0.6)}" x2="30.2" y2="${f(sy + 0.6)}" stroke="#f59e0b" stroke-width="0.35" stroke-opacity="0.4"/>`);
  }
  // Central ridge beam
  body.push(`  <rect x="18.2" y="7.5" width="1.6" height="97" fill="#78350f" stroke="#451a03" stroke-width="0.4"/>`);

  body.push(`  <rect x="5" y="7" width="28" height="98" rx="1" fill="none" stroke="#0f172a" stroke-width="0.95"/>`);
  return svgDoc(W, H, defs, body);
}

function buildDinasWagon() {
  const W = 40;
  const H = 132;
  const defs = [horizGrad('steel', GRADS.brushedSteel)];
  const body = [];

  body.push(bellows(12, 1, 16, 3));
  body.push(bellows(12, 128, 16, 3));

  body.push(`  <rect x="4" y="4" width="32" height="124" rx="2" fill="url(#steel)" stroke="#0f172a" stroke-width="0.95"/>`);

  // Continuous navy cantrail pinstripe
  body.push(cantrailEaves(4, 32, 5, 122, '#1e3a8a', 1.2));

  // Safety-yellow (#eab308) & navy-blue end hazard bands
  for (const [by, col] of [
    [6, '#eab308'],
    [15, '#1e3a8a'],
    [108, '#1e3a8a'],
    [117, '#eab308'],
  ]) {
    body.push(`  <rect x="4.5" y="${by}" width="2.2" height="8.5" rx="0.4" fill="${col}"/>`);
    body.push(`  <rect x="33.3" y="${by}" width="2.2" height="8.5" rx="0.4" fill="${col}"/>`);
  }

  // Roof equipment hatches & inspection vents
  body.push(hvacBayEnd(9.5, 10, 21, 18, true));
  body.push(`  <rect x="11" y="44" width="18" height="18" rx="1" fill="#94a3b8" stroke="#334155" stroke-width="0.6"/>`);
  body.push(louverGrille(12.5, 45.5, 15, 15, true, 1.8, '#334155', '#94a3b8'));
  body.push(`  <rect x="13" y="72" width="14" height="12" rx="1" fill="#cbd5e1" stroke="#475569" stroke-width="0.55"/>`);
  body.push(`  <circle cx="20" cy="78" r="3" fill="#475569" stroke="#1e293b" stroke-width="0.5"/>`);
  body.push(hvacBayEnd(9.5, 104, 21, 18, true));

  body.push(`  <rect x="4" y="4" width="32" height="124" rx="2" fill="none" stroke="#0f172a" stroke-width="0.95"/>`);
  return svgDoc(W, H, defs, body);
}

// ---------------------------------------------------------------------------
// Asset Manifest (ALL 51 Files)
// ---------------------------------------------------------------------------

const MANIFEST = [
  // 1. Whoosh (4)
  ['whoosh-head', () => buildWhooshEnd(false)],
  ['whoosh-tail', () => buildWhooshEnd(true)],
  ['whoosh-mid', () => buildWhooshMid(false)],
  ['whoosh-panto', () => buildWhooshMid(true)],

  // 2. KAI Locomotives (2)
  ['loco-cc206', () => buildCC206()],
  ['loco-cc201', () => buildCC201()],

  // 3. KAI Passenger Coaches (7)
  ['ssng-k1', () => buildSsngCoach('k1')],
  ['ssng-lux', () => buildSsngCoach('lux')],
  ['ssng-k3', () => buildSsngCoach('k3')],
  ['ssng-m1', () => buildSsngCoach('m1')],
  ['ssng-p', () => buildSsngCoach('p')],
  ['lokal-k3', () => buildLokalCoach(false)],
  ['lokal-kp3', () => buildLokalCoach(true)],

  // 4. KRL Commuter Line (8)
  ['krl-head', () => buildKrl('head', 'jabo')],
  ['krl-tail', () => buildKrl('tail', 'jabo')],
  ['krl-panto', () => buildKrl('panto', 'jabo')],
  ['krl-mid', () => buildKrl('mid', 'jabo')],
  ['krl-jogja-head', () => buildKrl('head', 'jogja')],
  ['krl-jogja-tail', () => buildKrl('tail', 'jogja')],
  ['krl-jogja-panto', () => buildKrl('panto', 'jogja')],
  ['krl-jogja-mid', () => buildKrl('mid', 'jogja')],

  // 5. MRT Jakarta & LRT (11)
  ['mrt-head', () => buildMrt('head')],
  ['mrt-tail', () => buildMrt('tail')],
  ['mrt-mid', () => buildMrt('mid')],
  ['lrt-jb-head', () => buildLrtJb('head')],
  ['lrt-jb-tail', () => buildLrtJb('tail')],
  ['lrt-jb-mid', () => buildLrtJb('mid')],
  ['lrt-jkt-head', () => buildLrtJkt('head')],
  ['lrt-jkt-tail', () => buildLrtJkt('tail')],
  ['lrt-plg-head', () => buildLrtPlg('head')],
  ['lrt-plg-tail', () => buildLrtPlg('tail')],
  ['lrt-plg-mid', () => buildLrtPlg('mid')],

  // 6. Airport Railink & Feeder (7)
  ['ea203-head', () => buildEa203('head')],
  ['ea203-tail', () => buildEa203('tail')],
  ['ea203-panto', () => buildEa203('panto')],
  ['ea203-mid', () => buildEa203('mid')],
  ['me204-head', () => buildMe204('head')],
  ['me204-tail', () => buildMe204('tail')],
  ['me204-mid', () => buildMe204('mid')],

  // 7. Freight Wagons (12)
  ['wagon-container-red', () => buildContainerWagon('red')],
  ['wagon-container-blue', () => buildContainerWagon('blue')],
  ['wagon-container-green', () => buildContainerWagon('green')],
  ['wagon-container-orange', () => buildContainerWagon('orange')],
  ['wagon-container-white', () => buildContainerWagon('white')],
  ['wagon-tanker-bbm', () => buildTankerBbm()],
  ['wagon-cement-hopper', () => buildCementHopper()],
  ['wagon-cement-silo', () => buildCementSilo()],
  ['wagon-parcel', () => buildParcelWagon()],
  ['wagon-pupuk', () => buildPupukWagon()],
  ['wagon-ternak', () => buildTernakWagon()],
  ['wagon-dinas', () => buildDinasWagon()],
];

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const expectedFiles = new Set();
  for (const [id, builder] of MANIFEST) {
    const filename = `${id}.svg`;
    expectedFiles.add(filename);
    const outPath = path.join(OUT_DIR, filename);
    const xml = builder();
    fs.writeFileSync(outPath, xml, 'utf8');
    fs.chmodSync(outPath, 0o644);
  }

  // Remove any stale files if present
  for (const existing of fs.readdirSync(OUT_DIR)) {
    if (!expectedFiles.has(existing)) {
      fs.unlinkSync(path.join(OUT_DIR, existing));
    }
  }

  console.log(`Generated ${MANIFEST.length} SVG assets in ${OUT_DIR}`);
}

main();
