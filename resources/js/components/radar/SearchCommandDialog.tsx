import { useEffect, useMemo, useState } from 'react';
import { MapPin, Search, TrainFront } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CATEGORY_META, cn, formatShortStationCode, formatTrainRelation } from '@/lib/utils';
import type { ActiveTrainState, Station, TrainSchedule } from '@/types/gapeka';

interface SearchCommandDialogProps {
    open: boolean;
    stations: Station[];
    trains: TrainSchedule[];
    activeTrainsById: Map<string, ActiveTrainState>;
    onOpenChange: (open: boolean) => void;
    onSelectStation: (station: Station) => void;
    onSelectTrain: (train: TrainSchedule) => void;
}

type SearchResultItem =
    | { kind: 'station'; station: Station }
    | { kind: 'train'; train: TrainSchedule; isActive: boolean };

export function SearchCommandDialog({
    open,
    stations,
    trains,
    activeTrainsById,
    onOpenChange,
    onSelectStation,
    onSelectTrain,
}: SearchCommandDialogProps) {
    const [query, setQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    useEffect(() => {
        if (!open) {
            setQuery('');
            setHighlightedIndex(0);
        }
    }, [open]);

    const items = useMemo<SearchResultItem[]>(() => {
        const q = query.trim().toLowerCase();
        const result: SearchResultItem[] = [];

        if (!q) {
            const majorStations = stations.filter((s) => s.isMajor).slice(0, 6);
            for (const st of majorStations) {
                result.push({ kind: 'station', station: st });
            }
            const activeSlice = Array.from(activeTrainsById.values()).slice(0, 10);
            for (const act of activeSlice) {
                result.push({ kind: 'train', train: act.train, isActive: true });
            }
            if (activeSlice.length === 0) {
                for (const t of trains.slice(0, 10)) {
                    result.push({ kind: 'train', train: t, isActive: false });
                }
            }
            return result;
        }

        let stCount = 0;
        for (const st of stations) {
            if (
                st.code.toLowerCase().includes(q) ||
                st.name.toLowerCase().includes(q) ||
                st.daop.toLowerCase().includes(q)
            ) {
                result.push({ kind: 'station', station: st });
                stCount++;
                if (stCount >= 10) break;
            }
        }

        const matchedTrains: SearchResultItem[] = [];
        for (const t of trains) {
            if (
                t.kaNumber.toLowerCase().includes(q) ||
                t.name.toLowerCase().includes(q) ||
                t.relation.toLowerCase().includes(q) ||
                t.origin.toLowerCase() === q ||
                t.destination.toLowerCase() === q
            ) {
                matchedTrains.push({
                    kind: 'train',
                    train: t,
                    isActive: activeTrainsById.has(t.id),
                });
                if (matchedTrains.length >= 24) break;
            }
        }

        // Prioritize currently active trains first
        matchedTrains.sort((a, b) => {
            const aAct = a.kind === 'train' && a.isActive ? 1 : 0;
            const bAct = b.kind === 'train' && b.isActive ? 1 : 0;
            return bAct - aAct;
        });

        return [...result, ...matchedTrains];
    }, [query, stations, trains, activeTrainsById]);

    useEffect(() => {
        setHighlightedIndex(0);
    }, [items.length]);

    const handleSelect = (item: SearchResultItem) => {
        if (item.kind === 'station') {
            onSelectStation(item.station);
        } else {
            onSelectTrain(item.train);
        }
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-xl p-0 overflow-hidden gap-0">
                <DialogHeader className="border-b border-border px-4 py-3">
                    <DialogTitle className="text-sm font-semibold">Cari Kereta Api &amp; Stasiun</DialogTitle>
                    <DialogDescription className="text-xs">
                        Telusuri {stations.length.toLocaleString('id-ID')} stasiun dan{' '}
                        {trains.length.toLocaleString('id-ID')} jadwal KA GAPEKA 2026.
                    </DialogDescription>
                    <div className="relative mt-2">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <label htmlFor="radar-command-search" className="visually-hidden">
                            Kata kunci nomor KA, nama kereta, atau kode stasiun
                        </label>
                        <Input
                            id="radar-command-search"
                            autoFocus
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'ArrowDown') {
                                    e.preventDefault();
                                    setHighlightedIndex((i) => Math.min(items.length - 1, i + 1));
                                } else if (e.key === 'ArrowUp') {
                                    e.preventDefault();
                                    setHighlightedIndex((i) => Math.max(0, i - 1));
                                } else if (e.key === 'Enter' && items[highlightedIndex]) {
                                    e.preventDefault();
                                    handleSelect(items[highlightedIndex]);
                                }
                            }}
                            placeholder="Ketik nomor KA (mis. 6 Argo Bromo), nama kereta, atau kode stasiun (GMR, YK, SGU)..."
                            className="pl-9"
                        />
                    </div>
                </DialogHeader>

                <ScrollArea className="max-h-[380px] p-2">
                    {items.length === 0 ? (
                        <div className="py-10 text-center text-xs text-muted-foreground">
                            Tidak ada hasil untuk &ldquo;{query}&rdquo;.
                        </div>
                    ) : (
                        <ul role="listbox" aria-label="Hasil pencarian" className="space-y-1">
                            {items.map((item, idx) => {
                                const isHighlighted = idx === highlightedIndex;
                                if (item.kind === 'station') {
                                    const st = item.station;
                                    return (
                                        <li key={`st-${st.code}`}>
                                            <button
                                                type="button"
                                                role="option"
                                                aria-selected={isHighlighted}
                                                onClick={() => handleSelect(item)}
                                                onMouseEnter={() => setHighlightedIndex(idx)}
                                                className={cn(
                                                    'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer',
                                                    isHighlighted
                                                        ? 'bg-accent text-accent-foreground'
                                                        : 'hover:bg-accent/60',
                                                )}
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md bg-primary/15 px-1.5 font-mono text-xs font-bold text-primary">
                                                        {formatShortStationCode(st.code)}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <div className="truncate text-xs font-semibold">
                                                            Stasiun {st.name}
                                                        </div>
                                                        <div className="text-[11px] text-muted-foreground">
                                                            {st.daop || st.network} • {st.island}
                                                        </div>
                                                    </div>
                                                </div>
                                                <MapPin
                                                    className="size-3.5 shrink-0 text-muted-foreground"
                                                    aria-hidden="true"
                                                />
                                            </button>
                                        </li>
                                    );
                                }

                                const tr = item.train;
                                const catMeta = CATEGORY_META[tr.category] ?? CATEGORY_META.intercity;
                                return (
                                    <li key={`tr-${tr.id}`}>
                                        <button
                                            type="button"
                                            role="option"
                                            aria-selected={isHighlighted}
                                            onClick={() => handleSelect(item)}
                                            onMouseEnter={() => setHighlightedIndex(idx)}
                                            className={cn(
                                                'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer',
                                                isHighlighted
                                                    ? 'bg-accent text-accent-foreground'
                                                    : 'hover:bg-accent/60',
                                            )}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <span
                                                    className="flex h-7 min-w-[54px] shrink-0 items-center justify-center gap-1 rounded-md px-1.5 font-mono text-[11px] font-bold text-white"
                                                    style={{ backgroundColor: tr.lineColor || catMeta.color }}
                                                >
                                                    <TrainFront className="size-3" aria-hidden="true" />
                                                    {tr.kaNumber}
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="truncate text-xs font-semibold">{tr.name}</div>
                                                    <div className="truncate text-[11px] text-muted-foreground">
                                                        {formatTrainRelation(
                                                            tr.relation,
                                                            tr.originName,
                                                            tr.destinationName,
                                                        )}{' '}
                                                        • {tr.depTime}–{tr.arrTime}
                                                    </div>
                                                </div>
                                            </div>
                                            {item.isActive ? (
                                                <Badge variant="emerald" className="shrink-0 text-[10px]">
                                                    Aktif
                                                </Badge>
                                            ) : (
                                                <Badge variant="outline" className="shrink-0 text-[10px]">
                                                    {catMeta.shortLabel}
                                                </Badge>
                                            )}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </ScrollArea>
            </DialogContent>
        </Dialog>
    );
}
