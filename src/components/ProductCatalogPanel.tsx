import { useMemo, useState } from 'react';
import { BRANDS, CATALOG, CATEGORIES, CATEGORY_NAME } from '../catalog/data';
import { EMPTY_QUERY, filterCatalog, type CatalogQuery } from '../catalog/filter';
import { readImageFile } from '../lib/imageFile';
import type { CategoryId } from '../types';
import { FIXTURE_LABEL } from '../editor/geometry';

type Props = {
  fixtureLabel?: string;
  shelfCount: number;
  activeShelf: number;
  canAdd: boolean;
  onAddFromCatalog: (catalogId: string) => void;
  onAddCustom: (payload: {
    name: string;
    brand: string;
    category: CategoryId;
    price: number;
    barcode: string;
    qty: number;
    image?: string;
  }) => void;
  query: CatalogQuery;
  onQuery: (q: CatalogQuery) => void;
};

export function ProductCatalogPanel({
  fixtureLabel,
  shelfCount,
  activeShelf,
  canAdd,
  onAddFromCatalog,
  onAddCustom,
  query,
  onQuery,
}: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<CategoryId>('grocery');
  const [price, setPrice] = useState('0');
  const [barcode, setBarcode] = useState('');
  const [qty, setQty] = useState(1);
  const [image, setImage] = useState<string | undefined>();

  const filtered = useMemo(() => filterCatalog(CATALOG, query), [query]);
  const activeFilters =
    query.brands.length +
    (query.priceFrom ? 1 : 0) +
    (query.priceTo ? 1 : 0) +
    (query.stm ? 1 : 0) +
    (query.promo ? 1 : 0);

  const toggleBrand = (brandName: string) => {
    const brands = query.brands.includes(brandName)
      ? query.brands.filter((b) => b !== brandName)
      : [...query.brands, brandName];
    onQuery({ ...query, brands });
  };

  return (
    <aside className="shelves catalog-panel">
      <div className="catalog-search">
        <input
          value={query.search}
          onChange={(e) => onQuery({ ...query, search: e.target.value })}
          placeholder="Поиск по товарам, бренду, штрихкоду"
        />
      </div>

      <div className="cat-scroll">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={query.category === c.id ? 'on' : ''}
            onClick={() => onQuery({ ...query, category: c.id })}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="filter-bar">
        <button type="button" className="ghost-btn" onClick={() => setFiltersOpen((v) => !v)}>
          Фильтры{activeFilters ? ` (${activeFilters})` : ''}
        </button>
        <select
          value={query.sort}
          onChange={(e) => onQuery({ ...query, sort: e.target.value as CatalogQuery['sort'] })}
        >
          <option value="popular">Сначала популярные</option>
          <option value="price-asc">Сначала дешёвые</option>
          <option value="price-desc">Сначала дорогие</option>
          <option value="name">По названию</option>
        </select>
      </div>

      {filtersOpen && (
        <div className="filters">
          <label className="check">
            <input
              type="checkbox"
              checked={query.promo}
              onChange={(e) => onQuery({ ...query, promo: e.target.checked })}
            />
            По акции
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={query.stm}
              onChange={(e) => onQuery({ ...query, stm: e.target.checked })}
            />
            Собственная марка
          </label>
          <div className="price-row">
            <input
              type="number"
              min={0}
              placeholder="Цена от"
              value={query.priceFrom}
              onChange={(e) => onQuery({ ...query, priceFrom: e.target.value })}
            />
            <input
              type="number"
              min={0}
              placeholder="до"
              value={query.priceTo}
              onChange={(e) => onQuery({ ...query, priceTo: e.target.value })}
            />
          </div>
          <p className="hint">Бренд</p>
          <div className="brand-list">
            {BRANDS.map((b) => (
              <label key={b} className="check">
                <input
                  type="checkbox"
                  checked={query.brands.includes(b)}
                  onChange={() => toggleBrand(b)}
                />
                {b}
              </label>
            ))}
          </div>
          <button type="button" className="ghost-btn" onClick={() => onQuery(EMPTY_QUERY)}>
            Сбросить
          </button>
        </div>
      )}

      {shelfCount > 0 && (
        <p className="hint warn">
          Активный ярус {activeShelf + 1} из {shelfCount} (сверху вниз). Карточку можно перетащить на фасад.
        </p>
      )}

      {shelfCount < 1 && fixtureLabel === FIXTURE_LABEL.checkout && (
        <p className="hint">У кассы нет полок для товаров</p>
      )}
      {!canAdd && shelfCount < 1 && <p className="hint">Выберите прилавок, холодильник или стеллаж</p>}

      <p className="hint">
        Каталог · {filtered.length} {filtered.length === 1 ? 'товар' : 'товаров'}
      </p>
      <div className="card-grid">
        {filtered.map((p) => (
          <article
            key={p.id}
            className="sku-card"
            draggable={canAdd}
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-catalog-id', p.id);
              e.dataTransfer.effectAllowed = 'copy';
            }}
          >
            <div className="sku-img">
              <img src={p.image} alt="" />
              {p.promo && <em>Акция</em>}
            </div>
            <strong>{p.price} ₽</strong>
            <span className="sku-name">{p.name}</span>
            <span className="sku-meta">
              {p.brand} · {CATEGORY_NAME[p.category]}
            </span>
            <button
              type="button"
              className="primary-btn slim"
              disabled={!canAdd}
              onClick={() => onAddFromCatalog(p.id)}
            >
              На полку
            </button>
          </article>
        ))}
      </div>

      {canAdd && (
        <button type="button" className="ghost-btn block" onClick={() => setCustomOpen((v) => !v)}>
          {customOpen ? 'Скрыть свой товар' : 'Свой товар с фото'}
        </button>
      )}

      {customOpen && canAdd && (
        <form
          className="product-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onAddCustom({
              name: name.trim(),
              brand: brand.trim(),
              category,
              price: Number(price) || 0,
              barcode: barcode.trim(),
              qty: Math.max(1, qty),
              image,
            });
            setName('');
            setBrand('');
            setBarcode('');
            setQty(1);
            setImage(undefined);
          }}
        >
          <input placeholder="Название" value={name} onChange={(e) => setName(e.target.value)} />
          <input placeholder="Бренд" value={brand} onChange={(e) => setBrand(e.target.value)} />
          <select value={category} onChange={(e) => setCategory(e.target.value as CategoryId)}>
            {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            placeholder="Цена"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <input placeholder="Штрихкод" value={barcode} onChange={(e) => setBarcode(e.target.value)} />
          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(Number(e.target.value))}
          />
          <input
            type="file"
            accept="image/*"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setImage(await readImageFile(file));
            }}
          />
          {image && <img className="preview" src={image} alt="" />}
          <button type="submit" className="primary-btn">
            На полку {activeShelf + 1}
          </button>
        </form>
      )}
    </aside>
  );
}
