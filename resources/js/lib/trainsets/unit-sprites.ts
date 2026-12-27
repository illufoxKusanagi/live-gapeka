import type { Map as MapLibreMap } from 'maplibre-gl';
import { ALL_CAR_UNIT_ASSET_IDS, type CarUnitAssetId, UNIT_ASSET_SPECS } from './catalog';

const SPRITE_PREFIX = 'unit:';
const OVERSAMPLE = 2;
const MAP_PIXEL_RATIO = 4;

const ASSET_ID_SET: ReadonlySet<string> = new Set(ALL_CAR_UNIT_ASSET_IDS);
const rasterCache = new Map<CarUnitAssetId, Promise<ImageData | null>>();

export function getCarIconId(assetId: CarUnitAssetId): string {
    return `${SPRITE_PREFIX}${assetId}`;
}

function rasterizeUnitAsset(assetId: CarUnitAssetId): Promise<ImageData | null> {
    if (typeof document === 'undefined') return Promise.resolve(null);

    const cached = rasterCache.get(assetId);
    if (cached) return cached;

    const spec = UNIT_ASSET_SPECS[assetId];
    const width = spec.width * OVERSAMPLE;
    const height = spec.length * OVERSAMPLE;

    const promise = new Promise<ImageData | null>((resolve) => {
        const img = new Image();
        img.width = width;
        img.height = height;
        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(null);
                    return;
                }
                ctx.clearRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);
                resolve(ctx.getImageData(0, 0, width, height));
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => {
            rasterCache.delete(assetId);
            resolve(null);
        };
        img.src = `/images/train-units/${assetId}.svg`;
    });

    rasterCache.set(assetId, promise);
    return promise;
}

export async function registerAllCarUnitSprites(map: MapLibreMap, isDisposed: () => boolean): Promise<void> {
    await Promise.all(
        ALL_CAR_UNIT_ASSET_IDS.map(async (assetId) => {
            const imageData = await rasterizeUnitAsset(assetId);
            const iconId = getCarIconId(assetId);
            if (!imageData || isDisposed() || map.hasImage(iconId)) return;
            map.addImage(iconId, imageData, { pixelRatio: MAP_PIXEL_RATIO });
        }),
    );
}

export async function ensureCarUnitSprite(map: MapLibreMap, iconId: string): Promise<void> {
    if (!iconId.startsWith(SPRITE_PREFIX)) return;
    const rawId = iconId.slice(SPRITE_PREFIX.length);
    if (!ASSET_ID_SET.has(rawId) || map.hasImage(iconId)) return;

    const typedId = rawId as CarUnitAssetId;
    const imageData = await rasterizeUnitAsset(typedId);
    if (!imageData || map.hasImage(iconId)) return;
    map.addImage(iconId, imageData, { pixelRatio: MAP_PIXEL_RATIO });
}
