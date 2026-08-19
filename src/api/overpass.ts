import type { ShopPoi } from '../types';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

type OverpassElement = {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

function formatAddress(tags: Record<string, string> | undefined): string {
  if (!tags) return '';
  const parts = [
    tags['addr:street'],
    tags['addr:housenumber'],
    tags['addr:city'] ?? tags['addr:town'] ?? tags['addr:suburb'],
  ].filter(Boolean);
  return parts.join(', ');
}

function shopName(tags: Record<string, string> | undefined): string {
  if (!tags) return 'Магазин';
  if (tags.name) return tags.name;
  if (tags.brand) return tags.brand;
  if (tags.shop && tags.shop !== 'yes') return `Магазин (${tags.shop})`;
  return 'Магазин';
}

export async function fetchShopsInBbox(
  south: number,
  west: number,
  north: number,
  east: number,
  signal?: AbortSignal,
): Promise<ShopPoi[]> {
  const query = `[out:json][timeout:25];
(
  node["shop"](${south},${west},${north},${east});
  way["shop"](${south},${west},${north},${east});
);
out center tags;`;

  const res = await fetch(OVERPASS_URL, {
    method: 'POST',
    body: `data=${encodeURIComponent(query)}`,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    },
    signal,
  });

  if (!res.ok) {
    throw new Error(`Overpass ${res.status}`);
  }

  const data = (await res.json()) as { elements?: OverpassElement[] };
  const shops: ShopPoi[] = [];

  for (const el of data.elements ?? []) {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null || lon == null) continue;
    shops.push({
      osmId: `${el.type}/${el.id}`,
      name: shopName(el.tags),
      lat,
      lon,
      address: formatAddress(el.tags),
      shopType: el.tags?.shop,
    });
  }

  return shops;
}
