import type { Feature, FeatureCollection, Point } from 'geojson';
import type { ExpressionSpecification, Map as MapLibreMap } from 'maplibre-gl';
import {
    computeBearingDeg,
    getStitchedTrainTrack,
    haversineKm,
    sampleTrackAtDistanceKm,
} from '@/lib/simulation/engine';
import { getUnitAssetId, resolveTrainConsist, UNIT_ASSET_SPECS } from '@/lib/trainsets/catalog';
import { getCarIconId } from '@/lib/trainsets/unit-sprites';
import type { ActiveTrainState, RailSpinesMap, Station } from '@/types/gapeka';

export const CAR_ZOOM_STOPS: ReadonlyArray<readonly [number, number]> = [
    [12, 0.26],
    [13, 0.38],
    [14, 0.56],
    [15, 0.84],
    [16, 1.16],
    [17.5, 1.58],
];

export const CAR_ICON_SIZE_EXPRESSION: ExpressionSpecification = [
    'interpolate',
    ['linear'],
    ['zoom'],
    12,
    0.26,
    13,
    0.38,
    14,
    0.56,
    15,
    0.84,
    16,
    1.16,
    17.5,
    1.58,
];

export function getCarIconSizeAtZoom(zoom: number): number {
    if (zoom <= CAR_ZOOM_STOPS[0][0]) {
        return CAR_ZOOM_STOPS[0][1];
    }
    const lastIdx = CAR_ZOOM_STOPS.length - 1;
    if (zoom >= CAR_ZOOM_STOPS[lastIdx][0]) {
        return CAR_ZOOM_STOPS[lastIdx][1];
    }
    for (let i = 0; i < lastIdx; i++) {
        const [z0, v0] = CAR_ZOOM_STOPS[i];
        const [z1, v1] = CAR_ZOOM_STOPS[i + 1];
        if (zoom <= z1) {
            const t = (zoom - z0) / (z1 - z0);
            return v0 + t * (v1 - v0);
        }
    }
    return CAR_ZOOM_STOPS[lastIdx][1];
}

export function formatMapTrainLabel(category: ActiveTrainState['train']['category'], kaNumber: string): string {
    const raw = kaNumber.trim();
    if (/^(TR_|TRIP_)/i.test(raw)) {
        const numMatch = raw.match(/(\d+)$/);
        const num = numMatch ? numMatch[1].replace(/^0+(?=\d{2,})/, '') : raw.slice(-4);
        if (category === 'mrt') return `MRT ${num}`;
        if (category === 'lrt') return `LRT ${num}`;
        if (category === 'whoosh') return `WHS ${num}`;
        return num;
    }
    if (category === 'whoosh') return raw;
    if (category === 'mrt') return raw.startsWith('MRT') ? raw : `MRT ${raw}`;
    if (category === 'lrt') return raw.startsWith('LRT') ? raw : `LRT ${raw}`;
    if (category === 'commuter') return raw.startsWith('KRL') ? raw : `KRL ${raw}`;
    return `KA ${raw}`;
}

export function buildArticulatedTrainCarsGeoJson(
    map: MapLibreMap,
    activeTrains: ActiveTrainState[],
    spines: RailSpinesMap,
    stationsMap: Map<string, Station>,
    selectedTrainId: string | null,
): FeatureCollection<Point> {
    const zoom = map.getZoom();
    if (zoom < 12.15 || activeTrains.length === 0) {
        return { type: 'FeatureCollection', features: [] };
    }

    const center = map.getCenter();
    const dLat = 0.002;
    const p0 = map.project([center.lng, center.lat]);
    const p1 = map.project([center.lng, center.lat + dLat]);
    const pxDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const geoDistKm = haversineKm([center.lng, center.lat], [center.lng, center.lat + dLat]);
    const kmPerCssPx = pxDist > 0.001 ? geoDistKm / pxDist : 0.005;

    const bounds = map.getBounds();
    const minLng = bounds.getWest() - 0.08;
    const maxLng = bounds.getEast() + 0.08;
    const minLat = bounds.getSouth() - 0.08;
    const maxLat = bounds.getNorth() + 0.08;

    const iconSize = getCarIconSizeAtZoom(zoom);
    const features: Feature<Point>[] = [];

    for (const t of activeTrains) {
        if (t.lng < minLng || t.lng > maxLng || t.lat < minLat || t.lat > maxLat) {
            continue;
        }

        const consist = resolveTrainConsist(t.train);
        const track = getStitchedTrainTrack(t.train, spines, stationsMap);
        const fullUnits = consist.fullUnits;

        const maxCars = fullUnits.length <= 13 ? fullUnits.length : zoom < 12.5 ? 8 : zoom < 14.2 ? 12 : 18;
        const unitCount = Math.min(fullUnits.length, maxCars);
        const shortLabel = formatMapTrainLabel(t.train.category, t.train.kaNumber);

        const isSelected = t.train.id === selectedTrainId;
        const categoryPriority =
            t.train.category === 'whoosh'
                ? 200
                : t.train.category === 'intercity' || t.train.category === 'freight'
                  ? 100
                  : 10;

        let prevDistKm = t.headDistanceKm;
        let prevLenKm = 0;

        for (let k = 0; k < unitCount; k++) {
            const unit = fullUnits[k];
            const assetId = getUnitAssetId(unit);
            const spec = UNIT_ASSET_SPECS[assetId];
            // 1 viewBox unit = 0.5 CSS px at iconSize = 1.0
            const lenKm = spec.coupledLength * 0.5 * iconSize * kmPerCssPx;
            const dK = k === 0 ? t.headDistanceKm : prevDistKm - 0.5 * (prevLenKm + lenKm);

            prevDistKm = dK;
            prevLenKm = lenKm;

            const halfChordKm = 0.36 * lenKm;
            const pFront = sampleTrackAtDistanceKm(track, dK + halfChordKm);
            const pRear = sampleTrackAtDistanceKm(track, dK - halfChordKm);
            const centerLng = 0.5 * (pFront.lng + pRear.lng);
            const centerLat = 0.5 * (pFront.lat + pRear.lat);
            const bearing =
                pRear.lng === pFront.lng && pRear.lat === pFront.lat
                    ? t.bearingDeg
                    : computeBearingDeg([pRear.lng, pRear.lat], [pFront.lng, pFront.lat]);

            features.push({
                type: 'Feature',
                geometry: {
                    type: 'Point',
                    coordinates: [centerLng, centerLat],
                },
                properties: {
                    trainId: t.train.id,
                    kaNumber: t.train.kaNumber,
                    shortLabel,
                    name: t.train.name,
                    rollingStock: consist.rollingStock,
                    formationShort: consist.formationShort,
                    unitCode: unit.code,
                    unitLabel: unit.label,
                    unitIndex: k,
                    status: t.status,
                    speedKmh: t.speedKmh,
                    currentStopCode: t.currentStopCode ?? '',
                    iconId: getCarIconId(assetId),
                    bearing,
                    sortKey: isSelected ? 1000 + (50 - k) : categoryPriority + (50 - k),
                },
            });
        }
    }

    return {
        type: 'FeatureCollection',
        features,
    };
}
