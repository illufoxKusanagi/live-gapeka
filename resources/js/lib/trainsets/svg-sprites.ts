import type { Map as MapLibreMap } from 'maplibre-gl';
import {
    ALL_TRAIN_SPRITE_IDS,
    type CarUnitKind,
    type ConsistUnit,
    getMapSpriteUnits,
    type TrainConsistSpec,
    type TrainSpriteId,
} from './catalog';

const SVG_NS = 'http://www.w3.org/2000/svg';

const CONTAINER_PALETTE: ReadonlyArray<{ main: string; light: string; dark: string }> = [
    { main: '#dc2626', light: '#ef4444', dark: '#991b1b' }, // Red
    { main: '#2563eb', light: '#3b82f6', dark: '#1e40af' }, // Blue
    { main: '#16a34a', light: '#22c55e', dark: '#166534' }, // Green
    { main: '#ea580c', light: '#f97316', dark: '#9a3412' }, // Orange
    { main: '#e2e8f0', light: '#f8fafc', dark: '#94a3b8' }, // White
];

function escapeXml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function buildSharedDefs(idPrefix: string, includeShadow: boolean): string {
    const p = escapeXml(idPrefix);
    return `<defs>
        ${
            includeShadow
                ? `<filter id="${p}-shadow" x="-25%" y="-10%" width="150%" height="120%">
            <feDropShadow dx="0" dy="1" stdDeviation="1.15" flood-color="#020617" flood-opacity="0.72" />
        </filter>`
                : ''
        }
        <linearGradient id="${p}-steel" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#94a3b8" />
            <stop offset="22%" stop-color="#e2e8f0" />
            <stop offset="50%" stop-color="#f8fafc" />
            <stop offset="78%" stop-color="#e2e8f0" />
            <stop offset="100%" stop-color="#94a3b8" />
        </linearGradient>
        <linearGradient id="${p}-white-roof" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#cbd5e1" />
            <stop offset="20%" stop-color="#f1f5f9" />
            <stop offset="50%" stop-color="#ffffff" />
            <stop offset="80%" stop-color="#f1f5f9" />
            <stop offset="100%" stop-color="#cbd5e1" />
        </linearGradient>
        <linearGradient id="${p}-silver-roof" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#64748b" />
            <stop offset="20%" stop-color="#cbd5e1" />
            <stop offset="50%" stop-color="#e2e8f0" />
            <stop offset="80%" stop-color="#cbd5e1" />
            <stop offset="100%" stop-color="#64748b" />
        </linearGradient>
        <linearGradient id="${p}-tank" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#64748b" />
            <stop offset="18%" stop-color="#cbd5e1" />
            <stop offset="46%" stop-color="#ffffff" />
            <stop offset="74%" stop-color="#e2e8f0" />
            <stop offset="100%" stop-color="#475569" />
        </linearGradient>
        <linearGradient id="${p}-ochre" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#78350f" />
            <stop offset="22%" stop-color="#b45309" />
            <stop offset="50%" stop-color="#d97706" />
            <stop offset="78%" stop-color="#b45309" />
            <stop offset="100%" stop-color="#78350f" />
        </linearGradient>
    </defs>`;
}

function renderAcPod(cx: number, cy: number, podW: number, podH: number): string {
    const r = Math.max(0.6, Math.min(podW, podH) * 0.14);
    const fanR = Math.max(0.8, Math.min(podW * 0.16, podH * 0.34));
    return `
        <rect x="${(cx - podW / 2).toFixed(2)}" y="${(cy - podH / 2).toFixed(2)}" width="${podW.toFixed(2)}" height="${podH.toFixed(2)}" rx="${r.toFixed(2)}" fill="#cbd5e1" stroke="#334155" stroke-width="0.6" />
        <circle cx="${(cx - podW * 0.22).toFixed(2)}" cy="${cy.toFixed(2)}" r="${fanR.toFixed(2)}" fill="#334155" />
        <circle cx="${(cx + podW * 0.22).toFixed(2)}" cy="${cy.toFixed(2)}" r="${fanR.toFixed(2)}" fill="#334155" />
    `;
}

function renderPantograph(cx: number, cy: number, bayW: number, bayH: number): string {
    const x0 = cx - bayW / 2;
    const y0 = cy - bayH / 2;
    const armW = bayW * 0.36;
    const armH = bayH * 0.34;
    return `
        <rect x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${bayW.toFixed(2)}" height="${bayH.toFixed(2)}" rx="1" fill="#334155" stroke="#0f172a" stroke-width="0.6" />
        <line x1="${(cx - armW).toFixed(2)}" y1="${(cy - armH).toFixed(2)}" x2="${(cx + armW).toFixed(2)}" y2="${(cy + armH).toFixed(2)}" stroke="#e2e8f0" stroke-width="0.95" stroke-linecap="round" />
        <line x1="${(cx + armW).toFixed(2)}" y1="${(cy - armH).toFixed(2)}" x2="${(cx - armW).toFixed(2)}" y2="${(cy + armH).toFixed(2)}" stroke="#e2e8f0" stroke-width="0.95" stroke-linecap="round" />
        <line x1="${(cx - armW * 1.15).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(cx + armW * 1.15).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="#f8fafc" stroke-width="1.05" stroke-linecap="round" />
    `;
}

function renderTransverseRibs(
    x: number,
    y: number,
    w: number,
    h: number,
    count: number,
    color: string,
    opacity = 0.45,
): string {
    const lines: string[] = [];
    for (let i = 1; i <= count; i++) {
        const ry = y + (h * i) / (count + 1);
        lines.push(
            `<line x1="${(x + 1.2).toFixed(2)}" y1="${ry.toFixed(2)}" x2="${(x + w - 1.2).toFixed(2)}" y2="${ry.toFixed(2)}" stroke="${color}" stroke-width="0.55" stroke-opacity="${opacity}" />`,
        );
    }
    return lines.join('');
}

function renderNoseCab(
    x: number,
    y: number,
    w: number,
    h: number,
    fillUrl: string,
    stripeColor: string,
    isTail: boolean,
    taperDepthFactor: number,
    accentSecondColor?: string,
): string {
    const cx = x + w / 2;
    const taper = Math.min(w * 0.65, h * taperDepthFactor);
    const bodyPath = isTail
        ? `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h - taper} Q ${x + w} ${y + h} ${cx} ${y + h} Q ${x} ${y + h} ${x} ${y + h - taper} Z`
        : `M ${cx} ${y} Q ${x + w} ${y} ${x + w} ${y + taper} L ${x + w} ${y + h} L ${x} ${y + h} L ${x} ${y + taper} Q ${x} ${y} ${cx} ${y} Z`;

    const visorY = isTail ? y + h - taper * 0.62 : y + taper * 0.24;
    const visorH = Math.max(2.2, taper * 0.42);
    const visorW = w * 0.56;
    const stripeW = Math.max(1.5, w * 0.1);
    const stripeStartY = isTail ? y : y + taper * 0.48;
    const stripeEndY = isTail ? y + h - taper * 0.48 : y + h;

    return `
        <path d="${bodyPath}" fill="${fillUrl}" stroke="#0f172a" stroke-width="0.7" />
        <rect x="${(x + 0.8).toFixed(2)}" y="${stripeStartY.toFixed(2)}" width="${stripeW.toFixed(2)}" height="${Math.max(2, stripeEndY - stripeStartY).toFixed(2)}" rx="0.6" fill="${stripeColor}" />
        <rect x="${(x + w - 0.8 - stripeW).toFixed(2)}" y="${stripeStartY.toFixed(2)}" width="${stripeW.toFixed(2)}" height="${Math.max(2, stripeEndY - stripeStartY).toFixed(2)}" rx="0.6" fill="${stripeColor}" />
        ${
            accentSecondColor
                ? `<rect x="${(x + 0.8 + stripeW).toFixed(2)}" y="${stripeStartY.toFixed(2)}" width="${(stripeW * 0.55).toFixed(2)}" height="${Math.max(2, stripeEndY - stripeStartY).toFixed(2)}" fill="${accentSecondColor}" />
                   <rect x="${(x + w - 0.8 - stripeW * 1.55).toFixed(2)}" y="${stripeStartY.toFixed(2)}" width="${(stripeW * 0.55).toFixed(2)}" height="${Math.max(2, stripeEndY - stripeStartY).toFixed(2)}" fill="${accentSecondColor}" />`
                : ''
        }
        <rect x="${(cx - visorW / 2).toFixed(2)}" y="${visorY.toFixed(2)}" width="${visorW.toFixed(2)}" height="${visorH.toFixed(2)}" rx="${(visorH * 0.45).toFixed(2)}" fill="#0f172a" stroke="#475569" stroke-width="0.45" />
    `;
}

/**
 * Renders a single rolling stock unit in canonical VERTICAL orientation (nose pointing UP at -Y).
 */
export function renderUnitSvg(unit: ConsistUnit, x: number, y: number, w: number, h: number, idPrefix: string): string {
    const p = escapeXml(idPrefix);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const kind: CarUnitKind = unit.kind;
    const variant = unit.variant ?? 0;

    // 1. WHOOSH (KCIC400AF)
    if (kind === 'whoosh-head' || kind === 'whoosh-tail') {
        const isTail = kind === 'whoosh-tail';
        const taper = Math.min(w * 0.88, h * 0.56);
        const tipW = w * 0.18;
        const bodyPath = isTail
            ? `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h - taper} C ${x + w} ${y + h - taper * 0.3} ${cx + tipW} ${y + h} ${cx} ${y + h} C ${cx - tipW} ${y + h} ${x} ${y + h - taper * 0.3} ${x} ${y + h - taper} Z`
            : `M ${cx} ${y} C ${cx + tipW} ${y} ${x + w} ${y + taper * 0.3} ${x + w} ${y + taper} L ${x + w} ${y + h} L ${x} ${y + h} L ${x} ${y + taper} C ${x} ${y + taper * 0.3} ${cx - tipW} ${y} ${cx} ${y} Z`;
        const stripeW = Math.max(2, w * 0.15);
        const ribbonStart = isTail ? y : y + taper * 0.45;
        const ribbonEnd = isTail ? y + h - taper * 0.45 : y + h;
        const visorY = isTail ? y + h - taper * 0.65 : y + taper * 0.25;
        const visorH = Math.max(2.4, taper * 0.36);
        const acY = isTail ? y + h * 0.22 : y + h * 0.78;
        return `<g>
            <path d="${bodyPath}" fill="url(#${p}-white-roof)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.7).toFixed(2)}" y="${ribbonStart.toFixed(2)}" width="${stripeW.toFixed(2)}" height="${Math.max(2, ribbonEnd - ribbonStart).toFixed(2)}" rx="0.8" fill="#c81e1e" />
            <rect x="${(x + w - 0.7 - stripeW).toFixed(2)}" y="${ribbonStart.toFixed(2)}" width="${stripeW.toFixed(2)}" height="${Math.max(2, ribbonEnd - ribbonStart).toFixed(2)}" rx="0.8" fill="#c81e1e" />
            <rect x="${(cx - w * 0.26).toFixed(2)}" y="${visorY.toFixed(2)}" width="${(w * 0.52).toFixed(2)}" height="${visorH.toFixed(2)}" rx="${(visorH * 0.45).toFixed(2)}" fill="#0f172a" stroke="#64748b" stroke-width="0.45" />
            ${renderAcPod(cx, acY, w * 0.44, Math.min(4.2, h * 0.14))}
        </g>`;
    }

    if (kind === 'whoosh-panto' || kind === 'whoosh-mid') {
        const stripeW = Math.max(2, w * 0.14);
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.2" fill="url(#${p}-white-roof)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.7).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#c81e1e" />
            <rect x="${(x + w - 0.7 - stripeW).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#c81e1e" />
            ${renderAcPod(cx, y + h * 0.22, w * 0.44, Math.min(4, h * 0.16))}
            ${
                kind === 'whoosh-panto'
                    ? renderPantograph(cx, cy + h * 0.08, w * 0.48, Math.min(6.5, h * 0.34))
                    : renderAcPod(cx, y + h * 0.78, w * 0.44, Math.min(4, h * 0.16))
            }
        </g>`;
    }

    // 2. LOCOMOTIVES (CC 206 & CC 201)
    if (kind === 'loco-cc206') {
        const fanR = Math.max(1.5, Math.min(w * 0.15, h * 0.085));
        const stripeW = Math.max(1.6, w * 0.12);
        const cabH = Math.max(3, h * 0.19);
        const hoodW = w * 0.54;
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.2" fill="url(#${p}-white-roof)" stroke="#0f172a" stroke-width="0.75" />
            <rect x="${(x + 0.7).toFixed(2)}" y="${(y + 1.2).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 2.4).toFixed(2)}" rx="0.6" fill="#f97316" />
            <rect x="${(x + w - 0.7 - stripeW).toFixed(2)}" y="${(y + 1.2).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 2.4).toFixed(2)}" rx="0.6" fill="#f97316" />
            <rect x="${(x + 0.7 + stripeW).toFixed(2)}" y="${(y + 2.2).toFixed(2)}" width="${(stripeW * 0.55).toFixed(2)}" height="${(h - 4.4).toFixed(2)}" fill="#1e3a8a" />
            <rect x="${(x + w - 0.7 - stripeW * 1.55).toFixed(2)}" y="${(y + 2.2).toFixed(2)}" width="${(stripeW * 0.55).toFixed(2)}" height="${(h - 4.4).toFixed(2)}" fill="#1e3a8a" />
            <!-- Front & Rear Panoramic Windshields -->
            <rect x="${(cx - w * 0.34).toFixed(2)}" y="${(y + 1.1).toFixed(2)}" width="${(w * 0.68).toFixed(2)}" height="${(cabH * 0.55).toFixed(2)}" rx="0.8" fill="#0f172a" />
            <rect x="${(cx - w * 0.34).toFixed(2)}" y="${(y + h - 1.1 - cabH * 0.55).toFixed(2)}" width="${(w * 0.68).toFixed(2)}" height="${(cabH * 0.55).toFixed(2)}" rx="0.8" fill="#0f172a" />
            <!-- Raised Central Diesel Engine Deck -->
            <rect x="${(cx - hoodW / 2).toFixed(2)}" y="${(y + cabH + 0.6).toFixed(2)}" width="${hoodW.toFixed(2)}" height="${(h - cabH * 2 - 1.2).toFixed(2)}" rx="1" fill="#475569" stroke="#1e293b" stroke-width="0.5" />
            <!-- Dual Radiator Fan Grilles -->
            <circle cx="${(cx - hoodW * 0.21).toFixed(2)}" cy="${(y + h * 0.42).toFixed(2)}" r="${fanR.toFixed(2)}" fill="#0f172a" stroke="#94a3b8" stroke-width="0.45" />
            <circle cx="${(cx + hoodW * 0.21).toFixed(2)}" cy="${(y + h * 0.42).toFixed(2)}" r="${fanR.toFixed(2)}" fill="#0f172a" stroke="#94a3b8" stroke-width="0.45" />
            <!-- Exhaust Stack -->
            <rect x="${(cx - hoodW * 0.24).toFixed(2)}" y="${(y + h * 0.58).toFixed(2)}" width="${(hoodW * 0.48).toFixed(2)}" height="${Math.max(2, h * 0.14).toFixed(2)}" rx="0.6" fill="#1e293b" stroke="#94a3b8" stroke-width="0.4" />
        </g>`;
    }

    if (kind === 'loco-cc201') {
        const stripeW = Math.max(1.5, w * 0.11);
        const longHoodW = w * 0.52;
        const fanR = Math.max(1.4, Math.min(w * 0.16, h * 0.09));
        return `<g>
            <rect x="${(x + 0.6).toFixed(2)}" y="${y}" width="${(w - 1.2).toFixed(2)}" height="${h}" rx="1.8" fill="url(#${p}-silver-roof)" stroke="#0f172a" stroke-width="0.75" />
            <rect x="${(x + 0.9).toFixed(2)}" y="${(y + 1.2).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 2.4).toFixed(2)}" fill="#f97316" />
            <rect x="${(x + w - 0.9 - stripeW).toFixed(2)}" y="${(y + 1.2).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 2.4).toFixed(2)}" fill="#f97316" />
            <rect x="${(x + 0.9 + stripeW).toFixed(2)}" y="${(y + 1.5).toFixed(2)}" width="${(stripeW * 0.55).toFixed(2)}" height="${(h - 3).toFixed(2)}" fill="#1e3a8a" />
            <rect x="${(x + w - 0.9 - stripeW * 1.55).toFixed(2)}" y="${(y + 1.5).toFixed(2)}" width="${(stripeW * 0.55).toFixed(2)}" height="${(h - 3).toFixed(2)}" fill="#1e3a8a" />
            <!-- Cab at front (+short nose) -->
            <rect x="${(cx - w * 0.36).toFixed(2)}" y="${(y + h * 0.14).toFixed(2)}" width="${(w * 0.72).toFixed(2)}" height="${Math.max(2.5, h * 0.17).toFixed(2)}" rx="0.8" fill="#cbd5e1" stroke="#334155" stroke-width="0.5" />
            <rect x="${(cx - w * 0.32).toFixed(2)}" y="${(y + h * 0.14).toFixed(2)}" width="${(w * 0.64).toFixed(2)}" height="${Math.max(1.5, h * 0.08).toFixed(2)}" rx="0.4" fill="#0f172a" />
            <!-- Narrow Long Radiator Hood -->
            <rect x="${(cx - longHoodW / 2).toFixed(2)}" y="${(y + h * 0.33).toFixed(2)}" width="${longHoodW.toFixed(2)}" height="${(h * 0.62).toFixed(2)}" rx="0.8" fill="#475569" stroke="#1e293b" stroke-width="0.5" />
            <circle cx="${cx.toFixed(2)}" cy="${(y + h * 0.76).toFixed(2)}" r="${fanR.toFixed(2)}" fill="#0f172a" stroke="#94a3b8" stroke-width="0.45" />
            <rect x="${(cx - longHoodW * 0.28).toFixed(2)}" y="${(y + h * 0.45).toFixed(2)}" width="${(longHoodW * 0.56).toFixed(2)}" height="${Math.max(1.8, h * 0.12).toFixed(2)}" rx="0.5" fill="#1e293b" />
        </g>`;
    }

    // 3. KAI SSNG & LOKAL COACHES
    if (
        kind === 'ssng-k1' ||
        kind === 'ssng-lux' ||
        kind === 'ssng-m1' ||
        kind === 'ssng-k3' ||
        kind === 'ssng-p' ||
        kind === 'lokal-k3' ||
        kind === 'lokal-kp3'
    ) {
        const isLokal = kind === 'lokal-k3' || kind === 'lokal-kp3';
        const stripeW = Math.max(1.3, w * 0.09);
        const edgeColor =
            kind === 'ssng-lux'
                ? '#d97706'
                : kind === 'ssng-k1'
                  ? '#1d4ed8'
                  : kind === 'ssng-m1'
                    ? '#0284c7'
                    : kind === 'ssng-k3' || isLokal
                      ? '#ea580c'
                      : '#475569';
        const roofGrad = isLokal ? `url(#${p}-white-roof)` : `url(#${p}-steel)`;

        let middleDetail = '';
        if (kind === 'ssng-m1') {
            middleDetail = `
                <rect x="${(cx - w * 0.22).toFixed(2)}" y="${(cy - h * 0.14).toFixed(2)}" width="${(w * 0.44).toFixed(2)}" height="${(h * 0.28).toFixed(2)}" rx="0.8" fill="#94a3b8" stroke="#334155" stroke-width="0.5" />
                <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${Math.max(1, Math.min(w, h) * 0.08).toFixed(2)}" fill="#1e293b" />
            `;
        } else if (kind === 'ssng-p' || kind === 'lokal-kp3') {
            const ventW = w * 0.5;
            const ventH = Math.max(1.4, h * 0.12);
            const startY = kind === 'lokal-kp3' ? y + h * 0.48 : y + h * 0.26;
            middleDetail = `
                <rect x="${(cx - ventW / 2).toFixed(2)}" y="${startY.toFixed(2)}" width="${ventW.toFixed(2)}" height="${ventH.toFixed(2)}" rx="0.5" fill="#1e293b" stroke="#64748b" stroke-width="0.4" />
                <rect x="${(cx - ventW / 2).toFixed(2)}" y="${(startY + ventH + 1.4).toFixed(2)}" width="${ventW.toFixed(2)}" height="${ventH.toFixed(2)}" rx="0.5" fill="#1e293b" stroke="#64748b" stroke-width="0.4" />
                <rect x="${(cx - ventW / 2).toFixed(2)}" y="${(startY + (ventH + 1.4) * 2).toFixed(2)}" width="${ventW.toFixed(2)}" height="${ventH.toFixed(2)}" rx="0.5" fill="#1e293b" stroke="#64748b" stroke-width="0.4" />
            `;
        } else if (kind === 'ssng-lux') {
            middleDetail = `
                <rect x="${(cx - w * 0.24).toFixed(2)}" y="${(cy - h * 0.16).toFixed(2)}" width="${(w * 0.48).toFixed(2)}" height="${(h * 0.32).toFixed(2)}" rx="0.8" fill="#fef3c7" fill-opacity="0.7" stroke="#b45309" stroke-width="0.5" />
            `;
        }

        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.1" fill="${roofGrad}" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="${edgeColor}" />
            <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="${edgeColor}" />
            ${kind !== 'ssng-p' ? renderAcPod(cx, y + h * 0.17, w * 0.44, Math.min(3.8, h * 0.16)) : ''}
            ${kind !== 'ssng-p' && kind !== 'lokal-kp3' ? renderAcPod(cx, y + h * 0.83, w * 0.44, Math.min(3.8, h * 0.16)) : ''}
            ${middleDetail}
        </g>`;
    }

    // 4. KRL JABODETABEK & JOGJA
    if (
        kind === 'krl-head' ||
        kind === 'krl-panto' ||
        kind === 'krl-mid' ||
        kind === 'krl-tail' ||
        kind === 'krl-jogja-head' ||
        kind === 'krl-jogja-panto' ||
        kind === 'krl-jogja-mid' ||
        kind === 'krl-jogja-tail'
    ) {
        const isJogja = kind.startsWith('krl-jogja');
        const primary = isJogja ? '#b91c1c' : '#dc2626';
        const secondary = isJogja ? '#f59e0b' : '#eab308';
        const isHead = kind === 'krl-head' || kind === 'krl-jogja-head';
        const isTail = kind === 'krl-tail' || kind === 'krl-jogja-tail';
        const isPanto = kind === 'krl-panto' || kind === 'krl-jogja-panto';
        const stripeW = Math.max(1.3, w * 0.09);

        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="url(#${p}-silver-roof)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.4).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 0.8).toFixed(2)}" fill="${primary}" />
            <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + 0.4).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 0.8).toFixed(2)}" fill="${primary}" />
            ${
                isHead
                    ? `<rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${(w - 1.2).toFixed(2)}" height="${Math.max(2, h * 0.14).toFixed(2)}" rx="0.6" fill="${primary}" />
                       <rect x="${(cx - w * 0.34).toFixed(2)}" y="${(y + 0.8).toFixed(2)}" width="${(w * 0.68).toFixed(2)}" height="${Math.max(1.5, h * 0.08).toFixed(2)}" rx="0.4" fill="#0f172a" />
                       <rect x="${(x + 0.8).toFixed(2)}" y="${(y + h * 0.15).toFixed(2)}" width="${(w - 1.6).toFixed(2)}" height="1.1" fill="${secondary}" />`
                    : ''
            }
            ${
                isTail
                    ? `<rect x="${(x + 0.6).toFixed(2)}" y="${(y + h - 0.5 - Math.max(2, h * 0.14)).toFixed(2)}" width="${(w - 1.2).toFixed(2)}" height="${Math.max(2, h * 0.14).toFixed(2)}" rx="0.6" fill="${primary}" />
                       <rect x="${(cx - w * 0.34).toFixed(2)}" y="${(y + h - 0.8 - Math.max(1.5, h * 0.08)).toFixed(2)}" width="${(w * 0.68).toFixed(2)}" height="${Math.max(1.5, h * 0.08).toFixed(2)}" rx="0.4" fill="#0f172a" />
                       <rect x="${(x + 0.8).toFixed(2)}" y="${(y + h * 0.85 - 1.1).toFixed(2)}" width="${(w - 1.6).toFixed(2)}" height="1.1" fill="${secondary}" />`
                    : ''
            }
            ${renderAcPod(cx, isPanto ? y + h * 0.66 : cy, w * 0.48, Math.min(4.8, h * 0.24))}
            ${isPanto ? renderPantograph(cx, y + h * 0.24, w * 0.48, Math.min(5.5, h * 0.3)) : ''}
        </g>`;
    }

    // 5. MRT RATANGGA
    if (kind === 'mrt-head' || kind === 'mrt-mid' || kind === 'mrt-tail') {
        const stripeW = Math.max(1.4, w * 0.1);
        if (kind === 'mrt-head' || kind === 'mrt-tail') {
            const isTail = kind === 'mrt-tail';
            return `<g>
                ${renderNoseCab(x, y, w, h, `url(#${p}-steel)`, '#0d9488', isTail, 0.26)}
                ${renderAcPod(cx, isTail ? y + h * 0.28 : y + h * 0.72, w * 0.44, Math.min(4.2, h * 0.18))}
            </g>`;
        }
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.1" fill="url(#${p}-steel)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#0d9488" />
            <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#0d9488" />
            ${renderAcPod(cx, y + h * 0.26, w * 0.44, Math.min(4, h * 0.18))}
            ${renderAcPod(cx, y + h * 0.74, w * 0.44, Math.min(4, h * 0.18))}
        </g>`;
    }

    // 6. LRT JABODEBEK / JAKARTA / SUMSEL
    if (kind === 'lrt-jb-head' || kind === 'lrt-jb-mid' || kind === 'lrt-jb-tail') {
        const stripeW = Math.max(1.4, w * 0.1);
        if (kind === 'lrt-jb-head' || kind === 'lrt-jb-tail') {
            const isTail = kind === 'lrt-jb-tail';
            return `<g>
                ${renderNoseCab(x, y, w, h, `url(#${p}-white-roof)`, '#9f1239', isTail, 0.34, '#334155')}
                ${renderAcPod(cx, isTail ? y + h * 0.26 : y + h * 0.74, w * 0.42, Math.min(4, h * 0.18))}
            </g>`;
        }
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.1" fill="url(#${p}-white-roof)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#9f1239" />
            <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#9f1239" />
            ${renderAcPod(cx, y + h * 0.26, w * 0.42, Math.min(3.8, h * 0.18))}
            ${renderAcPod(cx, y + h * 0.74, w * 0.42, Math.min(3.8, h * 0.18))}
        </g>`;
    }

    if (kind === 'lrt-jkt-head' || kind === 'lrt-jkt-tail') {
        const isTail = kind === 'lrt-jkt-tail';
        const taper = Math.min(w * 0.65, h * 0.32);
        const bodyPath = isTail
            ? `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h - taper} Q ${x + w} ${y + h} ${cx} ${y + h} Q ${x} ${y + h} ${x} ${y + h - taper} Z`
            : `M ${cx} ${y} Q ${x + w} ${y} ${x + w} ${y + taper} L ${x + w} ${y + h} L ${x} ${y + h} L ${x} ${y + taper} Q ${x} ${y} ${cx} ${y} Z`;
        const visorY = isTail ? y + h - taper * 0.62 : y + taper * 0.22;
        const visorH = Math.max(2.2, taper * 0.42);
        return `<g>
            <path d="${bodyPath}" fill="#dc2626" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(cx - w * 0.26).toFixed(2)}" y="${(isTail ? y + 1 : y + taper * 0.6).toFixed(2)}" width="${(w * 0.52).toFixed(2)}" height="${(h - taper * 0.7 - 1).toFixed(2)}" rx="1" fill="#ef4444" />
            <rect x="${(cx - w * 0.28).toFixed(2)}" y="${visorY.toFixed(2)}" width="${(w * 0.56).toFixed(2)}" height="${visorH.toFixed(2)}" rx="${(visorH * 0.45).toFixed(2)}" fill="#0f172a" stroke="#e2e8f0" stroke-width="0.45" />
            ${renderAcPod(cx, isTail ? y + h * 0.28 : y + h * 0.72, w * 0.42, Math.min(4, h * 0.18))}
        </g>`;
    }

    if (kind === 'lrt-plg-head' || kind === 'lrt-plg-mid' || kind === 'lrt-plg-tail') {
        const stripeW = Math.max(1.4, w * 0.1);
        if (kind === 'lrt-plg-head' || kind === 'lrt-plg-tail') {
            const isTail = kind === 'lrt-plg-tail';
            return `<g>
                ${renderNoseCab(x, y, w, h, `url(#${p}-white-roof)`, '#dc2626', isTail, 0.34, '#1d4ed8')}
                ${renderAcPod(cx, isTail ? y + h * 0.26 : y + h * 0.74, w * 0.42, Math.min(4, h * 0.18))}
            </g>`;
        }
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.1" fill="url(#${p}-white-roof)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#dc2626" />
            <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#1d4ed8" />
            ${renderAcPod(cx, y + h * 0.28, w * 0.42, Math.min(3.8, h * 0.18))}
            ${renderAcPod(cx, y + h * 0.72, w * 0.42, Math.min(3.8, h * 0.18))}
        </g>`;
    }

    // 7. AIRPORT EA203 (RAILINK) & ME204 (FEEDER / YIA)
    if (kind === 'ea203-head' || kind === 'ea203-panto' || kind === 'ea203-mid' || kind === 'ea203-tail') {
        const stripeW = Math.max(1.4, w * 0.1);
        if (kind === 'ea203-head' || kind === 'ea203-tail') {
            const isTail = kind === 'ea203-tail';
            return `<g>
                ${renderNoseCab(x, y, w, h, `url(#${p}-white-roof)`, '#1e3a8a', isTail, 0.3, '#f97316')}
                ${renderAcPod(cx, isTail ? y + h * 0.28 : y + h * 0.72, w * 0.42, Math.min(3.8, h * 0.18))}
            </g>`;
        }
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.1" fill="url(#${p}-white-roof)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#1e3a8a" />
            <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#1e3a8a" />
            ${
                kind === 'ea203-panto'
                    ? `${renderPantograph(cx, y + h * 0.3, w * 0.48, Math.min(5.5, h * 0.3))}
                       ${renderAcPod(cx, y + h * 0.74, w * 0.42, Math.min(3.8, h * 0.18))}`
                    : `${renderAcPod(cx, y + h * 0.25, w * 0.42, Math.min(3.8, h * 0.18))}
                       ${renderAcPod(cx, y + h * 0.75, w * 0.42, Math.min(3.8, h * 0.18))}`
            }
        </g>`;
    }

    if (kind === 'me204-head' || kind === 'me204-mid' || kind === 'me204-tail') {
        const stripeW = Math.max(1.4, w * 0.1);
        if (kind === 'me204-head' || kind === 'me204-tail') {
            const isTail = kind === 'me204-tail';
            return `<g>
                ${renderNoseCab(x, y, w, h, `url(#${p}-white-roof)`, '#ea580c', isTail, 0.32, '#1e3a8a')}
                ${renderAcPod(cx, isTail ? y + h * 0.28 : y + h * 0.72, w * 0.44, Math.min(4, h * 0.18))}
            </g>`;
        }
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.1" fill="url(#${p}-white-roof)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#1e3a8a" />
            <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#1e3a8a" />
            ${renderAcPod(cx, y + h * 0.26, w * 0.46, Math.min(4, h * 0.18))}
            ${renderAcPod(cx, y + h * 0.74, w * 0.46, Math.min(4, h * 0.18))}
        </g>`;
    }

    // 8. FREIGHT WAGONS
    if (kind === 'wagon-container') {
        const pal = CONTAINER_PALETTE[variant % CONTAINER_PALETTE.length];
        const padY = Math.max(1.3, h * 0.08);
        const padX = Math.max(1.1, w * 0.07);
        const cw = w - padX * 2;
        const ch = h - padY * 2;
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="0.8" fill="#1e293b" stroke="#0f172a" stroke-width="0.65" />
            <rect x="${(x + padX).toFixed(2)}" y="${(y + padY).toFixed(2)}" width="${cw.toFixed(2)}" height="${ch.toFixed(2)}" rx="0.6" fill="${pal.main}" stroke="${pal.dark}" stroke-width="0.6" />
            <rect x="${(x + padX + cw * 0.22).toFixed(2)}" y="${(y + padY + 0.4).toFixed(2)}" width="${(cw * 0.56).toFixed(2)}" height="${(ch - 0.8).toFixed(2)}" fill="${pal.light}" fill-opacity="0.32" />
            ${renderTransverseRibs(x + padX, y + padY, cw, ch, Math.max(4, Math.round(ch / 5)), pal.dark, 0.55)}
        </g>`;
    }

    if (kind === 'wagon-tanker-bbm') {
        const padY = Math.max(1.5, h * 0.1);
        const padX = Math.max(1.6, w * 0.11);
        const tw = w - padX * 2;
        const th = h - padY * 2;
        const rx = tw * 0.46;
        const hatchR = Math.max(1.3, Math.min(tw * 0.19, th * 0.12));
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="0.8" fill="#1e293b" stroke="#0f172a" stroke-width="0.65" />
            <!-- End Walkway Grates -->
            <line x1="${(x + 2).toFixed(2)}" y1="${(y + 1.1).toFixed(2)}" x2="${(x + w - 2).toFixed(2)}" y2="${(y + 1.1).toFixed(2)}" stroke="#64748b" stroke-width="0.7" />
            <line x1="${(x + 2).toFixed(2)}" y1="${(y + h - 1.1).toFixed(2)}" x2="${(x + w - 2).toFixed(2)}" y2="${(y + h - 1.1).toFixed(2)}" stroke="#64748b" stroke-width="0.7" />
            <!-- 3D Cylindrical Tank Drum -->
            <rect x="${(x + padX).toFixed(2)}" y="${(y + padY).toFixed(2)}" width="${tw.toFixed(2)}" height="${th.toFixed(2)}" rx="${rx.toFixed(2)}" fill="url(#${p}-tank)" stroke="#334155" stroke-width="0.65" />
            <!-- Pertamina Red/Blue/Green Corner Livery Marks -->
            <rect x="${(x + padX + 0.8).toFixed(2)}" y="${(y + padY + th * 0.16).toFixed(2)}" width="${(tw * 0.22).toFixed(2)}" height="1.5" fill="#dc2626" />
            <rect x="${(x + padX + 0.8).toFixed(2)}" y="${(y + padY + th * 0.16 + 1.5).toFixed(2)}" width="${(tw * 0.22).toFixed(2)}" height="1.3" fill="#2563eb" />
            <rect x="${(x + padX + tw - 0.8 - tw * 0.22).toFixed(2)}" y="${(y + padY + th * 0.72).toFixed(2)}" width="${(tw * 0.22).toFixed(2)}" height="1.4" fill="#16a34a" />
            <!-- Top Catwalk & Center Manway Hatch -->
            <rect x="${(cx - tw * 0.1).toFixed(2)}" y="${(y + padY + 1).toFixed(2)}" width="${(tw * 0.2).toFixed(2)}" height="${(th - 2).toFixed(2)}" fill="#475569" fill-opacity="0.5" />
            <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${hatchR.toFixed(2)}" fill="#94a3b8" stroke="#1e293b" stroke-width="0.6" />
        </g>`;
    }

    if (kind === 'wagon-cement') {
        if (variant % 2 === 1) {
            // Twin Silo Flatcar
            const siloW = w * 0.66;
            const siloH = (h - 4.5) / 2;
            const hatchR = Math.max(1.2, Math.min(siloW * 0.18, siloH * 0.22));
            return `<g>
                <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="0.8" fill="#1e293b" stroke="#0f172a" stroke-width="0.65" />
                <rect x="${(cx - siloW / 2).toFixed(2)}" y="${(y + 1.4).toFixed(2)}" width="${siloW.toFixed(2)}" height="${siloH.toFixed(2)}" rx="${(siloW * 0.36).toFixed(2)}" fill="url(#${p}-white-roof)" stroke="#475569" stroke-width="0.6" />
                <circle cx="${cx.toFixed(2)}" cy="${(y + 1.4 + siloH / 2).toFixed(2)}" r="${hatchR.toFixed(2)}" fill="#475569" />
                <rect x="${(cx - siloW / 2).toFixed(2)}" y="${(y + h - 1.4 - siloH).toFixed(2)}" width="${siloW.toFixed(2)}" height="${siloH.toFixed(2)}" rx="${(siloW * 0.36).toFixed(2)}" fill="url(#${p}-white-roof)" stroke="#475569" stroke-width="0.6" />
                <circle cx="${cx.toFixed(2)}" cy="${(y + h - 1.4 - siloH / 2).toFixed(2)}" r="${hatchR.toFixed(2)}" fill="#475569" />
            </g>`;
        }
        // Hopper Wagon
        const hatchR = Math.max(1.2, Math.min(w * 0.15, h * 0.08));
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="0.9" fill="url(#${p}-silver-roof)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(cx - w * 0.28).toFixed(2)}" y="${(y + 1.5).toFixed(2)}" width="${(w * 0.56).toFixed(2)}" height="${(h - 3).toFixed(2)}" rx="0.6" fill="#64748b" stroke="#334155" stroke-width="0.5" />
            <circle cx="${cx.toFixed(2)}" cy="${(y + h * 0.25).toFixed(2)}" r="${hatchR.toFixed(2)}" fill="#cbd5e1" stroke="#1e293b" stroke-width="0.5" />
            <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${hatchR.toFixed(2)}" fill="#cbd5e1" stroke="#1e293b" stroke-width="0.5" />
            <circle cx="${cx.toFixed(2)}" cy="${(y + h * 0.75).toFixed(2)}" r="${hatchR.toFixed(2)}" fill="#cbd5e1" stroke="#1e293b" stroke-width="0.5" />
        </g>`;
    }

    if (kind === 'wagon-parcel') {
        const stripeW = Math.max(1.5, w * 0.11);
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="url(#${p}-steel)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h * 0.45).toFixed(2)}" fill="#f97316" />
            <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h * 0.45).toFixed(2)}" fill="#f97316" />
            <rect x="${(x + 0.6).toFixed(2)}" y="${(y + h * 0.55).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h * 0.45 - 0.5).toFixed(2)}" fill="#1e3a8a" />
            <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + h * 0.55).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h * 0.45 - 0.5).toFixed(2)}" fill="#1e3a8a" />
            ${renderTransverseRibs(x + stripeW + 1, y + 1, w - (stripeW + 1) * 2, h - 2, 4, '#64748b', 0.4)}
        </g>`;
    }

    if (kind === 'wagon-pupuk') {
        const stripeW = Math.max(1.4, w * 0.1);
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="0.9" fill="url(#${p}-white-roof)" stroke="#0f172a" stroke-width="0.7" />
            <rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#16a34a" />
            <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#16a34a" />
            ${renderTransverseRibs(x + stripeW + 1, y + 1, w - (stripeW + 1) * 2, h - 2, 5, '#94a3b8', 0.5)}
        </g>`;
    }

    if (kind === 'wagon-ternak') {
        return `<g>
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="0.9" fill="url(#${p}-ochre)" stroke="#0f172a" stroke-width="0.7" />
            <line x1="${cx.toFixed(2)}" y1="${(y + 1).toFixed(2)}" x2="${cx.toFixed(2)}" y2="${(y + h - 1).toFixed(2)}" stroke="#451a03" stroke-width="0.8" />
            ${renderTransverseRibs(x + 1, y + 1, w - 2, h - 2, 5, '#451a03', 0.55)}
        </g>`;
    }

    // wagon-dinas fallback
    const stripeW = Math.max(1.4, w * 0.1);
    return `<g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="#eab308" stroke="#0f172a" stroke-width="0.7" />
        <rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#1e3a8a" />
        <rect x="${(x + w - 0.6 - stripeW).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${stripeW.toFixed(2)}" height="${(h - 1).toFixed(2)}" fill="#1e3a8a" />
        ${renderAcPod(cx, cy, w * 0.44, Math.min(4, h * 0.2))}
    </g>`;
}

function getMapUnitLength(kind: CarUnitKind): number {
    if (kind === 'loco-cc206' || kind === 'loco-cc201' || kind === 'whoosh-head' || kind === 'whoosh-tail') {
        return 19;
    }
    return 16;
}

function getInspectorUnitLength(kind: CarUnitKind): number {
    if (kind === 'loco-cc206' || kind === 'loco-cc201' || kind === 'whoosh-head' || kind === 'whoosh-tail') {
        return 58;
    }
    return 50;
}

export function buildMapSpriteSvg(spriteId: TrainSpriteId): { svg: string; width: number; height: number } {
    const units = getMapSpriteUnits(spriteId);
    const width = 30;
    const bodyWidth = 20;
    const sideMargin = 5;
    const topMargin = 5;
    const gap = 2;
    const idPrefix = `map-${spriteId}`;

    let cursorY = topMargin;
    const parts: string[] = [];

    for (let i = 0; i < units.length; i++) {
        const unit = units[i];
        const unitLen = getMapUnitLength(unit.kind);
        if (i > 0) {
            parts.push(
                `<rect x="${(sideMargin + bodyWidth * 0.25).toFixed(2)}" y="${(cursorY - gap).toFixed(2)}" width="${(bodyWidth * 0.5).toFixed(2)}" height="${gap}" fill="#1e293b" />`,
            );
        }
        parts.push(renderUnitSvg(unit, sideMargin, cursorY, bodyWidth, unitLen, idPrefix));
        cursorY += unitLen + gap;
    }

    const totalHeight = cursorY - gap + topMargin;
    const svg = `<svg xmlns="${SVG_NS}" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}">
        ${buildSharedDefs(idPrefix, true)}
        <g filter="url(#${escapeXml(idPrefix)}-shadow)">
            ${parts.join('')}
        </g>
    </svg>`;

    return { svg, width, height: totalHeight };
}

export function buildInspectorConsistSvg(
    consist: TrainConsistSpec,
    idPrefix: string,
): { svgMarkup: string; dataUri: string; width: number; height: number } {
    const carThickness = 28;
    const gap = 5;
    const padX = 14;
    const topPad = 12;
    const labelBottomPad = 20;

    // Order left-to-right so index 0 (leading locomotive/nose) is on the RIGHT facing RIGHT →
    const ordered = [...consist.fullUnits].reverse();
    const totalCarsWidth =
        ordered.reduce((sum, u) => sum + getInspectorUnitLength(u.kind), 0) + Math.max(0, ordered.length - 1) * gap;
    const width = Math.max(180, padX * 2 + totalCarsWidth);
    const height = topPad + carThickness + labelBottomPad;

    // Subtle rail track + sleepers behind the train
    const railTopY = topPad + 6;
    const railBotY = topPad + carThickness - 6;
    const sleepers: string[] = [];
    for (let sx = 6; sx < width - 4; sx += 11) {
        sleepers.push(
            `<line x1="${sx}" y1="${topPad + 2}" x2="${sx}" y2="${topPad + carThickness - 2}" stroke="#64748b" stroke-opacity="0.22" stroke-width="2" />`,
        );
    }

    let cursorX = padX;
    const unitParts: string[] = [];
    const labelParts: string[] = [];

    for (let i = 0; i < ordered.length; i++) {
        const unit = ordered[i];
        const unitLen = getInspectorUnitLength(unit.kind);
        if (i > 0) {
            unitParts.push(
                `<rect x="${(cursorX - gap).toFixed(2)}" y="${(topPad + carThickness * 0.25).toFixed(2)}" width="${gap}" height="${(carThickness * 0.5).toFixed(2)}" fill="#334155" />`,
            );
        }
        // Rotate canonical vertical unit +90° clockwise so top (-Y) nose faces RIGHT (+X)
        unitParts.push(
            `<g transform="translate(${(cursorX + unitLen).toFixed(2)}, ${topPad}) rotate(90)">${renderUnitSvg(unit, 0, 0, carThickness, unitLen, idPrefix)}</g>`,
        );
        labelParts.push(
            `<text x="${(cursorX + unitLen / 2).toFixed(2)}" y="${topPad + carThickness + 13}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="9" font-weight="600" fill="#64748b">${escapeXml(unit.code)}</text>`,
        );
        cursorX += unitLen + gap;
    }

    const svgMarkup = `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        ${buildSharedDefs(idPrefix, false)}
        <g aria-hidden="true">
            ${sleepers.join('')}
            <line x1="2" y1="${railTopY}" x2="${width - 2}" y2="${railTopY}" stroke="#64748b" stroke-opacity="0.34" stroke-width="1.2" />
            <line x1="2" y1="${railBotY}" x2="${width - 2}" y2="${railBotY}" stroke="#64748b" stroke-opacity="0.34" stroke-width="1.2" />
        </g>
        <g>${unitParts.join('')}</g>
        <g>${labelParts.join('')}</g>
    </svg>`;

    const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
    return { svgMarkup, dataUri, width, height };
}

const PIXEL_RATIO = 2;
const rasterCache = new Map<TrainSpriteId, Promise<ImageData | null>>();

function rasterizeSpriteToImageData(spriteId: TrainSpriteId): Promise<ImageData | null> {
    if (typeof document === 'undefined') return Promise.resolve(null);
    const cached = rasterCache.get(spriteId);
    if (cached) return cached;

    const promise = new Promise<ImageData | null>((resolve) => {
        const { svg, width, height } = buildMapSpriteSvg(spriteId);
        const img = new Image();
        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = width * PIXEL_RATIO;
                canvas.height = height * PIXEL_RATIO;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(null);
                    return;
                }
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(ctx.getImageData(0, 0, canvas.width, canvas.height));
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });

    rasterCache.set(spriteId, promise);
    return promise;
}

export async function registerAllTrainSprites(map: MapLibreMap, isDisposed: () => boolean): Promise<void> {
    await Promise.all(
        ALL_TRAIN_SPRITE_IDS.map(async (spriteId) => {
            const imageData = await rasterizeSpriteToImageData(spriteId);
            if (!imageData || isDisposed() || map.hasImage(spriteId)) return;
            map.addImage(spriteId, imageData, { pixelRatio: PIXEL_RATIO });
        }),
    );
}

const SPRITE_ID_SET: ReadonlySet<string> = new Set(ALL_TRAIN_SPRITE_IDS);

export async function ensureTrainSprite(map: MapLibreMap, spriteId: string): Promise<void> {
    if (!SPRITE_ID_SET.has(spriteId) || map.hasImage(spriteId)) return;
    const typedId = spriteId as TrainSpriteId;
    const imageData = await rasterizeSpriteToImageData(typedId);
    if (!imageData || map.hasImage(typedId)) return;
    map.addImage(typedId, imageData, { pixelRatio: PIXEL_RATIO });
}
