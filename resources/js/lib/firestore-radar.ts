import type { User } from 'firebase/auth';
import {
    Timestamp,
    type Unsubscribe,
    addDoc,
    collection,
    deleteDoc,
    doc,
    limit,
    onSnapshot,
    orderBy,
    query,
    setDoc,
    where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '@/lib/firebase';
import type { LiveGPSSession, SpottingReport, SpottingStatus } from '@/types/gapeka';

const LIVE_GPS_COLLECTION = 'live_gps_sessions';
const SPOTTING_COLLECTION = 'spotting_reports';
const LIVE_GPS_TTL_MS = 5 * 60 * 1000;

const ALLOWED_SPOTTING_STATUSES = new Set<SpottingStatus>([
    'on_time',
    'delayed',
    'early',
    'passing',
    'dwelling',
    'cancelled',
]);

export interface LiveGpsUpsertInput {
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
}

export interface LiveGpsUpsertResult {
    docId: string;
    createdAt: Timestamp;
    session: LiveGPSSession;
}

export interface SpottingReportCreateInput {
    train_id: string;
    ka_number: string;
    train_name: string;
    station_code: string;
    station_name: string;
    locomotive: string;
    consist_notes: string;
    delay_minutes: number;
    status: SpottingStatus;
    notes: string;
    reporter_name: string;
}

function sanitizeText(value: string, maxLength: number): string {
    return value.trim().slice(0, maxLength);
}

function sanitizeNickname(value: string, fallback: string): string {
    const cleaned = value.trim();
    if (!cleaned || cleaned.includes('@')) {
        return fallback;
    }
    return cleaned.slice(0, 60);
}

function clampNumber(value: number, min: number, max: number, fallback = min): number {
    if (!Number.isFinite(value)) return fallback;
    return Math.min(max, Math.max(min, value));
}

function normalizeHeading(value: number): number {
    if (!Number.isFinite(value)) return 0;
    const mod = ((value % 360) + 360) % 360;
    return clampNumber(mod, 0, 360, 0);
}

function readString(value: unknown, fallback = ''): string {
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    return fallback;
}

function readNumber(value: unknown, fallback = 0): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim()) {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
}

function timestampToIso(value: unknown): string {
    if (value instanceof Timestamp) {
        return value.toDate().toISOString();
    }
    if (
        value &&
        typeof value === 'object' &&
        'toDate' in value &&
        typeof (value as { toDate: () => Date }).toDate === 'function'
    ) {
        return (value as { toDate: () => Date }).toDate().toISOString();
    }
    if (typeof value === 'string' && value.trim()) {
        return value;
    }
    return new Date().toISOString();
}

export function getDefaultNicknameFromUser(user: User | null, fallback: string): string {
    const displayName = user?.displayName?.trim() ?? '';
    if (!displayName || displayName.includes('@')) {
        return fallback;
    }
    return displayName.slice(0, 60);
}

export function subscribeLiveGpsSessions(
    onUpdate: (sessions: LiveGPSSession[]) => void,
    onError?: (error: Error) => void,
): Unsubscribe {
    const q = query(collection(db, LIVE_GPS_COLLECTION), orderBy('updated_at', 'desc'), limit(100));

    return onSnapshot(
        q,
        (snapshot) => {
            const nowMs = Date.now();
            const sessions: LiveGPSSession[] = [];

            for (const docSnap of snapshot.docs) {
                const data = docSnap.data() as Record<string, unknown>;
                const expiresIso = timestampToIso(data.expires_at);
                const expiresMs = new Date(expiresIso).getTime();
                if (Number.isNaN(expiresMs) || expiresMs <= nowMs) {
                    continue;
                }

                sessions.push({
                    id: docSnap.id,
                    ownerId: readString(data.ownerId),
                    session_token: readString(data.session_token),
                    train_id: readString(data.train_id),
                    ka_number: readString(data.ka_number),
                    train_name: readString(data.train_name),
                    reporter_name: readString(data.reporter_name, 'Penumpang KA'),
                    lat: readNumber(data.lat),
                    lng: readNumber(data.lng),
                    speed_kmh: readNumber(data.speed_kmh),
                    heading: readNumber(data.heading),
                    accuracy_m: readNumber(data.accuracy_m),
                    expires_at: expiresIso,
                    created_at: data.created_at ? timestampToIso(data.created_at) : undefined,
                    updated_at: data.updated_at ? timestampToIso(data.updated_at) : undefined,
                });
            }

            onUpdate(sessions);
        },
        (err) => {
            try {
                handleFirestoreError(err, OperationType.LIST, LIVE_GPS_COLLECTION);
            } catch (wrapped) {
                onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
            }
        },
    );
}

export function subscribeSpottingReports(
    options: { stationCode?: string; max?: number },
    onUpdate: (reports: SpottingReport[]) => void,
    onError?: (error: Error) => void,
): Unsubscribe {
    const stationCode = options.stationCode?.trim().toUpperCase();
    const maxItems = options.max ?? (stationCode ? 100 : 50);

    // Filter by station_code without orderBy so no composite index is required; sort client-side.
    const q = stationCode
        ? query(collection(db, SPOTTING_COLLECTION), where('station_code', '==', stationCode), limit(100))
        : query(collection(db, SPOTTING_COLLECTION), orderBy('created_at', 'desc'), limit(maxItems));

    return onSnapshot(
        q,
        (snapshot) => {
            const reports: SpottingReport[] = snapshot.docs.map((docSnap) => {
                const data = docSnap.data() as Record<string, unknown>;
                return {
                    id: docSnap.id,
                    ownerId: readString(data.ownerId),
                    train_id: readString(data.train_id),
                    ka_number: readString(data.ka_number),
                    train_name: readString(data.train_name),
                    station_code: readString(data.station_code),
                    station_name: readString(data.station_name),
                    locomotive: readString(data.locomotive),
                    consist_notes: readString(data.consist_notes),
                    delay_minutes: readNumber(data.delay_minutes),
                    status: readString(data.status, 'on_time') as SpottingStatus,
                    notes: readString(data.notes),
                    reporter_name: readString(data.reporter_name, 'Railfan Nusantara'),
                    created_at: timestampToIso(data.created_at),
                };
            });

            if (stationCode) {
                reports.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
            }

            onUpdate(reports.slice(0, maxItems));
        },
        (err) => {
            try {
                handleFirestoreError(err, OperationType.LIST, SPOTTING_COLLECTION);
            } catch (wrapped) {
                onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
            }
        },
    );
}

export async function upsertLiveGpsSession(
    user: User,
    input: LiveGpsUpsertInput,
    existingCreatedAt?: Timestamp | null,
): Promise<LiveGpsUpsertResult> {
    const cleanToken = input.session_token.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
    if (!cleanToken) {
        throw new Error('Token sesi GPS tidak valid.');
    }

    if (
        !Number.isFinite(input.lat) ||
        input.lat < -11 ||
        input.lat > 6 ||
        !Number.isFinite(input.lng) ||
        input.lng < 95 ||
        input.lng > 141
    ) {
        throw new Error(
            'Koordinat GPS berada di luar cakupan wilayah rel Indonesia (-11..6 LS, 95..141 BT). Aktifkan mode "Simulasi GPS On-Board" untuk uji coba.',
        );
    }

    const trainId = sanitizeText(input.train_id, 128);
    const kaNumber = sanitizeText(input.ka_number, 48);
    const trainName = sanitizeText(input.train_name, 120);
    if (!trainId || !kaNumber || !trainName) {
        throw new Error('Data kereta api tidak lengkap.');
    }

    const docId = `${user.uid.slice(0, 128)}_${cleanToken}`;
    const path = `${LIVE_GPS_COLLECTION}/${docId}`;
    const nowMs = Date.now();
    const nowTs = Timestamp.fromMillis(nowMs);
    const createdTs = existingCreatedAt ?? nowTs;
    const expiresTs = Timestamp.fromMillis(nowMs + LIVE_GPS_TTL_MS);

    const payload = {
        ownerId: user.uid.slice(0, 128),
        session_token: cleanToken,
        train_id: trainId,
        ka_number: kaNumber,
        train_name: trainName,
        reporter_name: sanitizeNickname(input.reporter_name, 'Penumpang KA'),
        lat: Number(input.lat),
        lng: Number(input.lng),
        speed_kmh: clampNumber(input.speed_kmh, 0, 420, 0),
        heading: normalizeHeading(input.heading),
        accuracy_m: clampNumber(input.accuracy_m, 0, 5000, 15),
        expires_at: expiresTs,
        created_at: createdTs,
        updated_at: nowTs,
    };

    try {
        await setDoc(doc(db, LIVE_GPS_COLLECTION, docId), payload);
    } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
    }

    return {
        docId,
        createdAt: createdTs,
        session: {
            id: docId,
            ...payload,
            expires_at: expiresTs.toDate().toISOString(),
            created_at: createdTs.toDate().toISOString(),
            updated_at: nowTs.toDate().toISOString(),
        },
    };
}

export async function deleteLiveGpsSession(docId: string): Promise<void> {
    const cleanId = docId.trim();
    if (!cleanId) return;
    const path = `${LIVE_GPS_COLLECTION}/${cleanId}`;
    try {
        await deleteDoc(doc(db, LIVE_GPS_COLLECTION, cleanId));
    } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
    }
}

export async function createSpottingReport(user: User, input: SpottingReportCreateInput): Promise<SpottingReport> {
    const trainId = sanitizeText(input.train_id, 128);
    const kaNumber = sanitizeText(input.ka_number, 48);
    const trainName = sanitizeText(input.train_name, 120);
    const stationCode = input.station_code
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 32);
    const stationName = sanitizeText(input.station_name, 120);

    if (!trainId || !kaNumber || !trainName || !stationCode || !stationName) {
        throw new Error('Data kereta api dan stasiun wajib diisi.');
    }

    const status: SpottingStatus = ALLOWED_SPOTTING_STATUSES.has(input.status) ? input.status : 'on_time';
    const rawDelay = Number.isFinite(input.delay_minutes) ? Math.trunc(input.delay_minutes) : 0;
    const delayMinutes = Math.max(-60, Math.min(720, rawDelay));
    const createdTs = Timestamp.now();

    const payload = {
        ownerId: user.uid.slice(0, 128),
        train_id: trainId,
        ka_number: kaNumber,
        train_name: trainName,
        station_code: stationCode,
        station_name: stationName,
        locomotive: sanitizeText(input.locomotive, 64),
        consist_notes: sanitizeText(input.consist_notes, 200),
        delay_minutes: delayMinutes,
        status,
        notes: sanitizeText(input.notes, 500),
        reporter_name: sanitizeNickname(input.reporter_name, 'Railfan Nusantara'),
        created_at: createdTs,
    };

    try {
        const ref = await addDoc(collection(db, SPOTTING_COLLECTION), payload);
        return {
            id: ref.id,
            ...payload,
            created_at: createdTs.toDate().toISOString(),
        };
    } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, SPOTTING_COLLECTION);
    }
}

export async function deleteSpottingReport(reportId: string): Promise<void> {
    const cleanId = reportId.trim();
    if (!cleanId) return;
    const path = `${SPOTTING_COLLECTION}/${cleanId}`;
    try {
        await deleteDoc(doc(db, SPOTTING_COLLECTION, cleanId));
    } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
    }
}
