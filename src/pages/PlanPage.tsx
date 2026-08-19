import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import type { CategoryId, EditorTool, FixtureType, ShopPoi } from '../types';
import { PlanCanvas } from '../editor/PlanCanvas';
import { ShelfElevation } from '../editor/ShelfElevation';
import { FIXTURE_LABEL, MAX_SHELVES } from '../editor/geometry';
import { emptyPlan, useShopStore } from '../store/useShopStore';
import { uid } from '../editor/geometry';
import { ProductCatalogPanel } from '../components/ProductCatalogPanel';
import { catalogById, EMPTY_QUERY, guessCatalogImage, matchesProductSearch, type CatalogQuery } from '../catalog/filter';
import { CATEGORY_NAME } from '../catalog/data';

const NEEDS_SHELVES: FixtureType[] = ['fridge', 'rack'];

export function PlanPage() {
  const { osmId } = useParams();
  const location = useLocation();
  const locShop = location.state as ShopPoi | null;
  const decodedId = osmId ? decodeURIComponent(osmId) : '';

  const stores = useShopStore((s) => s.stores);
  const plans = useShopStore((s) => s.plans);
  const productsMap = useShopStore((s) => s.products);
  const upsertStore = useShopStore((s) => s.upsertStore);
  const ensurePlan = useShopStore((s) => s.ensurePlan);
  const setPlan = useShopStore((s) => s.setPlan);
  const addProductToStore = useShopStore((s) => s.addProduct);
  const moveProduct = useShopStore((s) => s.moveProduct);
  const removeProduct = useShopStore((s) => s.removeProduct);

  const shop = stores[decodedId] ?? locShop ?? null;
  const plan = plans[decodedId] ?? emptyPlan();
  const products = (productsMap[decodedId] ?? []).map((p) =>
    p.image ? p : { ...p, image: guessCatalogImage(p.name) },
  );

  const [editing, setEditing] = useState(
    () =>
      !(
        (useShopStore.getState().plans[decodedId]?.walls.length ?? 0) +
          (useShopStore.getState().plans[decodedId]?.rooms.length ?? 0) +
          (useShopStore.getState().plans[decodedId]?.fixtures.length ?? 0) >
        0
      ),
  );
  const [tool, setTool] = useState<EditorTool>('select');
  const [pendingType, setPendingType] = useState<FixtureType | null>(null);
  const [shelfModal, setShelfModal] = useState<FixtureType | null>(null);
  const [shelfCount, setShelfCount] = useState(4);
  const [pendingFixture, setPendingFixture] = useState<{
    type: FixtureType;
    shelfCount: number;
  } | null>(null);
  const [selectedFixtureId, setSelectedFixtureId] = useState<string | null>(null);
  const [activeShelf, setActiveShelf] = useState(0);
  const [query, setQuery] = useState<CatalogQuery>(EMPTY_QUERY);
  const [facadeOpen, setFacadeOpen] = useState(true);

  const selected = plan.fixtures.find((f) => f.id === selectedFixtureId) ?? null;

  const highlightedFixtureIds = useMemo(() => {
    const active =
      query.search.trim() ||
      query.category !== 'all' ||
      query.brands.length > 0 ||
      query.stm ||
      query.promo ||
      query.priceFrom ||
      query.priceTo;
    if (!active) return [];
    const from = query.priceFrom ? Number(query.priceFrom) : -Infinity;
    const to = query.priceTo ? Number(query.priceTo) : Infinity;
    const ids = new Set<string>();
    for (const p of products) {
      if (query.category !== 'all' && p.category !== query.category) continue;
      if (query.brands.length && (!p.brand || !query.brands.includes(p.brand))) continue;
      if (p.price != null && (p.price < from || p.price > to)) continue;
      if (query.stm && p.brand !== 'Лента' && p.brand !== 'Лента FRESH') continue;
      if (
        !matchesProductSearch(
          p.name,
          p.brand,
          p.barcode,
          p.category ? CATEGORY_NAME[p.category] : undefined,
          query.search,
        )
      ) {
        continue;
      }
      ids.add(p.fixtureId);
    }
    return [...ids];
  }, [products, query]);

  useEffect(() => {
    if (shop) upsertStore(shop);
  }, [shop, upsertStore]);

  useEffect(() => {
    const apply = () => {
      const p = useShopStore.getState().plans[decodedId];
      if (p && p.walls.length + p.rooms.length + p.fixtures.length > 0) {
        setEditing(false);
      }
    };
    apply();
    return useShopStore.persist.onFinishHydration(apply);
  }, [decodedId]);

  if (!decodedId) {
    return <p className="pad">Не указан магазин.</p>;
  }

  const startPlace = (type: FixtureType) => {
    setTool('select');
    setPendingType(type);
    if (NEEDS_SHELVES.includes(type)) {
      setShelfCount(type === 'fridge' ? 4 : 5);
      setShelfModal(type);
      return;
    }
    setPendingFixture({ type, shelfCount: type === 'checkout' ? 0 : 1 });
  };

  const confirmShelves = () => {
    if (!shelfModal) return;
    const n = Math.max(1, Math.min(MAX_SHELVES, shelfCount));
    setPendingFixture({ type: shelfModal, shelfCount: n });
    setShelfModal(null);
  };

  const addFromCatalog = (catalogId: string, shelfIndex = activeShelf) => {
    if (!selected || selected.shelfCount < 1) return;
    const item = catalogById(catalogId);
    if (!item) return;
    addProductToStore(decodedId, {
      id: uid('pr'),
      fixtureId: selected.id,
      shelfIndex,
      name: item.name,
      barcode: item.barcode,
      qty: 1,
      category: item.category,
      brand: item.brand,
      price: item.price,
      unit: item.unit,
      image: item.image,
      catalogId: item.id,
    });
    setActiveShelf(shelfIndex);
  };

  const addCustom = (payload: {
    name: string;
    brand: string;
    category: CategoryId;
    price: number;
    barcode: string;
    qty: number;
    image?: string;
  }) => {
    if (!selected || selected.shelfCount < 1) return;
    addProductToStore(decodedId, {
      id: uid('pr'),
      fixtureId: selected.id,
      shelfIndex: activeShelf,
      name: payload.name,
      barcode: payload.barcode || undefined,
      qty: payload.qty,
      category: payload.category,
      brand: payload.brand || undefined,
      price: payload.price,
      image: payload.image,
    });
  };

  const changeShelfCount = (count: number) => {
    if (!selected) return;
    const n = Math.max(1, Math.min(MAX_SHELVES, count));
    setPlan(decodedId, {
      ...plan,
      fixtures: plan.fixtures.map((f) => (f.id === selected.id ? { ...f, shelfCount: n } : f)),
    });
    for (const p of products) {
      if (p.fixtureId === selected.id && p.shelfIndex >= n) {
        moveProduct(decodedId, p.id, n - 1);
      }
    }
    if (activeShelf >= n) setActiveShelf(n - 1);
  };

  const rotateSelected = () => {
    if (!selected) return;
    setPlan(decodedId, {
      ...plan,
      fixtures: plan.fixtures.map((f) =>
        f.id === selected.id ? { ...f, rotation: (f.rotation + 90) % 360 } : f,
      ),
    });
  };

  return (
    <div className="plan-page">
      <header className="plan-bar">
        <Link to="/" className="ghost-btn">
          ← Карта
        </Link>
        <div className="plan-title">
          <strong>{shop?.name ?? 'Планировка'}</strong>
          <span>{shop?.address || decodedId}</span>
        </div>
        <button
          type="button"
          className="primary-btn"
          onClick={() => {
            ensurePlan(decodedId);
            setEditing((v) => !v);
            setPendingFixture(null);
            setTool('select');
          }}
        >
          {editing ? 'Готово' : 'Изменить'}
        </button>
      </header>

      <div className="plan-body">
        {editing && (
          <aside className="palette">
            <p className="hint">Инструменты</p>
            <button
              type="button"
              className={tool === 'select' && !pendingFixture ? 'tool on' : 'tool'}
              onClick={() => {
                setTool('select');
                setPendingFixture(null);
              }}
            >
              Выбрать
            </button>
            <button
              type="button"
              className={tool === 'wall' ? 'tool on' : 'tool'}
              onClick={() => {
                setTool('wall');
                setPendingFixture(null);
              }}
            >
              Стена
            </button>
            <button
              type="button"
              className={tool === 'room' ? 'tool on' : 'tool'}
              onClick={() => {
                setTool('room');
                setPendingFixture(null);
              }}
            >
              Зал
            </button>
            <p className="hint">Оборудование</p>
            {(['counter', 'fridge', 'rack', 'checkout'] as FixtureType[]).map((t) => (
              <button
                key={t}
                type="button"
                className={pendingType === t && pendingFixture ? 'tool on' : 'tool'}
                onClick={() => startPlace(t)}
              >
                {FIXTURE_LABEL[t]}
              </button>
            ))}
            {selected && (
              <button type="button" className="tool" onClick={rotateSelected}>
                Повернуть 90°
              </button>
            )}
            <p className="hint muted">
              Стена: клики по сетке, Enter или двойной клик — конец. Зал: растяните прямоугольник.
              Колесо — масштаб, пробел — сдвиг. Delete — удалить объект.
            </p>
            {pendingFixture && (
              <p className="hint warn">Кликните на план, чтобы поставить объект</p>
            )}
          </aside>
        )}

        <div className="plan-stage">
          <PlanCanvas
            plan={plan}
            products={products}
            editing={editing}
            tool={tool}
            pendingFixture={pendingFixture}
            selectedFixtureId={selectedFixtureId}
            highlightedFixtureIds={highlightedFixtureIds}
            onSelectFixture={(id) => {
              setSelectedFixtureId(id);
              if (id) {
                setTool('select');
                setPendingFixture(null);
                setFacadeOpen(true);
              }
            }}
            onChange={(next) => {
              ensurePlan(decodedId);
              setPlan(decodedId, next);
            }}
            onPlacedFixture={() => {
              setPendingFixture(null);
              setPendingType(null);
            }}
          />
          {selected && selected.shelfCount > 0 && (
            <ShelfElevation
              fixture={selected}
              products={products.filter((p) => p.fixtureId === selected.id)}
              activeShelf={activeShelf}
              collapsed={!facadeOpen}
              onToggle={() => setFacadeOpen((v) => !v)}
              onClose={() => setSelectedFixtureId(null)}
              onSelectShelf={setActiveShelf}
              onMoveProduct={(productId, shelfIndex) => moveProduct(decodedId, productId, shelfIndex)}
              onRemoveProduct={(id) => removeProduct(decodedId, id)}
              onDropCatalog={(catalogId, shelfIndex) => addFromCatalog(catalogId, shelfIndex)}
              onChangeShelfCount={changeShelfCount}
            />
          )}
        </div>

        <ProductCatalogPanel
          fixtureLabel={selected ? FIXTURE_LABEL[selected.type] : undefined}
          shelfCount={selected?.shelfCount ?? 0}
          activeShelf={activeShelf}
          canAdd={Boolean(selected && selected.shelfCount > 0)}
          onAddFromCatalog={(id) => addFromCatalog(id)}
          onAddCustom={addCustom}
          query={query}
          onQuery={setQuery}
        />
      </div>

      {shelfModal && (
        <div className="modal-back" onClick={() => setShelfModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Сколько полок у «{FIXTURE_LABEL[shelfModal]}»?</h3>
            <input
              type="number"
              min={1}
              max={MAX_SHELVES}
              value={shelfCount}
              onChange={(e) => setShelfCount(Number(e.target.value))}
            />
            <div className="row">
              <button type="button" className="ghost-btn" onClick={() => setShelfModal(null)}>
                Отмена
              </button>
              <button type="button" className="primary-btn" onClick={confirmShelves}>
                Дальше — поставить на план
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
