import { useCallback, useEffect, useId, useMemo, useRef } from 'react';
import type { TrainConsistSpec } from '@/lib/trainsets/catalog';
import { buildInspectorConsistSvg } from '@/lib/trainsets/svg-sprites';

interface ConsistDiagramProps {
    consist: TrainConsistSpec;
    trainName: string;
}

export function ConsistDiagram({ consist, trainName }: ConsistDiagramProps) {
    const rawId = useId();
    const idPrefix = useMemo(() => `consist${rawId.replace(/[^a-zA-Z0-9]/g, '')}`, [rawId]);
    const scrollRef = useRef<HTMLDivElement | null>(null);

    const { dataUri, width, height } = useMemo(() => buildInspectorConsistSvg(consist, idPrefix), [consist, idPrefix]);

    const snapToLeadingEnd = useCallback(() => {
        const el = scrollRef.current;
        if (el) {
            el.scrollLeft = el.scrollWidth;
        }
    }, []);

    useEffect(() => {
        void consist.spriteId;
        void consist.totalUnits;
        void trainName;
        snapToLeadingEnd();
    }, [consist.spriteId, consist.totalUnits, trainName, snapToLeadingEnd]);

    const ariaLabel = `Diagram rangkaian tampak atas ${trainName}: ${consist.rollingStock} (${consist.formationDetail})`;

    return (
        <div className="rounded-lg border bg-muted/40">
            <div className="flex items-center justify-between border-b border-border/60 px-2.5 py-1 text-[10px] font-medium text-muted-foreground">
                <span>Ekor</span>
                <span className="font-mono tabular-nums">{consist.totalUnits} unit</span>
                <span>Depan →</span>
            </div>
            <div ref={scrollRef} className="overflow-x-auto px-2 py-1.5">
                <img
                    src={dataUri}
                    alt={ariaLabel}
                    width={width}
                    height={height}
                    onLoad={snapToLeadingEnd}
                    className="block max-w-none shrink-0 select-none"
                    draggable={false}
                />
            </div>
        </div>
    );
}
