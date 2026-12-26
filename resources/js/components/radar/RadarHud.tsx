import { Link } from '@inertiajs/react';
import { CalendarRange, ChevronDown, Layers, Search, SlidersHorizontal, TrainFront } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Kbd } from '@/components/ui/kbd';
import { CATEGORY_META, CATEGORY_ORDER, REGION_PRESETS } from '@/lib/gapeka-utils';
import { cn } from '@/lib/utils';
import type { BasemapStyle, RailOverlayLayer, RegionKey, TrainCategory } from '@/types/gapeka';

interface RadarHudProps {
    activeTrainCount: number;
    selectedCategories: Set<TrainCategory>;
    categoryCounts: Record<TrainCategory, number>;
    basemap: BasemapStyle;
    railOverlay: RailOverlayLayer;
    region: RegionKey;
    isDarkUi: boolean;
    hasRightPanelOpen: boolean;
    onToggleCategory: (category: TrainCategory | 'all') => void;
    onBasemapChange: (basemap: BasemapStyle) => void;
    onRailOverlayChange: (layer: RailOverlayLayer) => void;
    onRegionChange: (region: RegionKey) => void;
    onUiThemeChange: (theme: 'dark' | 'light') => void;
    onOpenSearch: () => void;
}

export function RadarHud({
    activeTrainCount,
    selectedCategories,
    categoryCounts,
    basemap,
    railOverlay,
    region,
    isDarkUi,
    hasRightPanelOpen,
    onToggleCategory,
    onBasemapChange,
    onRailOverlayChange,
    onRegionChange,
    onUiThemeChange,
    onOpenSearch,
}: RadarHudProps) {
    const allSelected = selectedCategories.size === 0;

    return (
        <header
            className={cn(
                'pointer-events-none fixed inset-x-0 top-0 z-30 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 transition-[padding] duration-200',
                hasRightPanelOpen && 'sm:pr-[396px]',
            )}
        >
            <div className="pointer-events-auto mx-auto flex max-w-screen-2xl items-center justify-between gap-2 rounded-lg border bg-background/95 px-3 py-1.5 shadow-sm">
                {/* Brand & Active Train Count */}
                <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                        <TrainFront className="size-4" aria-hidden="true" />
                    </div>
                    <h1 className="truncate text-sm font-semibold tracking-tight text-foreground">Live GAPEKA 2026</h1>
                    <Badge variant="secondary" className="shrink-0 font-mono tabular-nums">
                        {activeTrainCount.toLocaleString('id-ID')} KA
                    </Badge>
                </div>

                {/* Controls */}
                <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onOpenSearch}
                        aria-label="Cari kereta api atau stasiun"
                    >
                        <Search aria-hidden="true" />
                        <span className="hidden sm:inline">Cari...</span>
                        <Kbd className="hidden md:inline-flex">⌘K</Kbd>
                    </Button>

                    {/* Category Multi-Select Filter Dropdown */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" aria-label="Filter kategori kereta">
                                <SlidersHorizontal aria-hidden="true" />
                                <span className="hidden sm:inline">Filter</span>
                                {selectedCategories.size > 0 && (
                                    <Badge variant="secondary" className="font-mono tabular-nums">
                                        {selectedCategories.size}
                                    </Badge>
                                )}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-60!">
                            <DropdownMenuLabel>Kategori Kereta</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {CATEGORY_ORDER.map((cat) => {
                                const meta = CATEGORY_META[cat];
                                const count = categoryCounts[cat] ?? 0;
                                return (
                                    <DropdownMenuCheckboxItem
                                        key={cat}
                                        checked={allSelected || selectedCategories.has(cat)}
                                        onSelect={(e) => e.preventDefault()}
                                        onCheckedChange={() => onToggleCategory(cat)}
                                    >
                                        <span
                                            className="size-2 shrink-0 rounded-full"
                                            style={{ backgroundColor: meta.color }}
                                            aria-hidden="true"
                                        />
                                        <span>{meta.shortLabel}</span>
                                        <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
                                            {count}
                                        </span>
                                    </DropdownMenuCheckboxItem>
                                );
                            })}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => onToggleCategory('all')}>
                                Tampilkan Semua ({activeTrainCount.toLocaleString('id-ID')})
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    {/* Map & View Options Dropdown */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" aria-label="Pengaturan tampilan peta">
                                <Layers aria-hidden="true" />
                                <span className="hidden sm:inline">Peta</span>
                                <ChevronDown aria-hidden="true" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56!">
                            <DropdownMenuLabel>Tampilan Peta</DropdownMenuLabel>
                            <DropdownMenuSeparator />

                            <DropdownMenuSub>
                                <DropdownMenuSubTrigger>Wilayah</DropdownMenuSubTrigger>
                                <DropdownMenuSubContent className="w-52">
                                    <DropdownMenuRadioGroup
                                        value={region}
                                        onValueChange={(v) => onRegionChange(v as RegionKey)}
                                    >
                                        {(Object.keys(REGION_PRESETS) as RegionKey[]).map((key) => (
                                            <DropdownMenuRadioItem key={key} value={key}>
                                                {REGION_PRESETS[key].label}
                                            </DropdownMenuRadioItem>
                                        ))}
                                    </DropdownMenuRadioGroup>
                                </DropdownMenuSubContent>
                            </DropdownMenuSub>

                            <DropdownMenuSub>
                                <DropdownMenuSubTrigger>Peta Dasar</DropdownMenuSubTrigger>
                                <DropdownMenuSubContent className="w-40">
                                    <DropdownMenuRadioGroup
                                        value={basemap}
                                        onValueChange={(v) => onBasemapChange(v as BasemapStyle)}
                                    >
                                        <DropdownMenuRadioItem value="dark">Gelap</DropdownMenuRadioItem>
                                        <DropdownMenuRadioItem value="satellite">Satelit</DropdownMenuRadioItem>
                                        <DropdownMenuRadioItem value="light">Terang</DropdownMenuRadioItem>
                                    </DropdownMenuRadioGroup>
                                </DropdownMenuSubContent>
                            </DropdownMenuSub>

                            <DropdownMenuSub>
                                <DropdownMenuSubTrigger>Layer Rel (ORM)</DropdownMenuSubTrigger>
                                <DropdownMenuSubContent className="w-44">
                                    <DropdownMenuRadioGroup
                                        value={railOverlay}
                                        onValueChange={(v) => onRailOverlayChange(v as RailOverlayLayer)}
                                    >
                                        <DropdownMenuRadioItem value="none">Mati</DropdownMenuRadioItem>
                                        <DropdownMenuRadioItem value="standard">Standar</DropdownMenuRadioItem>
                                        <DropdownMenuRadioItem value="maxspeed">Kec. Maks</DropdownMenuRadioItem>
                                        <DropdownMenuRadioItem value="electrification">
                                            Elektrifikasi
                                        </DropdownMenuRadioItem>
                                        <DropdownMenuRadioItem value="signals">Persinyalan</DropdownMenuRadioItem>
                                        <DropdownMenuRadioItem value="gauge">Lebar Sepur</DropdownMenuRadioItem>
                                    </DropdownMenuRadioGroup>
                                </DropdownMenuSubContent>
                            </DropdownMenuSub>

                            <DropdownMenuSeparator />

                            <DropdownMenuSub>
                                <DropdownMenuSubTrigger>Tema Antarmuka</DropdownMenuSubTrigger>
                                <DropdownMenuSubContent className="w-36">
                                    <DropdownMenuRadioGroup
                                        value={isDarkUi ? 'dark' : 'light'}
                                        onValueChange={(v) => onUiThemeChange(v as 'dark' | 'light')}
                                    >
                                        <DropdownMenuRadioItem value="dark">Gelap</DropdownMenuRadioItem>
                                        <DropdownMenuRadioItem value="light">Terang</DropdownMenuRadioItem>
                                    </DropdownMenuRadioGroup>
                                </DropdownMenuSubContent>
                            </DropdownMenuSub>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <nav aria-label="Navigasi Utama">
                        <Button asChild variant="ghost" size="sm">
                            <Link href="/schedules">
                                <CalendarRange aria-hidden="true" />
                                <span className="hidden sm:inline">Jadwal</span>
                            </Link>
                        </Button>
                    </nav>
                </div>
            </div>
        </header>
    );
}
