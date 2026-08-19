import { useEffect, useRef, useState } from 'react';
import { Circle, Group, Image as KonvaImage, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { EditorTool, Fixture, FixtureType, FloorPlan, Point, Product } from '../types';
import { DEFAULT_SIZE, FIXTURE_COLOR, FIXTURE_LABEL, GRID, snap, uid } from './geometry';
import { useHtmlImages } from './useHtmlImages';

type PendingFixture = { type: FixtureType; shelfCount: number };

type Props = {
  plan: FloorPlan;
  products: Product[];
  editing: boolean;
  tool: EditorTool;
  pendingFixture: PendingFixture | null;
  selectedFixtureId: string | null;
  highlightedFixtureIds: string[];
  onSelectFixture: (id: string | null) => void;
  onChange: (plan: FloorPlan) => void;
  onPlacedFixture: () => void;
};

function toStagePoint(stage: Konva.Stage): Point | null {
  const pos = stage.getRelativePointerPosition();
  if (!pos) return null;
  return { x: snap(pos.x), y: snap(pos.y) };
}

function previewTiles(fx: Fixture, items: Product[]) {
  const pad = 4;
  const size = Math.max(14, Math.min(22, fx.h - 18, fx.w / 5));
  const max = Math.max(1, Math.floor((fx.w - pad * 2) / (size + 2)));
  return items.slice(0, max).map((product, i) => ({
    product,
    x: pad + i * (size + 2),
    y: fx.h - size - 4,
    size,
  }));
}

export function PlanCanvas({
  plan,
  products,
  editing,
  tool,
  pendingFixture,
  selectedFixtureId,
  highlightedFixtureIds,
  onSelectFixture,
  onChange,
  onPlacedFixture,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const shapeRefs = useRef<Record<string, Konva.Group | null>>({});
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 40, y: 40 });
  const [space, setSpace] = useState(false);
  const [draft, setDraft] = useState<Point[]>([]);
  const [cursor, setCursor] = useState<Point | null>(null);
  const [roomStart, setRoomStart] = useState<Point | null>(null);
  const [roomCurrent, setRoomCurrent] = useState<Point | null>(null);
  const imageSrcs = [
    ...new Set(
      products
        .map((p) => p.image)
        .filter((s): s is string => Boolean(s)),
    ),
  ];
  const images = useHtmlImages(imageSrcs);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
    });
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
      if (typing) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setSpace(true);
      }
      if (e.key === 'Enter' && draft.length >= 2) {
        onChange({
          ...plan,
          walls: [...plan.walls, { id: uid('wall'), points: draft }],
        });
        setDraft([]);
      }
      if (e.key === 'Escape') {
        setDraft([]);
        setRoomStart(null);
        setRoomCurrent(null);
        onSelectFixture(null);
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedFixtureId && editing) {
        onChange({
          ...plan,
          fixtures: plan.fixtures.filter((f) => f.id !== selectedFixtureId),
        });
        onSelectFixture(null);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpace(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [draft, editing, onChange, onSelectFixture, plan, selectedFixtureId]);

  useEffect(() => {
    const tr = trRef.current;
    const node = selectedFixtureId ? shapeRefs.current[selectedFixtureId] : null;
    if (tr && node && editing) {
      tr.nodes([node]);
      tr.getLayer()?.batchDraw();
    } else {
      tr?.nodes([]);
    }
  }, [selectedFixtureId, editing, plan.fixtures]);

  const gridLines: number[][] = [];
  const startX = snap((-offset.x) / scale) - GRID * 2;
  const startY = snap((-offset.y) / scale) - GRID * 2;
  const endX = startX + size.w / scale + GRID * 8;
  const endY = startY + size.h / scale + GRID * 8;
  for (let x = startX; x < endX; x += GRID) {
    gridLines.push([x, startY, x, endY]);
  }
  for (let y = startY; y < endY; y += GRID) {
    gridLines.push([startX, y, endX, y]);
  }

  const commitWall = () => {
    if (draft.length < 2) {
      setDraft([]);
      return;
    }
    onChange({
      ...plan,
      walls: [...plan.walls, { id: uid('wall'), points: draft }],
    });
    setDraft([]);
  };

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const scaleBy = 1.08;
    const oldScale = scale;
    const mousePointTo = {
      x: (pointer.x - offset.x) / oldScale,
      y: (pointer.y - offset.y) / oldScale,
    };
    const next = e.evt.deltaY > 0 ? oldScale / scaleBy : oldScale * scaleBy;
    const clamped = Math.min(3, Math.max(0.35, next));
    setScale(clamped);
    setOffset({
      x: pointer.x - mousePointTo.x * clamped,
      y: pointer.y - mousePointTo.y * clamped,
    });
  };

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!editing || space) return;
    const stage = e.target.getStage();
    if (!stage) return;
    const clickedEmpty = e.target === stage;
    const pt = toStagePoint(stage);
    if (!pt) return;

    if (tool === 'room' && clickedEmpty) {
      setRoomStart(pt);
      setRoomCurrent(pt);
      onSelectFixture(null);
      return;
    }

    if (tool === 'wall' && clickedEmpty) {
      setDraft((d) => [...d, pt]);
      onSelectFixture(null);
      return;
    }

    if (pendingFixture && clickedEmpty) {
      const size0 = DEFAULT_SIZE[pendingFixture.type];
      const fixture: Fixture = {
        id: uid('fx'),
        type: pendingFixture.type,
        x: pt.x,
        y: pt.y,
        w: size0.w,
        h: size0.h,
        rotation: 0,
        shelfCount: pendingFixture.shelfCount,
      };
      onChange({ ...plan, fixtures: [...plan.fixtures, fixture] });
      onSelectFixture(fixture.id);
      onPlacedFixture();
    }

    if (clickedEmpty && tool === 'select' && !pendingFixture) {
      onSelectFixture(null);
    }
  };

  const handleStageMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = e.target.getStage();
    if (!stage) return;
    const pt = toStagePoint(stage);
    setCursor(pt);
    if (roomStart && pt) setRoomCurrent(pt);
  };

  const handleStageMouseUp = () => {
    if (!roomStart || !roomCurrent) return;
    const x = Math.min(roomStart.x, roomCurrent.x);
    const y = Math.min(roomStart.y, roomCurrent.y);
    const w = Math.abs(roomCurrent.x - roomStart.x);
    const h = Math.abs(roomCurrent.y - roomStart.y);
    setRoomStart(null);
    setRoomCurrent(null);
    if (w < GRID || h < GRID) return;
    onChange({
      ...plan,
      rooms: [
        ...plan.rooms,
        {
          id: uid('room'),
          points: [
            { x, y },
            { x: x + w, y },
            { x: x + w, y: y + h },
            { x, y: y + h },
          ],
        },
      ],
    });
  };

  const handleDblClick = () => {
    if (tool === 'wall') commitWall();
  };

  const roomPreview =
    roomStart && roomCurrent
      ? {
          x: Math.min(roomStart.x, roomCurrent.x),
          y: Math.min(roomStart.y, roomCurrent.y),
          w: Math.abs(roomCurrent.x - roomStart.x),
          h: Math.abs(roomCurrent.y - roomStart.y),
        }
      : null;

  const draftPoints = cursor && draft.length > 0 ? [...draft, cursor] : draft;

  return (
    <div ref={wrapRef} className="canvas-wrap">
      <Stage
        width={size.w}
        height={size.h}
        scaleX={scale}
        scaleY={scale}
        x={offset.x}
        y={offset.y}
        draggable={space}
        onDragEnd={(e) => {
          setOffset({ x: e.target.x(), y: e.target.y() });
        }}
        onWheel={handleWheel}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        onDblClick={handleDblClick}
        style={{ cursor: space ? 'grab' : pendingFixture ? 'crosshair' : 'default' }}
      >
        <Layer listening={false}>
          {gridLines.map((pts, i) => (
            <Line key={i} points={pts} stroke="#e8e6e1" strokeWidth={1} />
          ))}
        </Layer>
        <Layer>
          {plan.rooms.map((room) => (
            <Line
              key={room.id}
              points={room.points.flatMap((p) => [p.x, p.y])}
              closed
              fill="#f3efe4"
              stroke="#cfc6b4"
              strokeWidth={2}
            />
          ))}
          {roomPreview && (
            <Rect
              x={roomPreview.x}
              y={roomPreview.y}
              width={roomPreview.w}
              height={roomPreview.h}
              fill="rgba(243, 239, 228, 0.5)"
              stroke="#b7a98c"
              dash={[6, 4]}
            />
          )}
          {plan.walls.map((wall) => (
            <Line
              key={wall.id}
              points={wall.points.flatMap((p) => [p.x, p.y])}
              stroke="#2c2c2c"
              strokeWidth={6}
              lineCap="square"
              lineJoin="miter"
            />
          ))}
          {draftPoints.length > 0 && (
            <Line
              points={draftPoints.flatMap((p) => [p.x, p.y])}
              stroke="#2c2c2c"
              strokeWidth={6}
              dash={[10, 6]}
              lineCap="square"
            />
          )}
          {draft.map((p) => (
            <Circle key={`${p.x}-${p.y}`} x={p.x} y={p.y} radius={4} fill="#2c2c2c" />
          ))}
          {plan.fixtures.map((fx) => {
            const items = products.filter((p) => p.fixtureId === fx.id);
            const tiles = previewTiles(fx, items);
            const marked = highlightedFixtureIds.includes(fx.id);
            const selected = selectedFixtureId === fx.id;
            const shelves = Math.max(0, fx.shelfCount || 0);
            const iso = 10;
            return (
              <Group
                key={fx.id}
                ref={(node) => {
                  shapeRefs.current[fx.id] = node;
                }}
                x={fx.x}
                y={fx.y}
                rotation={fx.rotation}
                draggable={editing && tool === 'select' && !space}
                onClick={(e) => {
                  e.cancelBubble = true;
                  onSelectFixture(fx.id);
                }}
                onTap={(e) => {
                  e.cancelBubble = true;
                  onSelectFixture(fx.id);
                }}
                onDragEnd={(e) => {
                  onChange({
                    ...plan,
                    fixtures: plan.fixtures.map((f) =>
                      f.id === fx.id
                        ? { ...f, x: snap(e.target.x()), y: snap(e.target.y()) }
                        : f,
                    ),
                  });
                }}
                onTransformEnd={(e) => {
                  const node = e.target;
                  const scaleX = node.scaleX();
                  const scaleY = node.scaleY();
                  node.scaleX(1);
                  node.scaleY(1);
                  onChange({
                    ...plan,
                    fixtures: plan.fixtures.map((f) =>
                      f.id === fx.id
                        ? {
                            ...f,
                            x: snap(node.x()),
                            y: snap(node.y()),
                            w: Math.max(GRID, snap(fx.w * scaleX)),
                            h: Math.max(GRID, snap(fx.h * scaleY)),
                            rotation: Math.round(node.rotation() / 90) * 90,
                          }
                        : f,
                    ),
                  });
                }}
              >
                {shelves > 1 && (
                  <>
                    <Line
                      points={[0, 0, iso, -iso, fx.w + iso, -iso, fx.w, 0]}
                      closed
                      fill="#d9d3c6"
                      stroke="#5a5348"
                      strokeWidth={1}
                      listening={false}
                    />
                    <Line
                      points={[fx.w, 0, fx.w + iso, -iso, fx.w + iso, fx.h - iso, fx.w, fx.h]}
                      closed
                      fill="#c4b8a6"
                      stroke="#5a5348"
                      strokeWidth={1}
                      listening={false}
                    />
                  </>
                )}
                <Rect
                  width={fx.w}
                  height={fx.h}
                  fill={FIXTURE_COLOR[fx.type]}
                  stroke={selected ? '#1a1a1a' : marked ? '#c9a227' : '#3d3d3d'}
                  strokeWidth={selected ? 3 : marked ? 3 : 1}
                  cornerRadius={3}
                />
                {tiles.map((tile) => {
                  const img = tile.product.image ? images.get(tile.product.image) : undefined;
                  if (img) {
                    return (
                      <KonvaImage
                        key={tile.product.id}
                        image={img}
                        x={tile.x}
                        y={tile.y}
                        width={tile.size}
                        height={tile.size}
                        listening={false}
                      />
                    );
                  }
                  return (
                    <Rect
                      key={tile.product.id}
                      x={tile.x}
                      y={tile.y}
                      width={tile.size}
                      height={tile.size}
                      fill="#fff"
                      stroke="#333"
                      listening={false}
                    />
                  );
                })}
                <Text
                  x={4}
                  y={3}
                  width={fx.w - 8}
                  listening={false}
                  text={
                    shelves > 0
                      ? `${FIXTURE_LABEL[fx.type]} · ${shelves} яр.`
                      : FIXTURE_LABEL[fx.type]
                  }
                  fontSize={11}
                  fill="#1f1f1f"
                />
              </Group>
            );
          })}
          {editing && selectedFixtureId && (
            <Transformer
              ref={trRef}
              rotateEnabled
              rotationSnaps={[0, 90, 180, 270]}
              boundBoxFunc={(oldBox, newBox) => {
                if (newBox.width < GRID || newBox.height < GRID) return oldBox;
                return newBox;
              }}
            />
          )}
        </Layer>
      </Stage>
    </div>
  );
}
