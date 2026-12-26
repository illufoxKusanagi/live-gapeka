import { useEffect, useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
    Command,
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import { CATEGORY_META, formatShortStationCode, formatTrainRelation } from '@/lib/gapeka-utils';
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

    useEffect(() => {
        if (!open) {
            setQuery('');
        }
    }, [open]);

    const { matchedStations, matchedTrains } = useMemo(() => {
        const q = query.trim().toLowerCase();

        if (!q) {
            const majorStations = stations.filter((s) => s.isMajor).slice(0, 12);
            const activeSlice = Array.from(activeTrainsById.values())
                .slice(0, 18)
                .map((act) => ({ train: act.train, isActive: true }));
            const fallbackTrains =
                activeSlice.length > 0 ? activeSlice : trains.slice(0, 18).map((train) => ({ train, isActive: false }));

            return {
                matchedStations: majorStations,
                matchedTrains: fallbackTrains,
            };
        }

        const stResults: Station[] = [];
        for (const st of stations) {
            if (
                st.code.toLowerCase().includes(q) ||
                st.name.toLowerCase().includes(q) ||
                st.daop.toLowerCase().includes(q)
            ) {
                stResults.push(st);
                if (stResults.length >= 12) break;
            }
        }

        const trResults: { train: TrainSchedule; isActive: boolean }[] = [];
        for (const t of trains) {
            if (
                t.kaNumber.toLowerCase().includes(q) ||
                t.name.toLowerCase().includes(q) ||
                t.relation.toLowerCase().includes(q) ||
                t.origin.toLowerCase() === q ||
                t.destination.toLowerCase() === q
            ) {
                trResults.push({
                    train: t,
                    isActive: activeTrainsById.has(t.id),
                });
                if (trResults.length >= 36) break;
            }
        }

        trResults.sort((a, b) => Number(b.isActive) - Number(a.isActive));

        return {
            matchedStations: stResults,
            matchedTrains: trResults.slice(0, 18),
        };
    }, [query, stations, trains, activeTrainsById]);

    return (
        <CommandDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Cari Kereta Api & Stasiun"
            description="Cari nomor KA, nama kereta, atau stasiun di jaringan GAPEKA 2026."
        >
            <Command shouldFilter={false}>
                <CommandInput
                    value={query}
                    onValueChange={setQuery}
                    placeholder="Cari nomor KA, nama kereta, atau stasiun..."
                />
                <CommandList className="max-h-80">
                    <CommandEmpty>Tidak ada hasil ditemukan.</CommandEmpty>

                    {matchedStations.length > 0 && (
                        <CommandGroup heading="Stasiun">
                            {matchedStations.map((st) => (
                                <CommandItem
                                    key={`st-${st.code}`}
                                    value={`st-${st.code}`}
                                    onSelect={() => {
                                        onSelectStation(st);
                                        onOpenChange(false);
                                    }}
                                >
                                    <MapPin className="text-muted-foreground" aria-hidden="true" />
                                    <span className="font-mono text-xs font-semibold">
                                        {formatShortStationCode(st.code)}
                                    </span>
                                    <span className="truncate">{st.name}</span>
                                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                                        {st.daop || st.network}
                                    </span>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    )}

                    {matchedTrains.length > 0 && (
                        <CommandGroup heading="Kereta Api">
                            {matchedTrains.map(({ train: tr, isActive }) => {
                                const catMeta = CATEGORY_META[tr.category] ?? CATEGORY_META.intercity;
                                return (
                                    <CommandItem
                                        key={`tr-${tr.id}`}
                                        value={`tr-${tr.id}`}
                                        onSelect={() => {
                                            onSelectTrain(tr);
                                            onOpenChange(false);
                                        }}
                                    >
                                        <span
                                            className="size-2 shrink-0 rounded-full"
                                            style={{ backgroundColor: tr.lineColor || catMeta.color }}
                                            aria-hidden="true"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-mono text-xs font-semibold">
                                                    KA {tr.kaNumber}
                                                </span>
                                                <span className="truncate font-medium">{tr.name}</span>
                                            </div>
                                            <div className="truncate text-xs text-muted-foreground">
                                                {formatTrainRelation(tr.relation, tr.originName, tr.destinationName)} •{' '}
                                                {tr.depTime}–{tr.arrTime}
                                            </div>
                                        </div>
                                        {isActive ? (
                                            <Badge variant="secondary" className="ml-auto shrink-0">
                                                Aktif
                                            </Badge>
                                        ) : (
                                            <Badge variant="outline" className="ml-auto shrink-0">
                                                {catMeta.shortLabel}
                                            </Badge>
                                        )}
                                    </CommandItem>
                                );
                            })}
                        </CommandGroup>
                    )}
                </CommandList>
            </Command>
        </CommandDialog>
    );
}
