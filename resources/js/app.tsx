import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import { configureEcho } from '@laravel/echo-react';

const reverbKey = import.meta.env.VITE_REVERB_APP_KEY as string | undefined;

if (typeof window !== 'undefined' && reverbKey) {
    try {
        const scheme = (import.meta.env.VITE_REVERB_SCHEME as string | undefined) || 'http';
        const port = Number(import.meta.env.VITE_REVERB_PORT || 8080);
        configureEcho({
            broadcaster: 'reverb',
            key: reverbKey,
            wsHost: (import.meta.env.VITE_REVERB_HOST as string | undefined) || window.location.hostname,
            wsPort: port,
            wssPort: port,
            forceTLS: scheme === 'https',
            enabledTransports: ['ws', 'wss'],
        });
    } catch {
        // Reverb is optional at boot; pages also subscribe defensively via lib/echo.ts
    }
}

void createInertiaApp({
    serverHead: true,
    progress: {
        color: '#f97316',
    },
});
