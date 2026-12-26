import { useState } from 'react';
import { Link } from '@inertiajs/react';
import {
    CalendarRange,
    ExternalLink,
    Layers,
    LogIn,
    LogOut,
    MapPin,
    Moon,
    Radio,
    Search,
    Sun,
    TrainFront,
    Wifi,
    WifiOff,
    X,
} from 'lucide-react';
import { useFirebaseAuth } from '@/components/radar/FirebaseAuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CATEGORY_META, CATEGORY_ORDER, cn, REGION_PRESETS } from '@/lib/utils';
import type { BasemapStyle, RailOverlayLayer, RealtimeSyncStatus, RegionKey, TrainCategory } from '@/types/gapeka';

interface RadarHudProps {
    activeTrainCount: number;
    liveGpsCount: number;
    realtimeStatus: RealtimeSyncStatus;
    selectedCategories: Set<TrainCategory>;
    categoryCounts: Record<TrainCategory, number>;
    basemap: BasemapStyle;
    railOverlay: RailOverlayLayer;
    region: RegionKey;
    isDarkUi: boolean;
    onToggleCategory: (category: TrainCategory | 'all') => void;
    onBasemapChange: (basemap: BasemapStyle) => void;
    onRailOverlayChange: (layer: RailOverlayLayer) => void;
    onRegionChange: (region: RegionKey) => void;
    onToggleUiTheme: () => void;
    onOpenSearch: () => void;
    onOpenShareGps: () => void;
}

export function RadarHud({
    activeTrainCount,
    liveGpsCount,
    realtimeStatus,
    selectedCategories,
    categoryCounts,
    basemap,
    railOverlay,
    region,
    isDarkUi,
    onToggleCategory,
    onBasemapChange,
    onRailOverlayChange,
    onRegionChange,
    onToggleUiTheme,
    onOpenSearch,
    onOpenShareGps,
}: RadarHudProps) {
    const {
        user,
        authReady,
        signingIn,
        authError,
        needsExternalBrowser,
        standaloneSignInUrl,
        signIn,
        signOut,
        clearAuthError,
    } = useFirebaseAuth();
    const [hudAuthPrompted, setHudAuthPrompted] = useState(false);

    const allSelected = selectedCategories.size === 0;
    const displayName = user?.displayName?.trim() || 'Railfan';
    const userInitial = displayName.charAt(0).toUpperCase() || 'R';
    const showHudAuthFallback = !user && (Boolean(authError) || (hudAuthPrompted && needsExternalBrowser));

    const handleHudSignIn = async () => {
        setHudAuthPrompted(true);
        await signIn();
    };

    return (
        <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-2 p-2.5 sm:p-3">
            <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/90 px-3 py-2 shadow-xl backdrop-blur-xl">
                {/* Brand & Live Telemetry Status */}
                <div className="flex items-center gap-2.5">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/15 text-primary">
                        <TrainFront className="size-5" aria-hidden="true" />
                    </div>
                    <div className="leading-tight">
                        <h1 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
                            Live GAPEKA 2026
                        </h1>
                        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                            <span className="font-mono font-medium text-foreground/90 tabular-nums">
                                {activeTrainCount.toLocaleString('id-ID')} KA aktif
                            </span>
                            <span aria-hidden="true">•</span>
                            {liveGpsCount > 0 && (
                                <>
                                    <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                                        <span className="size-1.5 rounded-full bg-emerald-400 animate-radar-pulse" />
                                        {liveGpsCount} GPS
                                    </span>
                                    <span aria-hidden="true">•</span>
                                </>
                            )}
                            <span
                                className={cn(
                                    'inline-flex items-center gap-1',
                                    realtimeStatus === 'live'
                                        ? 'text-emerald-400'
                                        : realtimeStatus === 'connecting'
                                          ? 'text-amber-400'
                                          : 'text-muted-foreground',
                                )}
                                title="Status siaran langsung komunitas"
                            >
                                {realtimeStatus === 'standby' ? (
                                    <WifiOff className="size-3" aria-hidden="true" />
                                ) : (
                                    <Wifi className="size-3" aria-hidden="true" />
                                )}
                                <span>
                                    {realtimeStatus === 'live'
                                        ? 'Siaran Langsung'
                                        : realtimeStatus === 'connecting'
                                          ? 'Menyambung'
                                          : 'Mode Jadwal'}
                                </span>
                            </span>
                        </div>
                    </div>
                </div>

                {/* Search + Controls + Navigation */}
                <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onOpenSearch}
                        className="h-8 gap-1.5 bg-background/60 px-2.5 text-muted-foreground hover:text-foreground"
                        aria-label="Cari kereta api atau stasiun (Command K)"
                    >
                        <Search className="size-3.5" aria-hidden="true" />
                        <span className="hidden text-xs sm:inline xl:hidden">Cari KA...</span>
                        <span className="hidden text-xs xl:inline">Cari KA / Stasiun...</span>
                        <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground md:inline">
                            ⌘K
                        </kbd>
                    </Button>

                    {/* Region Quick Jump */}
                    <Select value={region} onValueChange={(v) => onRegionChange(v as RegionKey)}>
                        <SelectTrigger
                            className="h-8 w-[136px] bg-background/60 text-xs xl:w-[150px]"
                            aria-label="Lompat ke wilayah"
                        >
                            <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <SelectValue placeholder="Wilayah" />
                        </SelectTrigger>
                        <SelectContent>
                            {(Object.keys(REGION_PRESETS) as RegionKey[]).map((key) => (
                                <SelectItem key={key} value={key}>
                                    {REGION_PRESETS[key].label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {/* Basemap Switcher */}
                    <Select value={basemap} onValueChange={(v) => onBasemapChange(v as BasemapStyle)}>
                        <SelectTrigger
                            className="h-8 w-[88px] bg-background/60 text-xs"
                            aria-label="Pilih gaya peta dasar"
                        >
                            <SelectValue placeholder="Peta" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="dark">Gelap</SelectItem>
                            <SelectItem value="satellite">Satelit</SelectItem>
                            <SelectItem value="light">Terang</SelectItem>
                        </SelectContent>
                    </Select>

                    {/* OpenRailwayMap Layer */}
                    <Select value={railOverlay} onValueChange={(v) => onRailOverlayChange(v as RailOverlayLayer)}>
                        <SelectTrigger
                            className="hidden h-8 w-[128px] bg-background/60 text-xs md:flex xl:w-[144px]"
                            aria-label="Lapisan OpenRailwayMap"
                        >
                            <Layers className="size-3.5 shrink-0 text-cyan-400" aria-hidden="true" />
                            <SelectValue placeholder="Layer Rel" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="none">ORM: Mati</SelectItem>
                            <SelectItem value="standard">ORM: Standar</SelectItem>
                            <SelectItem value="maxspeed">ORM: Kec. Maks</SelectItem>
                            <SelectItem value="electrification">ORM: Elektrifikasi</SelectItem>
                            <SelectItem value="signals">ORM: Persinyalan</SelectItem>
                            <SelectItem value="gauge">ORM: Lebar Sepur</SelectItem>
                        </SelectContent>
                    </Select>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onOpenShareGps}
                        className="h-8 gap-1.5 border-emerald-500/35 bg-emerald-500/10 px-2.5 text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-300"
                    >
                        <Radio className="size-3.5" aria-hidden="true" />
                        <span className="hidden lg:inline">Bagikan GPS</span>
                    </Button>

                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={onToggleUiTheme}
                        className="size-8"
                        aria-label={isDarkUi ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                    >
                        {isDarkUi ? (
                            <Sun className="size-4 text-amber-400" aria-hidden="true" />
                        ) : (
                            <Moon className="size-4 text-slate-700" aria-hidden="true" />
                        )}
                    </Button>

                    <nav aria-label="Navigasi Utama">
                        <Button asChild variant="secondary" size="sm" className="h-8 gap-1.5 px-2.5 text-xs">
                            <Link href="/schedules">
                                <CalendarRange className="size-3.5" aria-hidden="true" />
                                <span>Jadwal</span>
                            </Link>
                        </Button>
                    </nav>

                    {/* Google Sign-In / Account Control */}
                    {authReady && !user && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void handleHudSignIn()}
                            disabled={signingIn}
                            className="h-8 gap-1.5 border-primary/40 bg-primary/10 px-2.5 text-xs text-primary hover:bg-primary/20"
                            aria-label="Masuk dengan Google"
                        >
                            <LogIn className="size-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">{signingIn ? 'Masuk...' : 'Masuk Google'}</span>
                        </Button>
                    )}

                    {authReady && user && (
                        <div className="flex items-center gap-1 rounded-lg border border-border bg-background/70 pl-1.5 pr-1 py-0.5">
                            {user.photoURL ? (
                                <img
                                    src={user.photoURL}
                                    alt={displayName}
                                    referrerPolicy="no-referrer"
                                    className="size-5 rounded-full object-cover"
                                />
                            ) : (
                                <span className="flex size-5 items-center justify-center rounded-full bg-primary/20 font-mono text-[11px] font-bold text-primary">
                                    {userInitial}
                                </span>
                            )}
                            <span className="hidden max-w-[84px] truncate text-xs font-medium text-foreground xl:inline">
                                {displayName}
                            </span>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => void signOut()}
                                className="size-6 text-muted-foreground hover:text-foreground"
                                aria-label="Keluar dari akun Google"
                                title="Keluar"
                            >
                                <LogOut className="size-3.5" aria-hidden="true" />
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            {showHudAuthFallback && (
                <div
                    role="alert"
                    className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-card/95 px-3 py-2 text-xs text-amber-200 shadow-lg backdrop-blur-xl"
                >
                    <div className="flex flex-wrap items-center gap-2">
                        <span>{authError || 'Buka aplikasi di browser terpisah untuk masuk dengan Google.'}</span>
                        {needsExternalBrowser && (
                            <a
                                href={standaloneSignInUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-100 hover:bg-amber-500/30"
                            >
                                <span>Open in Browser to Sign In</span>
                                <ExternalLink className="size-3" aria-hidden="true" />
                            </a>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setHudAuthPrompted(false);
                            clearAuthError();
                        }}
                        aria-label="Tutup peringatan masuk"
                        className="rounded p-1 text-amber-200/80 hover:bg-amber-500/20 hover:text-amber-100 cursor-pointer"
                    >
                        <X className="size-3.5" aria-hidden="true" />
                    </button>
                </div>
            )}

            {/* Category Filter Chips */}
            <div
                className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-1"
                role="group"
                aria-label="Filter kategori kereta api"
            >
                <button
                    type="button"
                    onClick={() => onToggleCategory('all')}
                    aria-pressed={allSelected}
                    className={cn(
                        'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md transition-colors',
                        allSelected
                            ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                            : 'border-border bg-card/85 text-muted-foreground hover:text-foreground',
                    )}
                >
                    <span>Semua</span>
                    <Badge
                        variant="outline"
                        className="border-current/25 px-1.5 py-0 font-mono text-[10px] text-current"
                    >
                        {activeTrainCount}
                    </Badge>
                </button>

                {CATEGORY_ORDER.map((cat) => {
                    const meta = CATEGORY_META[cat];
                    const isSelected = selectedCategories.has(cat);
                    const count = categoryCounts[cat] ?? 0;

                    return (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => onToggleCategory(cat)}
                            aria-pressed={isSelected}
                            className={cn(
                                'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium backdrop-blur-md transition-colors',
                                isSelected
                                    ? 'border-white/30 bg-card text-foreground shadow-sm ring-1 ring-primary/60'
                                    : 'border-border bg-card/80 text-muted-foreground hover:bg-card hover:text-foreground',
                            )}
                        >
                            <span
                                className="size-2 rounded-full"
                                style={{ backgroundColor: meta.color }}
                                aria-hidden="true"
                            />
                            <span>{meta.shortLabel}</span>
                            <span className="font-mono text-[10px] tabular-nums opacity-75">{count}</span>
                        </button>
                    );
                })}
            </div>
        </header>
    );
}
