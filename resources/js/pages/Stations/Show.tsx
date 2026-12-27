import { useEffect, useMemo, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TooltipProvider } from '@/components/ui/tooltip';
import { loadAllTrains, loadStations } from '@/lib/data-loader';
import { CATEGORY_META, formatMinutesHHMM, formatMinutesHHMMSS, formatShortStationCode } from '@/lib/gapeka-utils';
import { getStationBoard, getWibMinutesNow } from '@/lib/simulation/engine';
import type { Station, StationShowPageProps, TrainSchedule } from '@/types/gapeka';

type ServiceFilter = 'all' | 'stops' | 'pass' | 'imminent';
type WindowMinutes = 60 | 180 | 360 | 1440;

export default function StationsShow() {
    const { stationCode, meta } = usePage<StationShowPageProps>().props;

    const [loading, setLoading] = useState(true);
    const [stationsMap, setStationsMap] = useState<Map<string, Station>>(() => new Map());
    const [trains, setTrains] = useState<TrainSchedule[]>([]);
    const [simMinutes, setSimMinutes] = useState(() => getWibMinutesNow());
    const [serviceFilter, setServiceFilter] = useState<ServiceFilter>('all');
    const [windowMinutes, setWindowMinutes] = useState<WindowMinutes>(180);

    useEffect(() => {
        let active = true;
        void Promise.all([loadStations(), loadAllTrains()]).then(([stRes, trRes]) => {
            if (!active) return;
            setStationsMap(stRes.stationsMap);
            setTrains(trRes.trains);
            setLoading(false);
        });
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        const timer = window.setInterval(() => {
            setSimMinutes(getWibMinutesNow());
        }, 1000);
        return () => window.clearInterval(timer);
    }, []);

    const station = useMemo(() => stationsMap.get(stationCode.toUpperCase()) ?? null, [stationsMap, stationCode]);

    const { entries, junctionMeets } = useMemo(
        () => getStationBoard(stationCode, trains, simMinutes, windowMinutes),
        [stationCode, trains, simMinutes, windowMinutes],
    );

    const visibleEntries = useMemo(() => {
        switch (serviceFilter) {
            case 'stops':
                return entries.filter((e) => !e.isPassThrough);
            case 'pass':
                return entries.filter((e) => e.isPassThrough);
            case 'imminent':
                return entries.filter((e) => e.deltaMinutes <= 30);
            default:
                return entries;
        }
    }, [entries, serviceFilter]);

    return (
        <TooltipProvider>
            <Head title={`Stasiun ${station?.name ?? stationCode} (${stationCode}) — Live GAPEKA 2026`} />

            <div className="min-h-screen bg-background text-foreground">
                <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur-sm">
                    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <Button asChild variant="ghost" size="sm">
                                <Link href="/">
                                    <ArrowLeft aria-hidden="true" />
                                    <span>Radar</span>
                                </Link>
                            </Button>
                            <Badge variant="secondary" className="font-mono">
                                {formatShortStationCode(stationCode.toUpperCase())}
                            </Badge>
                            <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
                                Stasiun {station?.name ?? stationCode}
                            </h1>
                            {station && (
                                <span className="hidden text-xs text-muted-foreground md:inline">
                                    {station.daop || station.network} • {station.island}
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="font-mono text-sm font-medium text-foreground tabular-nums">
                                {formatMinutesHHMMSS(simMinutes)} WIB
                            </span>
                            <Button asChild size="sm">
                                <Link href={`/?station=${encodeURIComponent(stationCode)}`}>Lihat di Radar</Link>
                            </Button>
                        </div>
                    </div>
                </header>

                <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle>Profil Stasiun</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2 text-sm">
                                <div className="flex justify-between gap-4">
                                    <span className="text-muted-foreground">Kode Stasiun</span>
                                    <span className="font-mono font-medium">{stationCode.toUpperCase()}</span>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <span className="text-muted-foreground">Wilayah / DAOP</span>
                                    <span>{station?.daop || station?.network || '-'}</span>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <span className="text-muted-foreground">Koordinat</span>
                                    <span className="font-mono tabular-nums">
                                        {station ? `${station.lat.toFixed(5)}, ${station.lng.toFixed(5)}` : '-'}
                                    </span>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <span className="text-muted-foreground">Referensi Jadwal</span>
                                    <span>{meta?.edition || 'GAPEKA 2026'}</span>
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <AlertTriangle className="size-4 text-muted-foreground" aria-hidden="true" />
                                    <span>Pertemuan Kereta (≤ 3 Menit)</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {junctionMeets.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        Tidak ada persilangan atau penyusulan berjarak ≤ 3 menit pada jendela waktu ini.
                                    </p>
                                ) : (
                                    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                        {junctionMeets.slice(0, 6).map((meet) => (
                                            <li key={meet.id} className="rounded-lg border bg-muted/40 p-2.5 text-xs">
                                                <div className="flex items-center justify-between font-mono font-medium tabular-nums">
                                                    <span>{formatMinutesHHMM(meet.eventTimeMin)} WIB</span>
                                                    <span className="text-muted-foreground">{meet.gapMinutes} mnt</span>
                                                </div>
                                                <p className="mt-1 text-muted-foreground">
                                                    KA {meet.first.train.kaNumber} ({meet.first.train.name}) &amp; KA{' '}
                                                    {meet.second.train.kaNumber} ({meet.second.train.name})
                                                </p>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Filter Toolbar */}
                    <section className="space-y-3" aria-labelledby="station-board-heading">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 id="station-board-heading" className="text-base font-semibold tracking-tight">
                                Papan Pergerakan Kereta ({visibleEntries.length})
                            </h2>

                            <div className="flex flex-wrap items-center gap-2">
                                <Select
                                    value={serviceFilter}
                                    onValueChange={(v) => setServiceFilter(v as ServiceFilter)}
                                >
                                    <SelectTrigger className="w-56" aria-label="Filter jenis layanan kereta">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Semua ({entries.length})</SelectItem>
                                        <SelectItem value="stops">Berhenti / Berangkat</SelectItem>
                                        <SelectItem value="pass">Melintas Langsung (Ls)</SelectItem>
                                        <SelectItem value="imminent">Segera ≤ 30 mnt</SelectItem>
                                    </SelectContent>
                                </Select>

                                <Select
                                    value={String(windowMinutes)}
                                    onValueChange={(v) => setWindowMinutes(Number(v) as WindowMinutes)}
                                >
                                    <SelectTrigger className="w-32" aria-label="Pilih jendela waktu">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="60">1 Jam</SelectItem>
                                        <SelectItem value="180">3 Jam</SelectItem>
                                        <SelectItem value="360">6 Jam</SelectItem>
                                        <SelectItem value="1440">24 Jam</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div
                            role="region"
                            aria-label="Papan Keberangkatan Stasiun"
                            tabIndex={0}
                            className="overflow-x-auto rounded-lg border"
                        >
                            <Table>
                                <TableCaption className="sr-only">
                                    Jadwal kereta api mendatang di Stasiun {station?.name ?? stationCode}
                                </TableCaption>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Jam</TableHead>
                                        <TableHead>KA &amp; Nama</TableHead>
                                        <TableHead>Relasi / Arah</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Radar</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {visibleEntries.map((entry, idx) => {
                                        const catMeta = CATEGORY_META[entry.train.category] ?? CATEGORY_META.intercity;
                                        return (
                                            <TableRow key={`${entry.train.id}-${idx}`}>
                                                <TableCell className="font-mono font-semibold tabular-nums">
                                                    {formatMinutesHHMM(entry.eventTimeMin)}
                                                </TableCell>
                                                <TableCell className="whitespace-normal">
                                                    <div className="flex items-center gap-2">
                                                        <span
                                                            className="size-2 shrink-0 rounded-full"
                                                            style={{
                                                                backgroundColor: entry.train.lineColor || catMeta.color,
                                                            }}
                                                            aria-hidden="true"
                                                        />
                                                        <Badge variant="secondary" className="font-mono">
                                                            KA {entry.train.kaNumber}
                                                        </Badge>
                                                        <span className="font-medium text-foreground">
                                                            {entry.train.name}
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="whitespace-normal text-muted-foreground">
                                                    {entry.directionLabel}
                                                </TableCell>
                                                <TableCell>
                                                    {entry.status === 'dwelling' ? (
                                                        <Badge variant="secondary">Berhenti</Badge>
                                                    ) : entry.isPassThrough ? (
                                                        <Badge variant="outline">
                                                            Melintas (Ls)
                                                            {entry.deltaMinutes > 0
                                                                ? ` • ${Math.round(entry.deltaMinutes)}m`
                                                                : ''}
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline">
                                                            {entry.deltaMinutes <= 0
                                                                ? 'Baru lewat'
                                                                : `${Math.round(entry.deltaMinutes)} mnt lagi`}
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button asChild variant="outline" size="sm">
                                                        <Link href={`/?train=${encodeURIComponent(entry.train.id)}`}>
                                                            Lacak
                                                        </Link>
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}

                                    {!loading && visibleEntries.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                                                Tidak ada pergerakan kereta dalam jendela waktu saat ini.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </section>
                </main>
            </div>
        </TooltipProvider>
    );
}
