import type { DragEvent } from 'react';
import type { Fixture, Product } from '../types';
import { FIXTURE_LABEL, MAX_SHELVES } from '../editor/geometry';

type Props = {
  fixture: Fixture;
  products: Product[];
  activeShelf: number;
  collapsed: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelectShelf: (index: number) => void;
  onMoveProduct: (productId: string, shelfIndex: number) => void;
  onRemoveProduct: (productId: string) => void;
  onDropCatalog: (catalogId: string, shelfIndex: number) => void;
  onChangeShelfCount: (count: number) => void;
};

export function ShelfElevation({
  fixture,
  products,
  activeShelf,
  collapsed,
  onToggle,
  onClose,
  onSelectShelf,
  onMoveProduct,
  onRemoveProduct,
  onDropCatalog,
  onChangeShelfCount,
}: Props) {
  const levels = Math.max(1, fixture.shelfCount);
  const kind = fixture.type === 'fridge' ? 'fridge' : fixture.type === 'counter' ? 'counter' : 'rack';
  const summary = `${FIXTURE_LABEL[fixture.type]} · ${levels} ${
    levels === 1 ? 'ярус' : levels < 5 ? 'яруса' : 'ярусов'
  }`;

  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const onDrop = (e: DragEvent, shelfIndex: number) => {
    e.preventDefault();
    const catalogId = e.dataTransfer.getData('application/x-catalog-id');
    const productId = e.dataTransfer.getData('application/x-product-id');
    if (catalogId) onDropCatalog(catalogId, shelfIndex);
    if (productId) onMoveProduct(productId, shelfIndex);
    onSelectShelf(shelfIndex);
  };

  if (collapsed) {
    return (
      <section className="elevation elevation-collapsed">
        <header className="elevation-bar">
          <div>
            <strong>Фасад скрыт</strong>
            <span>{summary}</span>
          </div>
          <div className="elevation-count">
            <button type="button" className="primary-btn" onClick={onToggle}>
              Показать фасад
            </button>
            <button type="button" className="ghost-btn" onClick={onClose} title="Закрыть и снять выбор">
              Закрыть
            </button>
          </div>
        </header>
      </section>
    );
  }

  return (
    <section className={`elevation elevation-${kind}`}>
      <header className="elevation-bar">
        <div>
          <strong>Вид спереди</strong>
          <span>{summary} · сверху — полка 1</span>
        </div>
        <div className="elevation-count">
          <button
            type="button"
            className="ghost-btn"
            disabled={levels <= 1}
            onClick={() => onChangeShelfCount(levels - 1)}
          >
            − ярус
          </button>
          <button
            type="button"
            className="ghost-btn"
            disabled={levels >= MAX_SHELVES}
            onClick={() => onChangeShelfCount(levels + 1)}
          >
            + ярус
          </button>
          <button type="button" className="ghost-btn" onClick={onToggle}>
            Скрыть фасад
          </button>
          <button type="button" className="ghost-btn" onClick={onClose} title="Закрыть и снять выбор с объекта">
            Закрыть
          </button>
        </div>
      </header>
      <div className="elevation-bay">
        {Array.from({ length: levels }, (_, i) => {
          const row = products.filter((p) => p.shelfIndex === i);
          const active = activeShelf === i;
          return (
            <div
              key={i}
              className={`elevation-shelf${active ? ' on' : ''}`}
              onClick={() => onSelectShelf(i)}
              onDragOver={onDragOver}
              onDrop={(e) => onDrop(e, i)}
            >
              <div className="elevation-index">
                <b>{i + 1}</b>
                <small>ярус</small>
              </div>
              <div className="elevation-board">
                {row.map((p) => (
                  <div
                    key={p.id}
                    className="elevation-sku"
                    draggable
                    title={p.name}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-product-id', p.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {p.image ? <img src={p.image} alt="" /> : <span className="ph" />}
                    <em>{p.name}</em>
                    <button
                      type="button"
                      className="tiny"
                      title="Убрать с полки"
                      aria-label="Убрать с полки"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveProduct(p.id);
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
                {row.length === 0 && (
                  <span className="elevation-empty">
                    Перетащите товар сюда или выберите ярус и нажмите «На полку»
                  </span>
                )}
              </div>
              <div className="elevation-plank" />
            </div>
          );
        })}
      </div>
    </section>
  );
}
