import { useEffect, useMemo, useRef, useState } from 'react';
import type { Timestamp } from 'firebase/firestore';
import { ExternalLink, LocateFixed, LogIn, Radio, Square, Wifi } from 'lucide-react';
import { useFirebaseAuth } from '@/components/radar/FirebaseAuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { auth } from '@/lib/firebase';
import { deleteLiveGpsSession, getDefaultNicknameFromUser, upsertLiveGpsSession } from '@/lib/firestore-radar';
import type { ActiveTrainState, LiveGPSSession, TrainSchedule } from '@/types/gapeka';

interface ShareGpsDialogProps {
    open: boolean;
    initialTrain: TrainSchedule | null;
    trains: TrainSchedule[];
    activeTrainsById: Map<string, ActiveTrainState>;
    onOpenChange: (open: boolean) => void;
    onSessionUpdated: (session: LiveGPSSession) => void;
    onSessionStopped: (sessionToken: string, trainId: string) => void;
}

function generateSessionToken(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `gps-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function ShareGpsDialog({
    open,
    initialTrain,
    trains,
    activeTrainsById,
    onOpenChange,
    onSessionUpdated,
    onSessionStopped,
}: ShareGpsDialogProps) {
    const { user, signingIn, authError, needsExternalBrowser, standaloneSignInUrl, signIn, clearAuthError } =
        useFirebaseAuth();

    const [trainSearch, setTrainSearch] = useState('');
    const [selectedTrainId, setSelectedTrainId] = useState<string>(initialTrain?.id ?? '');
    const [reporterName, setReporterName] = useState('Penumpang KA');
    const [simulateOnBoard, setSimulateOnBoard] = useState(false);
    const [isSharing, setIsSharing] = useState(false);
    const [sessionToken, setSessionToken] = useState<string | null>(null);
    const [statusMessage, setStatusMessage] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [lastPingCoords, setLastPingCoords] = useState<{ lat: number; lng: number; speed: number } | null>(null);

    const watchIdRef = useRef<number | null>(null);
    const intervalIdRef = useRef<number | null>(null);
    const activeDocIdRef = useRef<string | null>(null);
    const createdAtRef = useRef<Timestamp | null>(null);
    const latestCoordsRef = useRef<{
        lat: number;
        lng: number;
        speedKmh: number;
        heading: number;
        accuracyM: number;
    } | null>(null);
    const activeTrainsByIdRef = useRef(activeTrainsById);
    activeTrainsByIdRef.current = activeTrainsById;

    useEffect(() => {
        if (initialTrain) {
            setSelectedTrainId(initialTrain.id);
        }
    }, [initialTrain]);

    useEffect(() => {
        if (user) {
            setReporterName((prev) =>
                prev === 'Penumpang KA' || !prev.trim() ? getDefaultNicknameFromUser(user, 'Penumpang KA') : prev,
            );
        }
    }, [user]);

    useEffect(() => {
        if (open) {
            clearAuthError();
            setErrorMessage(null);
        }
    }, [open, clearAuthError]);

    const selectedTrain = useMemo(
        () => trains.find((t) => t.id === selectedTrainId) ?? initialTrain ?? null,
        [trains, selectedTrainId, initialTrain],
    );

    const matchingTrains = useMemo(() => {
        const q = trainSearch.trim().toLowerCase();
        if (!q) {
            const activeSlice = Array.from(activeTrainsById.values())
                .slice(0, 8)
                .map((a) => a.train);
            return activeSlice.length > 0 ? activeSlice : trains.slice(0, 8);
        }
        return trains
            .filter(
                (t) =>
                    t.kaNumber.toLowerCase().includes(q) ||
                    t.name.toLowerCase().includes(q) ||
                    t.relation.toLowerCase().includes(q),
            )
            .slice(0, 10);
    }, [trainSearch, trains, activeTrainsById]);

    const clearWatchAndTimer = () => {
        if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
        }
        if (intervalIdRef.current !== null) {
            window.clearInterval(intervalIdRef.current);
            intervalIdRef.current = null;
        }
    };

    const postGpsPing = async (
        token: string,
        train: TrainSchedule,
        coords: { lat: number; lng: number; speedKmh: number; heading: number; accuracyM: number },
        overrideUser?: typeof user,
    ) => {
        const activeUser = overrideUser ?? auth.currentUser;
        if (!activeUser) {
            setErrorMessage('Sesi masuk Google berakhir. Silakan masuk kembali untuk melanjutkan siaran GPS.');
            clearWatchAndTimer();
            setIsSharing(false);
            return;
        }

        try {
            const result = await upsertLiveGpsSession(
                activeUser,
                {
                    session_token: token,
                    train_id: train.id,
                    ka_number: train.kaNumber,
                    train_name: train.name,
                    reporter_name: reporterName.trim() || getDefaultNicknameFromUser(activeUser, 'Penumpang KA'),
                    lat: coords.lat,
                    lng: coords.lng,
                    speed_kmh: coords.speedKmh,
                    heading: coords.heading,
                    accuracy_m: coords.accuracyM,
                },
                createdAtRef.current,
            );
            createdAtRef.current = result.createdAt;
            activeDocIdRef.current = result.docId;
            onSessionUpdated(result.session);
            setErrorMessage(null);
            setLastPingCoords({
                lat: coords.lat,
                lng: coords.lng,
                speed: Math.round(coords.speedKmh),
            });
            setStatusMessage('Siaran GPS aktif — diperbarui setiap 10 detik');
        } catch (err) {
            const raw = err instanceof Error ? err.message : String(err);
            setErrorMessage(
                raw.startsWith('{')
                    ? 'Gagal mengirim posisi Live GPS. Periksa izin akun atau koneksi internet Anda.'
                    : raw,
            );
        }
    };

    const stopSharing = async () => {
        clearWatchAndTimer();

        const token = sessionToken;
        const docId = activeDocIdRef.current;
        const trainId = selectedTrain?.id ?? '';

        setIsSharing(false);
        setSessionToken(null);
        activeDocIdRef.current = null;
        createdAtRef.current = null;
        setStatusMessage('Siaran GPS dihentikan.');

        if (docId) {
            try {
                await deleteLiveGpsSession(docId);
            } catch {
                // Ignore cleanup failure when stopping broadcast
            }
        }
        if (token) {
            onSessionStopped(token, trainId);
        }
    };

    const startSharing = async () => {
        if (!selectedTrain) {
            setErrorMessage('Pilih kereta api terlebih dahulu.');
            return;
        }

        setErrorMessage(null);
        let activeUser = user ?? auth.currentUser;
        if (!activeUser) {
            setStatusMessage('Menunggu masuk dengan Google...');
            activeUser = await signIn();
            if (!activeUser) {
                setStatusMessage(null);
                return;
            }
        }

        const token = generateSessionToken();
        createdAtRef.current = null;
        activeDocIdRef.current = `${activeUser.uid}_${token}`;
        setSessionToken(token);
        setIsSharing(true);

        const sendSimulatedOrLatest = async () => {
            if (simulateOnBoard) {
                const active = activeTrainsByIdRef.current.get(selectedTrain.id);
                const lat = active?.lat ?? -6.1754;
                const lng = active?.lng ?? 106.8272;
                const speedKmh = active?.speedKmh ?? 85;
                const heading = active?.bearingDeg ?? 90;
                await postGpsPing(
                    token,
                    selectedTrain,
                    {
                        lat: Number(lat.toFixed(5)),
                        lng: Number(lng.toFixed(5)),
                        speedKmh,
                        heading,
                        accuracyM: 8,
                    },
                    activeUser,
                );
            } else if (latestCoordsRef.current) {
                await postGpsPing(token, selectedTrain, latestCoordsRef.current, activeUser);
            }
        };

        if (simulateOnBoard) {
            setStatusMessage('Mengirim koordinat demo on-board...');
            await sendSimulatedOrLatest();
            intervalIdRef.current = window.setInterval(() => {
                void sendSimulatedOrLatest();
            }, 10000);
            return;
        }

        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            setErrorMessage(
                'Browser tidak mendukung Geolocation API. Aktifkan mode "Simulasi GPS On-Board" untuk uji coba.',
            );
            setIsSharing(false);
            setSessionToken(null);
            activeDocIdRef.current = null;
            return;
        }

        setStatusMessage('Meminta izin lokasi GPS perangkat...');
        let sentFirst = false;

        watchIdRef.current = navigator.geolocation.watchPosition(
            (pos) => {
                const speedKmh = pos.coords.speed !== null ? Math.max(0, pos.coords.speed * 3.6) : 0;
                const heading =
                    pos.coords.heading !== null && !Number.isNaN(pos.coords.heading) ? pos.coords.heading : 0;
                const coords = {
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                    speedKmh,
                    heading,
                    accuracyM: pos.coords.accuracy ?? 15,
                };
                latestCoordsRef.current = coords;
                if (!sentFirst) {
                    sentFirst = true;
                    void postGpsPing(token, selectedTrain, coords, activeUser);
                }
            },
            (err) => {
                setErrorMessage(
                    `Izin GPS gagal (${err.message}). Anda bisa mengaktifkan "Simulasi GPS On-Board" di bawah untuk demo.`,
                );
            },
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 },
        );

        intervalIdRef.current = window.setInterval(() => {
            void sendSimulatedOrLatest();
        }, 10000);
    };

    useEffect(() => {
        return () => {
            clearWatchAndTimer();
        };
    }, []);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <div className="flex items-center gap-2">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                            <Radio className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                            <DialogTitle>Bagikan Live GPS Kereta</DialogTitle>
                            <DialogDescription>
                                Siarkan posisi real-time dari atas kereta ke seluruh pengguna radar.
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <div className="space-y-4">
                    {!user && (
                        <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">
                                    Siaran Live GPS memerlukan akun Google untuk verifikasi pelapor.
                                </span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    disabled={signingIn}
                                    onClick={() => void signIn()}
                                    className="shrink-0 gap-1 border-primary/40 text-primary hover:bg-primary/15"
                                >
                                    <LogIn className="size-3" aria-hidden="true" />
                                    <span>{signingIn ? 'Masuk...' : 'Masuk Google'}</span>
                                </Button>
                            </div>
                            {needsExternalBrowser && (
                                <a
                                    href={standaloneSignInUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-amber-300 underline hover:text-amber-200"
                                >
                                    <span>Open in Browser to Sign In</span>
                                    <ExternalLink className="size-3" aria-hidden="true" />
                                </a>
                            )}
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <Label htmlFor="gps-reporter-name">Nama Pelapor / Railfan</Label>
                        <Input
                            id="gps-reporter-name"
                            value={reporterName}
                            onChange={(e) => setReporterName(e.target.value)}
                            maxLength={60}
                            disabled={isSharing}
                            placeholder="Mis. Railfan Daop 1"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="gps-train-search">Pilih Kereta Api</Label>
                        {selectedTrain ? (
                            <div className="flex items-center justify-between rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2">
                                <div>
                                    <div className="text-xs font-bold text-foreground">
                                        KA {selectedTrain.kaNumber} — {selectedTrain.name}
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">{selectedTrain.relation}</div>
                                </div>
                                {!isSharing && (
                                    <Button variant="ghost" size="xs" onClick={() => setSelectedTrainId('')}>
                                        Ganti
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <Input
                                    id="gps-train-search"
                                    value={trainSearch}
                                    onChange={(e) => setTrainSearch(e.target.value)}
                                    placeholder="Cari nomor atau nama KA..."
                                />
                                <ul className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-border p-1">
                                    {matchingTrains.map((t) => (
                                        <li key={t.id}>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedTrainId(t.id)}
                                                className="flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-accent"
                                            >
                                                <span className="font-medium">
                                                    <span className="font-mono font-bold text-primary">
                                                        KA {t.kaNumber}
                                                    </span>{' '}
                                                    {t.name}
                                                </span>
                                                <span className="text-[10px] text-muted-foreground">{t.relation}</span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2.5">
                        <div>
                            <Label htmlFor="gps-simulate-switch" className="cursor-pointer text-xs font-medium">
                                Simulasi GPS On-Board (Mode Demo)
                            </Label>
                            <p className="text-[11px] text-muted-foreground">
                                Uji siaran langsung dari desktop tanpa GPS perangkat.
                            </p>
                        </div>
                        <Switch
                            id="gps-simulate-switch"
                            checked={simulateOnBoard}
                            onCheckedChange={setSimulateOnBoard}
                            disabled={isSharing}
                        />
                    </div>

                    {statusMessage && (
                        <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                            <div className="flex items-center gap-1.5 font-medium">
                                <Wifi className="size-3.5" aria-hidden="true" />
                                <span>{statusMessage}</span>
                            </div>
                            {lastPingCoords && (
                                <p className="mt-1 font-mono text-[11px] text-emerald-200/80">
                                    {lastPingCoords.lat.toFixed(5)}, {lastPingCoords.lng.toFixed(5)} •{' '}
                                    {lastPingCoords.speed} km/j
                                </p>
                            )}
                        </div>
                    )}

                    {(errorMessage || authError) && (
                        <div
                            role="alert"
                            className="space-y-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                        >
                            <p>{errorMessage || authError}</p>
                            {!user && needsExternalBrowser && (
                                <a
                                    href={standaloneSignInUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-amber-200 underline hover:text-amber-100"
                                >
                                    <span>Open in Browser to Sign In</span>
                                    <ExternalLink className="size-3" aria-hidden="true" />
                                </a>
                            )}
                        </div>
                    )}
                </div>

                <DialogFooter>
                    {isSharing ? (
                        <Button variant="destructive" onClick={() => void stopSharing()} className="w-full gap-1.5">
                            <Square className="size-3.5" aria-hidden="true" />
                            <span>Hentikan Berbagi GPS</span>
                        </Button>
                    ) : (
                        <Button
                            onClick={() => void startSharing()}
                            disabled={!selectedTrain || signingIn}
                            className="w-full gap-1.5 bg-emerald-600 text-white hover:bg-emerald-500"
                        >
                            <LocateFixed className="size-4" aria-hidden="true" />
                            <span>{signingIn ? 'Masuk dengan Google...' : 'Mulai Berbagi GPS'}</span>
                        </Button>
                    )}
                    {isSharing && (
                        <Badge variant="emerald" className="justify-center">
                            Sesi Aktif
                        </Badge>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
