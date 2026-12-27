import { useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import { AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { CATEGORY_META, formatMinutesHHMM, formatShortStationCode } from '@/lib/gapeka-utils';
import { getStationBoard } from '@/lib/simulation/engine';
import type { Station, TrainSchedule } from '@/types/gapeka';

type BoardFilterMode = 'all' | 'stops' | 'pass' | 'imminent';

interface StationBoardProps {
    open: boolean;
    station: Station | null;
    trains: TrainSchedule[];
    simMinutes: number;
    onOpenChange: (open: boolean) => void;
    onSelectTrain: (trainId: string) => void;
}

export function StationBoard({ open, station, trains, simMinutes, onOpenChange, onSelectTrain }: StationBoardProps) {
    const [filterMode, setFilterMode] = useState<BoardFilterMode>('all');

    const { entries, junctionMeets } = useMemo(() => {
        if (!station) return { entries: [], junctionMeets: [] };
        return getStationBoard(station.code, trains, simMinutes, 180);
    }, [station, trains, simMinutes]);

    const displayedEntries = useMemo(() => {
        switch (filterMode) {
            case 'stops':
                return entries.filter((e) => !e.isPassThrough);
            case 'pass':
                return entries.filter((e) => e.isPassThrough);
            case 'imminent':
                return entries.filter((e) => e.deltaMinutes <= 30);
            default:
                return entries;
        }
    }, [entries, filterMode]);

    if (!station) return null;

    return (
        <Sheet modal={false} open={open} onOpenChange={onOpenChange}>
            <SheetContent
                side="right"
                onInteractOutside={(e) => e.preventDefault()}
                className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
            >
                <SheetHeader className="border-b px-4 py-4 pr-10">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary" className="font-mono">
                            {formatShortStationCode(station.code)}
                        </Badge>
                        <Badge variant="outline">{station.daop || station.network || 'KAI'}</Badge>
                    </div>
                    <SheetTitle className="mt-1">Stasiun {station.name}</SheetTitle>
                    <SheetDescription>
                        {station.island} •{' '}
                        <span className="font-mono tabular-nums">
                            {station.lat.toFixed(4)}, {station.lng.toFixed(4)}
                        </span>
                    </SheetDescription>
                </SheetHeader>

                <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
                    <Select value={filterMode} onValueChange={(v) => setFilterMode(v as BoardFilterMode)}>
                        <SelectTrigger size="sm" className="w-52" aria-label="Filter papan stasiun">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua ({entries.length})</SelectItem>
                            <SelectItem value="stops">Hanya Berhenti</SelectItem>
                            <SelectItem value="pass">Melintas Langsung (Ls)</SelectItem>
                            <SelectItem value="imminent">Segera ≤ 30 mnt</SelectItem>
                        </SelectContent>
                    </Select>

                    <Button asChild variant="outline" size="sm">
                        <Link href={`/stations/${encodeURIComponent(station.code)}`}>Halaman Penuh</Link>
                    </Button>
                </div>

                <ScrollArea className="min-h-0 flex-1 px-4 py-3">
                    {junctionMeets.length > 0 && (
                        <div className="mb-3 rounded-lg border bg-muted/50 p-3 text-xs">
                            <div className="flex items-center gap-1.5 font-medium text-foreground">
                                <AlertTriangle className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                                <span>Silang / Susul / Paralel ≤ 3 mnt ({junctionMeets.length})</span>
                            </div>
                            <ul className="mt-1.5 space-y-1 text-muted-foreground">
                                {junctionMeets.slice(0, 4).map((meet) => (
                                    <li key={meet.id}>
                                        <span className="font-mono font-medium text-foreground tabular-nums">
                                            {formatMinutesHHMM(meet.eventTimeMin)}
                                        </span>{' '}
                                        — KA {meet.first.train.kaNumber} &amp; KA {meet.second.train.kaNumber} (
                                        {meet.gapMinutes} mnt)
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {displayedEntries.length === 0 ? (
                        <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                            Tidak ada pergerakan kereta pada filter saat ini dalam 3 jam ke depan.
                        </div>
                    ) : (
                        <ul className="space-y-1.5 pb-4">
                            {displayedEntries.map((entry, idx) => {
                                const catMeta = CATEGORY_META[entry.train.category] ?? CATEGORY_META.intercity;
                                const etaLabel =
                                    entry.status === 'dwelling'
                                        ? 'Berhenti'
                                        : entry.deltaMinutes <= 0
                                          ? 'Baru lewat'
                                          : entry.deltaMinutes < 1
                                            ? '< 1 mnt'
                                            : `${Math.round(entry.deltaMinutes)} mnt`;

                                return (
                                    <li key={`${entry.train.id}-${idx}`}>
                                        <button
                                            type="button"
                                            onClick={() => onSelectTrain(entry.train.id)}
                                            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-left transition-colors hover:bg-muted/60"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className="size-2 shrink-0 rounded-full"
                                                        style={{
                                                            backgroundColor: entry.train.lineColor || catMeta.color,
                                                        }}
                                                        aria-hidden="true"
                                                    />
                                                    <span className="font-mono text-xs font-semibold text-foreground">
                                                        KA {entry.train.kaNumber}
                                                    </span>
                                                    <span className="truncate text-xs font-medium text-foreground">
                                                        {entry.train.name}
                                                    </span>
                                                    {entry.isPassThrough && <Badge variant="outline">Ls</Badge>}
                                                </div>
                                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                    {entry.directionLabel}
                                                </p>
                                            </div>

                                            <div className="shrink-0 text-right">
                                                <div className="font-mono text-xs font-semibold text-foreground tabular-nums">
                                                    {formatMinutesHHMM(entry.eventTimeMin)}
                                                </div>
                                                <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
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
