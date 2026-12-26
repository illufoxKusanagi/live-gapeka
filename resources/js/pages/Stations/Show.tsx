import { useEffect, useMemo, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Binoculars,
    CalendarRange,
    CheckCircle2,
    ExternalLink,
    LogIn,
    MapPin,
    Radio,
    Train,
    TrainFront,
    Trash2,
} from 'lucide-react';
import { FirebaseAuthProvider, useFirebaseAuth } from '@/components/radar/FirebaseAuthContext';
import { SpottingReportDialog } from '@/components/radar/SpottingReportDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { loadAllTrains, loadStations } from '@/lib/data-loader';
import { deleteSpottingReport, subscribeSpottingReports } from '@/lib/firestore-radar';
import { getStationBoard, getWibMinutesNow } from '@/lib/simulation/engine';
import {
    CATEGORY_META,
    formatMinutesHHMM,
    formatMinutesHHMMSS,
    formatRelativeWibTime,
    SPOTTING_STATUS_META,
} from '@/lib/utils';
import type { SpottingReport, SpottingStatus, Station, StationShowPageProps, TrainSchedule } from '@/types/gapeka';

function StationsShowContent() {
    const { stationCode, meta } = usePage<StationShowPageProps>().props;
    const { user, authReady, signingIn, authError, needsExternalBrowser, standaloneSignInUrl, signIn } =
        useFirebaseAuth();

    const [loading, setLoading] = useState(true);
    const [stations, setStations] = useState<Station[]>([]);
    const [stationsMap, setStationsMap] = useState<Map<string, Station>>(() => new Map());
    const [trains, setTrains] = useState<TrainSchedule[]>([]);
    const [reports, setReports] = useState<SpottingReport[]>([]);
    const [spottingError, setSpottingError] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [simMinutes, setSimMinutes] = useState(() => getWibMinutesNow());
    const [spottingMode, setSpottingMode] = useState(false);
    const [spottingDialogOpen, setSpottingDialogOpen] = useState(false);

    useEffect(() => {
        let active = true;
        void Promise.all([loadStations(), loadAllTrains()]).then(([stRes, trRes]) => {
            if (!active) return;
            setStations(stRes.stations);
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

    // Auth-gated spotting listener scoped to this station
    useEffect(() => {
        if (!authReady || !user) {
            setReports([]);
            setSpottingError(null);
            return;
        }

        return subscribeSpottingReports(
            { stationCode, max: 100 },
            (nextReports) => {
                setReports(nextReports);
                setSpottingError(null);
            },
            () => {
                setSpottingError('Gagal memuat laporan railfan untuk stasiun ini.');
            },
        );
    }, [authReady, user, stationCode]);

    const handleDeleteReport = async (reportId: string) => {
        setDeletingId(reportId);
        setSpottingError(null);
        try {
            await deleteSpottingReport(reportId);
        } catch {
            setSpottingError('Gagal menghapus laporan spotting. Pastikan Anda masuk sebagai pemilik laporan.');
        } finally {
            setDeletingId(null);
        }
    };

    const station = useMemo(() => stationsMap.get(stationCode.toUpperCase()) ?? null, [stationsMap, stationCode]);

    const { entries, junctionMeets } = useMemo(
        () => getStationBoard(stationCode, trains, simMinutes, 180),
        [stationCode, trains, simMinutes],
    );

    const visibleEntries = spottingMode ? entries.filter((e) => e.isPassThrough || e.deltaMinutes <= 45) : entries;

    return (
        <div className="min-h-screen bg-background text-foreground">
            <Head title={`Stasiun ${station?.name ?? stationCode} (${stationCode}) — Live GAPEKA 2026`} />

            <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-xl">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
                    <div className="flex items-center gap-3">
                        <Button asChild variant="ghost" size="icon" aria-label="Kembali ke Radar">
                            <Link href="/">
                                <ArrowLeft className="size-4" aria-hidden="true" />
                            </Link>
                        </Button>
                        <div>
                            <div className="flex items-center gap-2">
                                <Badge variant="default" className="font-mono font-bold">
                                    {stationCode.toUpperCase()}
                                </Badge>
                                <h1 className="text-base font-bold tracking-tight sm:text-lg">
                                    Stasiun {station?.name ?? stationCode}
                                </h1>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {station ? `${station.daop || station.network} • ${station.island}` : 'GAPEKA 2026'} •{' '}
                                <span className="font-mono text-foreground tabular-nums">
                                    {formatMinutesHHMMSS(simMinutes)} WIB
                                </span>
                            </p>
                        </div>
                    </div>

                    <nav aria-label="Navigasi Utama" className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSpottingDialogOpen(true)}
                            className="gap-1.5 border-amber-500/35 text-amber-400 hover:bg-amber-500/15"
                        >
                            <Binoculars className="size-4" aria-hidden="true" />
                            <span>Lapor Spotting</span>
                        </Button>
                        <Button asChild variant="secondary" size="sm" className="gap-1.5">
                            <Link href={`/schedules?q=${encodeURIComponent(stationCode)}`}>
                                <CalendarRange className="size-4" aria-hidden="true" />
                                <span className="hidden sm:inline">Jadwal Stasiun</span>
                            </Link>
                        </Button>
                        <Button asChild variant="default" size="sm" className="gap-1.5">
                            <Link href={`/?station=${encodeURIComponent(stationCode)}`}>
                                <Radio className="size-4" aria-hidden="true" />
                                <span>Lihat di Peta Radar</span>
                            </Link>
                        </Button>
                    </nav>
                </div>
            </header>

            <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
                {/* Metadata & Junction Meet Banner */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <Card className="lg:col-span-1">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-sm">
                                <MapPin className="size-4 text-primary" aria-hidden="true" />
                                <span>Profil Stasiun</span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 text-xs">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Kode Stasiun</span>
                                <span className="font-mono font-bold">{stationCode.toUpperCase()}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Wilayah / DAOP</span>
                                <span>{station?.daop || station?.network || '-'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Koordinat</span>
                                <span className="font-mono">
                                    {station ? `${station.lat.toFixed(5)}, ${station.lng.toFixed(5)}` : '-'}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Referensi Jadwal</span>
                                <span>{meta?.edition || 'GAPEKA 2026'}</span>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="lg:col-span-2">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-sm">
                                <AlertTriangle className="size-4 text-amber-400" aria-hidden="true" />
                                <span>Peringatan Silang / Susul / Paralel (≤ 3 Menit)</span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {junctionMeets.length === 0 ? (
                                <p className="text-xs text-muted-foreground">
                                    Tidak ada pertemuan kereta berjarak ≤ 3 menit dalam jendela 3 jam ke depan.
                                </p>
                            ) : (
                                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    {junctionMeets.slice(0, 6).map((meet) => (
                                        <li
                                            key={meet.id}
                                            className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 text-xs"
                                        >
                                            <div className="flex items-center justify-between font-mono font-semibold text-amber-300">
                                                <span>{formatMinutesHHMM(meet.eventTimeMin)} WIB</span>
                                                <span>Selisih {meet.gapMinutes} mnt</span>
                                            </div>
                                            <p className="mt-1 text-foreground">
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

                {/* Departure / Arrival / Ls Board & Community Spotting */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <section className="space-y-3 lg:col-span-2" aria-labelledby="station-board-heading">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 id="station-board-heading" className="text-base font-semibold">
                                Papan Keberangkatan, Kedatangan &amp; Melintas Langsung (3 Jam)
                            </h2>
                            <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5">
                                <Label htmlFor="station-spotting-switch" className="cursor-pointer text-xs">
                                    Mode Spotting (Ls &amp; Segera)
                                </Label>
                                <Switch
                                    id="station-spotting-switch"
                                    checked={spottingMode}
                                    onCheckedChange={setSpottingMode}
                                />
                            </div>
                        </div>

                        <Card className="overflow-hidden">
                            <div
                                tabIndex={0}
                                role="region"
                                aria-labelledby="station-board-table-caption"
                                className="overflow-x-auto"
                            >
                                <table className="w-full border-collapse text-left text-xs">
                                    <caption id="station-board-table-caption" className="visually-hidden">
                                        Jadwal kereta api mendatang di Stasiun {station?.name ?? stationCode}
                                    </caption>
                                    <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                                        <tr>
                                            <th scope="col" className="border-b border-border px-4 py-3 font-semibold">
                                                Jam
                                            </th>
                                            <th scope="col" className="border-b border-border px-4 py-3 font-semibold">
                                                KA &amp; Nama
                                            </th>
                                            <th scope="col" className="border-b border-border px-4 py-3 font-semibold">
                                                Relasi / Arah
                                            </th>
                                            <th scope="col" className="border-b border-border px-4 py-3 font-semibold">
                                                Status
                                            </th>
                                            <th
                                                scope="col"
                                                className="border-b border-border px-4 py-3 text-right font-semibold"
                                            >
                                                Radar
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {visibleEntries.map((entry, idx) => {
                                            const catMeta =
                                                CATEGORY_META[entry.train.category] ?? CATEGORY_META.intercity;
                                            return (
                                                <tr key={`${entry.train.id}-${idx}`} className="hover:bg-muted/35">
                                                    <td className="px-4 py-3 font-mono font-bold whitespace-nowrap tabular-nums">
                                                        {formatMinutesHHMM(entry.eventTimeMin)}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-1.5">
                                                            <span
                                                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-bold text-white"
                                                                style={{
                                                                    backgroundColor:
                                                                        entry.train.lineColor || catMeta.color,
                                                                }}
                                                            >
                                                                <TrainFront className="size-3" aria-hidden="true" />
                                                                {entry.train.kaNumber}
                                                            </span>
                                                            <span className="font-semibold">{entry.train.name}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-muted-foreground">
                                                        {entry.directionLabel}
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap">
                                                        {entry.status === 'dwelling' ? (
                                                            <Badge variant="amber">BERHENTI</Badge>
                                                        ) : entry.isPassThrough ? (
                                                            <Badge variant="cyan">
                                                                MELINTAS (Ls){' '}
                                                                {entry.deltaMinutes > 0
                                                                    ? `• ${Math.round(entry.deltaMinutes)}m`
                                                                    : ''}
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="emerald">
                                                                {entry.deltaMinutes <= 0
                                                                    ? 'BARU LEWAT'
                                                                    : `${Math.round(entry.deltaMinutes)} mnt lagi`}
                                                            </Badge>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-right whitespace-nowrap">
                                                        <Button asChild variant="outline" size="xs">
                                                            <Link
                                                                href={`/?train=${encodeURIComponent(entry.train.id)}`}
                                                            >
                                                                Lacak
                                                            </Link>
                                                        </Button>
                                                    </td>
                                                </tr>
                                            );
                                        })}

                                        {!loading && visibleEntries.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={5}
                                                    className="px-4 py-10 text-center text-muted-foreground"
                                                >
                                                    Tidak ada pergerakan kereta dalam jendela waktu saat ini.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                    </section>

                    <section className="space-y-3" aria-labelledby="station-spotting-heading">
                        <div className="flex items-center justify-between">
                            <h2 id="station-spotting-heading" className="text-base font-semibold">
                                Laporan Railfan ({reports.length})
                            </h2>
                            <Button variant="outline" size="xs" onClick={() => setSpottingDialogOpen(true)}>
                                + Kirim Laporan
                            </Button>
                        </div>

                        {spottingError && (
                            <div
                                role="alert"
                                className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                            >
                                {spottingError}
                            </div>
                        )}

                        {!user ? (
                            <Card className="space-y-3 p-5 text-center text-xs">
                                <p className="text-muted-foreground">
                                    Masuk dengan Google untuk melihat laporan spotting komunitas dan membagikan info
                                    lokomotif di Stasiun {station?.name ?? stationCode}.
                                </p>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={signingIn}
                                    onClick={() => void signIn()}
                                    className="gap-1.5"
                                >
                                    <LogIn className="size-3.5" aria-hidden="true" />
                                    <span>{signingIn ? 'Masuk...' : 'Masuk dengan Google'}</span>
                                </Button>
                                {(needsExternalBrowser || authError) && (
                                    <div className="space-y-1">
                                        {authError && <p className="text-red-300">{authError}</p>}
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
                            </Card>
                        ) : reports.length === 0 ? (
                            <Card className="p-6 text-center text-xs text-muted-foreground">
                                Belum ada laporan spotting di Stasiun {station?.name ?? stationCode}.
                            </Card>
                        ) : (
                            <ul className="space-y-2.5">
                                {reports.map((report) => {
                                    const stMeta =
                                        SPOTTING_STATUS_META[report.status as SpottingStatus] ??
                                        SPOTTING_STATUS_META.on_time;
                                    const isOwner = report.ownerId === user.uid;
                                    return (
                                        <li key={report.id}>
                                            <Card className="space-y-1.5 p-3.5 text-xs">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-semibold">
                                                        <span className="font-mono text-primary">
                                                            KA {report.ka_number}
                                                        </span>{' '}
                                                        {report.train_name}
                                                    </span>
                                                    <Badge variant="outline" className={stMeta.colorClass}>
                                                        {stMeta.label}
                                                        {report.delay_minutes > 0 ? ` +${report.delay_minutes}m` : ''}
                                                    </Badge>
                                                </div>
                                                {(report.locomotive || report.consist_notes) && (
                                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                                        {report.locomotive && (
                                                            <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 font-mono font-medium">
                                                                <Train
                                                                    className="size-3 text-primary"
                                                                    aria-hidden="true"
                                                                />
                                                                {report.locomotive}
                                                            </span>
                                                        )}
                                                        {report.consist_notes && (
                                                            <span className="text-muted-foreground">
                                                                {report.consist_notes}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                                {report.notes && (
                                                    <p className="text-muted-foreground">{report.notes}</p>
                                                )}
                                                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                                                    <span className="inline-flex items-center gap-1">
                                                        <CheckCircle2
                                                            className="size-3 text-emerald-400"
                                                            aria-hidden="true"
                                                        />
                                                        {report.reporter_name}
                                                    </span>
                                                    <div className="flex items-center gap-2">
                                                        <span>{formatRelativeWibTime(report.created_at)}</span>
                                                        {isOwner && (
                                                            <button
                                                                type="button"
                                                                disabled={deletingId === report.id}
                                                                onClick={() => void handleDeleteReport(report.id)}
                                                                aria-label="Hapus laporan spotting"
                                                                className="cursor-pointer rounded p-0.5 text-muted-foreground hover:bg-red-500/15 hover:text-red-400 disabled:opacity-50"
                                                            >
                                                                <Trash2 className="size-3" aria-hidden="true" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </Card>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>
                </div>
            </main>

            <SpottingReportDialog
                open={spottingDialogOpen}
                initialTrain={null}
                initialStation={station}
                trains={trains}
                stations={stations}
                onOpenChange={setSpottingDialogOpen}
                onReported={(report) => {
                    if (report.station_code.toUpperCase() === stationCode.toUpperCase()) {
                        setReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)].slice(0, 100));
                    }
                }}
            />
        </div>
    );
}

export default function StationsShow() {
    return (
        <FirebaseAuthProvider>
            <StationsShowContent />
        </FirebaseAuthProvider>
    );
}
