import type { FeatureCollection } from 'geojson';
import type { DatasetMeta, RailSpinesMap, Station, TrainSchedule } from '@/types/gapeka';

export interface LoadedGapekaData {
    meta: DatasetMeta | null;
    stations: Station[];
    stationsMap: Map<string, Station>;
    spines: RailSpinesMap;
    railNetwork: FeatureCollection | null;
    trains: TrainSchedule[];
    trainsById: Map<string, TrainSchedule>;
}

const SCHEDULE_FILES = [
    '/data/schedules-intercity.json',
    '/data/schedules-local.json',
    '/data/schedules-commuter.json',
    '/data/schedules-urban.json',
    '/data/schedules-freight.json',
] as const;

let cachedMetaPromise: Promise<DatasetMeta | null> | null = null;
let cachedStationsPromise: Promise<{ stations: Station[]; stationsMap: Map<string, Station> }> | null = null;
let cachedSpinesPromise: Promise<RailSpinesMap> | null = null;
let cachedNetworkPromise: Promise<FeatureCollection | null> | null = null;
let cachedTrainsPromise: Promise<{ trains: TrainSchedule[]; trainsById: Map<string, TrainSchedule> }> | null = null;

async function fetchJsonSafe<T>(url: string, fallback: T): Promise<T> {
    try {
        const res = await fetch(url, {
            headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
            return fallback;
        }
        return (await res.json()) as T;
    } catch {
        return fallback;
    }
}

export function loadMeta(): Promise<DatasetMeta | null> {
    if (!cachedMetaPromise) {
        cachedMetaPromise = fetchJsonSafe<DatasetMeta | null>('/data/meta.json', null);
    }
    return cachedMetaPromise;
}

export function loadStations(): Promise<{ stations: Station[]; stationsMap: Map<string, Station> }> {
    if (!cachedStationsPromise) {
        cachedStationsPromise = fetchJsonSafe<Station[]>('/data/stations.json', []).then((stations) => {
            const stationsMap = new Map<string, Station>();
            for (const station of stations) {
                stationsMap.set(station.code, station);
            }
            return { stations, stationsMap };
        });
    }
    return cachedStationsPromise;
}

export function loadRailSpines(): Promise<RailSpinesMap> {
    if (!cachedSpinesPromise) {
        cachedSpinesPromise = fetchJsonSafe<RailSpinesMap>('/data/rail-spines.json', {});
    }
    return cachedSpinesPromise;
}

export function loadRailNetwork(): Promise<FeatureCollection | null> {
    if (!cachedNetworkPromise) {
        cachedNetworkPromise = fetchJsonSafe<FeatureCollection | null>('/data/rail-network.geojson', null);
    }
    return cachedNetworkPromise;
}

export function loadAllTrains(): Promise<{ trains: TrainSchedule[]; trainsById: Map<string, TrainSchedule> }> {
    if (!cachedTrainsPromise) {
        cachedTrainsPromise = Promise.all(SCHEDULE_FILES.map((file) => fetchJsonSafe<TrainSchedule[]>(file, []))).then(
            (chunks) => {
                const trains: TrainSchedule[] = [];
                const trainsById = new Map<string, TrainSchedule>();
                for (const chunk of chunks) {
                    for (const train of chunk) {
                        if (!trainsById.has(train.id)) {
                            trains.push(train);
                            trainsById.set(train.id, train);
                        }
                    }
                }
                return { trains, trainsById };
            },
        );
    }
    return cachedTrainsPromise;
}

export async function loadFullGapekaDataset(): Promise<LoadedGapekaData> {
    const [meta, stationsRes, spines, railNetwork, trainsRes] = await Promise.all([
        loadMeta(),
        loadStations(),
        loadRailSpines(),
        loadRailNetwork(),
        loadAllTrains(),
    ]);

    return {
        meta,
        stations: stationsRes.stations,
        stationsMap: stationsRes.stationsMap,
        spines,
        railNetwork,
        trains: trainsRes.trains,
        trainsById: trainsRes.trainsById,
    };
}
