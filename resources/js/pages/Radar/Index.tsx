import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import type { FeatureCollection } from 'geojson';
import { TrainFront } from 'lucide-react';
import { type FlyToTarget, RailMap, type SelectedRouteData } from '@/components/map/RailMap';
import { FirebaseAuthProvider, useFirebaseAuth } from '@/components/radar/FirebaseAuthContext';
import { RadarHud } from '@/components/radar/RadarHud';
import { SearchCommandDialog } from '@/components/radar/SearchCommandDialog';
import { ShareGpsDialog } from '@/components/radar/ShareGpsDialog';
import { SpottingReportDialog } from '@/components/radar/SpottingReportDialog';
import { StationBoard } from '@/components/radar/StationBoard';
import { type SimulationSpeed, TimeController } from '@/components/radar/TimeController';
import { TrainInspector } from '@/components/radar/TrainInspector';
import { loadFullGapekaDataset } from '@/lib/data-loader';
import { subscribeLiveGpsSessions, subscribeSpottingReports } from '@/lib/firestore-radar';
import { computeActiveTrains, getTrainFullRouteCoords, getWibMinutesNow } from '@/lib/simulation/engine';
import { CATEGORY_META, CATEGORY_ORDER, REGION_PRESETS } from '@/lib/utils';
import type {
    ActiveTrainState,
    BasemapStyle,
    LiveGPSSession,
    RadarPageProps,
    RailOverlayLayer,
    RailSpinesMap,
    RealtimeSyncStatus,
    RegionKey,
    SpottingReport,
    Station,
    TrainCategory,
    TrainSchedule,
} from '@/types/gapeka';

function RadarIndexContent() {
    const pageProps = usePage<RadarPageProps>().props;
    const { meta, focusTrainId, focusStationCode } = pageProps;
    const { user, authReady } = useFirebaseAuth();

    // Static dataset state
    const [loadingData, setLoadingData] = useState(true);
    const [stations, setStations] = useState<Station[]>([]);
    const [stationsMap, setStationsMap] = useState<Map<string, Station>>(() => new Map());
    const [spines, setSpines] = useState<RailSpinesMap>({});
    const [railNetwork, setRailNetwork] = useState<FeatureCollection | null>(null);
    const [trains, setTrains] = useState<TrainSchedule[]>([]);
    const [trainsById, setTrainsById] = useState<Map<string, TrainSchedule>>(() => new Map());

    // Live crowdsourcing state (auth-gated)
    const [liveGpsSessions, setLiveGpsSessions] = useState<LiveGPSSession[]>([]);
    const [spottingReports, setSpottingReports] = useState<SpottingReport[]>([]);
    const [realtimeStatus, setRealtimeStatus] = useState<RealtimeSyncStatus>('standby');

    // Simulation clock state
    const [simMinutes, setSimMinutes] = useState<number>(() => getWibMinutesNow());
    const [isLiveMode, setIsLiveMode] = useState(true);
    const [isPlaying, setIsPlaying] = useState(true);
    const [speed, setSpeed] = useState<SimulationSpeed>(1);

    // Map & UI preferences
    const [isDarkUi, setIsDarkUi] = useState(true);
    const [basemap, setBasemap] = useState<BasemapStyle>('dark');
    const [railOverlay, setRailOverlay] = useState<RailOverlayLayer>('none');
    const [region, setRegion] = useState<RegionKey>('indonesia');
    const [selectedCategories, setSelectedCategories] = useState<Set<TrainCategory>>(() => new Set());
    const [flyToTarget, setFlyToTarget] = useState<FlyToTarget | null>(null);
    const [followTrain, setFollowTrain] = useState(false);

    // Selection & dialogs
    const [selectedTrainId, setSelectedTrainId] = useState<string | null>(null);
    const [selectedStationCode, setSelectedStationCode] = useState<string | null>(null);
    const [searchOpen, setSearchOpen] = useState(false);
    const [shareGpsOpen, setShareGpsOpen] = useState(false);
    const [shareGpsTrain, setShareGpsTrain] = useState<TrainSchedule | null>(null);
    const [spottingOpen, setSpottingOpen] = useState(false);
    const [spottingTrain, setSpottingTrain] = useState<TrainSchedule | null>(null);
    const [spottingStation, setSpottingStation] = useState<Station | null>(null);

    const appliedFocusRef = useRef(false);

    // Sync document theme class
    useEffect(() => {
        if (typeof document === 'undefined') return;
        const root = document.documentElement;
        if (isDarkUi) {
            root.classList.remove('light');
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
            root.classList.add('light');
        }
    }, [isDarkUi]);

    // Load GAPEKA JSON dataset
    useEffect(() => {
        let active = true;
        void loadFullGapekaDataset().then((data) => {
            if (!active) return;
            setStations(data.stations);
            setStationsMap(data.stationsMap);
            setSpines(data.spines);
            setRailNetwork(data.railNetwork);
            setTrains(data.trains);
            setTrainsById(data.trainsById);
            setLoadingData(false);
        });
        return () => {
            active = false;
        };
    }, []);

    // Handle deep links (?train=... or ?station=...)
    useEffect(() => {
        if (loadingData || appliedFocusRef.current) return;
        appliedFocusRef.current = true;

        const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const targetTrainId = focusTrainId || params?.get('train') || '';
        const targetStationCode = focusStationCode || params?.get('station') || '';

        if (targetTrainId) {
            const tr = trainsById.get(targetTrainId);
            if (tr) {
                setSelectedTrainId(tr.id);
                setSelectedStationCode(null);
                setFollowTrain(true);
                const originSt = stationsMap.get(tr.origin);
                if (originSt) {
                    setFlyToTarget({
                        center: [originSt.lng, originSt.lat],
                        zoom: 10.5,
                        key: Date.now(),
                    });
                }
                return;
            }
        }

        if (targetStationCode) {
            const st = stationsMap.get(targetStationCode.toUpperCase());
            if (st) {
                setSelectedStationCode(st.code);
                setSelectedTrainId(null);
                setFlyToTarget({
                    center: [st.lng, st.lat],
                    zoom: 12.2,
                    key: Date.now(),
                });
            }
        }
    }, [loadingData, focusTrainId, focusStationCode, trainsById, stationsMap]);

    // Auth-gated live crowdsourcing listeners
    useEffect(() => {
        if (!authReady || !user) {
            setLiveGpsSessions([]);
            setSpottingReports([]);
            setRealtimeStatus('standby');
            return;
        }

        setRealtimeStatus('connecting');

        const unsubGps = subscribeLiveGpsSessions(
            (sessions) => {
                setLiveGpsSessions(sessions);
                setRealtimeStatus('live');
            },
            () => {
                setRealtimeStatus('standby');
            },
        );

        const unsubSpotting = subscribeSpottingReports(
            { max: 50 },
            (reports) => {
                setSpottingReports(reports);
                setRealtimeStatus('live');
            },
            () => {
                setRealtimeStatus('standby');
            },
        );

        return () => {
            unsubGps();
            unsubSpotting();
        };
    }, [authReady, user]);

    // Periodic cleanup for locally expired Live GPS sessions
    useEffect(() => {
        if (liveGpsSessions.length === 0) return;
        const timer = window.setInterval(() => {
            const nowMs = Date.now();
            setLiveGpsSessions((prev) => {
                const next = prev.filter((s) => new Date(s.expires_at).getTime() > nowMs);
                return next.length === prev.length ? prev : next;
            });
        }, 15000);
        return () => window.clearInterval(timer);
    }, [liveGpsSessions.length]);

    // Keyboard shortcut Cmd/Ctrl + K or '/'
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setSearchOpen((prev) => !prev);
                return;
            }
            if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName || '')) {
                e.preventDefault();
                setSearchOpen(true);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // 60 FPS Simulation loop
    useEffect(() => {
        if (!isPlaying) return;

        let rafId = 0;
        let lastTs = performance.now();

        const tick = (now: number) => {
            const dtMs = now - lastTs;
            lastTs = now;

            if (isLiveMode) {
                setSimMinutes(getWibMinutesNow());
            } else {
                const deltaMin = (dtMs / 60000) * speed;
                setSimMinutes((prev) => (prev + deltaMin) % 1440);
            }

            rafId = window.requestAnimationFrame(tick);
        };

        rafId = window.requestAnimationFrame(tick);
        return () => window.cancelAnimationFrame(rafId);
    }, [isPlaying, isLiveMode, speed]);

    // Map active Live GPS sessions by train_id
    const liveGpsByTrainId = useMemo(() => {
        const map = new Map<string, LiveGPSSession>();
        const nowMs = Date.now();
        for (const s of liveGpsSessions) {
            if (new Date(s.expires_at).getTime() > nowMs) {
                map.set(s.train_id, s);
            }
        }
        return map;
    }, [liveGpsSessions]);

    // Unfiltered active trains for category counters + lookup
    const allActiveTrains = useMemo(
        () => computeActiveTrains(trains, spines, stationsMap, liveGpsByTrainId, simMinutes),
        [trains, spines, stationsMap, liveGpsByTrainId, simMinutes],
    );

    const categoryCounts = useMemo(() => {
        const counts = {} as Record<TrainCategory, number>;
        for (const cat of CATEGORY_ORDER) {
            counts[cat] = 0;
        }
        for (const act of allActiveTrains) {
            counts[act.train.category] = (counts[act.train.category] ?? 0) + 1;
        }
        return counts;
    }, [allActiveTrains]);

    const filteredActiveTrains = useMemo(() => {
        if (selectedCategories.size === 0) return allActiveTrains;
        return allActiveTrains.filter((act) => selectedCategories.has(act.train.category));
    }, [allActiveTrains, selectedCategories]);

    const activeTrainsById = useMemo(() => {
        const map = new Map<string, ActiveTrainState>();
        for (const act of allActiveTrains) {
            map.set(act.train.id, act);
        }
        return map;
    }, [allActiveTrains]);

    const selectedTrain = useMemo(
        () => (selectedTrainId ? (trainsById.get(selectedTrainId) ?? null) : null),
        [selectedTrainId, trainsById],
    );

    const selectedTrainActiveState = useMemo(
        () => (selectedTrainId ? (activeTrainsById.get(selectedTrainId) ?? null) : null),
        [selectedTrainId, activeTrainsById],
    );

    const selectedStation = useMemo(
        () => (selectedStationCode ? (stationsMap.get(selectedStationCode) ?? null) : null),
        [selectedStationCode, stationsMap],
    );

    const selectedRoute = useMemo<SelectedRouteData | null>(() => {
        if (!selectedTrain) return null;
        const { passedCoords, remainingCoords } = getTrainFullRouteCoords(
            selectedTrain,
            spines,
            stationsMap,
            selectedTrainActiveState?.effectiveSimMinutes ?? simMinutes,
        );
        const catMeta = CATEGORY_META[selectedTrain.category] ?? CATEGORY_META.intercity;
        return {
            passedCoords,
            remainingCoords,
            color: selectedTrain.lineColor || catMeta.color,
        };
    }, [selectedTrain, spines, stationsMap, selectedTrainActiveState?.effectiveSimMinutes, simMinutes]);

    const handleToggleCategory = useCallback((cat: TrainCategory | 'all') => {
        if (cat === 'all') {
            setSelectedCategories(new Set());
            return;
        }
        setSelectedCategories((prev) => {
            const next = new Set(prev);
            if (next.has(cat)) {
                next.delete(cat);
            } else {
                next.add(cat);
            }
            return next;
        });
    }, []);

    const handleRegionChange = useCallback((key: RegionKey) => {
        setRegion(key);
        setFollowTrain(false);
        const preset = REGION_PRESETS[key];
        setFlyToTarget({
            center: preset.center,
            zoom: preset.zoom,
            key: Date.now(),
        });
    }, []);

    const handleSelectTrain = useCallback(
        (trainId: string) => {
            setSelectedTrainId(trainId);
            setSelectedStationCode(null);
            const act = activeTrainsById.get(trainId);
            if (act) {
                setFlyToTarget({
                    center: [act.lng, act.lat],
                    zoom: 10.5,
                    key: Date.now(),
                });
            }
        },
        [activeTrainsById],
    );

    const handleSelectStation = useCallback(
        (stationCode: string) => {
            const st = stationsMap.get(stationCode);
            setSelectedStationCode(stationCode);
            setSelectedTrainId(null);
            setFollowTrain(false);
            if (st) {
                setFlyToTarget({
                    center: [st.lng, st.lat],
                    zoom: 12.2,
                    key: Date.now(),
                });
            }
        },
        [stationsMap],
    );

    const handleSpeedChange = useCallback((newSpeed: SimulationSpeed) => {
        setSpeed(newSpeed);
        setIsLiveMode(false);
        setIsPlaying(true);
    }, []);

    const handleScrubMinutes = useCallback((mins: number) => {
        setIsLiveMode(false);
        setSimMinutes(mins);
    }, []);

    const handleResetLive = useCallback(() => {
        setIsLiveMode(true);
        setIsPlaying(true);
        setSpeed(1);
        setSimMinutes(getWibMinutesNow());
    }, []);

    const handleBasemapChange = useCallback((nextBasemap: BasemapStyle) => {
        setBasemap(nextBasemap);
        if (nextBasemap === 'light') {
            setIsDarkUi(false);
        } else if (nextBasemap === 'dark') {
            setIsDarkUi(true);
        }
    }, []);

    const handleToggleTheme = useCallback(() => {
        setIsDarkUi((prev) => {
            const next = !prev;
            setBasemap((curr) => (curr === 'satellite' ? 'satellite' : next ? 'dark' : 'light'));
            return next;
        });
    }, []);

    return (
        <div className="relative h-dvh w-screen overflow-hidden bg-background text-foreground">
            <Head title="Radar Kereta Api Indonesia — Live GAPEKA 2026" />

            <a
                href="#radar-main"
                className="visually-hidden rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground focus:top-3 focus:left-3 focus:z-50"
            >
                Lewati ke peta radar
            </a>

            <RadarHud
                activeTrainCount={allActiveTrains.length}
                liveGpsCount={liveGpsByTrainId.size}
                realtimeStatus={realtimeStatus}
                selectedCategories={selectedCategories}
                categoryCounts={categoryCounts}
                basemap={basemap}
                railOverlay={railOverlay}
                region={region}
                isDarkUi={isDarkUi}
                onToggleCategory={handleToggleCategory}
                onBasemapChange={handleBasemapChange}
                onRailOverlayChange={setRailOverlay}
                onRegionChange={handleRegionChange}
                onToggleUiTheme={handleToggleTheme}
                onOpenSearch={() => setSearchOpen(true)}
                onOpenShareGps={() => {
                    setShareGpsTrain(selectedTrain);
                    setShareGpsOpen(true);
                }}
            />

            <main id="radar-main" className="relative h-full w-full">
                <RailMap
                    basemap={basemap}
                    railOverlay={railOverlay}
                    stations={stations}
                    railNetwork={railNetwork}
                    activeTrains={filteredActiveTrains}
                    selectedTrainId={selectedTrainId}
                    selectedStationCode={selectedStationCode}
                    selectedRoute={selectedRoute}
                    followTrain={followTrain}
                    flyToTarget={flyToTarget}
                    onSelectTrain={handleSelectTrain}
                    onSelectStation={handleSelectStation}
                />

                {loadingData && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-background/60 backdrop-blur-xs"
                    >
                        <div className="flex items-center gap-3 rounded-xl border border-border bg-card/95 px-5 py-3.5 shadow-2xl">
                            <TrainFront className="size-5 text-primary animate-radar-pulse" aria-hidden="true" />
                            <div>
                                <div className="text-sm font-semibold">Memuat Jaringan &amp; Jadwal GAPEKA 2026</div>
                                <div className="text-xs text-muted-foreground">
                                    {meta?.counts
                                        ? `${meta.counts.stations.toLocaleString('id-ID')} stasiun • ${meta.counts.trains.toLocaleString('id-ID')} perjalanan`
                                        : 'Menginisialisasi data rel Jawa & Sumatra...'}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </main>

            <TimeController
                simMinutes={simMinutes}
                isLiveMode={isLiveMode}
                isPlaying={isPlaying}
                speed={speed}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                onSpeedChange={handleSpeedChange}
                onScrubMinutes={handleScrubMinutes}
                onResetLive={handleResetLive}
            />

            <TrainInspector
                open={Boolean(selectedTrain)}
                train={selectedTrain}
                activeState={selectedTrainActiveState}
                stationsMap={stationsMap}
                spottingReports={spottingReports}
                followTrain={followTrain}
                simMinutes={simMinutes}
                onOpenChange={(open) => {
                    if (!open) {
                        setSelectedTrainId(null);
                        setFollowTrain(false);
                    }
                }}
                onToggleFollow={() => setFollowTrain((f) => !f)}
                onSelectStation={handleSelectStation}
                onOpenShareGps={(tr) => {
                    setShareGpsTrain(tr);
                    setShareGpsOpen(true);
                }}
                onOpenSpotting={(tr) => {
                    setSpottingTrain(tr);
                    setSpottingStation(null);
                    setSpottingOpen(true);
                }}
            />

            <StationBoard
                open={Boolean(selectedStation)}
                station={selectedStation}
                trains={trains}
                simMinutes={simMinutes}
                onOpenChange={(open) => {
                    if (!open) {
                        setSelectedStationCode(null);
                    }
                }}
                onSelectTrain={handleSelectTrain}
                onOpenSpottingForStation={(st) => {
                    setSpottingStation(st);
                    setSpottingTrain(null);
                    setSpottingOpen(true);
                }}
            />

            <SearchCommandDialog
                open={searchOpen}
                stations={stations}
                trains={trains}
                activeTrainsById={activeTrainsById}
                onOpenChange={setSearchOpen}
                onSelectStation={(st) => handleSelectStation(st.code)}
                onSelectTrain={(tr) => {
                    setSelectedTrainId(tr.id);
                    setSelectedStationCode(null);
                    const act = activeTrainsById.get(tr.id);
                    if (act) {
                        setFollowTrain(true);
                        setFlyToTarget({ center: [act.lng, act.lat], zoom: 10.5, key: Date.now() });
                    } else {
                        const originSt = stationsMap.get(tr.origin);
                        if (originSt) {
                            setFlyToTarget({
                                center: [originSt.lng, originSt.lat],
                                zoom: 10.2,
                                key: Date.now(),
                            });
                        }
                    }
                }}
            />

            <ShareGpsDialog
                open={shareGpsOpen}
                initialTrain={shareGpsTrain ?? selectedTrain}
                trains={trains}
                activeTrainsById={activeTrainsById}
                onOpenChange={setShareGpsOpen}
                onSessionUpdated={(session) => {
                    setLiveGpsSessions((prev) => {
                        const filtered = prev.filter((s) => s.session_token !== session.session_token);
                        return [session, ...filtered];
                    });
                }}
                onSessionStopped={(token) => {
                    setLiveGpsSessions((prev) => prev.filter((s) => s.session_token !== token));
                }}
            />

            <SpottingReportDialog
                open={spottingOpen}
                initialTrain={spottingTrain}
                initialStation={spottingStation}
                trains={trains}
                stations={stations}
                onOpenChange={setSpottingOpen}
                onReported={(report) => {
                    setSpottingReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)].slice(0, 100));
                }}
            />
        </div>
    );
}

export default function RadarIndex() {
    return (
        <FirebaseAuthProvider>
            <RadarIndexContent />
        </FirebaseAuthProvider>
    );
}
