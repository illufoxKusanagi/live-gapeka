import { useState } from 'react';
import {
    Binoculars,
    CheckCircle2,
    Compass,
    Crosshair,
    ExternalLink,
    Gauge,
    LogIn,
    Navigation,
    Radio,
    Train,
    Trash2,
} from 'lucide-react';
import { useFirebaseAuth } from '@/components/radar/FirebaseAuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { deleteSpottingReport } from '@/lib/firestore-radar';
import {
    CATEGORY_META,
    cn,
    formatMinutesHHMM,
    formatRelativeWibTime,
    formatTrainRelation,
    SPOTTING_STATUS_META,
} from '@/lib/utils';
import type { ActiveTrainState, SpottingReport, SpottingStatus, Station, TrainSchedule } from '@/types/gapeka';

interface TrainInspectorProps {
    open: boolean;
    train: TrainSchedule | null;
    activeState: ActiveTrainState | null;
    stationsMap: Map<string, Station>;
    spottingReports: SpottingReport[];
    followTrain: boolean;
    simMinutes: number;
    onOpenChange: (open: boolean) => void;
    onToggleFollow: () => void;
    onSelectStation: (stationCode: string) => void;
    onOpenShareGps: (train: TrainSchedule) => void;
    onOpenSpotting: (train: TrainSchedule) => void;
}

export function TrainInspector({
    open,
    train,
    activeState,
    stationsMap,
    spottingReports,
    followTrain,
    simMinutes,
    onOpenChange,
    onToggleFollow,
    onSelectStation,
    onOpenShareGps,
    onOpenSpotting,
}: TrainInspectorProps) {
    const [showPassThrough, setShowPassThrough] = useState(true);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const { user, signingIn, authError, needsExternalBrowser, standaloneSignInUrl, signIn } = useFirebaseAuth();

    if (!train) return null;

    const catMeta = CATEGORY_META[train.category] ?? CATEGORY_META.intercity;
    const trainReports = spottingReports.filter((r) => r.train_id === train.id);
    const effectiveT = activeState?.effectiveSimMinutes ?? simMinutes;
    const visibleStops = showPassThrough ? train.stops : train.stops.filter((s) => !s.pass);

    const handleDeleteReport = async (reportId: string) => {
        setDeletingId(reportId);
        setDeleteError(null);
        try {
            await deleteSpottingReport(reportId);
        } catch {
            setDeleteError('Gagal menghapus laporan spotting. Pastikan Anda masuk sebagai pemilik laporan.');
        } finally {
            setDeletingId(null);
        }
    };

    const statusBadge = activeState?.isLiveGps ? (
        <Badge variant="emerald">
            <span className="size-1.5 rounded-full bg-emerald-400 animate-radar-pulse" />
            LIVE GPS • {activeState.reporterName || 'Kontributor'}
        </Badge>
    ) : activeState?.status === 'dwelling' ? (
        <Badge variant="amber">
            BERHENTI di {activeState.currentStopCode} ({Math.ceil(activeState.dwellMinutesLeft)} mnt)
        </Badge>
    ) : activeState ? (
        <Badge variant="cyan">BERJALAN • {activeState.speedKmh} km/j</Badge>
    ) : (
        <Badge variant="secondary">TERJADWAL • {train.depTime}</Badge>
    );

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="right" className="flex flex-col overflow-hidden p-0">
                <SheetHeader className="bg-card/80">
                    <div className="flex items-center gap-2">
                        <span
                            className="inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-bold text-white"
                            style={{ backgroundColor: train.lineColor || catMeta.color }}
                        >
                            KA {train.kaNumber}
                        </span>
                        <Badge
                            variant="outline"
                            className={cn(catMeta.badgeBg, catMeta.badgeText, catMeta.badgeBorder)}
                        >
                            {catMeta.shortLabel}
                        </Badge>
                        {train.facultative && <Badge variant="secondary">Fakultatif</Badge>}
                    </div>
                    <SheetTitle className="mt-1 text-lg">{train.name}</SheetTitle>
                    <SheetDescription className="flex flex-wrap items-center gap-1.5">
                        <span>{formatTrainRelation(train.relation, train.originName, train.destinationName)}</span>
                        <span>•</span>
                        <span>{train.serviceClass}</span>
                    </SheetDescription>

                    <div className="mt-2 flex flex-wrap items-center gap-2">{statusBadge}</div>

                    {/* Telemetry metrics */}
                    {activeState && (
                        <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/50 p-2.5 text-center">
                            <div>
                                <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground">
                                    <Gauge className="size-3" aria-hidden="true" />
                                    <span>Kecepatan</span>
                                </div>
                                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                                    {activeState.speedKmh} km/j
                                </div>
                            </div>
                            <div>
                                <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground">
                                    <Compass className="size-3" aria-hidden="true" />
                                    <span>Arah</span>
                                </div>
                                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                                    {Math.round(activeState.bearingDeg)}°
                                </div>
                            </div>
                            <div>
                                <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground">
                                    <Navigation className="size-3" aria-hidden="true" />
                                    <span>Berikutnya</span>
                                </div>
                                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                                    {activeState.nextCommercialStop.code}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Progress bar */}
                    {activeState && (
                        <div className="mt-2.5">
                            <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                                <span>
                                    {train.origin} ({train.depTime})
                                </span>
                                <span className="font-mono tabular-nums">
                                    {Math.round(activeState.tripProgressPct)}%
                                </span>
                                <span>
                                    {train.destination} ({train.arrTime})
                                </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                                <div
                                    className="h-full rounded-full transition-all"
                                    style={{
                                        width: `${Math.min(100, Math.max(2, activeState.tripProgressPct))}%`,
                                        backgroundColor: train.lineColor || catMeta.color,
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Action Bar */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                        <Button
                            variant={followTrain ? 'default' : 'outline'}
                            size="xs"
                            onClick={onToggleFollow}
                            className="flex-1 gap-1.5"
                            aria-pressed={followTrain}
                        >
                            <Crosshair className="size-3.5" aria-hidden="true" />
                            <span>{followTrain ? 'Mengikuti' : 'Ikuti KA'}</span>
                        </Button>
                        <Button
                            variant="outline"
                            size="xs"
                            onClick={() => onOpenShareGps(train)}
                            className="flex-1 gap-1.5 border-emerald-500/35 text-emerald-400 hover:bg-emerald-500/15"
                        >
                            <Radio className="size-3.5" aria-hidden="true" />
                            <span>Share GPS</span>
                        </Button>
                        <Button
                            variant="outline"
                            size="xs"
                            onClick={() => onOpenSpotting(train)}
                            className="flex-1 gap-1.5 border-amber-500/35 text-amber-400 hover:bg-amber-500/15"
                        >
                            <Binoculars className="size-3.5" aria-hidden="true" />
                            <span>Spotting</span>
                        </Button>
                    </div>
                </SheetHeader>

                <Tabs defaultValue="stops" className="flex min-h-0 flex-1 flex-col px-4 pt-3">
                    <TabsList className="w-full">
                        <TabsTrigger value="stops">
                            Perjalanan ({train.stops.filter((s) => !s.pass).length} Stasiun)
                        </TabsTrigger>
                        <TabsTrigger value="spotting">Spotting &amp; Info ({trainReports.length})</TabsTrigger>
                    </TabsList>

                    <TabsContent value="stops" className="flex min-h-0 flex-1 flex-col">
                        <div className="flex items-center justify-between gap-3 py-2">
                            <span className="text-xs text-muted-foreground">
                                Termasuk stasiun melintas langsung (Ls)
                            </span>
                            <div className="flex shrink-0 items-center gap-2">
                                <Label htmlFor="toggle-ls-stops" className="text-xs text-muted-foreground">
                                    Tampilkan Ls
                                </Label>
                                <Switch
                                    id="toggle-ls-stops"
                                    checked={showPassThrough}
                                    onCheckedChange={setShowPassThrough}
                                />
                            </div>
                        </div>

                        <ScrollArea className="flex-1 pr-2 pb-4">
                            <ol className="relative ml-2.5 space-y-2.5 border-l border-border pl-4">
                                {visibleStops.map((stop, idx) => {
                                    const st = stationsMap.get(stop.code);
                                    const isCurrent = activeState?.currentStopCode === stop.code;
                                    const isPassed = activeState ? effectiveT > stop.dep : false;
                                    const dwell = stop.dwell ?? Math.max(0, stop.dep - stop.arr);

                                    return (
                                        <li key={`${stop.code}-${idx}`} className="relative">
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    'absolute top-1.5 -left-[21px] flex size-2.5 items-center justify-center rounded-full border',
                                                    isCurrent
                                                        ? 'border-amber-400 bg-amber-400 ring-4 ring-amber-400/20'
                                                        : isPassed
                                                          ? 'border-primary bg-primary'
                                                          : stop.pass
                                                            ? 'border-muted-foreground/50 bg-background'
                                                            : 'border-foreground bg-card',
                                                )}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => onSelectStation(stop.code)}
                                                className={cn(
                                                    'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent/70',
                                                    isCurrent && 'bg-amber-500/10 ring-1 ring-amber-500/35',
                                                    isPassed && !isCurrent && 'opacity-65',
                                                )}
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-mono text-xs font-bold text-foreground">
                                                            {stop.code}
                                                        </span>
                                                        <span className="truncate text-xs font-medium text-foreground/90">
                                                            {st?.name ?? stop.code}
                                                        </span>
                                                        {stop.pass ? (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-muted-foreground/30 px-1 py-0 text-[10px] text-muted-foreground"
                                                            >
                                                                Ls
                                                            </Badge>
                                                        ) : dwell > 0 ? (
                                                            <Badge
                                                                variant="secondary"
                                                                className="px-1.5 py-0 text-[10px]"
                                                            >
                                                                +{dwell}m
                                                            </Badge>
                                                        ) : null}
                                                    </div>
                                                    {st?.daop && (
                                                        <p className="text-[10px] text-muted-foreground">{st.daop}</p>
                                                    )}
                                                </div>

                                                <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                                                    {stop.pass ? (
                                                        <span className="text-muted-foreground">
                                                            {formatMinutesHHMM(stop.dep, true)}
                                                        </span>
                                                    ) : (
                                                        <div className="flex flex-col">
                                                            {idx > 0 && (
                                                                <span className="text-muted-foreground">
                                                                    Dt {formatMinutesHHMM(stop.arr, true)}
                                                                </span>
                                                            )}
                                                            {idx < visibleStops.length - 1 && (
                                                                <span className="font-semibold text-foreground">
                                                                    Br {formatMinutesHHMM(stop.dep, true)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ol>
                        </ScrollArea>
                    </TabsContent>

                    <TabsContent value="spotting" className="flex min-h-0 flex-1 flex-col">
                        <ScrollArea className="flex-1 pr-2 pb-4">
                            <div className="space-y-3 py-2">
                                <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Koridor</span>
                                        <span className="font-medium">{train.corridor || '-'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Jadwal</span>
                                        <span className="font-mono">
                                            {train.depTime} → {train.arrTime} WIB
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Hari Operasi</span>
                                        <span>{train.days || 'Setiap Hari'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Kecepatan Maks.</span>
                                        <span className="font-mono">{train.maxSpeedKmh} km/j</span>
                                    </div>
                                </div>

                                <Separator />

                                <div className="flex items-center justify-between">
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        Laporan Railfan Terbaru
                                    </h3>
                                    <Button variant="ghost" size="xs" onClick={() => onOpenSpotting(train)}>
                                        + Lapor
                                    </Button>
                                </div>

                                {deleteError && (
                                    <div
                                        role="alert"
                                        className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                                    >
                                        {deleteError}
                                    </div>
                                )}

                                {!user ? (
                                    <div className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-4 text-center text-xs">
                                        <p className="text-muted-foreground">
                                            Masuk dengan Google untuk melihat laporan spotting komunitas dan mencatat
                                            pengamatan langsung KA {train.kaNumber}.
                                        </p>
                                        <Button
                                            type="button"
                                            size="xs"
                                            disabled={signingIn}
                                            onClick={() => void signIn()}
                                            className="gap-1.5"
                                        >
                                            <LogIn className="size-3.5" aria-hidden="true" />
                                            <span>{signingIn ? 'Masuk...' : 'Masuk dengan Google'}</span>
                                        </Button>
                                        {(needsExternalBrowser || authError) && (
                                            <div className="space-y-1 pt-1">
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
                                    </div>
                                ) : trainReports.length === 0 ? (
                                    <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                                        Belum ada laporan spotting untuk KA {train.kaNumber}. Jadilah pelapor pertama!
                                    </div>
                                ) : (
                                    <ul className="space-y-2">
                                        {trainReports.map((report) => {
                                            const stMeta =
                                                SPOTTING_STATUS_META[report.status as SpottingStatus] ??
                                                SPOTTING_STATUS_META.on_time;
                                            const isOwner = report.ownerId === user.uid;
                                            return (
                                                <li
                                                    key={report.id}
                                                    className="space-y-1.5 rounded-lg border border-border bg-card/80 p-3 text-xs"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="font-semibold text-foreground">
                                                            {report.station_name} ({report.station_code})
                                                        </span>
                                                        <Badge variant="outline" className={stMeta.colorClass}>
                                                            {stMeta.label}
                                                            {report.delay_minutes > 0
                                                                ? ` +${report.delay_minutes}m`
                                                                : ''}
                                                        </Badge>
                                                    </div>
                                                    {(report.locomotive || report.consist_notes) && (
                                                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-foreground/90">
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
                                                    <div className="flex items-center justify-between pt-0.5 text-[10px] text-muted-foreground">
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
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>
                        </ScrollArea>
                    </TabsContent>
                </Tabs>
            </SheetContent>
        </Sheet>
    );
}
