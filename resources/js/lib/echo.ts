import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import type { LiveGPSSession, ReverbConfig, SpottingReport } from '@/types/gapeka';

export type RealtimeStatus = 'connected' | 'connecting' | 'offline';

export interface RadarRealtimeHandlers {
    onGpsUpdated?: (session: LiveGPSSession) => void;
    onGpsStopped?: (payload: { session_token: string; train_id: string }) => void;
    onSpottingReported?: (report: SpottingReport) => void;
    onStatusChange?: (status: RealtimeStatus) => void;
}

interface PusherLikeConnector {
    pusher?: {
        connection?: {
            state?: string;
            bind?: (event: string, cb: (states: { current: string }) => void) => void;
        };
    };
}

declare global {
    interface Window {
        Pusher?: typeof Pusher;
    }
}

export function subscribeRadarRealtime(
    reverbConfig: ReverbConfig | undefined,
    handlers: RadarRealtimeHandlers,
): () => void {
    if (typeof window === 'undefined') {
        handlers.onStatusChange?.('offline');
        return () => {};
    }

    const envKey = import.meta.env.VITE_REVERB_APP_KEY as string | undefined;
    const key = reverbConfig?.key || envKey || '';
    const enabled = reverbConfig ? reverbConfig.enabled : Boolean(envKey);

    if (!enabled || !key) {
        handlers.onStatusChange?.('offline');
        return () => {};
    }

    const host =
        reverbConfig?.host ||
        (import.meta.env.VITE_REVERB_HOST as string | undefined) ||
        window.location.hostname ||
        'localhost';
    const port = Number(reverbConfig?.port || import.meta.env.VITE_REVERB_PORT || 8080);
    const scheme = reverbConfig?.scheme || (import.meta.env.VITE_REVERB_SCHEME as string | undefined) || 'http';
    const forceTLS = scheme === 'https';

    let echo: Echo<'reverb'> | null = null;

    try {
        window.Pusher = Pusher;
        handlers.onStatusChange?.('connecting');

        echo = new Echo({
            broadcaster: 'reverb',
            key,
            wsHost: host,
            wsPort: port,
            wssPort: port,
            forceTLS,
            enabledTransports: ['ws', 'wss'],
            disableStats: true,
        });

        const connector = echo.connector as unknown as PusherLikeConnector;
        const conn = connector?.pusher?.connection;
        if (conn?.bind) {
            conn.bind('state_change', ({ current }) => {
                if (current === 'connected') {
                    handlers.onStatusChange?.('connected');
                } else if (current === 'connecting' || current === 'initialized') {
                    handlers.onStatusChange?.('connecting');
                } else {
                    handlers.onStatusChange?.('offline');
                }
            });
            if (conn.state === 'connected') {
                handlers.onStatusChange?.('connected');
            }
        }

        const gpsChannel = echo.channel('radar.gps');
        gpsChannel.listen('.gps.updated', (payload: { session?: LiveGPSSession }) => {
            if (payload?.session) {
                handlers.onGpsUpdated?.(payload.session);
            }
        });
        gpsChannel.listen('.gps.stopped', (payload: { session_token?: string; train_id?: string }) => {
            if (payload?.session_token && payload?.train_id) {
                handlers.onGpsStopped?.({
                    session_token: payload.session_token,
                    train_id: payload.train_id,
                });
            }
        });

        const spottingChannel = echo.channel('radar.spotting');
        spottingChannel.listen('.spotting.reported', (payload: { report?: SpottingReport }) => {
            if (payload?.report) {
                handlers.onSpottingReported?.(payload.report);
            }
        });
    } catch {
        handlers.onStatusChange?.('offline');
        return () => {};
    }

    return () => {
        try {
            echo?.leave('radar.gps');
            echo?.leave('radar.spotting');
            echo?.disconnect();
        } catch {
            // Safe disconnect
        }
    };
}
