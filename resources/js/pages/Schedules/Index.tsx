import { Fragment, useEffect, useMemo, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search, SlidersHorizontal } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TooltipProvider } from '@/components/ui/tooltip';
import { loadAllTrains, loadStations } from '@/lib/data-loader';
import {
    CATEGORY_META,
    CATEGORY_ORDER,
    formatMinutesHHMM,
    formatShortStationCode,
    formatTrainRelation,
} from '@/lib/gapeka-utils';
import { cn } from '@/lib/utils';
import type { SchedulesPageProps, Station, TrainCategory, TrainSchedule } from '@/types/gapeka';

const PAGE_SIZE = 50;

type OperationFilter = 'all' | 'regular' | 'facultative';

function parseInitialCategories(initialCategory?: string): Set<TrainCategory> {
    if (!initialCategory || initialCategory === 'all') return new Set();
    if (CATEGORY_ORDER.includes(initialCategory as TrainCategory)) {
        return new Set([initialCategory as TrainCategory]);
    }
    return new Set();
}

export default function SchedulesIndex() {
    const { meta, initialQuery = '', initialCategory = 'all' } = usePage<SchedulesPageProps>().props;

    const [loading, setLoading] = useState(true);
    const [trains, setTrains] = useState<TrainSchedule[]>([]);
    const [stationsMap, setStationsMap] = useState<Map<string, Station>>(() => new Map());

    const [query, setQuery] = useState(initialQuery);
    const [selectedCategories, setSelectedCategories] = useState<Set<TrainCategory>>(() =>
        parseInitialCategories(initialCategory),
    );
    const [corridorFilter, setCorridorFilter] = useState<string>('all');
    const [operationFilter, setOperationFilter] = useState<OperationFilter>('all');
    const [page, setPage] = useState(1);
    const [expandedTrainId, setExpandedTrainId] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        void Promise.all([loadAllTrains(), loadStations()]).then(([trRes, stRes]) => {
            if (!active) return;
            setTrains(trRes.trains);
            setStationsMap(stRes.stationsMap);
            setLoading(false);
        });
        return () => {
            active = false;
        };
    }, []);

    const corridors = useMemo(() => {
        const set = new Set<string>();
        for (const t of trains) {
            if (t.corridor) set.add(t.corridor);
        }
        return Array.from(set).sort();
    }, [trains]);

    const filteredTrains = useMemo(() => {
        const q = query.trim().toLowerCase();
        return trains.filter((t) => {
            if (selectedCategories.size > 0 && !selectedCategories.has(t.category)) return false;
            if (corridorFilter !== 'all' && t.corridor !== corridorFilter) return false;
            if (operationFilter === 'regular' && t.facultative) return false;
            if (operationFilter === 'facultative' && !t.facultative) return false;
            if (!q) return true;
            if (
                t.kaNumber.toLowerCase().includes(q) ||
                t.name.toLowerCase().includes(q) ||
                t.relation.toLowerCase().includes(q) ||
                t.originName.toLowerCase().includes(q) ||
                t.destinationName.toLowerCase().includes(q)
            ) {
                return true;
            }
            return t.stops.some((s) => s.code.toLowerCase() === q);
        });
    }, [trains, query, selectedCategories, corridorFilter, operationFilter]);

    useEffect(() => {
        setPage(1);
    }, [query, selectedCategories, corridorFilter, operationFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredTrains.length / PAGE_SIZE));
    const currentRows = useMemo(() => {
        const start = (page - 1) * PAGE_SIZE;
        return filteredTrains.slice(start, start + PAGE_SIZE);
    }, [filteredTrains, page]);

    const hasActiveFilters =
        query.trim().length > 0 || selectedCategories.size > 0 || corridorFilter !== 'all' || operationFilter !== 'all';

    const handleToggleCategory = (cat: TrainCategory | 'all') => {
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
    };

    const handleResetFilters = () => {
        setQuery('');
        setSelectedCategories(new Set());
        setCorridorFilter('all');
        setOperationFilter('all');
    };

    const allCategoriesSelected = selectedCategories.size === 0;

    return (
        <TooltipProvider>
            <Head title="Jadwal GAPEKA 2026 — Direktori Kereta Api Indonesia" />

            <div className="min-h-screen bg-background text-foreground">
                <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur-sm">
                    <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <Button asChild variant="ghost" size="icon-sm" aria-label="Kembali ke Radar">
                                <Link href="/">
                                    <ArrowLeft aria-hidden="true" />
                                </Link>
                            </Button>
                            <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
                                Jadwal GAPEKA 2026
                            </h1>
                            <Badge variant="secondary" className="shrink-0 font-mono tabular-nums">
                                {(meta?.counts?.trains ?? trains.length).toLocaleString('id-ID')} KA
                            </Badge>
                        </div>

                        <span className="hidden text-xs text-muted-foreground sm:inline">
                            {meta?.regulation || 'KP-DJKA 116/2026'}
                        </span>
                    </div>
                </header>

                <main className="mx-auto max-w-7xl space-y-4 px-4 py-6 sm:px-6">
                    {/* Single Dropdown-Based Filter Bar */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-full sm:min-w-60 sm:flex-1">
                            <Search
                                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <Input
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Cari nomor KA, nama kereta, stasiun, atau relasi..."
                                aria-label="Cari jadwal kereta api"
                                className="pl-8"
                            />
                        </div>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="default" aria-label="Filter kategori kereta">
                                    <SlidersHorizontal aria-hidden="true" />
                                    <span>Kategori</span>
                                    {selectedCategories.size > 0 && (
                                        <Badge variant="secondary" className="font-mono tabular-nums">
                                            {selectedCategories.size}
                                        </Badge>
                                    )}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="start"
                                collisionPadding={12}
                                className="w-60! max-w-[calc(100vw-1.5rem)]"
                            >
                                <DropdownMenuLabel>Kategori Kereta</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                {CATEGORY_ORDER.map((cat) => {
                                    const catMeta = CATEGORY_META[cat];
                                    return (
                                        <DropdownMenuCheckboxItem
                                            key={cat}
                                            checked={allCategoriesSelected || selectedCategories.has(cat)}
                                            onSelect={(e) => e.preventDefault()}
                                            onCheckedChange={() => handleToggleCategory(cat)}
                                        >
                                            <span
                                                className="size-2 shrink-0 rounded-full"
                                                style={{ backgroundColor: catMeta.color }}
                                                aria-hidden="true"
                                            />
                                            <span>{catMeta.label}</span>
                                        </DropdownMenuCheckboxItem>
                                    );
                                })}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onSelect={() => handleToggleCategory('all')}>
                                    Semua Kategori
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <Select value={corridorFilter} onValueChange={setCorridorFilter}>
                            <SelectTrigger className="flex-1 sm:w-48" aria-label="Filter koridor">
                                <SelectValue placeholder="Semua Koridor" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Koridor</SelectItem>
                                {corridors.map((c) => (
                                    <SelectItem key={c} value={c}>
                                        {c}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={operationFilter} onValueChange={(v) => setOperationFilter(v as OperationFilter)}>
                            <SelectTrigger className="flex-1 sm:w-36" aria-label="Filter jenis operasi">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Operasi</SelectItem>
                                <SelectItem value="regular">Reguler</SelectItem>
                                <SelectItem value="facultative">Fakultatif</SelectItem>
                            </SelectContent>
                        </Select>

                        {hasActiveFilters && (
                            <Button variant="ghost" size="sm" onClick={handleResetFilters}>
                                Reset
                            </Button>
                        )}
                    </div>

                    {/* Results summary & pagination */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                            {loading
                                ? 'Memuat dataset jadwal GAPEKA 2026...'
                                : `Menampilkan ${filteredTrains.length.toLocaleString('id-ID')} perjalanan KA`}
                        </span>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                            >
                                <ChevronLeft aria-hidden="true" />
                                <span>Sebelumnya</span>
                            </Button>
                            <span className="font-mono tabular-nums">
                                Hal {page} / {totalPages}
                            </span>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            >
                                <span>Berikutnya</span>
                                <ChevronRight aria-hidden="true" />
                            </Button>
                        </div>
                    </div>

                    {/* Accessible Timetable Table */}
                    <div
                        role="region"
                        aria-label="Tabel Jadwal Kereta Api GAPEKA 2026"
                        tabIndex={0}
                        className="overflow-x-auto rounded-lg border"
                    >
                        <Table>
                            <TableCaption className="sr-only">
                                Daftar lengkap jadwal perjalanan kereta api Indonesia GAPEKA 2026
                            </TableCaption>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>No. KA</TableHead>
                                    <TableHead>Nama Kereta &amp; Kelas</TableHead>
                                    <TableHead>Kategori</TableHead>
                                    <TableHead>Relasi</TableHead>
                                    <TableHead>Berangkat</TableHead>
                                    <TableHead>Tiba</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {currentRows.map((train) => {
                                    const catMeta =
                                        CATEGORY_META[train.category as TrainCategory] ?? CATEGORY_META.intercity;
                                    const isExpanded = expandedTrainId === train.id;
                                    const commercialCount = train.stops.filter((s) => !s.pass).length;
                                    const passCount = train.stops.length - commercialCount;

                                    return (
                                        <Fragment key={train.id}>
                                            <TableRow>
                                                <TableCell className="font-mono font-semibold">
                                                    <Badge variant="secondary" className="font-mono">
                                                        {train.kaNumber}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="whitespace-normal">
                                                    <div className="font-medium text-foreground">{train.name}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {train.serviceClass || train.corridor}
                                                        {train.facultative ? ' • Fakultatif' : ''}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className="gap-1.5">
                                                        <span
                                                            className="size-2 rounded-full"
                                                            style={{
                                                                backgroundColor: train.lineColor || catMeta.color,
                                                            }}
                                                            aria-hidden="true"
                                                        />
                                                        {catMeta.shortLabel}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="whitespace-normal">
                                                    <div className="font-medium text-foreground">
                                                        {formatTrainRelation(
                                                            train.relation,
                                                            train.originName,
                                                            train.destinationName,
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {commercialCount} stasiun berhenti
                                                        {passCount > 0 ? ` • ${passCount} Ls` : ''}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-mono font-medium tabular-nums">
                                                    {train.depTime}
                                                </TableCell>
                                                <TableCell className="font-mono font-medium tabular-nums">
                                                    {train.arrTime}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() =>
                                                                setExpandedTrainId(isExpanded ? null : train.id)
                                                            }
                                                            aria-expanded={isExpanded}
                                                        >
                                                            <span>Perhentian</span>
                                                            {isExpanded ? (
                                                                <ChevronUp aria-hidden="true" />
                                                            ) : (
                                                                <ChevronDown aria-hidden="true" />
                                                            )}
                                                        </Button>
                                                        <Button asChild variant="outline" size="sm">
                                                            <Link href={`/?train=${encodeURIComponent(train.id)}`}>
                                                                Lacak
                                                            </Link>
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>

                                            {isExpanded && (
                                                <TableRow className="bg-muted/30 hover:bg-muted/30">
                                                    <TableCell colSpan={7} className="whitespace-normal p-4">
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {train.stops.map((stop, idx) => {
                                                                const st = stationsMap.get(stop.code);
                                                                return (
                                                                    <Link
                                                                        key={`${train.id}-${stop.code}-${idx}`}
                                                                        href={`/stations/${encodeURIComponent(stop.code)}`}
                                                                        className={cn(
                                                                            'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors hover:bg-accent',
                                                                            stop.pass
                                                                                ? 'border-border/60 bg-background/50 text-muted-foreground'
                                                                                : 'bg-card text-foreground',
                                                                        )}
                                                                    >
                                                                        <span className="font-mono font-semibold">
                                                                            {formatShortStationCode(stop.code)}
                                                                        </span>
                                                                        <span>{st?.name ?? stop.code}</span>
                                                                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                                                                            {stop.pass
                                                                                ? `Ls ${formatMinutesHHMM(stop.dep, true)}`
                                                                                : formatMinutesHHMM(stop.dep, true)}
                                                                        </span>
                                                                    </Link>
                                                                );
                                                            })}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                        </Fragment>
                                    );
                                })}

                                {!loading && currentRows.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                                            Tidak ada jadwal kereta yang cocok dengan filter pencarian.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </main>
            </div>
        </TooltipProvider>
    );
}
