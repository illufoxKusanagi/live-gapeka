import { Pause, Play } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { formatMinutesHHMMSS, formatWibDateLabel } from '@/lib/gapeka-utils';
import { cn } from '@/lib/utils';

export type SimulationSpeed = 1 | 5 | 15 | 60;

interface TimeControllerProps {
    simMinutes: number;
    isLiveMode: boolean;
    isPlaying: boolean;
    speed: SimulationSpeed;
    className?: string;
    onTogglePlay: () => void;
    onSpeedChange: (speed: SimulationSpeed) => void;
    onScrubMinutes: (minutes: number) => void;
    onResetLive: () => void;
}

export function TimeController({
    simMinutes,
    isLiveMode,
    isPlaying,
    speed,
    className,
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
            aria-label="Pengontrol waktu simulasi WIB"
            className={cn(
                'pointer-events-auto flex items-center gap-2 rounded-lg border bg-background/95 px-2 py-1.5 shadow-sm backdrop-blur-sm',
                className,
            )}
        >
            <Button
                variant="ghost"
                size="icon-sm"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Jeda simulasi' : 'Putar simulasi'}
            >
                {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            </Button>

            <span className="font-mono text-sm font-medium tabular-nums text-foreground">{timeStr} WIB</span>

            <Badge variant={isLiveMode ? 'secondary' : 'outline'} className="font-mono tabular-nums">
                {isLiveMode ? 'Live' : `${speed}×`}
            </Badge>

            <Popover>
                <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" aria-label="Kontrol waktu simulasi">
                        Simulasi
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    align="start"
                    side="top"
                    collisionPadding={12}
                    className="w-72 max-w-[calc(100vw-1.5rem)] space-y-4 p-4"
                >
                    <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-muted-foreground">{dateLabel}</span>
                        <span className="font-mono font-medium tabular-nums text-foreground">{timeStr} WIB</span>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="sim-time-slider" className="text-xs text-muted-foreground">
                            Waktu Simulasi (WIB)
                        </Label>
                        <Slider
                            id="sim-time-slider"
                            min={0}
                            max={1439}
                            step={1}
                            value={[sliderVal]}
                            onValueChange={(vals) => {
                                const val = vals[0];
                                if (typeof val === 'number') {
                                    onScrubMinutes(val);
                                }
                            }}
                            aria-label="Geser waktu simulasi"
                        />
                        <div className="flex justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
                            <span>00:00</span>
                            <span>12:00</span>
                            <span>23:59</span>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="sim-speed-select" className="text-xs text-muted-foreground">
                            Kecepatan Simulasi
                        </Label>
                        <Select
                            value={String(speed)}
                            onValueChange={(v) => onSpeedChange(Number(v) as SimulationSpeed)}
                        >
                            <SelectTrigger id="sim-speed-select" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="1">1× Real-time</SelectItem>
                                <SelectItem value="5">5× Cepat</SelectItem>
                                <SelectItem value="15">15× Sangat Cepat</SelectItem>
                                <SelectItem value="60">60× 1 jam/mnt</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {(!isLiveMode || !isPlaying) && (
                        <Button variant="secondary" size="sm" className="w-full" onClick={onResetLive}>
                            Kembali ke Live WIB
                        </Button>
                    )}
                </PopoverContent>
            </Popover>
        </aside>
    );
}
