import { useEffect, useMemo, useState } from 'react';
import { Binoculars, CheckCircle2, ExternalLink, LogIn } from 'lucide-react';
import { useFirebaseAuth } from '@/components/radar/FirebaseAuthContext';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { auth } from '@/lib/firebase';
import { createSpottingReport, getDefaultNicknameFromUser } from '@/lib/firestore-radar';
import { formatTrainRelation } from '@/lib/utils';
import type { SpottingReport, SpottingStatus, Station, TrainSchedule } from '@/types/gapeka';

interface SpottingReportDialogProps {
    open: boolean;
    initialTrain: TrainSchedule | null;
    initialStation: Station | null;
    trains: TrainSchedule[];
    stations: Station[];
    onOpenChange: (open: boolean) => void;
    onReported: (report: SpottingReport) => void;
}

const LOCOMOTIVE_PRESETS = ['CC 206', 'CC 203', 'CC 201', 'CC 204', 'CC 205', 'JR 205', 'CLI-125', 'KCIC400AF'];

export function SpottingReportDialog({
    open,
    initialTrain,
    initialStation,
    trains,
    stations,
    onOpenChange,
    onReported,
}: SpottingReportDialogProps) {
    const { user, signingIn, authError, needsExternalBrowser, standaloneSignInUrl, signIn, clearAuthError } =
        useFirebaseAuth();

    const [trainQuery, setTrainQuery] = useState('');
    const [stationQuery, setStationQuery] = useState('');
    const [selectedTrainId, setSelectedTrainId] = useState(initialTrain?.id ?? '');
    const [selectedStationCode, setSelectedStationCode] = useState(initialStation?.code ?? '');
    const [locomotive, setLocomotive] = useState('CC 206');
    const [consistNotes, setConsistNotes] = useState('');
    const [status, setStatus] = useState<SpottingStatus>('on_time');
    const [delayMinutes, setDelayMinutes] = useState('0');
    const [notes, setNotes] = useState('');
    const [reporterName, setReporterName] = useState('Railfan Nusantara');
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);

    useEffect(() => {
        if (open) {
            setSelectedTrainId(initialTrain?.id ?? '');
            setSelectedStationCode(initialStation?.code ?? initialTrain?.origin ?? '');
            setErrorMsg(null);
            setSuccessMsg(null);
            clearAuthError();
        }
    }, [open, initialTrain, initialStation, clearAuthError]);

    useEffect(() => {
        if (user) {
            setReporterName((prev) =>
                prev === 'Railfan Nusantara' || !prev.trim()
                    ? getDefaultNicknameFromUser(user, 'Railfan Nusantara')
                    : prev,
            );
        }
    }, [user]);

    const selectedTrain = useMemo(
        () => trains.find((t) => t.id === selectedTrainId) ?? initialTrain ?? null,
        [trains, selectedTrainId, initialTrain],
    );

    const selectedStation = useMemo(
        () => stations.find((s) => s.code === selectedStationCode) ?? initialStation ?? null,
        [stations, selectedStationCode, initialStation],
    );

    const filteredTrains = useMemo(() => {
        const q = trainQuery.trim().toLowerCase();
        if (!q) return trains.slice(0, 8);
        return trains
            .filter(
                (t) =>
                    t.kaNumber.toLowerCase().includes(q) ||
                    t.name.toLowerCase().includes(q) ||
                    t.relation.toLowerCase().includes(q),
            )
            .slice(0, 10);
    }, [trainQuery, trains]);

    const filteredStations = useMemo(() => {
        const q = stationQuery.trim().toLowerCase();
        if (!q) return stations.filter((s) => s.isMajor).slice(0, 8);
        return stations
            .filter((s) => s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
            .slice(0, 10);
    }, [stationQuery, stations]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTrain || !selectedStation) {
            setErrorMsg('Pilih kereta api dan stasiun lokasi pengamatan terlebih dahulu.');
            return;
        }

        setSubmitting(true);
        setErrorMsg(null);
        try {
            let activeUser = user ?? auth.currentUser;
            if (!activeUser) {
                activeUser = await signIn();
                if (!activeUser) {
                    return;
                }
            }

            const report = await createSpottingReport(activeUser, {
                train_id: selectedTrain.id,
                ka_number: selectedTrain.kaNumber,
                train_name: selectedTrain.name,
                station_code: selectedStation.code,
                station_name: selectedStation.name,
                locomotive: locomotive.trim(),
                consist_notes: consistNotes.trim(),
                delay_minutes: Number.parseInt(delayMinutes, 10) || 0,
                status,
                notes: notes.trim(),
                reporter_name: reporterName.trim() || getDefaultNicknameFromUser(activeUser, 'Railfan Nusantara'),
            });

            onReported(report);
            setSuccessMsg('Laporan spotting berhasil dikirim!');
            setNotes('');
            setConsistNotes('');
            window.setTimeout(() => {
                onOpenChange(false);
            }, 650);
        } catch (err) {
            const raw = err instanceof Error ? err.message : String(err);
            setErrorMsg(
                raw.startsWith('{')
                    ? 'Gagal menyimpan laporan spotting. Periksa izin akun atau koneksi internet Anda.'
                    : raw,
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[85vh] max-w-lg flex-col gap-0 overflow-hidden p-0">
                <DialogHeader className="shrink-0 border-b border-border px-5 pt-5 pr-10 pb-3">
                    <div className="flex items-center gap-2">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                            <Binoculars className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                            <DialogTitle className="text-base">Catat Laporan Railfan Spotting</DialogTitle>
                            <DialogDescription className="text-xs">
                                Bagikan info lokomotif dinas, rangkaian, dan ketepatan waktu di lapangan.
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
                    <div className="flex-1 space-y-3 overflow-y-auto px-5 py-3">
                        {!user && (
                            <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-muted-foreground">
                                        Masuk dengan Google diperlukan saat mengirim laporan spotting.
                                    </span>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        disabled={signingIn}
                                        onClick={() => void signIn()}
                                        className="shrink-0 gap-1 border-primary/40 text-primary hover:bg-primary/15"
                                    >
                                        <LogIn className="size-3" aria-hidden="true" />
                                        <span>{signingIn ? 'Masuk...' : 'Masuk Google'}</span>
                                    </Button>
                                </div>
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

                        {/* Train Picker */}
                        <div className="space-y-1.5">
                            <Label htmlFor="spotting-train-search">Kereta Api</Label>
                            {selectedTrain ? (
                                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs">
                                    <span className="min-w-0 truncate">
                                        <strong className="font-mono text-primary">KA {selectedTrain.kaNumber}</strong>{' '}
                                        {selectedTrain.name} (
                                        {formatTrainRelation(
                                            selectedTrain.relation,
                                            selectedTrain.originName,
                                            selectedTrain.destinationName,
                                        )}
                                        )
                                    </span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        className="shrink-0"
                                        onClick={() => setSelectedTrainId('')}
                                    >
                                        Ubah
                                    </Button>
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    <Input
                                        id="spotting-train-search"
                                        value={trainQuery}
                                        onChange={(e) => setTrainQuery(e.target.value)}
                                        placeholder="Cari nomor / nama KA..."
                                    />
                                    <div className="max-h-24 space-y-0.5 overflow-y-auto rounded-md border border-border p-1">
                                        {filteredTrains.map((t) => (
                                            <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => setSelectedTrainId(t.id)}
                                                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs hover:bg-accent"
                                            >
                                                <span className="truncate">
                                                    <strong className="font-mono text-primary">KA {t.kaNumber}</strong>{' '}
                                                    {t.name}
                                                </span>
                                                <span className="shrink-0 text-[10px] text-muted-foreground">
                                                    {formatTrainRelation(t.relation, t.originName, t.destinationName)}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Station Picker */}
                        <div className="space-y-1.5">
                            <Label htmlFor="spotting-station-search">Stasiun Pengamatan</Label>
                            {selectedStation ? (
                                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs">
                                    <span className="min-w-0 truncate">
                                        <strong className="font-mono text-primary">{selectedStation.code}</strong> —{' '}
                                        {selectedStation.name}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        className="shrink-0"
                                        onClick={() => setSelectedStationCode('')}
                                    >
                                        Ubah
                                    </Button>
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    <Input
                                        id="spotting-station-search"
                                        value={stationQuery}
                                        onChange={(e) => setStationQuery(e.target.value)}
                                        placeholder="Cari kode atau nama stasiun..."
                                    />
                                    <div className="max-h-24 space-y-0.5 overflow-y-auto rounded-md border border-border p-1">
                                        {filteredStations.map((s) => (
                                            <button
                                                key={s.code}
                                                type="button"
                                                onClick={() => setSelectedStationCode(s.code)}
                                                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs hover:bg-accent"
                                            >
                                                <span className="truncate">
                                                    <strong className="font-mono">{s.code}</strong> — {s.name}
                                                </span>
                                                <span className="shrink-0 text-[10px] text-muted-foreground">
                                                    {s.daop}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Locomotive & Presets */}
                        <div className="space-y-1.5">
                            <Label htmlFor="spotting-loco">Lokomotif / KRL / Trainset</Label>
                            <Input
                                id="spotting-loco"
                                value={locomotive}
                                onChange={(e) => setLocomotive(e.target.value)}
                                maxLength={64}
                                placeholder="Mis. CC 206 13 55 YK"
                            />
                            <div className="flex flex-wrap gap-1 pt-0.5">
                                {LOCOMOTIVE_PRESETS.map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setLocomotive(preset)}
                                        className="cursor-pointer rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:bg-accent hover:text-foreground"
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="spotting-status">Status Operasi</Label>
                                <Select value={status} onValueChange={(v) => setStatus(v as SpottingStatus)}>
                                    <SelectTrigger id="spotting-status">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="on_time">Tepat Waktu</SelectItem>
                                        <SelectItem value="passing">Melintas Langsung (Ls)</SelectItem>
                                        <SelectItem value="dwelling">Berhenti di Stasiun</SelectItem>
                                        <SelectItem value="delayed">Terlambat</SelectItem>
                                        <SelectItem value="early">Lebih Awal</SelectItem>
                                        <SelectItem value="cancelled">Dibatalkan</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="spotting-delay">Andil / Telat (menit)</Label>
                                <Input
                                    id="spotting-delay"
                                    type="number"
                                    min={-60}
                                    max={720}
                                    value={delayMinutes}
                                    onChange={(e) => setDelayMinutes(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="spotting-consist">Catatan Rangkaian (Stamformasi)</Label>
                                <Input
                                    id="spotting-consist"
                                    value={consistNotes}
                                    onChange={(e) => setConsistNotes(e.target.value)}
                                    maxLength={200}
                                    placeholder="Mis. 9 K1 SS New Gen + M1 + P"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="spotting-reporter">Nama Pelapor</Label>
                                <Input
                                    id="spotting-reporter"
                                    value={reporterName}
                                    onChange={(e) => setReporterName(e.target.value)}
                                    maxLength={60}
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="spotting-notes">Catatan Tambahan</Label>
                            <Input
                                id="spotting-notes"
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                maxLength={500}
                                placeholder="Mis. S35 nyaring di JPL 14, bersilang KA 80"
                            />
                        </div>

                        {(errorMsg || authError) && (
                            <div
                                role="alert"
                                className="space-y-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                            >
                                <p>{errorMsg || authError}</p>
                                {!user && needsExternalBrowser && (
                                    <a
                                        href={standaloneSignInUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-semibold text-amber-200 underline hover:text-amber-100"
                                    >
                                        <span>Open in Browser to Sign In</span>
                                        <ExternalLink className="size-3" aria-hidden="true" />
                                    </a>
                                )}
                            </div>
                        )}

                        {successMsg && (
                            <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                                <CheckCircle2 className="size-4" aria-hidden="true" />
                                <span>{successMsg}</span>
                            </div>
                        )}
                    </div>

                    <DialogFooter className="shrink-0 border-t border-border bg-card px-5 py-3">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Batal
                        </Button>
                        <Button type="submit" disabled={submitting || signingIn || !selectedTrain || !selectedStation}>
                            {submitting || signingIn ? 'Mengirim...' : 'Kirim Laporan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
