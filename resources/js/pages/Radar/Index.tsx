import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import type { FeatureCollection } from 'geojson';
import { TrainFront } from 'lucide-react';
import { type FlyToTarget, RailMap, type SelectedRouteData } from '@/components/map/RailMap';
import { RadarHud } from '@/components/radar/RadarHud';
import { SearchCommandDialog } from '@/components/radar/SearchCommandDialog';
import { StationBoard } from '@/components/radar/StationBoard';
import { SuggestionDialog } from '@/components/radar/SuggestionDialog';
import { type SimulationSpeed, TimeController } from '@/components/radar/TimeController';
import { TrainInspector } from '@/components/radar/TrainInspector';
import { TooltipProvider } from '@/components/ui/tooltip';
import { loadFullGapekaDataset } from '@/lib/data-loader';
import { CATEGORY_META, CATEGORY_ORDER, REGION_PRESETS } from '@/lib/gapeka-utils';
import { computeActiveTrains, getTrainFullRouteCoords, getWibMinutesNow } from '@/lib/simulation/engine';
import type {
    ActiveTrainState,
    BasemapStyle,
    RadarPageProps,
    RailOverlayLayer,
    RailSpinesMap,
    RegionKey,
    Station,
    TrainCategory,
    TrainSchedule,
} from '@/types/gapeka';

export default function RadarIndex() {
    const pageProps = usePage<RadarPageProps>().props;
    const { meta, focusTrainId, focusStationCode } = pageProps;

    // Static dataset state
    const [loadingData, setLoadingData] = useState(true);
    const [stations, setStations] = useState<Station[]>([]);
    const [stationsMap, setStationsMap] = useState<Map<string, Station>>(() => new Map());
    const [spines, setSpines] = useState<RailSpinesMap>({});
    const [railNetwork, setRailNetwork] = useState<FeatureCollection | null>(null);
    const [trains, setTrains] = useState<TrainSchedule[]>([]);
    const [trainsById, setTrainsById] = useState<Map<string, TrainSchedule>>(() => new Map());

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

    // Selection & command search dialog
    const [selectedTrainId, setSelectedTrainId] = useState<string | null>(null);
    const [selectedStationCode, setSelectedStationCode] = useState<string | null>(null);
    const [searchOpen, setSearchOpen] = useState(false);

    const appliedFocusRef = useRef(false);

    // Sync document .dark class
    useEffect(() => {
        if (typeof document === 'undefined') return;
        document.documentElement.classList.toggle('dark', isDarkUi);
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

    // Unfiltered active trains for category counters + lookup
    const allActiveTrains = useMemo(
        () => computeActiveTrains(trains, spines, stationsMap, simMinutes),
        [trains, spines, stationsMap, simMinutes],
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
            if (prev.size === 0) {
                return new Set(CATEGORY_ORDER.filter((c) => c !== cat));
            }
            const next = new Set(prev);
            if (next.has(cat)) {
                next.delete(cat);
            } else {
                next.add(cat);
            }
            if (next.size === 0 || next.size === CATEGORY_ORDER.length) {
                return new Set();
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

    const handleUiThemeChange = useCallback((theme: 'dark' | 'light') => {
        const nextDark = theme === 'dark';
        setIsDarkUi(nextDark);
        setBasemap((curr) => (curr === 'satellite' ? 'satellite' : nextDark ? 'dark' : 'light'));
    }, []);

    return (
        <TooltipProvider>
            <Head title="Radar Kereta Api Indonesia — Live GAPEKA 2026" />

            <main className="relative h-dvh w-screen overflow-hidden bg-background text-foreground">
                <RailMap
                    basemap={basemap}
                    railOverlay={railOverlay}
                    stations={stations}
                    stationsMap={stationsMap}
                    spines={spines}
                    railNetwork={railNetwork}
                    activeTrains={filteredActiveTrains}
                    selectedTrainId={selectedTrainId}
                    selectedStationCode={selectedStationCode}
                    selectedRoute={selectedRoute}
                    followTrain={followTrain}
                    flyToTarget={flyToTarget}
                    hasRightPanelOpen={Boolean(selectedTrain || selectedStation)}
                    onSelectTrain={handleSelectTrain}
                    onSelectStation={handleSelectStation}
                />

                {loadingData && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center"
                    >
                        <div className="flex items-center gap-3 rounded-lg border bg-background/95 px-4 py-2.5 shadow-sm">
                            <TrainFront className="size-4 text-muted-foreground" aria-hidden="true" />
                            <div>
                                <div className="text-sm font-medium">Memuat Data GAPEKA 2026</div>
                                <div className="text-xs text-muted-foreground">
                                    {meta?.counts
                                        ? `${meta.counts.stations.toLocaleString('id-ID')} stasiun • ${meta.counts.trains.toLocaleString('id-ID')} perjalanan`
                                        : 'Menginisialisasi jaringan rel Jawa & Sumatra...'}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <RadarHud
                    activeTrainCount={allActiveTrains.length}
                    selectedCategories={selectedCategories}
                    categoryCounts={categoryCounts}
                    basemap={basemap}
                    railOverlay={railOverlay}
                    region={region}
                    isDarkUi={isDarkUi}
                    hasRightPanelOpen={Boolean(selectedTrain || selectedStation)}
                    onToggleCategory={handleToggleCategory}
                    onBasemapChange={handleBasemapChange}
                    onRailOverlayChange={setRailOverlay}
                    onRegionChange={handleRegionChange}
                    onUiThemeChange={handleUiThemeChange}
                    onOpenSearch={() => setSearchOpen(true)}
                />

                <div className="pointer-events-none fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-20 flex flex-col items-start gap-2">
                    <div className="pointer-events-auto">
                        <SuggestionDialog />
                    </div>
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
                </div>

                <TrainInspector
                    open={Boolean(selectedTrain)}
                    train={selectedTrain}
                    activeState={selectedTrainActiveState}
                    stationsMap={stationsMap}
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
            </main>
        </TooltipProvider>
    );
}
