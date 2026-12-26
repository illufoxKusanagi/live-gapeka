import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { RegionKey, SpottingStatus, TrainCategory } from '@/types/gapeka';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

const STATION_CODE_PREFIX_RE = /^(WHOOSH|MRT|LRTJKT|LRTPLM|LRTJ|LRT)-/;
const RELATION_PREFIX_RE = /\b(?:WHOOSH|MRT|LRTJKT|LRTPLM|LRTJ|LRT)-/g;

export function formatShortStationCode(code: string): string {
    return code.replace(STATION_CODE_PREFIX_RE, '');
}

export function formatTrainRelation(relation: string, originName?: string, destinationName?: string): string {
    if (!relation) {
        return originName && destinationName ? `${originName} → ${destinationName}` : '';
    }
    const cleaned = relation.replace(RELATION_PREFIX_RE, '');
    const parts = cleaned.split('-').filter(Boolean);
    if (parts.length >= 2) {
        return parts.map(formatShortStationCode).join(' → ');
    }
    return formatShortStationCode(cleaned);
}

const wibDateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
});

const wibDisplayDateFormatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
});

const wibShortTimeFormatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
});

export interface WibDateParts {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
}

export function getWibDateParts(date: Date = new Date()): WibDateParts {
    const parts = wibDateTimeFormatter.formatToParts(date);
    const map: Record<string, number> = {};
    for (const part of parts) {
        if (part.type !== 'literal') {
            map[part.type] = Number.parseInt(part.value, 10);
        }
    }
    const hour = map.hour === 24 ? 0 : (map.hour ?? 0);
    return {
        year: map.year ?? 2026,
        month: map.month ?? 1,
        day: map.day ?? 1,
        hour,
        minute: map.minute ?? 0,
        second: map.second ?? 0,
    };
}

export function formatWibDateLabel(date: Date = new Date()): string {
    return wibDisplayDateFormatter.format(date);
}

export function formatMinutesHHMM(mins: number, showNextDay = false): string {
    const normalized = ((Math.floor(mins) % 1440) + 1440) % 1440;
    const h = Math.floor(normalized / 60);
    const m = normalized % 60;
    const base = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    if (showNextDay && mins >= 1440) {
        return `${base} (+1)`;
    }
    return base;
}

export function formatMinutesHHMMSS(mins: number): string {
    const totalSeconds = ((Math.floor(mins * 60) % 86400) + 86400) % 86400;
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDurationMinutes(mins: number): string {
    const rounded = Math.max(0, Math.round(mins));
    const h = Math.floor(rounded / 60);
    const m = rounded % 60;
    if (h === 0) return `${m} mnt`;
    if (m === 0) return `${h} jam`;
    return `${h}j ${m}m`;
}

export function formatRelativeWibTime(isoString: string): string {
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) {
        return 'baru saja';
    }
    const diffSec = Math.round((Date.now() - parsed.getTime()) / 1000);
    if (diffSec < 60) return `${Math.max(1, diffSec)} dtk lalu`;
    const diffMin = Math.round(diffSec / 60);
    if (diffMin < 60) return `${diffMin} mnt lalu`;
    const diffHour = Math.round(diffMin / 60);
    if (diffHour < 24) return `${diffHour} jam lalu`;
    return `${wibShortTimeFormatter.format(parsed)} WIB`;
}

export interface CategoryMeta {
    key: TrainCategory;
    label: string;
    shortLabel: string;
    color: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    defaultMaxSpeedKmh: number;
}

export const CATEGORY_ORDER: TrainCategory[] = [
    'intercity',
    'whoosh',
    'commuter',
    'local',
    'mrt',
    'lrt',
    'airport',
    'freight',
];

export const CATEGORY_META: Record<TrainCategory, CategoryMeta> = {
    intercity: {
        key: 'intercity',
        label: 'KA Antarkota',
        shortLabel: 'Antarkota',
        color: '#f97316',
        badgeBg: 'bg-orange-500/15',
        badgeText: 'text-orange-400',
        badgeBorder: 'border-orange-500/35',
        defaultMaxSpeedKmh: 120,
    },
    local: {
        key: 'local',
        label: 'KA Lokal / Aglomerasi',
        shortLabel: 'Lokal',
        color: '#38bdf8',
        badgeBg: 'bg-sky-500/15',
        badgeText: 'text-sky-400',
        badgeBorder: 'border-sky-500/35',
        defaultMaxSpeedKmh: 90,
    },
    commuter: {
        key: 'commuter',
        label: 'KRL Commuter Line',
        shortLabel: 'KRL',
        color: '#06b6d4',
        badgeBg: 'bg-cyan-500/15',
        badgeText: 'text-cyan-400',
        badgeBorder: 'border-cyan-500/35',
        defaultMaxSpeedKmh: 85,
    },
    mrt: {
        key: 'mrt',
        label: 'MRT Jakarta',
        shortLabel: 'MRT',
        color: '#14b8a6',
        badgeBg: 'bg-teal-500/15',
        badgeText: 'text-teal-400',
        badgeBorder: 'border-teal-500/35',
        defaultMaxSpeedKmh: 80,
    },
    lrt: {
        key: 'lrt',
        label: 'LRT Jabodebek / JKT / PLG',
        shortLabel: 'LRT',
        color: '#a855f7',
        badgeBg: 'bg-purple-500/15',
        badgeText: 'text-purple-400',
        badgeBorder: 'border-purple-500/35',
        defaultMaxSpeedKmh: 80,
    },
    whoosh: {
        key: 'whoosh',
        label: 'KCIC Whoosh',
        shortLabel: 'Whoosh',
        color: '#ef4444',
        badgeBg: 'bg-red-500/15',
        badgeText: 'text-red-400',
        badgeBorder: 'border-red-500/35',
        defaultMaxSpeedKmh: 350,
    },
    airport: {
        key: 'airport',
        label: 'KA Bandara',
        shortLabel: 'Bandara',
        color: '#eab308',
        badgeBg: 'bg-yellow-500/15',
        badgeText: 'text-yellow-400',
        badgeBorder: 'border-yellow-500/35',
        defaultMaxSpeedKmh: 100,
    },
    freight: {
        key: 'freight',
        label: 'KA Barang / Kontainer',
        shortLabel: 'Barang',
        color: '#94a3b8',
        badgeBg: 'bg-slate-500/15',
        badgeText: 'text-slate-300',
        badgeBorder: 'border-slate-500/35',
        defaultMaxSpeedKmh: 80,
    },
};

export interface RegionPreset {
    key: RegionKey;
    label: string;
    center: [number, number];
    zoom: number;
}

export const REGION_PRESETS: Record<RegionKey, RegionPreset> = {
    indonesia: {
        key: 'indonesia',
        label: 'Jawa & Sumatra',
        center: [108.5, -6.4],
        zoom: 5.8,
    },
    jabodetabek: {
        key: 'jabodetabek',
        label: 'Jabodetabek',
        center: [106.845, -6.225],
        zoom: 10.6,
    },
    jabar: {
        key: 'jabar',
        label: 'Jawa Barat & KCIC',
        center: [107.61, -6.88],
        zoom: 9.2,
    },
    jateng: {
        key: 'jateng',
        label: 'Jawa Tengah & DIY',
        center: [110.38, -7.42],
        zoom: 8.6,
    },
    jatim: {
        key: 'jatim',
        label: 'Jawa Timur',
        center: [112.73, -7.52],
        zoom: 8.5,
    },
    sumatra: {
        key: 'sumatra',
        label: 'Sumatra (Divre I–IV)',
        center: [102.2, -1.6],
        zoom: 6.1,
    },
};

export const SPOTTING_STATUS_META: Record<SpottingStatus, { label: string; colorClass: string }> = {
    on_time: {
        label: 'Tepat Waktu',
        colorClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35',
    },
    early: {
        label: 'Lebih Awal',
        colorClass: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/35',
    },
    delayed: {
        label: 'Terlambat',
        colorClass: 'bg-amber-500/15 text-amber-400 border-amber-500/35',
    },
    passing: {
        label: 'Melintas Langsung (Ls)',
        colorClass: 'bg-sky-500/15 text-sky-400 border-sky-500/35',
    },
    dwelling: {
        label: 'Berhenti di Stasiun',
        colorClass: 'bg-orange-500/15 text-orange-400 border-orange-500/35',
    },
    cancelled: {
        label: 'Dibatalkan',
        colorClass: 'bg-red-500/15 text-red-400 border-red-500/35',
    },
};
