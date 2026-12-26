import { useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import { AlertTriangle, Binoculars, ExternalLink, TrainFront } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { getStationBoard } from '@/lib/simulation/engine';
import { CATEGORY_META, cn, formatMinutesHHMM } from '@/lib/utils';
import type { Station, TrainSchedule } from '@/types/gapeka';

interface StationBoardProps {
    open: boolean;
    station: Station | null;
    trains: TrainSchedule[];
    simMinutes: number;
    onOpenChange: (open: boolean) => void;
    onSelectTrain: (trainId: string) => void;
    onOpenSpottingForStation: (station: Station) => void;
}

export function StationBoard({
    open,
    station,
    trains,
    simMinutes,
    onOpenChange,
    onSelectTrain,
    onOpenSpottingForStation,
}: StationBoardProps) {
    const [spottingMode, setSpottingMode] = useState(false);

    const { entries, junctionMeets } = useMemo(() => {
        if (!station) return { entries: [], junctionMeets: [] };
        return getStationBoard(station.code, trains, simMinutes, 180);
    }, [station, trains, simMinutes]);

    if (!station) return null;

    const displayedEntries = spottingMode ? entries.filter((e) => e.isPassThrough || e.deltaMinutes <= 45) : entries;

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="right" className="flex flex-col p-0 overflow-hidden">
                <SheetHeader className="bg-card/80">
                    <div className="flex items-center gap-2">
                        <Badge variant="default" className="font-mono text-xs font-bold">
                            {station.code}
                        </Badge>
                        <Badge variant="secondary">{station.daop || station.network || 'KAI'}</Badge>
                        <Badge variant="outline">{station.island}</Badge>
                    </div>
                    <SheetTitle className="mt-1 text-lg">Stasiun {station.name}</SheetTitle>
                    <SheetDescription className="font-mono text-[11px]">
                        {station.lat.toFixed(4)}, {station.lng.toFixed(4)} • Papan Keberangkatan 3 Jam
                    </SheetDescription>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <Button
                            variant="outline"
                            size="xs"
                            onClick={() => onOpenSpottingForStation(station)}
                            className="flex-1 gap-1.5 border-amber-500/35 text-amber-400 hover:bg-amber-500/15"
                        >
                            <Binoculars className="size-3.5" aria-hidden="true" />
                            <span>Lapor Spotting</span>
                        </Button>
                        <Button asChild variant="secondary" size="xs" className="flex-1 gap-1.5">
                            <Link href={`/stations/${station.code}`}>
                                <span>Halaman Stasiun</span>
                                <ExternalLink className="size-3" aria-hidden="true" />
                            </Link>
                        </Button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between rounded-lg border border-border bg-muted/50 px-3 py-2">
                        <Label htmlFor="board-spotting-mode" className="cursor-pointer text-xs">
                            Mode Spotting (Sorot Ls & Silang)
                        </Label>
                        <Switch id="board-spotting-mode" checked={spottingMode} onCheckedChange={setSpottingMode} />
                    </div>
                </SheetHeader>

                <ScrollArea className="flex-1 px-4 py-3">
                    {/* Imminent Junction Meets */}
                    {junctionMeets.length > 0 && (
                        <div className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                                <span>Potensi Silang / Susul / Paralel ({junctionMeets.length})</span>
                            </div>
                            <ul className="mt-1.5 space-y-1">
                                {junctionMeets.slice(0, 4).map((meet) => (
                                    <li key={meet.id} className="text-[11px] text-amber-200/90">
                                        <span className="font-mono font-semibold">
                                            {formatMinutesHHMM(meet.eventTimeMin)}
                                        </span>{' '}
                                        — KA {meet.first.train.kaNumber} &amp; KA {meet.second.train.kaNumber} (selisih{' '}
                                        {meet.gapMinutes} mnt)
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {displayedEntries.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                            Tidak ada jadwal kereta dalam 3 jam ke depan pada mode filter saat ini.
                        </div>
                    ) : (
                        <ul className="space-y-2 pb-4">
                            {displayedEntries.map((entry, idx) => {
                                const catMeta = CATEGORY_META[entry.train.category] ?? CATEGORY_META.intercity;
                                const etaLabel =
                                    entry.status === 'dwelling'
                                        ? 'BERHENTI'
                                        : entry.deltaMinutes <= 0
                                          ? 'BARU LEWAT'
                                          : entry.deltaMinutes < 1
                                            ? '< 1 mnt'
                                            : `${Math.round(entry.deltaMinutes)} mnt lagi`;

                                return (
                                    <li key={`${entry.train.id}-${idx}`}>
                                        <button
                                            type="button"
                                            onClick={() => onSelectTrain(entry.train.id)}
                                            className={cn(
                                                'flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-card/80 p-2.5 text-left transition-colors hover:bg-accent/70 cursor-pointer',
                                                spottingMode && entry.isPassThrough && 'border-sky-500/40 bg-sky-500/5',
                                                entry.status === 'dwelling' && 'border-amber-500/40 bg-amber-500/10',
                                            )}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-bold text-white"
                                                        style={{
                                                            backgroundColor: entry.train.lineColor || catMeta.color,
                                                        }}
                                                    >
                                                        <TrainFront className="size-3" aria-hidden="true" />
                                                        {entry.train.kaNumber}
                                                    </span>
                                                    <span className="truncate text-xs font-semibold text-foreground">
                                                        {entry.train.name}
                                                    </span>
                                                    {entry.isPassThrough && (
                                                        <Badge
                                                            variant="outline"
                                                            className="border-sky-500/40 bg-sky-500/10 px-1 py-0 text-[10px] text-sky-400"
                                                        >
                                                            Ls
                                                        </Badge>
                                                    )}
                                                </div>
                                                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                                    {entry.directionLabel}
                                                </p>
                                            </div>

                                            <div className="shrink-0 text-right">
                                                <div className="font-mono text-xs font-bold tabular-nums text-foreground">
                                                    {formatMinutesHHMM(entry.eventTimeMin)}
                                                </div>
                                                <div
                                                    className={cn(
                                                        'font-mono text-[10px] font-medium tabular-nums',
                                                        entry.status === 'dwelling'
                                                            ? 'text-amber-400'
                                                            : entry.isPassThrough
                                                              ? 'text-sky-400'
                                                              : 'text-emerald-400',
                                                    )}
                                                >
                                                    {etaLabel}
                                                </div>
                                            </div>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </ScrollArea>
            </SheetContent>
        </Sheet>
    );
}
