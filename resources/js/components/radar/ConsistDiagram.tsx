import { useCallback, useEffect, useRef } from 'react';
import { getUnitAssetId, type TrainConsistSpec, UNIT_ASSET_SPECS } from '@/lib/trainsets/catalog';

interface ConsistDiagramProps {
    consist: TrainConsistSpec;
    trainName: string;
}

const DIAGRAM_SCALE = 0.72;

export function ConsistDiagram({ consist, trainName }: ConsistDiagramProps) {
    const scrollRef = useRef<HTMLDivElement | null>(null);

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

    // Order left-to-right so index 0 (leading locomotive/nose) sits on the RIGHT facing RIGHT (→)
    const orderedUnits = [...consist.fullUnits].reverse();
    const ariaLabel = `Diagram rangkaian tampak atas ${trainName}: ${consist.rollingStock} (${consist.formationDetail})`;

    return (
        <div className="rounded-lg border bg-muted/40">
            <div className="flex items-center justify-between border-b border-border/60 px-2.5 py-1 text-[10px] font-medium text-muted-foreground">
                <span>Ekor</span>
                <span className="font-mono tabular-nums">{consist.totalUnits} unit</span>
                <span>Depan →</span>
            </div>
            <div ref={scrollRef} className="overflow-x-auto px-3 py-2.5" role="region" aria-label={ariaLabel}>
                <div className="relative inline-flex min-w-full items-start">
                    {/* Subtle rail track + sleepers behind the car bodies */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-[29px]"
                        style={{
                            backgroundImage:
                                'repeating-linear-gradient(90deg, rgba(100,116,139,0.24) 0 2px, transparent 2px 11px)',
                        }}
                    >
                        <div className="absolute inset-x-0 top-[6px] h-[1.2px] bg-slate-500/35" />
                        <div className="absolute inset-x-0 bottom-[6px] h-[1.2px] bg-slate-500/35" />
                    </div>

                    {orderedUnits.map((unit, index) => {
                        const assetId = getUnitAssetId(unit);
                        const spec = UNIT_ASSET_SPECS[assetId];
                        const imgWidth = Math.round(spec.width * DIAGRAM_SCALE);
                        const imgHeight = Math.round(spec.length * DIAGRAM_SCALE);
                        const boxWidth = imgHeight;
                        const boxHeight = imgWidth;

                        return (
                            <div key={`${unit.code}-${index}`} className="relative z-10 flex shrink-0 items-start">
                                {index > 0 && (
                                    <div
                                        aria-hidden="true"
                                        className="my-[7px] h-3.5 w-[3px] shrink-0 bg-slate-700/80"
                                    />
                                )}
                                <div className="flex shrink-0 flex-col items-center">
                                    <div
                                        className="relative flex items-center justify-center overflow-visible"
                                        style={{ width: boxWidth, height: boxHeight }}
                                    >
                                        <img
                                            src={`/images/train-units/${assetId}.svg`}
                                            alt={`${unit.code} — ${unit.label}`}
                                            width={imgWidth}
                                            height={imgHeight}
                                            style={{ width: imgWidth, height: imgHeight }}
                                            loading="eager"
                                            draggable={false}
                                            onLoad={index === orderedUnits.length - 1 ? snapToLeadingEnd : undefined}
                                            className="pointer-events-none absolute max-w-none rotate-90 select-none"
                                        />
                                    </div>
                                    <span className="mt-1.5 font-mono text-[9px] leading-none font-semibold text-muted-foreground select-none">
                                        {unit.code}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
