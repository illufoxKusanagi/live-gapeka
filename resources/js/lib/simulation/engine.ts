import { getWibDateParts } from '@/lib/gapeka-utils';
import type {
    ActiveTrainState,
    JunctionMeet,
    RailSpinesMap,
    Station,
    StationBoardEntry,
    TrainCategory,
    TrainSchedule,
    TrainStop,
} from '@/types/gapeka';

const EARTH_RADIUS_KM = 6371;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

interface PolylineMetrics {
    cumDistKm: number[];
    totalKm: number;
}

const polylineMetricsCache = new WeakMap<readonly [number, number][], PolylineMetrics>();
const resolvedPolylineCache = new Map<string, [number, number][]>();

export function getWibMinutesNow(date: Date = new Date()): number {
    const parts = getWibDateParts(date);
    const ms = date.getMilliseconds();
    return parts.hour * 60 + parts.minute + parts.second / 60 + ms / 60000;
}

export function haversineKm(a: [number, number], b: [number, number]): number {
    const dLat = (b[1] - a[1]) * DEG_TO_RAD;
    const dLng = (b[0] - a[0]) * DEG_TO_RAD;
    const lat1 = a[1] * DEG_TO_RAD;
    const lat2 = b[1] * DEG_TO_RAD;
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeBearingDeg(from: [number, number], to: [number, number]): number {
    if (from[0] === to[0] && from[1] === to[1]) return 0;
    const lat1 = from[1] * DEG_TO_RAD;
    const lat2 = to[1] * DEG_TO_RAD;
    const dLng = (to[0] - from[0]) * DEG_TO_RAD;
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    return (Math.atan2(y, x) * RAD_TO_DEG + 360) % 360;
}

function getPolylineMetrics(coords: [number, number][]): PolylineMetrics {
    const cached = polylineMetricsCache.get(coords);
    if (cached) return cached;

    const cumDistKm: number[] = [0];
    let totalKm = 0;
    for (let i = 1; i < coords.length; i++) {
        totalKm += haversineKm(coords[i - 1], coords[i]);
        cumDistKm.push(totalKm);
    }

    const metrics = { cumDistKm, totalKm };
    polylineMetricsCache.set(coords, metrics);
    return metrics;
}

export function getModePrefix(category: TrainCategory): string {
    switch (category) {
        case 'whoosh':
            return 'WHOOSH';
        case 'mrt':
            return 'MRT';
        case 'lrt':
            return 'LRT';
        case 'commuter':
            return 'COMMUTER';
        default:
            return 'KAI';
    }
}

export function getSegmentPolyline(
    category: TrainCategory,
    fromCode: string,
    toCode: string,
    spines: RailSpinesMap,
    stationsMap: Map<string, Station>,
): [number, number][] {
    const modePrefix = getModePrefix(category);
    const cacheKey = `${modePrefix}:${fromCode}->${toCode}`;
    const existing = resolvedPolylineCache.get(cacheKey);
    if (existing) return existing;

    const directCandidates = [
        `${modePrefix}:${fromCode}->${toCode}`,
        `${fromCode}->${toCode}`,
        `KAI:${fromCode}->${toCode}`,
    ];

    for (const key of directCandidates) {
        const line = spines[key];
        if (line && line.length >= 2) {
            resolvedPolylineCache.set(cacheKey, line);
            return line;
        }
    }

    const reverseCandidates = [
        `${modePrefix}:${toCode}->${fromCode}`,
        `${toCode}->${fromCode}`,
        `KAI:${toCode}->${fromCode}`,
    ];

    for (const key of reverseCandidates) {
        const line = spines[key];
        if (line && line.length >= 2) {
            const reversed = [...line].reverse();
            resolvedPolylineCache.set(cacheKey, reversed);
            return reversed;
        }
    }

    const fromStation = stationsMap.get(fromCode);
    const toStation = stationsMap.get(toCode);
    if (fromStation && toStation) {
        const fallback: [number, number][] = [
            [fromStation.lng, fromStation.lat],
            [toStation.lng, toStation.lat],
        ];
        resolvedPolylineCache.set(cacheKey, fallback);
        return fallback;
    }

    const zeroFallback: [number, number][] = [
        [106.83, -6.17],
        [106.83, -6.17],
    ];
    return zeroFallback;
}

function samplePolylineAtFraction(
    coords: [number, number][],
    fraction: number,
): { lng: number; lat: number; bearingDeg: number; totalKm: number; index: number } {
    if (coords.length === 0) {
        return { lng: 106.83, lat: -6.17, bearingDeg: 0, totalKm: 0, index: 0 };
    }
    if (coords.length === 1) {
        return { lng: coords[0][0], lat: coords[0][1], bearingDeg: 0, totalKm: 0, index: 0 };
    }

    const clamped = Math.max(0, Math.min(1, fraction));
    const { cumDistKm, totalKm } = getPolylineMetrics(coords);

    if (totalKm <= 0.0001) {
        return {
            lng: coords[0][0],
            lat: coords[0][1],
            bearingDeg: computeBearingDeg(coords[0], coords[coords.length - 1]),
            totalKm: 0,
            index: 0,
        };
    }

    const targetKm = clamped * totalKm;
    let lo = 0;
    let hi = cumDistKm.length - 1;
    while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (cumDistKm[mid] <= targetKm) {
            lo = mid;
        } else {
            hi = mid;
        }
    }

    const segStartKm = cumDistKm[lo];
    const segEndKm = cumDistKm[lo + 1] ?? segStartKm;
    const segLenKm = Math.max(1e-6, segEndKm - segStartKm);
    const localT = Math.max(0, Math.min(1, (targetKm - segStartKm) / segLenKm));

    const p0 = coords[lo];
    const p1 = coords[lo + 1] ?? p0;

    return {
        lng: p0[0] + (p1[0] - p0[0]) * localT,
        lat: p0[1] + (p1[1] - p0[1]) * localT,
        bearingDeg: computeBearingDeg(p0, p1),
        totalKm,
        index: lo,
    };
}

export interface StitchedTrainTrack {
    coords: [number, number][];
    cumDistKm: number[];
    stopCumKm: number[];
    totalKm: number;
}

const stitchedTrackCache = new WeakMap<TrainSchedule, StitchedTrainTrack>();

export function getStitchedTrainTrack(
    train: TrainSchedule,
    spines: RailSpinesMap,
    stationsMap: Map<string, Station>,
): StitchedTrainTrack {
    const cached = stitchedTrackCache.get(train);
    if (cached) return cached;

    const stops = train.stops;
    if (!stops || stops.length < 2) {
        const empty: StitchedTrainTrack = {
            coords: [],
            cumDistKm: [],
            stopCumKm: stops ? stops.map(() => 0) : [],
            totalKm: 0,
        };
        stitchedTrackCache.set(train, empty);
        return empty;
    }

    const coords: [number, number][] = [];
    const cumDistKm: number[] = [];
    const stopCumKm: number[] = [0];
    let totalKm = 0;

    const appendVertex = (pt: [number, number]) => {
        if (coords.length === 0) {
            coords.push(pt);
            cumDistKm.push(0);
            return;
        }
        const prev = coords[coords.length - 1];
        if (prev[0] === pt[0] && prev[1] === pt[1]) {
            return;
        }
        totalKm += haversineKm(prev, pt);
        coords.push(pt);
        cumDistKm.push(totalKm);
    };

    for (let i = 0; i < stops.length - 1; i++) {
        const seg = getSegmentPolyline(train.category, stops[i].code, stops[i + 1].code, spines, stationsMap);
        for (let k = 0; k < seg.length; k++) {
            appendVertex(seg[k]);
        }
        stopCumKm.push(totalKm);
    }

    const track: StitchedTrainTrack = {
        coords,
        cumDistKm,
        stopCumKm,
        totalKm,
    };
    stitchedTrackCache.set(train, track);
    return track;
}

export function sampleTrackAtDistanceKm(
    track: StitchedTrainTrack,
    distKm: number,
): { lng: number; lat: number; bearingDeg: number } {
    const { coords, cumDistKm, totalKm } = track;
    if (coords.length === 0) {
        return { lng: 106.83, lat: -6.17, bearingDeg: 0 };
    }
    if (coords.length === 1) {
        return { lng: coords[0][0], lat: coords[0][1], bearingDeg: 0 };
    }

    if (distKm < 0) {
        let j = 1;
        while (j < coords.length && haversineKm(coords[0], coords[j]) <= 1e-6) {
            j++;
        }
        if (j >= coords.length) {
            return { lng: coords[0][0], lat: coords[0][1], bearingDeg: 0 };
        }
        const bearingDeg = computeBearingDeg(coords[0], coords[j]);
        const rad = bearingDeg * DEG_TO_RAD;
        const backKm = -distKm;
        const dxKm = -Math.sin(rad) * backKm;
        const dyKm = -Math.cos(rad) * backKm;
        const lat0 = coords[0][1];
        const cosLat = Math.max(0.1, Math.cos(lat0 * DEG_TO_RAD));
        return {
            lng: coords[0][0] + dxKm / (111.32 * cosLat),
            lat: lat0 + dyKm / 111.32,
            bearingDeg,
        };
    }

    if (distKm > totalKm) {
        const lastIdx = coords.length - 1;
        let k = lastIdx - 1;
        while (k >= 0 && haversineKm(coords[k], coords[lastIdx]) <= 1e-6) {
            k--;
        }
        if (k < 0) {
            return { lng: coords[lastIdx][0], lat: coords[lastIdx][1], bearingDeg: 0 };
        }
        const bearingDeg = computeBearingDeg(coords[k], coords[lastIdx]);
        const rad = bearingDeg * DEG_TO_RAD;
        const overKm = distKm - totalKm;
        const dxKm = Math.sin(rad) * overKm;
        const dyKm = Math.cos(rad) * overKm;
        const latLast = coords[lastIdx][1];
        const cosLat = Math.max(0.1, Math.cos(latLast * DEG_TO_RAD));
        return {
            lng: coords[lastIdx][0] + dxKm / (111.32 * cosLat),
            lat: latLast + dyKm / 111.32,
            bearingDeg,
        };
    }

    if (totalKm <= 1e-6) {
        for (let j = 1; j < coords.length; j++) {
            if (haversineKm(coords[0], coords[j]) > 1e-6) {
                return {
                    lng: coords[0][0],
                    lat: coords[0][1],
                    bearingDeg: computeBearingDeg(coords[0], coords[j]),
                };
            }
        }
        return { lng: coords[0][0], lat: coords[0][1], bearingDeg: 0 };
    }

    let lo = 0;
    let hi = cumDistKm.length - 1;
    while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (cumDistKm[mid] <= distKm) {
            lo = mid;
        } else {
            hi = mid;
        }
    }

    const segStartKm = cumDistKm[lo];
    const segEndKm = cumDistKm[lo + 1] ?? segStartKm;
    const segLenKm = Math.max(1e-9, segEndKm - segStartKm);
    const localT = Math.max(0, Math.min(1, (distKm - segStartKm) / segLenKm));

    const p0 = coords[lo];
    const p1 = coords[lo + 1] ?? p0;

    let bearingDeg = 0;
    if (haversineKm(p0, p1) > 1e-6) {
        bearingDeg = computeBearingDeg(p0, p1);
    } else {
        for (let f = lo + 1; f < coords.length - 1; f++) {
            if (haversineKm(coords[f], coords[f + 1]) > 1e-6) {
                bearingDeg = computeBearingDeg(coords[f], coords[f + 1]);
                break;
            }
        }
    }

    return {
        lng: p0[0] + (p1[0] - p0[0]) * localT,
        lat: p0[1] + (p1[1] - p0[1]) * localT,
        bearingDeg,
    };
}

function findNextCommercialStop(stops: TrainStop[], fromIndex: number): TrainStop {
    for (let idx = fromIndex; idx < stops.length; idx++) {
        if (!stops[idx].pass) {
            return stops[idx];
        }
    }
    return stops[stops.length - 1];
}

function evaluateTrainAtTime(
    train: TrainSchedule,
    t: number,
    spines: RailSpinesMap,
    stationsMap: Map<string, Station>,
): ActiveTrainState | null {
    const stops = train.stops;
    if (!stops || stops.length < 2) return null;

    const firstDep = stops[0].dep;
    const lastArr = stops[stops.length - 1].arr;
    if (t < firstDep || t > lastArr) return null;

    const track = getStitchedTrainTrack(train, spines, stationsMap);
    const totalTripSpan = Math.max(1, lastArr - firstDep);
    const tripProgressPct = Math.max(0, Math.min(100, ((t - firstDep) / totalTripSpan) * 100));

    // Check dwell at any commercial intermediate stop (or origin/destination edge)
    for (let i = 0; i < stops.length; i++) {
        const stop = stops[i];
        const dwell = stop.dep - stop.arr;
        if (!stop.pass && dwell > 0 && t >= stop.arr && t <= stop.dep) {
            const st = stationsMap.get(stop.code);
            const prev = stops[Math.max(0, i - 1)];
            const next = stops[Math.min(stops.length - 1, i + 1)];
            const nextComm = findNextCommercialStop(stops, Math.min(stops.length - 1, i + 1));
            const headDistanceKm = track.stopCumKm[i] ?? 0;

            let bearingDeg = 0;
            if (i < stops.length - 1) {
                const seg = getSegmentPolyline(train.category, stop.code, next.code, spines, stationsMap);
                if (seg.length >= 2) {
                    bearingDeg = computeBearingDeg(seg[0], seg[1]);
                }
            } else if (i > 0) {
                const seg = getSegmentPolyline(train.category, prev.code, stop.code, spines, stationsMap);
                if (seg.length >= 2) {
                    bearingDeg = computeBearingDeg(seg[seg.length - 2], seg[seg.length - 1]);
                }
            }

            return {
                train,
                lng: st?.lng ?? 106.83,
                lat: st?.lat ?? -6.17,
                bearingDeg,
                speedKmh: 0,
                status: 'dwelling',
                currentStopCode: stop.code,
                dwellMinutesLeft: Math.max(0, stop.dep - t),
                segmentProgress: 0,
                tripProgressPct,
                prevStop: stop,
                nextStop: next,
                nextCommercialStop: nextComm,
                etaNextStopMin: Math.max(0, nextComm.arr - t),
                effectiveSimMinutes: t,
                headDistanceKm,
            };
        }
    }

    // Running between stops[i] and stops[i + 1]
    for (let i = 0; i < stops.length - 1; i++) {
        const fromStop = stops[i];
        const toStop = stops[i + 1];
        if (t >= fromStop.dep && t <= toStop.arr) {
            const segDurationMin = Math.max(0.05, toStop.arr - fromStop.dep);
            const linearP = Math.max(0, Math.min(1, (t - fromStop.dep) / segDurationMin));

            const startIsStop = !fromStop.pass;
            const endIsStop = !toStop.pass;

            let easedP = linearP;
            let speedFactor = 1;

            if (startIsStop && endIsStop) {
                easedP = 0.5 - 0.5 * Math.cos(Math.PI * linearP);
                speedFactor = (Math.PI / 2) * Math.sin(Math.PI * linearP);
            } else if (startIsStop && !endIsStop) {
                easedP = 1 - Math.cos((Math.PI / 2) * linearP);
                speedFactor = (Math.PI / 2) * Math.sin((Math.PI / 2) * linearP);
            } else if (!startIsStop && endIsStop) {
                easedP = Math.sin((Math.PI / 2) * linearP);
                speedFactor = (Math.PI / 2) * Math.cos((Math.PI / 2) * linearP);
            }

            const polyline = getSegmentPolyline(train.category, fromStop.code, toStop.code, spines, stationsMap);
            const sample = samplePolylineAtFraction(polyline, easedP);
            const startKm = track.stopCumKm[i] ?? 0;
            const endKm = track.stopCumKm[i + 1] ?? startKm;
            const headDistanceKm = startKm + easedP * (endKm - startKm);
            const trackSample = sampleTrackAtDistanceKm(track, headDistanceKm);
            const avgSpeedKmh = sample.totalKm / (segDurationMin / 60);
            const maxCap = train.maxSpeedKmh || 100;
            const speedKmh = Math.round(Math.min(maxCap, Math.max(8, avgSpeedKmh * speedFactor)));
            const nextComm = findNextCommercialStop(stops, i + 1);

            return {
                train,
                lng: trackSample.lng,
                lat: trackSample.lat,
                bearingDeg: trackSample.bearingDeg,
                speedKmh,
                status: 'running',
                currentStopCode: null,
                dwellMinutesLeft: 0,
                segmentProgress: easedP,
                tripProgressPct,
                prevStop: fromStop,
                nextStop: toStop,
                nextCommercialStop: nextComm,
                etaNextStopMin: Math.max(0, nextComm.arr - t),
                effectiveSimMinutes: t,
                headDistanceKm,
            };
        }
    }

    return null;
}

export interface SimulationFilters {
    categories?: Set<TrainCategory>;
    search?: string;
}

export function computeActiveTrains(
    trains: TrainSchedule[],
    spines: RailSpinesMap,
    stationsMap: Map<string, Station>,
    simMinutes: number,
    filters?: SimulationFilters,
): ActiveTrainState[] {
    const active: ActiveTrainState[] = [];
    const q = filters?.search?.trim().toLowerCase() ?? '';

    for (const train of trains) {
        if (filters?.categories && filters.categories.size > 0 && !filters.categories.has(train.category)) {
            continue;
        }
        if (
            q &&
            !train.kaNumber.toLowerCase().includes(q) &&
            !train.name.toLowerCase().includes(q) &&
            !train.relation.toLowerCase().includes(q)
        ) {
            continue;
        }

        const evalState =
            evaluateTrainAtTime(train, simMinutes, spines, stationsMap) ??
            evaluateTrainAtTime(train, simMinutes + 1440, spines, stationsMap);

        if (evalState) {
            active.push(evalState);
        }
    }

    return active;
}

export function getTrainFullRouteCoords(
    train: TrainSchedule,
    spines: RailSpinesMap,
    stationsMap: Map<string, Station>,
    effectiveSimMinutes?: number,
): {
    passedCoords: [number, number][];
    remainingCoords: [number, number][];
    fullCoords: [number, number][];
} {
    const stops = train.stops;
    if (!stops || stops.length < 2) {
        return { passedCoords: [], remainingCoords: [], fullCoords: [] };
    }

    const passedCoords: [number, number][] = [];
    const remainingCoords: [number, number][] = [];
    const fullCoords: [number, number][] = [];

    const t = effectiveSimMinutes ?? stops[0].dep;

    for (let i = 0; i < stops.length - 1; i++) {
        const fromStop = stops[i];
        const toStop = stops[i + 1];
        const poly = getSegmentPolyline(train.category, fromStop.code, toStop.code, spines, stationsMap);

        for (let k = 0; k < poly.length; k++) {
            if (fullCoords.length > 0 && k === 0) continue;
            fullCoords.push(poly[k]);
        }

        if (t >= toStop.arr) {
            for (let k = 0; k < poly.length; k++) {
                if (passedCoords.length > 0 && k === 0) continue;
                passedCoords.push(poly[k]);
            }
        } else if (t <= fromStop.dep) {
            for (let k = 0; k < poly.length; k++) {
                if (remainingCoords.length > 0 && k === 0) continue;
                remainingCoords.push(poly[k]);
            }
        } else {
            const segDurationMin = Math.max(0.05, toStop.arr - fromStop.dep);
            const linearP = Math.max(0, Math.min(1, (t - fromStop.dep) / segDurationMin));
            const startIsStop = !fromStop.pass;
            const endIsStop = !toStop.pass;
            let easedP = linearP;
            if (startIsStop && endIsStop) {
                easedP = 0.5 - 0.5 * Math.cos(Math.PI * linearP);
            } else if (startIsStop && !endIsStop) {
                easedP = 1 - Math.cos((Math.PI / 2) * linearP);
            } else if (!startIsStop && endIsStop) {
                easedP = Math.sin((Math.PI / 2) * linearP);
            }

            const sample = samplePolylineAtFraction(poly, easedP);
            const splitCoord: [number, number] = [sample.lng, sample.lat];

            for (let k = 0; k <= sample.index; k++) {
                if (passedCoords.length > 0 && k === 0) continue;
                passedCoords.push(poly[k]);
            }
            passedCoords.push(splitCoord);

            remainingCoords.push(splitCoord);
            for (let k = sample.index + 1; k < poly.length; k++) {
                remainingCoords.push(poly[k]);
            }
        }
    }

    return { passedCoords, remainingCoords, fullCoords };
}

function computeCyclicDelta(eventTimeMin: number, simMinutes: number): number {
    const eMod = ((eventTimeMin % 1440) + 1440) % 1440;
    const sMod = ((simMinutes % 1440) + 1440) % 1440;
    let delta = eMod - sMod;
    if (delta < -720) delta += 1440;
    if (delta > 720) delta -= 1440;
    return delta;
}

export function getStationBoard(
    stationCode: string,
    trains: TrainSchedule[],
    simMinutes: number,
    windowMinutes = 180,
): {
    entries: StationBoardEntry[];
    junctionMeets: JunctionMeet[];
} {
    const entries: StationBoardEntry[] = [];
    const upperCode = stationCode.toUpperCase();

    for (const train of trains) {
        for (let i = 0; i < train.stops.length; i++) {
            const stop = train.stops[i];
            if (stop.code.toUpperCase() !== upperCode) continue;

            const isOrigin = i === 0;
            const isDestination = i === train.stops.length - 1;
            const isPass = Boolean(stop.pass);

            const dwellCheck =
                !isPass &&
                stop.dep > stop.arr &&
                ((simMinutes >= stop.arr && simMinutes <= stop.dep) ||
                    (simMinutes + 1440 >= stop.arr && simMinutes + 1440 <= stop.dep));

            const eventTimeMin = isDestination ? stop.arr : stop.dep;
            const deltaMinutes = dwellCheck ? 0 : computeCyclicDelta(eventTimeMin, simMinutes);

            if (!dwellCheck && (deltaMinutes < -5 || deltaMinutes > windowMinutes)) {
                continue;
            }

            let status: StationBoardEntry['status'] = 'departing';
            if (dwellCheck) {
                status = 'dwelling';
            } else if (isPass) {
                status = 'passing';
            } else if (isDestination) {
                status = 'arriving';
            } else if (isOrigin) {
                status = 'departing';
            } else {
                const arrDelta = computeCyclicDelta(stop.arr, simMinutes);
                status = arrDelta > 0 ? 'arriving' : 'departing';
            }

            const directionLabel = isOrigin
                ? `Ke ${train.destinationName || train.destination}`
                : isDestination
                  ? `Dari ${train.originName || train.origin}`
                  : `${train.originName || train.origin} → ${train.destinationName || train.destination}`;

            entries.push({
                train,
                stop,
                eventTimeMin,
                deltaMinutes,
                status,
                isPassThrough: isPass,
                directionLabel,
            });
        }
    }

    entries.sort((a, b) => a.deltaMinutes - b.deltaMinutes);

    const junctionMeets: JunctionMeet[] = [];
    const seenPairs = new Set<string>();

    for (let i = 0; i < entries.length; i++) {
        for (let j = i + 1; j < entries.length; j++) {
            const a = entries[i];
            const b = entries[j];
            if (a.train.id === b.train.id) continue;
            const gap = Math.abs(a.deltaMinutes - b.deltaMinutes);
            if (gap > 3) break;
            if (a.deltaMinutes < -2 && b.deltaMinutes < -2) continue;

            const pairKey = [a.train.id, b.train.id].sort().join('::');
            if (seenPairs.has(pairKey)) continue;
            seenPairs.add(pairKey);

            junctionMeets.push({
                id: `${upperCode}:${pairKey}`,
                stationCode: upperCode,
                first: a,
                second: b,
                gapMinutes: Math.round(gap * 10) / 10,
                eventTimeMin: a.eventTimeMin,
            });
        }
    }

    return { entries, junctionMeets };
}
