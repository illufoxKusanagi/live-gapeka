import { Fragment, useEffect, useMemo, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, MapPinned, Radio, Search, TrainFront } from 'lucide-react';
import { FirebaseAuthProvider } from '@/components/radar/FirebaseAuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { loadAllTrains, loadStations } from '@/lib/data-loader';
import {
    CATEGORY_META,
    CATEGORY_ORDER,
    cn,
    formatMinutesHHMM,
    formatShortStationCode,
    formatTrainRelation,
} from '@/lib/utils';
import type { SchedulesPageProps, Station, TrainCategory, TrainSchedule } from '@/types/gapeka';

const PAGE_SIZE = 50;

function SchedulesIndexContent() {
    const { meta, initialQuery = '', initialCategory = 'all' } = usePage<SchedulesPageProps>().props;

    const [loading, setLoading] = useState(true);
    const [trains, setTrains] = useState<TrainSchedule[]>([]);
    const [stationsMap, setStationsMap] = useState<Map<string, Station>>(() => new Map());

    const [query, setQuery] = useState(initialQuery);
    const [categoryFilter, setCategoryFilter] = useState<string>(initialCategory || 'all');
    const [corridorFilter, setCorridorFilter] = useState<string>('all');
    const [facultativeOnly, setFacultativeOnly] = useState(false);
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
            if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
            if (corridorFilter !== 'all' && t.corridor !== corridorFilter) return false;
            if (facultativeOnly && !t.facultative) return false;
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
    }, [trains, query, categoryFilter, corridorFilter, facultativeOnly]);

    useEffect(() => {
        setPage(1);
    }, [query, categoryFilter, corridorFilter, facultativeOnly]);

    const totalPages = Math.max(1, Math.ceil(filteredTrains.length / PAGE_SIZE));
    const currentRows = useMemo(() => {
        const start = (page - 1) * PAGE_SIZE;
        return filteredTrains.slice(start, start + PAGE_SIZE);
    }, [filteredTrains, page]);

    return (
        <div className="min-h-screen bg-background text-foreground">
            <Head title="Jadwal GAPEKA 2026 — Direktori Kereta Api Indonesia" />

            <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-xl">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary border border-primary/30">
                            <TrainFront className="size-5" aria-hidden="true" />
                        </div>
                        <div>
                            <h1 className="text-base font-bold tracking-tight sm:text-lg">Jadwal GAPEKA 2026</h1>
                            <p className="text-xs text-muted-foreground">
                                {meta?.regulation || 'KP-DJKA 116 Tahun 2026'} •{' '}
                                {(meta?.counts?.trains ?? trains.length).toLocaleString('id-ID')} perjalanan KA
                            </p>
                        </div>
                    </div>

                    <nav aria-label="Navigasi Utama" className="flex items-center gap-2">
                        <Button asChild variant="default" size="sm" className="gap-1.5">
                            <Link href="/">
                                <Radio className="size-4" aria-hidden="true" />
                                <span>Buka Radar Live</span>
                            </Link>
                        </Button>
                    </nav>
                </div>
            </header>

            <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
                {/* Filter Bar */}
                <Card className="p-4">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
                        <div className="space-y-1.5 md:col-span-5">
                            <Label htmlFor="schedule-search">Cari Nomor KA, Nama Kereta, atau Kode Stasiun</Label>
                            <div className="relative">
                                <Search
                                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                                    aria-hidden="true"
                                />
                                <Input
                                    id="schedule-search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Mis. Argo Bromo, 6, GMR, YK, KRL..."
                                    className="pl-9"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5 md:col-span-3">
                            <Label htmlFor="schedule-category">Kategori Layanan</Label>
                            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                                <SelectTrigger id="schedule-category">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Kategori</SelectItem>
                                    {CATEGORY_ORDER.map((cat) => (
                                        <SelectItem key={cat} value={cat}>
                                            {CATEGORY_META[cat].label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5 md:col-span-2">
                            <Label htmlFor="schedule-corridor">Koridor</Label>
                            <Select value={corridorFilter} onValueChange={setCorridorFilter}>
                                <SelectTrigger id="schedule-corridor">
                                    <SelectValue />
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
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 md:col-span-2">
                            <Label htmlFor="schedule-facultative" className="cursor-pointer text-xs">
                                Fakultatif
                            </Label>
                            <Switch
                                id="schedule-facultative"
                                checked={facultativeOnly}
                                onCheckedChange={setFacultativeOnly}
                            />
                        </div>
                    </div>
                </Card>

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
                            size="xs"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            aria-label="Halaman sebelumnya"
                        >
                            <ChevronLeft className="size-3.5" aria-hidden="true" />
                        </Button>
                        <span className="font-mono tabular-nums">
                            Hal {page} / {totalPages}
                        </span>
                        <Button
                            variant="outline"
                            size="xs"
                            disabled={page >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            aria-label="Halaman berikutnya"
                        >
                            <ChevronRight className="size-3.5" aria-hidden="true" />
                        </Button>
                    </div>
                </div>

                {/* Accessible Timetable Table */}
                <Card className="overflow-hidden">
                    <div
                        tabIndex={0}
                        role="region"
                        aria-labelledby="schedules-table-caption"
                        className="max-h-[70vh] overflow-auto"
                    >
                        <table className="w-full border-separate border-spacing-0 text-left text-xs">
                            <caption id="schedules-table-caption" className="visually-hidden">
                                Daftar lengkap jadwal perjalanan kereta api Indonesia GAPEKA 2026
                            </caption>
                            <thead className="sticky top-0 z-10 bg-card/95 backdrop-blur-md">
                                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                                    <th scope="col" className="border-b border-border px-4 py-3 font-semibold">
                                        No. KA
                                    </th>
                                    <th scope="col" className="border-b border-border px-4 py-3 font-semibold">
                                        Nama Kereta &amp; Kelas
                                    </th>
                                    <th scope="col" className="border-b border-border px-4 py-3 font-semibold">
                                        Kategori
                                    </th>
                                    <th scope="col" className="border-b border-border px-4 py-3 font-semibold">
                                        Relasi
                                    </th>
                                    <th scope="col" className="border-b border-border px-4 py-3 font-semibold">
                                        Berangkat
                                    </th>
                                    <th scope="col" className="border-b border-border px-4 py-3 font-semibold">
                                        Tiba
                                    </th>
                                    <th
                                        scope="col"
                                        className="border-b border-border px-4 py-3 font-semibold text-right"
                                    >
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {currentRows.map((train) => {
                                    const catMeta =
                                        CATEGORY_META[train.category as TrainCategory] ?? CATEGORY_META.intercity;
                                    const isExpanded = expandedTrainId === train.id;
                                    const commercialCount = train.stops.filter((s) => !s.pass).length;
                                    const passCount = train.stops.length - commercialCount;

                                    return (
                                        <Fragment key={train.id}>
                                            <tr className="hover:bg-muted/40 transition-colors">
                                                <td className="border-b border-border px-4 py-3 font-mono font-bold whitespace-nowrap">
                                                    <span
                                                        className="inline-flex rounded px-2 py-0.5 text-[11px] text-white"
                                                        style={{ backgroundColor: train.lineColor || catMeta.color }}
                                                    >
                                                        {train.kaNumber}
                                                    </span>
                                                </td>
                                                <td className="border-b border-border px-4 py-3">
                                                    <div className="font-semibold text-foreground">{train.name}</div>
                                                    <div className="text-[11px] text-muted-foreground">
                                                        {train.serviceClass}
                                                        {train.facultative ? ' • Fakultatif' : ''}
                                                    </div>
                                                </td>
                                                <td className="border-b border-border px-4 py-3 whitespace-nowrap">
                                                    <Badge
                                                        variant="outline"
                                                        className={cn(
                                                            catMeta.badgeBg,
                                                            catMeta.badgeText,
                                                            catMeta.badgeBorder,
                                                        )}
                                                    >
                                                        {catMeta.shortLabel}
                                                    </Badge>
                                                </td>
                                                <td className="border-b border-border px-4 py-3">
                                                    <div className="font-medium text-foreground">
                                                        {formatTrainRelation(
                                                            train.relation,
                                                            train.originName,
                                                            train.destinationName,
                                                        )}
                                                    </div>
                                                    <div className="text-[11px] text-muted-foreground">
                                                        {commercialCount} stasiun berhenti
                                                        {passCount > 0 ? ` • ${passCount} Ls` : ''}
                                                    </div>
                                                </td>
                                                <td className="border-b border-border px-4 py-3 font-mono font-semibold tabular-nums whitespace-nowrap">
                                                    {train.depTime}
                                                </td>
                                                <td className="border-b border-border px-4 py-3 font-mono font-semibold tabular-nums whitespace-nowrap">
                                                    {train.arrTime}
                                                </td>
                                                <td className="border-b border-border px-4 py-3 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Button
                                                            variant="ghost"
                                                            size="xs"
                                                            onClick={() =>
                                                                setExpandedTrainId(isExpanded ? null : train.id)
                                                            }
                                                            aria-expanded={isExpanded}
                                                            className="gap-1"
                                                        >
                                                            <span>Perhentian</span>
                                                            {isExpanded ? (
                                                                <ChevronUp className="size-3.5" aria-hidden="true" />
                                                            ) : (
                                                                <ChevronDown className="size-3.5" aria-hidden="true" />
                                                            )}
                                                        </Button>
                                                        <Button asChild variant="outline" size="xs" className="gap-1">
                                                            <Link href={`/?train=${encodeURIComponent(train.id)}`}>
                                                                <MapPinned className="size-3.5" aria-hidden="true" />
                                                                <span>Lacak di Radar</span>
                                                            </Link>
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>

                                            {isExpanded && (
                                                <tr>
                                                    <td
                                                        colSpan={7}
                                                        className="border-b border-border bg-muted/25 px-4 py-3"
                                                    >
                                                        <div className="flex flex-wrap gap-2">
                                                            {train.stops.map((stop, idx) => {
                                                                const st = stationsMap.get(stop.code);
                                                                return (
                                                                    <Link
                                                                        key={`${train.id}-${stop.code}-${idx}`}
                                                                        href={`/stations/${encodeURIComponent(stop.code)}`}
                                                                        className={cn(
                                                                            'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors hover:bg-accent',
                                                                            stop.pass
                                                                                ? 'border-border/60 bg-background/40 text-muted-foreground'
                                                                                : 'border-border bg-card text-foreground',
                                                                        )}
                                                                    >
                                                                        <span className="font-mono font-bold">
                                                                            {formatShortStationCode(stop.code)}
                                                                        </span>
                                                                        <span>{st?.name ?? stop.code}</span>
                                                                        <span className="font-mono text-[10px] opacity-80">
                                                                            {stop.pass
                                                                                ? `Ls ${formatMinutesHHMM(stop.dep, true)}`
                                                                                : formatMinutesHHMM(stop.dep, true)}
                                                                        </span>
                                                                    </Link>
                                                                );
                                                            })}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    );
                                })}

                                {!loading && currentRows.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-4 py-12 text-center text-sm text-muted-foreground"
                                        >
                                            Tidak ada jadwal kereta yang cocok dengan filter pencarian.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </main>
        </div>
    );
}

export default function SchedulesIndex() {
    return (
        <FirebaseAuthProvider>
            <SchedulesIndexContent />
        </FirebaseAuthProvider>
    );
}
