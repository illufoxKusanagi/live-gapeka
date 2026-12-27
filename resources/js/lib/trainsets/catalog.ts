import type { TrainSchedule } from '@/types/gapeka';

export type TrainSpriteId =
    | 'whoosh-sf8'
    | 'kai-argo-ssng'
    | 'kai-mixed-ssng'
    | 'kai-ekonomi-ng'
    | 'kai-lokal-cc201'
    | 'krl-sf10'
    | 'krl-sf8'
    | 'krl-jogja-sf8'
    | 'mrt-ratangga-sf6'
    | 'lrt-jabodebek-sf6'
    | 'lrt-jakarta-sf2'
    | 'lrt-sumsel-sf3'
    | 'airport-ea203-sf6'
    | 'feeder-me204-sf4'
    | 'freight-container'
    | 'freight-tanker-bbm'
    | 'freight-cement'
    | 'freight-parcel'
    | 'freight-pupuk'
    | 'freight-ternak'
    | 'freight-dinas';

export const ALL_TRAIN_SPRITE_IDS: readonly TrainSpriteId[] = [
    'whoosh-sf8',
    'kai-argo-ssng',
    'kai-mixed-ssng',
    'kai-ekonomi-ng',
    'kai-lokal-cc201',
    'krl-sf10',
    'krl-sf8',
    'krl-jogja-sf8',
    'mrt-ratangga-sf6',
    'lrt-jabodebek-sf6',
    'lrt-jakarta-sf2',
    'lrt-sumsel-sf3',
    'airport-ea203-sf6',
    'feeder-me204-sf4',
    'freight-container',
    'freight-tanker-bbm',
    'freight-cement',
    'freight-parcel',
    'freight-pupuk',
    'freight-ternak',
    'freight-dinas',
] as const;

export type CarUnitKind =
    | 'whoosh-head'
    | 'whoosh-panto'
    | 'whoosh-mid'
    | 'whoosh-tail'
    | 'loco-cc206'
    | 'loco-cc201'
    | 'ssng-k1'
    | 'ssng-lux'
    | 'ssng-m1'
    | 'ssng-k3'
    | 'ssng-p'
    | 'lokal-k3'
    | 'lokal-kp3'
    | 'krl-head'
    | 'krl-panto'
    | 'krl-mid'
    | 'krl-tail'
    | 'krl-jogja-head'
    | 'krl-jogja-panto'
    | 'krl-jogja-mid'
    | 'krl-jogja-tail'
    | 'mrt-head'
    | 'mrt-mid'
    | 'mrt-tail'
    | 'lrt-jb-head'
    | 'lrt-jb-mid'
    | 'lrt-jb-tail'
    | 'lrt-jkt-head'
    | 'lrt-jkt-tail'
    | 'lrt-plg-head'
    | 'lrt-plg-mid'
    | 'lrt-plg-tail'
    | 'ea203-head'
    | 'ea203-panto'
    | 'ea203-mid'
    | 'ea203-tail'
    | 'me204-head'
    | 'me204-mid'
    | 'me204-tail'
    | 'wagon-container'
    | 'wagon-tanker-bbm'
    | 'wagon-cement'
    | 'wagon-parcel'
    | 'wagon-pupuk'
    | 'wagon-ternak'
    | 'wagon-dinas';

export type CarUnitAssetId =
    | 'whoosh-head'
    | 'whoosh-tail'
    | 'whoosh-panto'
    | 'whoosh-mid'
    | 'loco-cc206'
    | 'loco-cc201'
    | 'ssng-k1'
    | 'ssng-lux'
    | 'ssng-m1'
    | 'ssng-k3'
    | 'ssng-p'
    | 'lokal-k3'
    | 'lokal-kp3'
    | 'krl-head'
    | 'krl-tail'
    | 'krl-panto'
    | 'krl-mid'
    | 'krl-jogja-head'
    | 'krl-jogja-tail'
    | 'krl-jogja-panto'
    | 'krl-jogja-mid'
    | 'mrt-head'
    | 'mrt-tail'
    | 'mrt-mid'
    | 'lrt-jb-head'
    | 'lrt-jb-tail'
    | 'lrt-jb-mid'
    | 'lrt-jkt-head'
    | 'lrt-jkt-tail'
    | 'lrt-plg-head'
    | 'lrt-plg-tail'
    | 'lrt-plg-mid'
    | 'ea203-head'
    | 'ea203-tail'
    | 'ea203-panto'
    | 'ea203-mid'
    | 'me204-head'
    | 'me204-tail'
    | 'me204-mid'
    | 'wagon-container-red'
    | 'wagon-container-blue'
    | 'wagon-container-green'
    | 'wagon-container-orange'
    | 'wagon-container-white'
    | 'wagon-tanker-bbm'
    | 'wagon-cement-hopper'
    | 'wagon-cement-silo'
    | 'wagon-pupuk'
    | 'wagon-ternak'
    | 'wagon-parcel'
    | 'wagon-dinas';

export const ALL_CAR_UNIT_ASSET_IDS: readonly CarUnitAssetId[] = [
    'whoosh-head',
    'whoosh-tail',
    'whoosh-panto',
    'whoosh-mid',
    'loco-cc206',
    'loco-cc201',
    'ssng-k1',
    'ssng-lux',
    'ssng-m1',
    'ssng-k3',
    'ssng-p',
    'lokal-k3',
    'lokal-kp3',
    'krl-head',
    'krl-tail',
    'krl-panto',
    'krl-mid',
    'krl-jogja-head',
    'krl-jogja-tail',
    'krl-jogja-panto',
    'krl-jogja-mid',
    'mrt-head',
    'mrt-tail',
    'mrt-mid',
    'lrt-jb-head',
    'lrt-jb-tail',
    'lrt-jb-mid',
    'lrt-jkt-head',
    'lrt-jkt-tail',
    'lrt-plg-head',
    'lrt-plg-tail',
    'lrt-plg-mid',
    'ea203-head',
    'ea203-tail',
    'ea203-panto',
    'ea203-mid',
    'me204-head',
    'me204-tail',
    'me204-mid',
    'wagon-container-red',
    'wagon-container-blue',
    'wagon-container-green',
    'wagon-container-orange',
    'wagon-container-white',
    'wagon-tanker-bbm',
    'wagon-cement-hopper',
    'wagon-cement-silo',
    'wagon-pupuk',
    'wagon-ternak',
    'wagon-parcel',
    'wagon-dinas',
] as const;

export interface UnitAssetSpec {
    width: number;
    length: number;
    coupledLength: number;
}

function assetSpec(width: number, length: number): UnitAssetSpec {
    return { width, length, coupledLength: length - 3 };
}

export const UNIT_ASSET_SPECS: Record<CarUnitAssetId, UnitAssetSpec> = {
    'whoosh-head': assetSpec(40, 168),
    'whoosh-tail': assetSpec(40, 168),
    'whoosh-panto': assetSpec(40, 152),
    'whoosh-mid': assetSpec(40, 152),
    'loco-cc206': assetSpec(40, 124),
    'loco-cc201': assetSpec(40, 122),
    'ssng-k1': assetSpec(40, 144),
    'ssng-lux': assetSpec(40, 144),
    'ssng-m1': assetSpec(40, 144),
    'ssng-k3': assetSpec(40, 144),
    'ssng-p': assetSpec(40, 144),
    'lokal-k3': assetSpec(40, 140),
    'lokal-kp3': assetSpec(40, 140),
    'krl-head': assetSpec(40, 144),
    'krl-tail': assetSpec(40, 144),
    'krl-panto': assetSpec(40, 144),
    'krl-mid': assetSpec(40, 144),
    'krl-jogja-head': assetSpec(40, 144),
    'krl-jogja-tail': assetSpec(40, 144),
    'krl-jogja-panto': assetSpec(40, 144),
    'krl-jogja-mid': assetSpec(40, 144),
    'mrt-head': assetSpec(40, 144),
    'mrt-tail': assetSpec(40, 144),
    'mrt-mid': assetSpec(40, 144),
    'lrt-jb-head': assetSpec(38, 134),
    'lrt-jb-tail': assetSpec(38, 134),
    'lrt-jb-mid': assetSpec(38, 134),
    'lrt-jkt-head': assetSpec(38, 128),
    'lrt-jkt-tail': assetSpec(38, 128),
    'lrt-plg-head': assetSpec(38, 128),
    'lrt-plg-tail': assetSpec(38, 128),
    'lrt-plg-mid': assetSpec(38, 128),
    'ea203-head': assetSpec(40, 144),
    'ea203-tail': assetSpec(40, 144),
    'ea203-panto': assetSpec(40, 144),
    'ea203-mid': assetSpec(40, 144),
    'me204-head': assetSpec(40, 144),
    'me204-tail': assetSpec(40, 144),
    'me204-mid': assetSpec(40, 144),
    'wagon-container-red': assetSpec(38, 116),
    'wagon-container-blue': assetSpec(38, 116),
    'wagon-container-green': assetSpec(38, 116),
    'wagon-container-orange': assetSpec(38, 116),
    'wagon-container-white': assetSpec(38, 116),
    'wagon-tanker-bbm': assetSpec(38, 112),
    'wagon-cement-hopper': assetSpec(38, 112),
    'wagon-cement-silo': assetSpec(38, 112),
    'wagon-pupuk': assetSpec(38, 112),
    'wagon-ternak': assetSpec(38, 112),
    'wagon-parcel': assetSpec(40, 138),
    'wagon-dinas': assetSpec(40, 132),
};

const CONTAINER_ASSET_VARIANTS: readonly CarUnitAssetId[] = [
    'wagon-container-red',
    'wagon-container-blue',
    'wagon-container-green',
    'wagon-container-orange',
    'wagon-container-white',
];

export interface ConsistUnit {
    kind: CarUnitKind;
    code: string;
    label: string;
    variant?: number;
}

export function getUnitAssetId(unit: ConsistUnit): CarUnitAssetId {
    if (unit.kind === 'wagon-container') {
        const idx = (((unit.variant ?? 0) % 5) + 5) % 5;
        return CONTAINER_ASSET_VARIANTS[idx];
    }
    if (unit.kind === 'wagon-cement') {
        const idx = (((unit.variant ?? 0) % 2) + 2) % 2;
        return idx === 0 ? 'wagon-cement-hopper' : 'wagon-cement-silo';
    }
    return unit.kind;
}

export interface TrainConsistSpec {
    spriteId: TrainSpriteId;
    rollingStock: string;
    locomotive: string | null;
    formationShort: string;
    formationDetail: string;
    carCount: number;
    totalUnits: number;
    isStandardEstimate: true;
    fullUnits: ConsistUnit[]; // index 0 = LEADING unit (nose / locomotive)
    mapUnits: ConsistUnit[]; // index 0 = LEADING unit (proportional 2..7 units for map sprite)
}

function unit(kind: CarUnitKind, code: string, label: string, variant?: number): ConsistUnit {
    return variant === undefined ? { kind, code, label } : { kind, code, label, variant };
}

function repeatUnits(count: number, factory: (index: number) => ConsistUnit): ConsistUnit[] {
    return Array.from({ length: count }, (_, i) => factory(i));
}

const MAP_SPRITE_UNITS: Record<TrainSpriteId, ConsistUnit[]> = {
    'whoosh-sf8': [
        unit('whoosh-head', 'C1', 'Kabin Depan'),
        unit('whoosh-panto', 'C2', 'Pantograf'),
        unit('whoosh-mid', 'C3', 'Kereta Penumpang'),
        unit('whoosh-mid', 'C5', 'Kereta Restorasi'),
        unit('whoosh-panto', 'C7', 'Pantograf'),
        unit('whoosh-tail', 'C8', 'Kabin Belakang'),
    ],
    'kai-argo-ssng': [
        unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
        unit('ssng-lux', 'LUX', 'Luxury Sleeper'),
        unit('ssng-k1', 'K1', 'Eksekutif SSNG'),
        unit('ssng-m1', 'M1', 'Kereta Makan'),
        unit('ssng-k1', 'K1', 'Eksekutif SSNG'),
        unit('ssng-p', 'P', 'Kereta Pembangkit'),
    ],
    'kai-mixed-ssng': [
        unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
        unit('ssng-k1', 'K1', 'Eksekutif SSNG'),
        unit('ssng-k1', 'K1', 'Eksekutif SSNG'),
        unit('ssng-m1', 'M1', 'Kereta Makan'),
        unit('ssng-k3', 'K3', 'Ekonomi NG'),
        unit('ssng-p', 'P', 'Kereta Pembangkit'),
    ],
    'kai-ekonomi-ng': [
        unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
        unit('ssng-k3', 'K3', 'Ekonomi NG'),
        unit('ssng-k3', 'K3', 'Ekonomi NG'),
        unit('ssng-m1', 'M1', 'Kereta Makan'),
        unit('ssng-k3', 'K3', 'Ekonomi NG'),
        unit('ssng-p', 'P', 'Kereta Pembangkit'),
    ],
    'kai-lokal-cc201': [
        unit('loco-cc201', 'CC 201', 'Lokomotif CC 201'),
        unit('lokal-k3', 'K3', 'Ekonomi Lokal'),
        unit('lokal-k3', 'K3', 'Ekonomi Lokal'),
        unit('lokal-k3', 'K3', 'Ekonomi Lokal'),
        unit('lokal-kp3', 'KP3', 'Ekonomi Pembangkit'),
    ],
    'krl-sf10': [
        unit('krl-head', 'TC1', 'Kereta Kabin'),
        unit('krl-panto', 'M1', 'Kereta Motor'),
        unit('krl-mid', 'T1', 'Kereta Trailer'),
        unit('krl-panto', 'M2', 'Kereta Motor'),
        unit('krl-mid', 'T2', 'Kereta Trailer'),
        unit('krl-tail', 'TC2', 'Kereta Kabin'),
    ],
    'krl-sf8': [
        unit('krl-head', 'TC1', 'Kereta Kabin'),
        unit('krl-panto', 'M1', 'Kereta Motor'),
        unit('krl-mid', 'T1', 'Kereta Trailer'),
        unit('krl-panto', 'M2', 'Kereta Motor'),
        unit('krl-tail', 'TC2', 'Kereta Kabin'),
    ],
    'krl-jogja-sf8': [
        unit('krl-jogja-head', 'TC1', 'Kereta Kabin'),
        unit('krl-jogja-panto', 'M1', 'Kereta Motor'),
        unit('krl-jogja-mid', 'T1', 'Kereta Trailer'),
        unit('krl-jogja-panto', 'M2', 'Kereta Motor'),
        unit('krl-jogja-tail', 'TC2', 'Kereta Kabin'),
    ],
    'mrt-ratangga-sf6': [
        unit('mrt-head', 'C1', 'Kabin Depan'),
        unit('mrt-mid', 'C2', 'Kereta Tengah'),
        unit('mrt-mid', 'C3', 'Kereta Tengah'),
        unit('mrt-mid', 'C4', 'Kereta Tengah'),
        unit('mrt-tail', 'C6', 'Kabin Belakang'),
    ],
    'lrt-jabodebek-sf6': [
        unit('lrt-jb-head', 'MC1', 'Kabin Depan'),
        unit('lrt-jb-mid', 'T1', 'Kereta Tengah'),
        unit('lrt-jb-mid', 'M1', 'Kereta Tengah'),
        unit('lrt-jb-mid', 'T2', 'Kereta Tengah'),
        unit('lrt-jb-tail', 'MC2', 'Kabin Belakang'),
    ],
    'lrt-jakarta-sf2': [unit('lrt-jkt-head', 'MC1', 'Kabin Depan'), unit('lrt-jkt-tail', 'MC2', 'Kabin Belakang')],
    'lrt-sumsel-sf3': [
        unit('lrt-plg-head', 'MC1', 'Kabin Depan'),
        unit('lrt-plg-mid', 'T1', 'Kereta Tengah'),
        unit('lrt-plg-tail', 'MC2', 'Kabin Belakang'),
    ],
    'airport-ea203-sf6': [
        unit('ea203-head', 'TC1', 'Kabin Depan'),
        unit('ea203-panto', 'M1', 'Kereta Motor'),
        unit('ea203-mid', 'T1', 'Kereta Tengah'),
        unit('ea203-panto', 'M2', 'Kereta Motor'),
        unit('ea203-tail', 'TC2', 'Kabin Belakang'),
    ],
    'feeder-me204-sf4': [
        unit('me204-head', 'K1', 'Kabin Depan'),
        unit('me204-mid', 'T1', 'Kereta Tengah'),
        unit('me204-mid', 'T2', 'Kereta Tengah'),
        unit('me204-tail', 'K2', 'Kabin Belakang'),
    ],
    'freight-container': [
        unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
        ...repeatUnits(6, (i) => unit('wagon-container', 'GD', 'Gerbong Datar Peti Kemas', i % 5)),
    ],
    'freight-tanker-bbm': [
        unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
        ...repeatUnits(6, () => unit('wagon-tanker-bbm', 'GK', 'Gerbong Ketel BBM')),
    ],
    'freight-cement': [
        unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
        ...repeatUnits(6, (i) => unit('wagon-cement', 'GD', 'Gerbong Semen', i % 2)),
    ],
    'freight-parcel': [
        unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
        ...repeatUnits(5, () => unit('wagon-parcel', 'B', 'Gerbong Bagasi Parcel')),
    ],
    'freight-pupuk': [
        unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
        ...repeatUnits(6, () => unit('wagon-pupuk', 'GB', 'Gerbong Tertutup Pupuk')),
    ],
    'freight-ternak': [
        unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
        ...repeatUnits(5, () => unit('wagon-ternak', 'VVW', 'Gerbong Ternak')),
    ],
    'freight-dinas': [
        unit('loco-cc201', 'CC 201', 'Lokomotif CC 201'),
        ...repeatUnits(4, () => unit('wagon-dinas', 'KD', 'Kereta Dinas')),
    ],
};

export function getMapSpriteUnits(spriteId: TrainSpriteId): ConsistUnit[] {
    return MAP_SPRITE_UNITS[spriteId];
}

function includesAny(haystack: string, needles: readonly string[]): boolean {
    return needles.some((needle) => haystack.includes(needle));
}

function buildSpec(
    spriteId: TrainSpriteId,
    rollingStock: string,
    locomotive: string | null,
    formationShort: string,
    formationDetail: string,
    fullUnits: ConsistUnit[],
): TrainConsistSpec {
    const carCount = locomotive ? Math.max(0, fullUnits.length - 1) : fullUnits.length;
    return {
        spriteId,
        rollingStock,
        locomotive,
        formationShort,
        formationDetail,
        carCount,
        totalUnits: fullUnits.length,
        isStandardEstimate: true,
        fullUnits,
        mapUnits: MAP_SPRITE_UNITS[spriteId],
    };
}

export function resolveTrainConsist(train: TrainSchedule): TrainConsistSpec {
    const nameLower = train.name.toLowerCase();
    const classLower = train.serviceClass.toLowerCase();
    const corridorLower = train.corridor.toLowerCase();
    const combined = `${nameLower} ${classLower} ${corridorLower}`;

    if (train.category === 'whoosh') {
        const fullUnits: ConsistUnit[] = [
            unit('whoosh-head', 'C1', 'First / Kabin Depan'),
            unit('whoosh-panto', 'C2', 'Ekonomi Premium (Pantograf)'),
            unit('whoosh-mid', 'C3', 'Ekonomi Premium'),
            unit('whoosh-mid', 'C4', 'Ekonomi Premium'),
            unit('whoosh-mid', 'C5', 'Kereta Makan / Ekonomi'),
            unit('whoosh-mid', 'C6', 'Ekonomi Premium'),
            unit('whoosh-panto', 'C7', 'Bisnis (Pantograf)'),
            unit('whoosh-tail', 'C8', 'First / Kabin Belakang'),
        ];
        return buildSpec('whoosh-sf8', 'KCIC400AF', null, 'SF8', '8 kereta (C1–C8)', fullUnits);
    }

    if (train.category === 'mrt') {
        const fullUnits: ConsistUnit[] = [
            unit('mrt-head', 'C1', 'Kabin Depan (Tc1)'),
            unit('mrt-mid', 'C2', 'Motor (M1)'),
            unit('mrt-mid', 'C3', 'Motor (M2)'),
            unit('mrt-mid', 'C4', 'Motor (M3)'),
            unit('mrt-mid', 'C5', 'Motor (M4)'),
            unit('mrt-tail', 'C6', 'Kabin Belakang (Tc2)'),
        ];
        return buildSpec(
            'mrt-ratangga-sf6',
            'MRT Ratangga (Nippon Sharyo)',
            null,
            'SF6',
            '6 kereta (Tc1–Tc2)',
            fullUnits,
        );
    }

    if (train.category === 'lrt') {
        if (includesAny(combined, ['lrt jakarta', 'kelapa gading', 'pegangsaan', 'velodrome', 'lrtj'])) {
            const fullUnits: ConsistUnit[] = [
                unit('lrt-jkt-head', 'MC1', 'Kabin Depan'),
                unit('lrt-jkt-tail', 'MC2', 'Kabin Belakang'),
            ];
            return buildSpec(
                'lrt-jakarta-sf2',
                'Hyundai Rotem LRT Jakarta',
                null,
                'SF2',
                '2 kereta (MC1–MC2)',
                fullUnits,
            );
        }
        if (includesAny(combined, ['sumsel', 'palembang', 'djka', 'bandara smb'])) {
            const fullUnits: ConsistUnit[] = [
                unit('lrt-plg-head', 'MC1', 'Kabin Depan'),
                unit('lrt-plg-mid', 'T1', 'Kereta Tengah'),
                unit('lrt-plg-tail', 'MC2', 'Kabin Belakang'),
            ];
            return buildSpec('lrt-sumsel-sf3', 'INKA LRT Sumsel', null, 'SF3', '3 kereta (MC1–T1–MC2)', fullUnits);
        }
        const fullUnits: ConsistUnit[] = [
            unit('lrt-jb-head', 'MC1', 'Kabin Depan'),
            unit('lrt-jb-mid', 'T1', 'Kereta Tengah'),
            unit('lrt-jb-mid', 'M1', 'Kereta Tengah'),
            unit('lrt-jb-mid', 'M2', 'Kereta Tengah'),
            unit('lrt-jb-mid', 'T2', 'Kereta Tengah'),
            unit('lrt-jb-tail', 'MC2', 'Kabin Belakang'),
        ];
        return buildSpec(
            'lrt-jabodebek-sf6',
            'INKA LRT Jabodebek (GoA3)',
            null,
            'SF6',
            '6 kereta (MC1–MC2)',
            fullUnits,
        );
    }

    if (train.category === 'commuter') {
        if (includesAny(combined, ['yogyakarta', 'solo', 'jogja', 'palur', 'daop 6'])) {
            const fullUnits: ConsistUnit[] = [
                unit('krl-jogja-head', 'TC1', 'Kabin Depan'),
                unit('krl-jogja-panto', 'M1', 'Kereta Motor (Pantograf)'),
                unit('krl-jogja-mid', 'T1', 'Kereta Trailer'),
                unit('krl-jogja-mid', 'T2', 'Kereta Trailer'),
                unit('krl-jogja-panto', 'M2', 'Kereta Motor (Pantograf)'),
                unit('krl-jogja-mid', 'T3', 'Kereta Trailer'),
                unit('krl-jogja-panto', 'M3', 'Kereta Motor (Pantograf)'),
                unit('krl-jogja-tail', 'TC2', 'Kabin Belakang'),
            ];
            return buildSpec('krl-jogja-sf8', 'KfW i9000 / JR 205', null, 'SF8', '8 kereta KRL Jogja–Solo', fullUnits);
        }
        if (includesAny(combined, ['tangerang', 'nambo', 'priok', 'tanjung priok'])) {
            const fullUnits: ConsistUnit[] = [
                unit('krl-head', 'TC1', 'Kabin Depan'),
                unit('krl-panto', 'M1', 'Kereta Motor (Pantograf)'),
                unit('krl-mid', 'T1', 'Kereta Trailer'),
                unit('krl-mid', 'T2', 'Kereta Trailer'),
                unit('krl-panto', 'M2', 'Kereta Motor (Pantograf)'),
                unit('krl-mid', 'T3', 'Kereta Trailer'),
                unit('krl-panto', 'M3', 'Kereta Motor (Pantograf)'),
                unit('krl-tail', 'TC2', 'Kabin Belakang'),
            ];
            return buildSpec('krl-sf8', 'JR 205 / TM 6000', null, 'SF8', '8 kereta KRL Jabodetabek', fullUnits);
        }
        const fullUnits: ConsistUnit[] = [
            unit('krl-head', 'TC1', 'Kabin Depan'),
            unit('krl-panto', 'M1', 'Kereta Motor (Pantograf)'),
            unit('krl-mid', 'T1', 'Kereta Trailer'),
            unit('krl-mid', 'T2', 'Kereta Trailer'),
            unit('krl-panto', 'M2', 'Kereta Motor (Pantograf)'),
            unit('krl-mid', 'T3', 'Kereta Trailer'),
            unit('krl-panto', 'M3', 'Kereta Motor (Pantograf)'),
            unit('krl-mid', 'T4', 'Kereta Trailer'),
            unit('krl-mid', 'T5', 'Kereta Trailer'),
            unit('krl-tail', 'TC2', 'Kabin Belakang'),
        ];
        return buildSpec('krl-sf10', 'JR 205 / CLI-125', null, 'SF10', '10 kereta KRL Jabodetabek', fullUnits);
    }

    if (train.category === 'airport') {
        if (includesAny(combined, ['soekarno', 'soetta', 'bsh', 'bst', 'shia', 'manggarai', 'duri', 'basoetta'])) {
            const fullUnits: ConsistUnit[] = [
                unit('ea203-head', 'TC1', 'Kabin Depan'),
                unit('ea203-panto', 'M1', 'Kereta Motor (Pantograf)'),
                unit('ea203-mid', 'T1', 'Kereta Penumpang'),
                unit('ea203-mid', 'T2', 'Kereta Penumpang'),
                unit('ea203-panto', 'M2', 'Kereta Motor (Pantograf)'),
                unit('ea203-tail', 'TC2', 'Kabin Belakang'),
            ];
            return buildSpec(
                'airport-ea203-sf6',
                'INKA EA203 (Railink)',
                null,
                'SF6',
                '6 kereta Bandara Soetta',
                fullUnits,
            );
        }
        const fullUnits: ConsistUnit[] = [
            unit('me204-head', 'K1', 'Kabin Depan (KRDE)'),
            unit('me204-mid', 'T1', 'Kereta Penumpang'),
            unit('me204-mid', 'T2', 'Kereta Penumpang'),
            unit('me204-tail', 'K2', 'Kabin Belakang (KRDE)'),
        ];
        return buildSpec('feeder-me204-sf4', 'INKA KRDE ME204', null, 'SF4', '4 kereta KRDE Bandara', fullUnits);
    }

    if (train.category === 'local') {
        if (includesAny(combined, ['feeder'])) {
            const fullUnits: ConsistUnit[] = [
                unit('me204-head', 'K1', 'Kabin Depan (KRDE)'),
                unit('me204-mid', 'T1', 'Kereta Penumpang'),
                unit('me204-mid', 'T2', 'Kereta Penumpang'),
                unit('me204-tail', 'K2', 'Kabin Belakang (KRDE)'),
            ];
            return buildSpec('feeder-me204-sf4', 'INKA KRDE ME204', null, 'SF4', '4 kereta Feeder Whoosh', fullUnits);
        }
        const fullUnits: ConsistUnit[] = [
            unit('loco-cc201', 'CC 201', 'Lokomotif CC 201 / CC 203'),
            ...repeatUnits(5, (i) => unit('lokal-k3', 'K3', `Ekonomi Lokal ${i + 1}`)),
            unit('lokal-kp3', 'KP3', 'Ekonomi Pembangkit'),
        ];
        return buildSpec(
            'kai-lokal-cc201',
            'CC 201 / CC 203 + K3 Lokal',
            'CC 201 / CC 203',
            'CC 201 + 6 K3',
            '1 lokomotif + 5 K3 + 1 KP3',
            fullUnits,
        );
    }

    if (train.category === 'freight') {
        if (includesAny(combined, ['peti kemas', 'cargo', 'kalmas'])) {
            const fullUnits: ConsistUnit[] = [
                unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
                ...repeatUnits(30, (i) => unit('wagon-container', 'GD', `Peti Kemas ${i + 1}`, i % 5)),
            ];
            return buildSpec(
                'freight-container',
                'CC 206 + GD Peti Kemas',
                'CC 206',
                'CC 206 + 30 GD',
                '1 lokomotif + 30 GD Peti Kemas',
                fullUnits,
            );
        }
        if (includesAny(combined, ['bbm', 'tanker', 'avtur'])) {
            const tankerCount = includesAny(combined, ['cilawalu', 'avtur']) ? 12 : 20;
            const fullUnits: ConsistUnit[] = [
                unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
                ...repeatUnits(tankerCount, (i) => unit('wagon-tanker-bbm', 'GK', `Ketel BBM ${i + 1}`)),
            ];
            return buildSpec(
                'freight-tanker-bbm',
                'CC 206 + GK BBM Pertamina',
                'CC 206',
                `CC 206 + ${tankerCount} GK`,
                `1 lokomotif + ${tankerCount} GK Ketel BBM`,
                fullUnits,
            );
        }
        if (includesAny(combined, ['semen', 'service'])) {
            const fullUnits: ConsistUnit[] = [
                unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
                ...repeatUnits(20, (i) =>
                    unit('wagon-cement', i % 2 === 0 ? 'GD' : 'GB', `Gerbong Semen ${i + 1}`, i % 2),
                ),
            ];
            return buildSpec(
                'freight-cement',
                'CC 206 + GD/GB Semen',
                'CC 206',
                'CC 206 + 20 GD/GB',
                '1 lokomotif + 20 gerbong semen',
                fullUnits,
            );
        }
        if (includesAny(combined, ['parcel', 'bhp'])) {
            const fullUnits: ConsistUnit[] = [
                unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
                ...repeatUnits(9, (i) => unit('wagon-parcel', 'B', `Bagasi Parcel ${i + 1}`)),
            ];
            return buildSpec(
                'freight-parcel',
                'CC 206 + B KAI Logistik',
                'CC 206',
                'CC 206 + 9 B',
                '1 lokomotif + 9 gerbong bagasi parcel',
                fullUnits,
            );
        }
        if (includesAny(combined, ['pupuk'])) {
            const fullUnits: ConsistUnit[] = [
                unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
                ...repeatUnits(15, (i) => unit('wagon-pupuk', 'GB', `Gerbong Pupuk ${i + 1}`)),
            ];
            return buildSpec(
                'freight-pupuk',
                'CC 206 + GB Pupuk',
                'CC 206',
                'CC 206 + 15 GB',
                '1 lokomotif + 15 gerbong tertutup pupuk',
                fullUnits,
            );
        }
        if (includesAny(combined, ['ternak', 'ketandan'])) {
            const fullUnits: ConsistUnit[] = [
                unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
                ...repeatUnits(10, (i) => unit('wagon-ternak', 'VVW', `Gerbong Ternak ${i + 1}`)),
            ];
            return buildSpec(
                'freight-ternak',
                'CC 206 + VVW Ternak',
                'CC 206',
                'CC 206 + 10 VVW',
                '1 lokomotif + 10 gerbong ternak',
                fullUnits,
            );
        }
        const fullUnits: ConsistUnit[] = [
            unit('loco-cc201', 'CC 201', 'Lokomotif CC 201'),
            ...repeatUnits(6, (i) => unit('wagon-dinas', 'KD', `Kereta Dinas ${i + 1}`)),
        ];
        return buildSpec(
            'freight-dinas',
            'CC 201 + Kereta Dinas',
            'CC 201',
            'CC 201 + 6 KD',
            '1 lokomotif + 6 kereta dinas',
            fullUnits,
        );
    }

    // Intercity
    if (
        includesAny(corridorLower, ['sumatra', 'divre']) ||
        includesAny(classLower, ['sumatra']) ||
        includesAny(nameLower, [
            'sriwijaya',
            'sindang marga',
            'kuala stabas',
            'sribilah',
            'putri deli',
            'rajabasa',
            'bukit serelo',
            'siantar',
        ])
    ) {
        const isPremiumSumatra = includesAny(nameLower, ['sriwijaya', 'sindang marga', 'sribilah']);
        if (isPremiumSumatra) {
            const fullUnits: ConsistUnit[] = [
                unit('loco-cc201', 'CC 204', 'Lokomotif CC 201 / CC 204'),
                ...repeatUnits(3, (i) => unit('ssng-k1', 'K1', `Eksekutif ${i + 1}`)),
                unit('ssng-m1', 'M1', 'Kereta Makan'),
                ...repeatUnits(3, (i) => unit('ssng-k3', 'K3', `Ekonomi / Bisnis ${i + 1}`)),
                unit('ssng-p', 'P', 'Kereta Pembangkit'),
            ];
            return buildSpec(
                'kai-ekonomi-ng',
                'CC 201 / CC 204 + 8 Kereta',
                'CC 201 / CC 204',
                'CC 204 + 8 Kereta',
                '1 lokomotif + 3 K1 + 1 M1 + 3 K3 + 1 P',
                fullUnits,
            );
        }
        const fullUnits: ConsistUnit[] = [
            unit('loco-cc201', 'CC 201', 'Lokomotif CC 201 / CC 204'),
            ...repeatUnits(7, (i) => unit('lokal-k3', 'K3', `Ekonomi Sumatra ${i + 1}`)),
            unit('lokal-kp3', 'KP3', 'Ekonomi Pembangkit'),
        ];
        return buildSpec(
            'kai-lokal-cc201',
            'CC 201 / CC 204 + 8 Kereta',
            'CC 201 / CC 204',
            'CC 201 + 8 K3',
            '1 lokomotif + 7 K3 + 1 KP3',
            fullUnits,
        );
    }

    const isFlagshipArgo = includesAny(nameLower, [
        'argo bromo anggrek',
        'anggrek',
        'argo semeru',
        'bima',
        'argo wilis',
        'turangga',
        'argo lawu',
        'argo dwipangga',
        'taksaka',
    ]);

    if (isFlagshipArgo) {
        const fullUnits: ConsistUnit[] = [
            unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
            unit('ssng-lux', 'LUX', 'Luxury Sleeper'),
            ...repeatUnits(7, (i) => unit('ssng-k1', 'K1', `Eksekutif SSNG ${i + 1}`)),
            unit('ssng-m1', 'M1', 'Kereta Makan'),
            unit('ssng-p', 'P', 'Kereta Pembangkit'),
        ];
        return buildSpec(
            'kai-argo-ssng',
            'CC 206 + SSNG Eksekutif',
            'CC 206',
            'CC 206 + 10 SSNG',
            '1 lokomotif + 1 LUX + 7 K1 + 1 M1 + 1 P',
            fullUnits,
        );
    }

    if (classLower === 'argo' || classLower === 'eksekutif') {
        const fullUnits: ConsistUnit[] = [
            unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
            ...repeatUnits(7, (i) => unit('ssng-k1', 'K1', `Eksekutif SSNG ${i + 1}`)),
            unit('ssng-m1', 'M1', 'Kereta Makan'),
            unit('ssng-p', 'P', 'Kereta Pembangkit'),
        ];
        return buildSpec(
            'kai-argo-ssng',
            'CC 206 + SSNG Eksekutif',
            'CC 206',
            'CC 206 + 9 SSNG',
            '1 lokomotif + 7 K1 + 1 M1 + 1 P',
            fullUnits,
        );
    }

    if (classLower.includes('campuran')) {
        const isTenCarMixed = includesAny(nameLower, [
            'sancaka',
            'lodaya',
            'malabar',
            'jayabaya',
            'harina',
            'parahyangan',
            'mutiara selatan',
        ]);
        const k1Count = isTenCarMixed ? 4 : 3;
        const k3Count = 4;
        const fullUnits: ConsistUnit[] = [
            unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
            ...repeatUnits(k1Count, (i) => unit('ssng-k1', 'K1', `Eksekutif SSNG ${i + 1}`)),
            unit('ssng-m1', 'M1', 'Kereta Makan'),
            ...repeatUnits(k3Count, (i) => unit('ssng-k3', 'K3', `Ekonomi NG ${i + 1}`)),
            unit('ssng-p', 'P', 'Kereta Pembangkit'),
        ];
        return buildSpec(
            'kai-mixed-ssng',
            'CC 206 + SSNG Campuran',
            'CC 206',
            `CC 206 + ${k1Count + k3Count + 2} SSNG`,
            `1 lokomotif + ${k1Count} K1 + 1 M1 + ${k3Count} K3 + 1 P`,
            fullUnits,
        );
    }

    // Ekonomi Jarak Jauh / fallback intercity
    const isLongEkonomi = includesAny(nameLower, ['jayakarta', 'kertajaya', 'airlangga', 'matarmaja']);
    const k3Count = isLongEkonomi ? 10 : 7;
    const fullUnits: ConsistUnit[] = [
        unit('loco-cc206', 'CC 206', 'Lokomotif CC 206'),
        ...repeatUnits(k3Count, (i) => unit('ssng-k3', 'K3', `Ekonomi NG ${i + 1}`)),
        unit('ssng-m1', 'M1', 'Kereta Makan'),
        unit('ssng-p', 'P', 'Kereta Pembangkit'),
    ];
    return buildSpec(
        'kai-ekonomi-ng',
        'CC 206 + Ekonomi NG',
        'CC 206',
        `CC 206 + ${k3Count + 2} K3`,
        `1 lokomotif + ${k3Count} K3 + 1 M1 + 1 P`,
        fullUnits,
    );
}
