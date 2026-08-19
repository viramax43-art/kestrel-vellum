import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { useNavigate } from 'react-router-dom';
import { fetchShopsInBbox } from '../api/overpass';
import { searchNominatim, type NominatimHit } from '../api/nominatim';
import { isDrawnPlan, useShopStore } from '../store/useShopStore';
import type { ShopPoi } from '../types';

const MOSCOW: [number, number] = [55.751244, 37.618423];
const MIN_ZOOM = 15;

function Recenter({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, map, zoom]);
  return null;
}

function MapWatcher({
  onChange,
}: {
  onChange: (bbox: { s: number; w: number; n: number; e: number }, zoom: number) => void;
}) {
  const map = useMapEvents({
    moveend: () => {
      const b = map.getBounds();
      onChange(
        { s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() },
        map.getZoom(),
      );
    },
    zoomend: () => {
      const b = map.getBounds();
      onChange(
        { s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() },
        map.getZoom(),
      );
    },
  });

  useEffect(() => {
    const b = map.getBounds();
    onChange(
      { s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() },
      map.getZoom(),
    );
  }, [map, onChange]);

  return null;
}

function matchesShop(shop: ShopPoi, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return `${shop.name} ${shop.address} ${shop.shopType ?? ''}`.toLowerCase().includes(s);
}

export function MapPage() {
  const navigate = useNavigate();
  const hasPlan = useShopStore((s) => s.hasPlan);
  const upsertStore = useShopStore((s) => s.upsertStore);
  const plans = useShopStore((s) => s.plans);
  const stores = useShopStore((s) => s.stores);

  const [center, setCenter] = useState<[number, number]>(MOSCOW);
  const [zoom, setZoom] = useState(14);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<NominatimHit[]>([]);
  const [shops, setShops] = useState<ShopPoi[]>([]);
  const [selected, setSelected] = useState<ShopPoi | null>(null);
  const [onlyPlanned, setOnlyPlanned] = useState(false);
  const [status, setStatus] = useState('Приблизьте карту, чтобы увидеть магазины');
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number>(0);

  const plannedShops = useMemo(() => {
    const list: ShopPoi[] = [];
    for (const [osmId, plan] of Object.entries(plans)) {
      if (!isDrawnPlan(plan)) continue;
      const shop = stores[osmId];
      if (shop) list.push(shop);
    }
    return list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [plans, stores]);

  const plannedHits = useMemo(
    () => (query.trim() ? plannedShops.filter((s) => matchesShop(s, query)) : plannedShops),
    [plannedShops, query],
  );

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenter([pos.coords.latitude, pos.coords.longitude]);
        setZoom(16);
      },
      () => undefined,
      { timeout: 4000 },
    );
  }, []);

  const loadShops = useCallback(
    (bbox: { s: number; w: number; n: number; e: number }, z: number) => {
      window.clearTimeout(debounceRef.current);
      if (z < MIN_ZOOM) {
        setShops([]);
        setStatus('Приблизьте карту, чтобы загрузить магазины');
        return;
      }
      debounceRef.current = window.setTimeout(async () => {
        abortRef.current?.abort();
        const ac = new AbortController();
        abortRef.current = ac;
        setLoading(true);
        setStatus('Ищем магазины…');
        try {
          const list = await fetchShopsInBbox(bbox.s, bbox.w, bbox.n, bbox.e, ac.signal);
          setShops(list);
          setStatus(list.length ? `${list.length} магазинов на карте` : 'Магазинов в этой области нет');
        } catch (err) {
          if ((err as Error).name === 'AbortError') return;
          setShops([]);
          setStatus('Не удалось загрузить магазины. Приблизьте карту и подождите');
        } finally {
          setLoading(false);
        }
      }, 600);
    },
    [],
  );

  const onSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    if (plannedHits.length === 1) {
      const shop = plannedHits[0];
      setCenter([shop.lat, shop.lon]);
      setZoom(16);
      setSelected(shop);
      setHits([]);
      return;
    }
    if (onlyPlanned) {
      setHits([]);
      return;
    }
    try {
      const found = await searchNominatim(query.trim());
      setHits(found);
      if (found[0] && plannedHits.length === 0) {
        setCenter([found[0].lat, found[0].lon]);
        setZoom(16);
      } else if (plannedHits[0]) {
        setCenter([plannedHits[0].lat, plannedHits[0].lon]);
        setZoom(16);
        setSelected(plannedHits[0]);
      }
    } catch {
      setHits([]);
      setStatus('Поиск недоступен, попробуйте позже');
    }
  };

  const openPlan = (shop: ShopPoi) => {
    upsertStore(shop);
    navigate(`/shop/${encodeURIComponent(shop.osmId)}`, { state: shop });
  };

  const goToPlanned = (shop: ShopPoi) => {
    setCenter([shop.lat, shop.lon]);
    setZoom(16);
    setSelected(shop);
    setHits([]);
  };

  const visibleShops = useMemo(() => {
    if (onlyPlanned) {
      return query.trim() ? plannedHits : plannedShops;
    }
    const byId = new Map<string, ShopPoi>();
    for (const s of shops) byId.set(s.osmId, s);
    for (const s of plannedShops) byId.set(s.osmId, s);
    return [...byId.values()];
  }, [onlyPlanned, plannedHits, plannedShops, query, shops]);

  const showPlannedList = query.trim().length > 0 || onlyPlanned;

  return (
    <div className="map-page">
      <div className="map-overlay">
        <form className="search" onSubmit={onSearch}>
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHits([]);
            }}
            placeholder={
              onlyPlanned ? 'Поиск среди магазинов с планеровкой' : 'Поиск места или магазина'
            }
          />
          <button type="submit" className="primary-btn">
            Найти
          </button>
        </form>
        <button
          type="button"
          className={onlyPlanned ? 'filter-chip on' : 'filter-chip'}
          onClick={() => {
            setOnlyPlanned((v) => {
              const next = !v;
              if (next && plannedShops[0]) {
                setCenter([plannedShops[0].lat, plannedShops[0].lon]);
                setZoom(plannedShops.length === 1 ? 16 : 12);
              }
              return next;
            });
          }}
        >
          С планеровкой{plannedShops.length ? ` · ${plannedShops.length}` : ''}
        </button>
        {showPlannedList && (
          <ul className="hits">
            {plannedHits.length === 0 && (
              <li className="hits-empty">
                {plannedShops.length === 0
                  ? 'Пока нет ни одной планеровки'
                  : 'Среди размеченных магазинов ничего не найдено'}
              </li>
            )}
            {plannedHits.map((shop) => (
              <li key={shop.osmId}>
                <button type="button" className="hit-planned" onClick={() => goToPlanned(shop)}>
                  <strong>{shop.name}</strong>
                  <span>{shop.address || shop.osmId}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!onlyPlanned && hits.length > 0 && (
          <ul className="hits">
            {hits.map((h) => (
              <li key={`${h.lat}-${h.lon}-${h.displayName}`}>
                <button
                  type="button"
                  onClick={() => {
                    setCenter([h.lat, h.lon]);
                    setZoom(16);
                    setHits([]);
                    setQuery(h.displayName);
                  }}
                >
                  {h.displayName}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="status">
          {onlyPlanned
            ? plannedShops.length
              ? `Магазины с планеровкой: ${visibleShops.length}`
              : 'Добавьте планеровку — магазин появится в этом списке'
            : loading
              ? 'Загрузка…'
              : status}
        </div>
      </div>

      <MapContainer center={center} zoom={zoom} className="leaflet-host">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Recenter center={center} zoom={zoom} />
        {!onlyPlanned && <MapWatcher onChange={loadShops} />}
        {visibleShops.map((shop) => {
          const marked = hasPlan(shop.osmId);
          return (
            <CircleMarker
              key={shop.osmId}
              center={[shop.lat, shop.lon]}
              radius={marked ? 10 : 8}
              pathOptions={{
                color: marked ? '#0b7a4b' : '#c23b22',
                fillColor: marked ? '#19a464' : '#e4572e',
                fillOpacity: 0.9,
                weight: 2,
              }}
              eventHandlers={{
                click: () => setSelected(shop),
              }}
            />
          );
        })}
      </MapContainer>

      {selected && (
        <div className="sheet">
          <button type="button" className="close" onClick={() => setSelected(null)}>
            ×
          </button>
          <h2>{selected.name}</h2>
          <p>{selected.address || 'Адрес не указан в OSM'}</p>
          <p className="meta">
            {selected.lat.toFixed(5)}, {selected.lon.toFixed(5)}
            {selected.shopType ? ` · ${selected.shopType}` : ''}
          </p>
          {hasPlan(selected.osmId) ? (
            <button type="button" className="primary-btn" onClick={() => openPlan(selected)}>
              Перейти
            </button>
          ) : (
            <button type="button" className="primary-btn" onClick={() => openPlan(selected)}>
              Добавить планеровку
            </button>
          )}
        </div>
      )}
    </div>
  );
}
