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
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Kbd } from '@/components/ui/kbd';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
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
                'pointer-events-none fixed inset-x-0 top-0 z-30 px-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2 transition-[padding] duration-200 sm:px-3 sm:pt-[max(0.75rem,env(safe-area-inset-top))] sm:pb-3',
                hasRightPanelOpen && 'sm:pr-[396px]',
            )}
        >
            <div className="pointer-events-auto mx-auto flex max-w-screen-2xl flex-col gap-2 rounded-xl border bg-background/95 p-2 shadow-sm backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:rounded-lg sm:px-3 sm:py-1.5">
                {/* Row 1 (Mobile) / Left Brand Group (Desktop) */}
                <div className="flex min-w-0 items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                        <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                            <TrainFront className="size-4" aria-hidden="true" />
                        </div>
                        <h1 className="truncate text-sm font-semibold tracking-tight text-foreground">
                            Live GAPEKA 2026
                        </h1>
                        <Badge variant="secondary" className="shrink-0 font-mono tabular-nums">
                            {activeTrainCount.toLocaleString('id-ID')} KA
                        </Badge>
                    </div>

                    <nav aria-label="Navigasi Utama" className="shrink-0 sm:hidden">
                        <Button asChild variant="ghost" size="sm">
                            <Link href="/schedules">
                                <CalendarRange aria-hidden="true" />
                                <span>Jadwal</span>
                            </Link>
                        </Button>
                    </nav>
                </div>

                {/* Row 2 (Mobile) / Right Controls (Desktop) */}
                <div className="grid grid-cols-3 gap-1.5 sm:flex sm:shrink-0 sm:items-center sm:gap-1.5">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onOpenSearch}
                        aria-label="Cari kereta api atau stasiun"
                        className="w-full justify-center sm:w-auto sm:justify-start"
                    >
                        <Search aria-hidden="true" />
                        <span className="sm:hidden">Cari</span>
                        <span className="hidden sm:inline">Cari...</span>
                        <Kbd className="hidden md:inline-flex">⌘K</Kbd>
                    </Button>

                    {/* Category Multi-Select Filter Dropdown */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="outline"
                                size="sm"
                                aria-label="Filter kategori kereta"
                                className="w-full justify-center sm:w-auto"
                            >
                                <SlidersHorizontal aria-hidden="true" />
                                <span>Filter</span>
                                {selectedCategories.size > 0 && (
                                    <Badge variant="secondary" className="font-mono tabular-nums">
                                        {selectedCategories.size}
                                    </Badge>
                                )}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="center"
                            collisionPadding={12}
                            className="w-64! max-w-[calc(100vw-1.5rem)] sm:w-60!"
                        >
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

                    {/* Map & View Options Popover */}
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button
                                variant="outline"
                                size="sm"
                                aria-label="Pengaturan tampilan peta"
                                className="w-full justify-center sm:w-auto"
                            >
                                <Layers aria-hidden="true" />
                                <span>Peta</span>
                                <ChevronDown className="opacity-60" aria-hidden="true" />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent
                            align="end"
                            collisionPadding={12}
                            className="w-72 max-w-[calc(100vw-1.5rem)] gap-3 p-3.5"
                        >
                            <PopoverHeader>
                                <PopoverTitle className="text-xs font-medium text-muted-foreground">
                                    Tampilan Peta
                                </PopoverTitle>
                            </PopoverHeader>
                            <Separator />

                            <div className="space-y-1.5">
                                <Label htmlFor="hud-region-select" className="text-xs text-muted-foreground">
                                    Wilayah
                                </Label>
                                <Select value={region} onValueChange={(v) => onRegionChange(v as RegionKey)}>
                                    <SelectTrigger id="hud-region-select" size="sm" className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(Object.keys(REGION_PRESETS) as RegionKey[]).map((key) => (
                                            <SelectItem key={key} value={key}>
                                                {REGION_PRESETS[key].label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="hud-basemap-select" className="text-xs text-muted-foreground">
                                    Peta Dasar
                                </Label>
                                <Select value={basemap} onValueChange={(v) => onBasemapChange(v as BasemapStyle)}>
                                    <SelectTrigger id="hud-basemap-select" size="sm" className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="dark">Gelap</SelectItem>
                                        <SelectItem value="satellite">Satelit</SelectItem>
                                        <SelectItem value="light">Terang</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="hud-orm-select" className="text-xs text-muted-foreground">
                                    Layer Rel (ORM)
                                </Label>
                                <Select
                                    value={railOverlay}
                                    onValueChange={(v) => onRailOverlayChange(v as RailOverlayLayer)}
                                >
                                    <SelectTrigger id="hud-orm-select" size="sm" className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">Mati</SelectItem>
                                        <SelectItem value="standard">Standar</SelectItem>
                                        <SelectItem value="maxspeed">Kec. Maks</SelectItem>
                                        <SelectItem value="electrification">Elektrifikasi</SelectItem>
                                        <SelectItem value="signals">Persinyalan</SelectItem>
                                        <SelectItem value="gauge">Lebar Sepur</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="hud-theme-select" className="text-xs text-muted-foreground">
                                    Tema Antarmuka
                                </Label>
                                <Select
                                    value={isDarkUi ? 'dark' : 'light'}
                                    onValueChange={(v) => onUiThemeChange(v as 'dark' | 'light')}
                                >
                                    <SelectTrigger id="hud-theme-select" size="sm" className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="dark">Gelap</SelectItem>
                                        <SelectItem value="light">Terang</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </PopoverContent>
                    </Popover>

                    <nav aria-label="Navigasi Utama" className="hidden sm:block">
                        <Button asChild variant="ghost" size="sm">
                            <Link href="/schedules">
                                <CalendarRange aria-hidden="true" />
                                <span>Jadwal</span>
                            </Link>
                        </Button>
                    </nav>
                </div>
            </div>
        </header>
    );
}
