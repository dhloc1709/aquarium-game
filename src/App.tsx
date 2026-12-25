import { useCallback, useEffect, useRef, useState } from 'react';
import { decorThumbnail, thumbnail } from './scene/thumbs';
import { MUTATION_CSS } from './scene/mutationLook';
import { adultPrice, GRADE_NAME, gradeOf, MUTATION_NAME, MUTATIONS, sellPrice, unlockSpecies } from './sim/breeding';
import { eatPellet, peckLeftover, pinchFor, settlePellet, sprinkle } from './sim/feeding';
import { harvestPearl, isMussel, PEARL_NAME, pearlReady } from './sim/pearls';
import { ALGAE_SLOW_AT, buyDecor, DECOR, DECOR_SLOTS, scrubGlass, scrubReadyAt, trimMoss } from './sim/algae';
import { RULES } from './sim/rules';
import { exportSave, importSave } from './sim/save';
import {
  advanceTo,
  buyFish,
  buyFood,
  capacityUsed,
  sellFish,
  sizeCm,
  stageOf,
  vacuum,
  vacuumReadyAt,
  waterChange,
  type ActionResult,
} from './sim/sim';
import { SPECIES, type SpeciesId } from './sim/species';
import { starterGame } from './sim/starter';
import type { DecorKind, Fish, GameState, Grade, Mutation } from './sim/state';
import { loadGame, saveGame } from './storage';
import { CleanIcon, CoinIcon, FeedIcon, GearIcon, SellIcon, ShopIcon } from './ui/icons';
import { addShowcaseFish, emptyShowcase, SHOWCASE_MAX } from './ui/showcase';
import { TankView } from './ui/TankView';

const STAGE_NAME = { fry: 'Cá bột', juvenile: 'Cá con', adult: 'Trưởng thành' } as const;

type Panel = 'clean' | 'shop' | 'sell' | 'settings' | null;

/** Species name with grade and (if any) mutation badges. */
function FishName({ f }: { f: Fish }) {
  return (
    <>
      {SPECIES[f.species].name} <span className={`grade g${gradeOf(f)}`}>{GRADE_NAME[gradeOf(f)]}</span>
      {f.mutation && <span className="mut">{MUTATION_NAME[f.mutation]}</span>}
    </>
  );
}

function Bar({ value, warn }: { value: number; warn: number }) {
  return (
    <div className="bar">
      <div className={value < warn ? 'fill low' : 'fill'} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function App() {
  const [state, setState] = useState<GameState | null>(null);
  const [msg, setMsg] = useState('');
  const [panel, setPanel] = useState<Panel>(null);
  const [feedMode, setFeedMode] = useState(false);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const knownIds = useRef(new Set<string>());
  const stateRef = useRef(state);
  stateRef.current = state;
  // "Xem thử": every species in a throwaway tank; the real save keeps running underneath.
  const [preview, setPreview] = useState<GameState | null>(null);
  const [previewGrade, setPreviewGrade] = useState<Grade>(0);
  const [previewMutation, setPreviewMutation] = useState<Mutation | null>(null);
  const previewRef = useRef(preview);
  previewRef.current = preview;

  // Load + offline catch-up.
  useEffect(() => {
    loadGame()
      .catch((e) => {
        setMsg(`Không đọc được save: ${e.message}`);
        return null;
      })
      .then((saved) => {
        const now = Date.now();
        if (!saved) {
          setState(starterGame(now));
          setMsg('Chào mừng! Bể đã có sẵn vài chú cá.');
          return;
        }
        const hours = (now - saved.lastTick) / 3_600_000;
        const caught = advanceTo(saved, now);
        const born = caught.fish.filter((f) => f.parents && f.bornAt > saved.lastTick).length;
        if (hours >= 0.05)
          setMsg(`Đã mô phỏng ${Math.min(hours, RULES.maxCatchUpHours).toFixed(1)} giờ vắng mặt.${born ? ` Có ${born} cá con ra đời!` : ''}`);
        knownIds.current = new Set(caught.fish.map((f) => f.id));
        setState(caught);
      });
  }, []);

  // Live ticks, plus an immediate catch-up when the tab becomes visible again (laptop wake).
  useEffect(() => {
    const tick = () => setState((s) => (s ? advanceTo(s, Date.now()) : s));
    const id = setInterval(tick, RULES.liveTickMs);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    saveGame(state).catch((e) => setMsg(`Lỗi lưu: ${e.message}`));
    // announce fry born while playing
    const fresh = state.fish.filter((f) => !knownIds.current.has(f.id));
    knownIds.current = new Set(state.fish.map((f) => f.id));
    const fry = fresh.filter((f) => f.parents);
    if (fry.length) {
      const f = fry[fry.length - 1];
      const mutant = fry.find((x) => x.mutation);
      if (mutant) setMsg(`Đột biến hiếm! ${SPECIES[mutant.species].name} ${MUTATION_NAME[mutant.mutation!]} vừa ra đời!`);
      else setMsg(`${SPECIES[f.species].name} vừa đẻ cá con · hạng ${GRADE_NAME[gradeOf(f)]}!`);
    }
  }, [state]);

  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(''), 3500);
    return () => clearTimeout(id);
  }, [msg]);

  const act = useCallback((fn: (s: GameState) => ActionResult, okMsg = '') => {
    const s = stateRef.current;
    if (!s) return;
    const r = fn(advanceTo(s, Date.now()));
    setState(r.state);
    setMsg(r.ok ? okMsg : r.error);
  }, []);

  const onSprinkle = useCallback(() => {
    const p = previewRef.current;
    if (p) return pinchFor(p.fish.length); // free food in preview
    const s = stateRef.current;
    if (!s) return null;
    const r = sprinkle(s);
    if (!r.ok) {
      setMsg(r.error);
      setFeedMode(false);
      return null;
    }
    stateRef.current = r.state;
    setState(r.state);
    return r.pinch ?? null;
  }, []);

  const update = useCallback((fn: (s: GameState) => GameState) => {
    if (previewRef.current) setPreview((p) => (p ? fn(p) : p));
    else setState((s) => (s ? fn(s) : s));
  }, []);
  const onEat = useCallback((id: string, f: number) => update((s) => eatPellet(s, id, f)), [update]);
  const onSettle = useCallback((v: number) => update((s) => settlePellet(s, v)), [update]);
  const onPeck = useCallback((id: string, v: number) => update((s) => peckLeftover(s, id, v)), [update]);
  const onHover = useCallback((id: string | null, x: number, y: number) => setHover(id ? { id, x, y } : null), []);

  // Clicking a mussel harvests its pearl when ready (puffers puff up on their own in the scene).
  const onTap = useCallback((id: string) => {
    const p = previewRef.current;
    const s = p ?? stateRef.current;
    // a clump of decorative moss: trim it when fully grown
    const moss = !p && s?.decor.find((d) => d.id === id);
    if (s && moss) {
      const r = trimMoss(advanceTo(s, Date.now()), id);
      if (!r.ok) return setMsg(r.error);
      setState(r.state);
      return setMsg(`Đã tỉa ${DECOR[moss.kind].name}: +${r.coins} xu.`);
    }
    const f = s?.fish.find((x) => x.id === id);
    if (!s || !f || !isMussel(f)) return;
    if (!pearlReady(f)) {
      setMsg(`Ngọc đang kết: ${Math.floor((f.pearl ?? 0) * 100)}%`);
      return;
    }
    const r = harvestPearl(p ? s : advanceTo(s, Date.now()), id);
    if (!r.ok) return setMsg(r.error);
    if (p) setPreview(r.state);
    else setState(r.state);
    setMsg(`Thu hoạch ngọc trai ${PEARL_NAME[r.quality!]}: +${r.coins} xu!${p ? ' (xem thử)' : ''}`);
  }, []);

  if (!state) return <p className="loading">Đang tải…</p>;

  const used = capacityUsed(state);
  const vacuumWait = Math.ceil((vacuumReadyAt(state) - state.lastTick) / 60_000);
  const shown = preview ?? state;
  const hovered = hover && shown.fish.find((f) => f.id === hover.id);
  const hoveredMoss = hover && !preview && state.decor.find((d) => d.id === hover.id);
  const scrubWait = Math.ceil((scrubReadyAt(state) - state.lastTick) / 60_000);
  const adults = state.fish.filter((f) => stageOf(f) === 'adult').length;
  const toggle = (p: Panel) => {
    setFeedMode(false);
    setPanel((cur) => (cur === p ? null : p));
  };

  const doExport = () => {
    const blob = new Blob([exportSave(state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `aquarium-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const doImport = async (file: File) => {
    try {
      const s = importSave(await file.text());
      setState(advanceTo(s, Date.now()));
      setMsg('Đã nhập save.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="app">
      <TankView
        state={shown}
        feedMode={feedMode}
        onSprinkle={onSprinkle}
        onEat={onEat}
        onSettle={onSettle}
        onPeck={onPeck}
        onHover={onHover}
        onTap={onTap}
      />

      <div className="hud-top">
        <span className="chip">
          <CoinIcon /> {state.coins}
        </span>
        <span className="chip">
          Đã mở {state.unlocked.length}/{Object.keys(SPECIES).length} loài
        </span>
      </div>
      <button className="icon-btn settings" title="Lưu / tải" onClick={() => toggle('settings')}>
        <GearIcon />
      </button>

      {preview ? (
        <div className="preview-bar">
          Xem thử · {preview.fish.length} con · không ảnh hưởng save
          <button disabled={!preview.fish.length} onClick={() => setPreview(emptyShowcase(Date.now()))}>
            Xóa hết
          </button>
          <button onClick={() => { setPreview(null); setFeedMode(false); }}>Thoát</button>
        </div>
      ) : (
        feedMode && <div className="hint-top">Bấm lên mặt nước để rắc thức ăn</div>
      )}

      {preview && (
        <div className="picker">
          <div className="picker-grades">
            {GRADE_NAME.map((name, g) => (
              <button key={g} className={previewGrade === g ? `grade g${g} sel` : `grade g${g}`} onClick={() => setPreviewGrade(g as Grade)}>
                {name}
              </button>
            ))}
            <span className="sep" />
            {[null, ...MUTATIONS].map((m) => (
              <button
                key={m ?? 'none'}
                className={previewMutation === m ? 'grade mutpick sel' : 'grade mutpick'}
                onClick={() => setPreviewMutation(m)}
              >
                {m ? MUTATION_NAME[m] : 'Màu gốc'}
              </button>
            ))}
            <small>Bấm một loài để thả vào bể{preview.fish.length >= SHOWCASE_MAX ? ` (tối đa ${SHOWCASE_MAX} con)` : ''}</small>
          </div>
          <div className="picker-list" onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
            {Object.values(SPECIES).map((sp) => (
              <button
                key={sp.id}
                title={sp.name}
                disabled={preview.fish.length >= SHOWCASE_MAX}
                onClick={() => setPreview((p) => (p ? addShowcaseFish(p, sp.id, previewGrade, previewMutation, Date.now()) : p))}
              >
                <img
                  src={thumbnail(sp.id, sp.randomTail ? '#9b59ff' : undefined)}
                  style={previewMutation ? { filter: MUTATION_CSS[previewMutation] } : undefined}
                  alt=""
                />
                <span>{sp.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <nav className="toolbar">
        <button
          className={feedMode ? 'icon-btn on' : 'icon-btn'}
          title="Cho ăn"
          onClick={() => {
            setPanel(null);
            setFeedMode((v) => !v);
          }}
        >
          <FeedIcon />
          <span className="badge">{preview ? '∞' : state.food}</span>
        </button>
        {!preview && (
        <>
        <button className={panel === 'clean' ? 'icon-btn on' : 'icon-btn'} title="Dọn bể" onClick={() => toggle('clean')}>
          <CleanIcon />
        </button>
        <button className={panel === 'shop' ? 'icon-btn on' : 'icon-btn'} title="Mua" onClick={() => toggle('shop')}>
          <ShopIcon />
        </button>
        <button className={panel === 'sell' ? 'icon-btn on' : 'icon-btn'} title="Bán" onClick={() => toggle('sell')}>
          <SellIcon />
          {adults > 0 && <span className="badge">{adults}</span>}
        </button>
        </>
        )}
      </nav>

      {panel === 'clean' && (
        <div className="panel">
          <h2>Dọn bể</h2>
          <label>
            Độ sạch {state.tank.cleanliness.toFixed(0)}
            <Bar value={state.tank.cleanliness} warn={RULES.growCleanMin} />
          </label>
          <label>
            Rêu hại trên kính {state.tank.algae.toFixed(0)}%
            {state.tank.algae > ALGAE_SLOW_AT && <span className="warn-text"> · cá lớn chậm</span>}
            <div className="bar">
              <div className="fill algae" style={{ width: `${state.tank.algae}%` }} />
            </div>
          </label>
          {state.tank.leftoverFood > 0.01 && <p className="muted">Thức ăn thừa dưới đáy: {state.tank.leftoverFood.toFixed(2)} phần</p>}
          <div className="row">
            <button onClick={() => act(waterChange, 'Đã thay 30% nước.')}>Thay 30% nước · {RULES.waterChangeCost} xu</button>
            <button disabled={vacuumWait > 0} onClick={() => act(vacuum, 'Đã hút sỏi.')}>
              Hút sỏi{vacuumWait > 0 ? ` (${vacuumWait} ph)` : ''}
            </button>
            <button disabled={scrubWait > 0 || state.tank.algae < 1} onClick={() => act(scrubGlass, 'Đã chà kính.')}>
              Chà kính{scrubWait > 0 ? ` (${scrubWait} ph)` : ''}
            </button>
          </div>
          <p className="muted small-note">Ốc gặm rêu hại suốt ngày đêm. Nước bẩn thì rêu mọc nhanh.</p>
        </div>
      )}

      {panel === 'shop' && (
        <div className="panel wide">
          <h2>
            Cửa hàng <span className="muted">· sức chứa {used}/{state.tank.capacity}</span>
          </h2>
          <div className="shop">
            <button className="card" onClick={() => act(buyFood, 'Đã mua thức ăn.')}>
              <div className="food-thumb">
                <FeedIcon />
              </div>
              <b>Hộp thức ăn</b>
              <small>{RULES.foodBoxFeedings} lần cho ăn</small>
              <span className="price">{RULES.foodBoxPrice} xu</span>
            </button>
            {(Object.keys(DECOR) as DecorKind[]).map((k) => (
              <button
                key={k}
                className="card"
                disabled={state.coins < DECOR[k].price || state.decor.length >= DECOR_SLOTS}
                onClick={() => act((s) => buyDecor(s, k), `Đã đặt ${DECOR[k].name} vào bể.`)}
              >
                <img src={decorThumbnail(k)} alt="" />
                <b>{DECOR[k].name}</b>
                <small>
                  Trang trí · lớn {DECOR[k].growMinutes / 60} giờ · tỉa được {DECOR[k].trimCoins} xu · đã đặt {state.decor.length}/
                  {DECOR_SLOTS}
                </small>
                <span className="price">{DECOR[k].price} xu</span>
              </button>
            ))}
            {Object.values(SPECIES)
              .sort((a, b) => a.unlockCost - b.unlockCost)
              .map((sp) => {
                if (!state.unlocked.includes(sp.id)) {
                  return (
                    <button
                      key={sp.id}
                      className="card locked"
                      disabled={state.coins < sp.unlockCost}
                      onClick={() => act((s) => unlockSpecies(s, sp.id), `Đã mở khóa ${sp.name}!`)}
                    >
                      <img src={thumbnail(sp.id, sp.randomTail ? '#9b59ff' : undefined)} alt="" />
                      <b>{sp.name}</b>
                      <small>
                        giống {sp.seedPrice} · bán {sp.basePrice} · {sp.capacity} chỗ
                      </small>
                      <span className="price">🔒 Mở khóa {sp.unlockCost} xu</span>
                    </button>
                  );
                }
                const cant = state.coins < sp.seedPrice || used + sp.capacity > state.tank.capacity;
                return (
                  <button
                    key={sp.id}
                    className="card"
                    disabled={cant}
                    onClick={() => act((s) => buyFish(s, sp.id as SpeciesId), `Đã thả ${sp.name} vào bể.`)}
                  >
                    <img src={thumbnail(sp.id, sp.randomTail ? '#9b59ff' : undefined)} alt="" />
                    <b>{sp.name}</b>
                    <small>
                      {sp.sizeCm} cm · lớn {sp.growMinutes / 60} giờ · {sp.capacity} chỗ · bán {sp.basePrice}
                      {sp.schooling ? ' · đi đàn' : ''}
                      {sp.bottom ? ' · cá đáy' : ''}
                      {sp.randomTail ? ' · đuôi ngẫu nhiên' : ''}
                    </small>
                    <span className="price">{sp.seedPrice} xu</span>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {panel === 'sell' && (
        <div className="panel">
          <h2>Bán cá</h2>
          {state.fish.length === 0 && <p className="muted">Bể trống.</p>}
          <p className="muted small-note">Cá bột bán 30% giá, cá con 60%, trưởng thành đủ giá.</p>
          <ul className="sell">
            {[...state.fish]
              .sort((a, b) => sellPrice(b) - sellPrice(a))
              .map((f) => {
                const sp = SPECIES[f.species];
                return (
                  <li key={f.id}>
                    <img
                      src={thumbnail(f.species, f.tailColour)}
                      style={f.mutation ? { filter: MUTATION_CSS[f.mutation] } : undefined}
                      alt=""
                    />
                    <span>
                      <FishName f={f} />
                      <small>
                        {STAGE_NAME[stageOf(f)]} · {(f.growth * 100).toFixed(0)}%
                        {stageOf(f) !== 'adult' && ` · lớn bán ${adultPrice(f)} xu`}
                      </small>
                    </span>
                    {pearlReady(f) && <button onClick={() => onTap(f.id)}>Thu ngọc</button>}
                    <button onClick={() => act((s) => sellFish(s, f.id), `Đã bán ${sp.name}: +${sellPrice(f)} xu.`)}>
                      {sellPrice(f)} xu
                    </button>
                  </li>
                );
              })}
          </ul>
        </div>
      )}

      {panel === 'settings' && (
        <div className="panel top">
          <h2>Lưu / tải</h2>
          <div className="row">
            <button
              onClick={() => {
                setPreview(emptyShowcase(Date.now()));
                setPanel(null);
              }}
            >
              Xem thử các loài
            </button>
            <button onClick={doExport}>Xuất save (JSON)</button>
            {import.meta.env.DEV && (
              <button onClick={() => act((s) => ({ ok: true, state: { ...s, coins: s.coins + 500 } }), 'Đã thêm 500 xu.')}>
                +500 xu (dev)
              </button>
            )}
            <button onClick={() => fileRef.current?.click()}>Nhập save</button>
            <button
              className="danger"
              onClick={() => {
                if (confirm('Xóa toàn bộ tiến trình và chơi lại?')) {
                  setState(starterGame(Date.now()));
                  setPanel(null);
                }
              }}
            >
              Chơi lại
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) doImport(f);
              e.target.value = '';
            }}
          />
        </div>
      )}

      {hoveredMoss && hover && (
        <div className="tooltip" style={{ left: hover.x + 16, top: hover.y + 16 }}>
          <b>{DECOR[hoveredMoss.kind].name}</b>
          <label>
            {hoveredMoss.growth >= 1
              ? `Đã dày — bấm để tỉa (+${DECOR[hoveredMoss.kind].trimCoins} xu)`
              : `Đang lớn ${Math.floor(hoveredMoss.growth * 100)}%`}
            <Bar value={hoveredMoss.growth * 100} warn={0} />
          </label>
          <small>Chỉ lớn khi nước sạch; rêu dày lọc nước nhẹ.</small>
        </div>
      )}

      {hovered && hover && (
        <div className="tooltip" style={{ left: hover.x + 16, top: hover.y + 16 }}>
          <b>
            <FishName f={hovered} />
          </b>
          <small>
            {STAGE_NAME[stageOf(hovered)]} · {sizeCm(hovered).toFixed(1)} cm · lớn {(hovered.growth * 100).toFixed(0)}%
          </small>
          {isMussel(hovered) ? (
            <label>
              {pearlReady(hovered) ? 'Ngọc đã kết — bấm vào trai để thu hoạch' : `Ngọc trai ${Math.floor((hovered.pearl ?? 0) * 100)}%`}
              <Bar value={(hovered.pearl ?? 0) * 100} warn={0} />
            </label>
          ) : (
            <label>
              No {hovered.fullness.toFixed(0)}
              <Bar value={hovered.fullness} warn={RULES.growFullnessMin + 1} />
            </label>
          )}
          <small>
            Bán ngay: {sellPrice(hovered)} xu
            {stageOf(hovered) !== 'adult' && ` · khi trưởng thành: ${adultPrice(hovered)} xu`}
          </small>
          <label>
            Sức khỏe {hovered.health.toFixed(0)}
            <Bar value={hovered.health} warn={40} />
          </label>
        </div>
      )}

      {msg && <div className="toast">{msg}</div>}
    </div>
  );
}
