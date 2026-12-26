import { Pause, Play, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, formatMinutesHHMMSS, formatWibDateLabel } from '@/lib/utils';

export type SimulationSpeed = 1 | 5 | 15 | 60;

interface TimeControllerProps {
    simMinutes: number;
    isLiveMode: boolean;
    isPlaying: boolean;
    speed: SimulationSpeed;
    onTogglePlay: () => void;
    onSpeedChange: (speed: SimulationSpeed) => void;
    onScrubMinutes: (minutes: number) => void;
    onResetLive: () => void;
}

const SPEED_OPTIONS: SimulationSpeed[] = [1, 5, 15, 60];

export function TimeController({
    simMinutes,
    isLiveMode,
    isPlaying,
    speed,
    onTogglePlay,
    onSpeedChange,
    onScrubMinutes,
    onResetLive,
}: TimeControllerProps) {
    const timeStr = formatMinutesHHMMSS(simMinutes);
    const dateLabel = formatWibDateLabel();
    const sliderVal = Math.min(1439, Math.max(0, Math.floor(simMinutes) % 1440));

    return (
        <aside
            aria-label="Pengontrol Waktu Simulasi WIB"
            className="pointer-events-auto fixed bottom-3 left-3 z-20 w-[calc(100%-1.5rem)] max-w-[350px] rounded-xl border border-border bg-card/90 p-3 shadow-2xl backdrop-blur-xl"
        >
            <div className="flex items-start justify-between gap-2">
                <div>
                    <div className="flex items-center gap-2">
                        <span className="font-mono text-xl font-bold tracking-tight tabular-nums text-foreground">
                            {timeStr}
                        </span>
                        <span className="text-xs font-semibold text-primary">WIB</span>
                        {isLiveMode ? (
                            <Badge variant="emerald" className="text-[10px]">
                                <span className="size-1.5 rounded-full bg-emerald-400 animate-radar-pulse" />
                                LIVE
                            </Badge>
                        ) : (
                            <Badge variant="amber" className="text-[10px]">
                                SIMULASI
                            </Badge>
                        )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{dateLabel}</p>
                </div>

                {!isLiveMode && (
                    <Button
                        variant="outline"
                        size="xs"
                        onClick={onResetLive}
                        className="gap-1 border-emerald-500/35 text-emerald-400 hover:bg-emerald-500/15"
                    >
                        <RotateCcw className="size-3" aria-hidden="true" />
                        <span>Live WIB</span>
                    </Button>
                )}
            </div>

            <div className="mt-2.5 flex items-center gap-2">
                <label htmlFor="sim-time-scrubber" className="visually-hidden">
                    Geser waktu simulasi (menit WIB)
                </label>
                <input
                    id="sim-time-scrubber"
                    type="range"
                    min={0}
                    max={1439}
                    step={1}
                    value={sliderVal}
                    onChange={(e) => onScrubMinutes(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-primary"
                />
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2">
                <Button
                    variant="secondary"
                    size="xs"
                    onClick={onTogglePlay}
                    className="gap-1.5"
                    aria-label={isPlaying ? 'Jeda simulasi' : 'Putar simulasi'}
                >
                    {isPlaying ? (
                        <>
                            <Pause className="size-3.5" aria-hidden="true" />
                            <span>Jeda</span>
                        </>
                    ) : (
                        <>
                            <Play className="size-3.5" aria-hidden="true" />
                            <span>Putar</span>
                        </>
                    )}
                </Button>

                <div className="flex items-center gap-1" role="group" aria-label="Kecepatan simulasi">
                    {SPEED_OPTIONS.map((opt) => (
                        <button
                            key={opt}
                            type="button"
                            onClick={() => onSpeedChange(opt)}
                            aria-pressed={speed === opt && !isLiveMode}
                            className={cn(
                                'rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer',
                                speed === opt && !isLiveMode
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted/80 text-muted-foreground hover:bg-accent hover:text-foreground',
                            )}
                        >
                            {opt}×
                        </button>
                    ))}
                </div>
            </div>
        </aside>
    );
}
