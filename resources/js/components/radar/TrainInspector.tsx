import { useMemo, useState } from 'react';
import { Crosshair } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { CATEGORY_META, formatMinutesHHMM, formatShortStationCode, formatTrainRelation } from '@/lib/gapeka-utils';
import { resolveTrainConsist } from '@/lib/trainsets/catalog';
import { cn } from '@/lib/utils';
import type { ActiveTrainState, Station, TrainSchedule } from '@/types/gapeka';
import { ConsistDiagram } from './ConsistDiagram';

interface TrainInspectorProps {
    open: boolean;
    train: TrainSchedule | null;
    activeState: ActiveTrainState | null;
    stationsMap: Map<string, Station>;
    followTrain: boolean;
    simMinutes: number;
    onOpenChange: (open: boolean) => void;
    onToggleFollow: () => void;
    onSelectStation: (stationCode: string) => void;
}

export function TrainInspector({
    open,
    train,
    activeState,
    stationsMap,
    followTrain,
    simMinutes,
    onOpenChange,
    onToggleFollow,
    onSelectStation,
}: TrainInspectorProps) {
    const [showPassThrough, setShowPassThrough] = useState(true);
    const consist = useMemo(() => (train ? resolveTrainConsist(train) : null), [train]);

    if (!train || !consist) return null;

    const catMeta = CATEGORY_META[train.category] ?? CATEGORY_META.intercity;
    const effectiveT = activeState?.effectiveSimMinutes ?? simMinutes;
    const commercialCount = train.stops.filter((s) => !s.pass).length;
    const visibleStops = showPassThrough ? train.stops : train.stops.filter((s) => !s.pass);
    const progressPct = activeState ? Math.round(activeState.tripProgressPct) : 0;

    const statusLabel =
        activeState?.status === 'dwelling'
            ? `Berhenti • ${formatShortStationCode(activeState.currentStopCode ?? '')}`
            : activeState
              ? 'Berjalan'
              : 'Terjadwal';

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
                            KA {train.kaNumber}
                        </Badge>
                        <Badge variant="outline" className="gap-1.5">
                            <span
                                className="size-2 rounded-full"
                                style={{ backgroundColor: train.lineColor || catMeta.color }}
                                aria-hidden="true"
                            />
                            {catMeta.shortLabel}
                        </Badge>
                        <Badge variant={activeState?.status === 'running' ? 'secondary' : 'outline'}>
                            {statusLabel}
                        </Badge>
                    </div>
                    <SheetTitle className="mt-1">{train.name}</SheetTitle>
                    <SheetDescription>
                        {formatTrainRelation(train.relation, train.originName, train.destinationName)} •{' '}
                        {train.serviceClass || train.corridor}
                    </SheetDescription>
                </SheetHeader>

                {/* Rolling Stock & 1:1 Consist Diagram */}
                <div className="space-y-2 border-b px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">Rangkaian</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="secondary">{consist.rollingStock}</Badge>
                            <Badge variant="outline" className="font-mono">
                                {consist.formationShort}
                            </Badge>
                        </div>
                    </div>
                    <ConsistDiagram consist={consist} trainName={train.name} />
                    <p className="text-[11px] text-muted-foreground">
                        {consist.formationDetail} · Formasi standar GAPEKA 2026
                    </p>
                </div>

                {/* Telemetry & Actions */}
                <div className="space-y-3 border-b px-4 py-3">
                    <div className="grid grid-cols-3 gap-2">
                        <div>
                            <div className="text-xs text-muted-foreground">Kecepatan</div>
                            <div className="font-mono text-sm font-semibold tabular-nums">
                                {activeState ? `${activeState.speedKmh} km/j` : `Maks ${train.maxSpeedKmh} km/j`}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">Arah</div>
                            <div className="font-mono text-sm font-semibold tabular-nums">
                                {activeState ? `${Math.round(activeState.bearingDeg)}°` : '—'}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">Berikutnya</div>
                            <div className="font-mono text-sm font-semibold tabular-nums">
                                {activeState
                                    ? formatShortStationCode(activeState.nextCommercialStop.code)
                                    : formatShortStationCode(train.origin)}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Progress value={progressPct} aria-label="Progres perjalanan kereta" />
                        <div className="flex items-center justify-between font-mono text-xs text-muted-foreground tabular-nums">
                            <span>
                                {formatShortStationCode(train.origin)} {train.depTime}
                            </span>
                            <span>{progressPct}%</span>
                            <span>
                                {formatShortStationCode(train.destination)} {train.arrTime}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <Button
                            variant={followTrain ? 'default' : 'outline'}
                            size="sm"
                            onClick={onToggleFollow}
                            aria-pressed={followTrain}
                        >
                            <Crosshair aria-hidden="true" />
                            <span>{followTrain ? 'Mengikuti' : 'Ikuti Kereta'}</span>
                        </Button>

                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span>{train.days || 'Setiap Hari'}</span>
                            {train.facultative && <Badge variant="outline">Fakultatif</Badge>}
                        </div>
                    </div>
                </div>

                {/* Stops Header */}
                <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
                    <span className="text-xs font-medium text-muted-foreground">
                        Perjalanan ({commercialCount} stasiun)
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                        <Label htmlFor="toggle-ls" className="cursor-pointer text-xs text-muted-foreground">
                            Tampilkan Ls
                        </Label>
                        <Switch id="toggle-ls" checked={showPassThrough} onCheckedChange={setShowPassThrough} />
                    </div>
                </div>

                {/* Scrollable Timeline */}
                <ScrollArea className="min-h-0 flex-1 px-4 py-3">
                    <ol className="relative ml-2 space-y-1.5 border-l border-border pl-4 pb-4">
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
                                            'absolute top-2.5 -left-[21px] size-2.5 rounded-full border',
                                            isCurrent
                                                ? 'border-primary bg-primary'
                                                : isPassed
                                                  ? 'border-muted-foreground bg-muted-foreground'
                                                  : stop.pass
                                                    ? 'border-border bg-background'
                                                    : 'border-foreground bg-card',
                                        )}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => onSelectStation(stop.code)}
                                        className={cn(
                                            'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/60',
                                            isCurrent && 'bg-muted font-medium',
                                            isPassed && !isCurrent && 'opacity-65',
                                        )}
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-mono text-xs font-semibold text-foreground">
                                                    {formatShortStationCode(stop.code)}
                                                </span>
                                                <span className="truncate text-xs text-foreground">
                                                    {st?.name ?? stop.code}
                                                </span>
                                                {stop.pass ? (
                                                    <Badge variant="outline">Ls</Badge>
                                                ) : dwell > 0 ? (
                                                    <Badge variant="secondary">+{dwell}m</Badge>
                                                ) : null}
                                            </div>
                                            {st?.daop && <p className="text-[11px] text-muted-foreground">{st.daop}</p>}
                                        </div>

                                        <div className="shrink-0 text-right font-mono text-xs tabular-nums">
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
                                                        <span className="font-medium text-foreground">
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
            </SheetContent>
        </Sheet>
    );
}
