export type TrainCategory = 'intercity' | 'local' | 'commuter' | 'mrt' | 'lrt' | 'whoosh' | 'airport' | 'freight';

export interface Station {
    code: string;
    name: string;
    lat: number;
    lng: number;
    island: string;
    daop: string;
    network: string;
    isMajor: boolean;
}

export interface TrainStop {
    code: string;
    arr: number;
    dep: number;
    pass?: boolean;
    dwell?: number;
}

export interface TrainSchedule {
    id: string;
    kaNumber: string;
    name: string;
    category: TrainCategory;
    serviceClass: string;
    relation: string;
    origin: string;
    destination: string;
    originName: string;
    destinationName: string;
    depTime: string;
    arrTime: string;
    facultative: boolean;
    days: string;
    maxSpeedKmh: number;
    lineColor: string;
    corridor: string;
    stops: TrainStop[];
}

export interface DatasetCounts {
    stations: number;
    trains: number;
    intercity: number;
    local: number;
    commuter: number;
    mrt: number;
    lrt: number;
    whoosh: number;
    airport: number;
    freight: number;
    sumatra: number;
}

export interface DatasetMeta {
    edition: string;
    regulation: string;
    effectiveDate: string;
    generatedAt: string;
    counts: DatasetCounts;
}

export type RailSpinesMap = Record<string, [number, number][]>;

export interface LiveGPSSession {
    id: string;
    ownerId: string;
    session_token: string;
    train_id: string;
    ka_number: string;
    train_name: string;
    reporter_name: string;
    lat: number;
    lng: number;
    speed_kmh: number;
    heading: number;
    accuracy_m: number;
    expires_at: string;
    created_at?: string;
    updated_at?: string;
}

export type SpottingStatus = 'on_time' | 'delayed' | 'early' | 'passing' | 'dwelling' | 'cancelled';

export interface SpottingReport {
    id: string;
    ownerId: string;
    train_id: string;
    ka_number: string;
    train_name: string;
    station_code: string;
    station_name: string;
    locomotive: string;
    consist_notes: string;
    delay_minutes: number;
    status: SpottingStatus | (string & {});
    notes: string;
    reporter_name: string;
    created_at: string;
    updated_at?: string;
}

export interface ActiveTrainState {
    train: TrainSchedule;
    lng: number;
    lat: number;
    bearingDeg: number;
    speedKmh: number;
    status: 'running' | 'dwelling';
    currentStopCode: string | null;
    dwellMinutesLeft: number;
    segmentProgress: number;
    tripProgressPct: number;
    prevStop: TrainStop;
    nextStop: TrainStop;
    nextCommercialStop: TrainStop;
    etaNextStopMin: number;
    effectiveSimMinutes: number;
    isLiveGps: boolean;
    reporterName?: string;
    liveGpsSession?: LiveGPSSession;
}

export interface StationBoardEntry {
    train: TrainSchedule;
    stop: TrainStop;
    eventTimeMin: number;
    deltaMinutes: number;
    status: 'dwelling' | 'arriving' | 'departing' | 'passing';
    isPassThrough: boolean;
    directionLabel: string;
}

export interface JunctionMeet {
    id: string;
    stationCode: string;
    first: StationBoardEntry;
    second: StationBoardEntry;
    gapMinutes: number;
    eventTimeMin: number;
}

export type BasemapStyle = 'dark' | 'satellite' | 'light';

export type RailOverlayLayer = 'none' | 'standard' | 'maxspeed' | 'electrification' | 'signals' | 'gauge';

export type RegionKey = 'indonesia' | 'jabodetabek' | 'jabar' | 'jateng' | 'jatim' | 'sumatra';

export type RealtimeSyncStatus = 'live' | 'connecting' | 'standby';

export interface SharedPageProps {
    name: string;
    status?: string;
    [key: string]: unknown;
}

export interface RadarPageProps extends SharedPageProps {
    meta: DatasetMeta;
    focusTrainId?: string;
    focusStationCode?: string;
}

export interface SchedulesPageProps extends SharedPageProps {
    meta: DatasetMeta;
    initialQuery?: string;
    initialCategory?: string;
}

export interface StationShowPageProps extends SharedPageProps {
    stationCode: string;
    meta: DatasetMeta;
}
