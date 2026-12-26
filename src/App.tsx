import { useCallback, useEffect, useRef, useState } from 'react';
import { decorThumbnail, thumbnail } from './scene/thumbs';
import { MUTATION_CSS } from './scene/mutationLook';
import { adultPrice, breedBlocker, GRADE_NAME, gradeOf, MUTATION_NAME, MUTATIONS, sellPrice } from './sim/breeding';
import { MEDICINE_PRICE, treatTank } from './sim/disease';
import { buyEquip, EQUIP, EQUIP_KINDS, hasEquip } from './sim/equipment';
import { eatPellet, peckLeftover, pinchFor, settlePellet, sprinkle } from './sim/feeding';
import { harvestPearl, isMussel, PEARL_NAME, pearlReady } from './sim/pearls';
import { ALGAE_SLOW_AT, buyDecor, DECOR, DECOR_SLOTS, scrubGlass, scrubReadyAt, trimMoss } from './sim/algae';
import {
  buyerLevel,
  equipLevel,
  LEVEL_REWARDS,
  levelOf,
  MAX_LEVEL,
  MAX_TANKS,
  maxLitresAt,
  maxTanksAt,
  NEW_TANK_PRICE,
  SIZE_PRICE,
  speciesLevel,
  staffLevel,
  XP_CARE,
  xpForLevel,
  xpToNext,
  type Reward,
} from './sim/levels';
import { RULES } from './sim/rules';
import { exportSave, importSave } from './sim/save';
import { buyFish, buyFood, capacityUsed, sizeCm, stageOf, vacuum, vacuumReadyAt, waterChange, type ActionResult } from './sim/sim';
import { SPECIES, type SpeciesId } from './sim/species';
import { starterGame } from './sim/starter';
import {
  BUYER_KINDS,
  BUYERS,
  buyerOpen,
  dayOf,
  deliver,
  fire,
  hire,
  listOnStall,
  offer,
  priceFactor,
  STAFF,
  STAFF_KINDS,
  STALL_SLOTS,
  stallChancePerHour,
  stallFair,
  sellTo,
  unlist,
} from './sim/market';
import type { BuyerKind, DecorKind, Fish, GameState, Grade, Mutation, World } from './sim/state';
import {
  actOn,
  applyLevelUps,
  advanceWorld,
  buyTank,
  merge,
  moveFish,
  nextSize,
  rewardsBetween,
  tankName,
  upgradeTank,
  view,
} from './sim/world';
import { loadGame, saveGame } from './storage';
import { CleanIcon, CoinIcon, FeedIcon, GearIcon, SellIcon, ShopIcon, TankIcon } from './ui/icons';
import { addShowcaseFish, emptyShowcase, SHOWCASE_MAX } from './ui/showcase';
import { TankView } from './ui/TankView';

const STAGE_NAME = { fry: 'Cá bột', juvenile: 'Cá con', adult: 'Trưởng thành' } as const;

type Panel = 'clean' | 'shop' | 'sell' | 'tanks' | 'settings' | null;
type WorldResult = { ok: true; world: World } | { ok: false; error: string; world: World };

/** Species name with grade, mutation and sickness badges. */
function FishName({ f }: { f: Fish }) {
  return (
    <>
      {SPECIES[f.species].name} <span className={`grade g${gradeOf(f)}`}>{GRADE_NAME[gradeOf(f)]}</span>
      {f.mutation && <span className="mut">{MUTATION_NAME[f.mutation]}</span>}
      {f.sick && <span className="sickb">Bệnh</span>}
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

function rewardText(r: Reward): string {
  switch (r.kind) {
    case 'species':
      return SPECIES[r.id].name;
    case 'tanks':
      return `Bể thứ ${r.count}`;
    case 'size':
      return `Bể ${r.litres} L`;
    case 'equip':
      return EQUIP[r.id].name;
    case 'buyer':
      return BUYERS[r.id].name;
    case 'staff':
      return STAFF[r.id].name;
  }
}

/** Today's price trend for a species compared with yesterday. */
function Trend({ w, f }: { w: World; f: Fish }) {
  const d = dayOf(w.lastTick);
  const today = priceFactor(w.market, f.species, d);
  const diff = today - priceFactor(w.market, f.species, d - 1);
  const pct = Math.round((today - 1) * 100);
  return (
    <span className={diff > 0.02 ? 'trend up' : diff < -0.02 ? 'trend down' : 'trend'}>
      {diff > 0.02 ? '▲' : diff < -0.02 ? '▼' : '•'} {pct > 0 ? `+${pct}` : pct}%
    </span>
  );
}

const hoursLeft = (until: number, now: number) => Math.max(0, Math.ceil((until - now) / 3_600_000));

export function App() {
  const [world, setWorld] = useState<World | null>(null);
  const [msg, setMsg] = useState('');
  const [panel, setPanel] = useState<Panel>(null);
  const [feedMode, setFeedMode] = useState(false);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const [buyer, setBuyer] = useState<BuyerKind>('cho');
  const [ask, setAsk] = useState<Record<string, string>>({});
  const prevWorld = useRef<World | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const knownIds = useRef(new Set<string>());
  const lastLevel = useRef(0);
  const worldRef = useRef(world);
  worldRef.current = world;
  // "Xem thử": every species in a throwaway tank; the real save keeps running underneath.
  const [preview, setPreview] = useState<GameState | null>(null);
  const [previewGrade, setPreviewGrade] = useState<Grade>(0);
  const [previewMutation, setPreviewMutation] = useState<Mutation | null>(null);
  const previewRef = useRef(preview);
  previewRef.current = preview;

  const allFish = (w: World) => w.tanks.flatMap((t) => t.fish);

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
          const w = starterGame(now);
          lastLevel.current = w.level;
          setWorld(w);
          setMsg('Chào mừng! Bể đã có sẵn vài chú cá.');
          return;
        }
        const hours = (now - saved.lastTick) / 3_600_000;
        const caught = advanceWorld(saved, now);
        const born = allFish(caught).filter((f) => f.parents && f.bornAt > saved.lastTick).length;
        const sick = allFish(caught).filter((f) => f.sick).length;
        if (hours >= 0.05)
          setMsg(
            `Đã mô phỏng ${Math.min(hours, RULES.maxCatchUpHours).toFixed(1)} giờ vắng mặt.${born ? ` Có ${born} cá con ra đời!` : ''}${
              sick ? ` ${sick} con đang bệnh.` : ''
            }`,
          );
        knownIds.current = new Set(allFish(caught).map((f) => f.id));
        lastLevel.current = saved.level;
        setWorld(caught);
      });
  }, []);

  // Live ticks, plus an immediate catch-up when the tab becomes visible again (laptop wake).
  useEffect(() => {
    const tick = () => setWorld((w) => (w ? advanceWorld(w, Date.now()) : w));
    const id = setInterval(tick, RULES.liveTickMs);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    if (!world) return;
    saveGame(world).catch((e) => setMsg(`Lỗi lưu: ${e.message}`));
    const prev = prevWorld.current;
    prevWorld.current = world;
    if (prev) {
      const inTanks = new Set(allFish(world).map((f) => f.id));
      const onStall = new Set(world.market.stall.map((s) => s.fish.id));
      const sold = prev.market.stall.filter((s) => !onStall.has(s.fish.id) && !inTanks.has(s.fish.id));
      if (sold.length) setMsg(`Quầy vừa bán ${sold.length} con: +${sold.reduce((a, s) => a + s.price, 0)} xu.`);
      if (prev.market.staff.length && !world.market.staff.length && prev.market.wageDust > 0 && world.market.wageDust === 0)
        setMsg('Không đủ tiền trả lương, nhân viên đã nghỉ việc.');
      if (prev.market.contract && !world.market.contract && world.market.rep < prev.market.rep)
        setMsg('Hợp đồng xuất khẩu quá hạn: mất uy tín.');
      if (!prev.market.contract && world.market.contract) setMsg('Có hợp đồng xuất khẩu mới!');
    }
    // level-ups beat every other announcement
    if (world.level > lastLevel.current) {
      const got = rewardsBetween(lastLevel.current, world.level).map(rewardText);
      lastLevel.current = world.level;
      setMsg(`Lên cấp ${world.level}!${got.length ? ` Mở khóa: ${got.join(', ')}.` : ''}`);
      knownIds.current = new Set(allFish(world).map((f) => f.id));
      return;
    }
    // announce fry born while playing
    const fish = allFish(world);
    const fresh = fish.filter((f) => !knownIds.current.has(f.id));
    knownIds.current = new Set(fish.map((f) => f.id));
    const fry = fresh.filter((f) => f.parents);
    if (fry.length) {
      const f = fry[fry.length - 1];
      const mutant = fry.find((x) => x.mutation);
      if (mutant) setMsg(`Đột biến hiếm! ${SPECIES[mutant.species].name} ${MUTATION_NAME[mutant.mutation!]} vừa ra đời!`);
      else setMsg(`${SPECIES[f.species].name} vừa đẻ cá con · hạng ${GRADE_NAME[gradeOf(f)]}!`);
    }
  }, [world]);

  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(''), 4000);
    return () => clearTimeout(id);
  }, [msg]);

  /** Run an action on the tank on screen. */
  const act = useCallback((fn: (s: GameState) => ActionResult, okMsg = '', xp = 0) => {
    const w = worldRef.current;
    if (!w) return;
    const r = actOn(advanceWorld(w, Date.now()), fn, xp);
    worldRef.current = r.world;
    setWorld(r.world);
    setMsg(r.ok ? okMsg : r.error!);
  }, []);

  /** Run an action on the whole world (tanks, moving fish). */
  const actW = useCallback((fn: (w: World) => WorldResult, okMsg = '') => {
    const w = worldRef.current;
    if (!w) return;
    const r = fn(advanceWorld(w, Date.now()));
    worldRef.current = r.world;
    setWorld(r.world);
    setMsg(r.ok ? okMsg : r.error);
  }, []);

  const onSprinkle = useCallback(() => {
    const p = previewRef.current;
    if (p) return pinchFor(p.fish.length); // free food in preview
    const w = worldRef.current;
    if (!w) return null;
    const r = sprinkle(view(w));
    if (!r.ok) {
      setMsg(r.error);
      setFeedMode(false);
      return null;
    }
    const next = merge(w, w.active, r.state);
    worldRef.current = next;
    setWorld(next);
    return r.pinch ?? null;
  }, []);

  const update = useCallback((fn: (s: GameState) => GameState) => {
    if (previewRef.current) setPreview((p) => (p ? fn(p) : p));
    else setWorld((w) => (w ? merge(w, w.active, fn(view(w))) : w));
  }, []);
  const onEat = useCallback((id: string, f: number) => update((s) => eatPellet(s, id, f)), [update]);
  const onSettle = useCallback((v: number) => update((s) => settlePellet(s, v)), [update]);
  const onPeck = useCallback((id: string, v: number) => update((s) => peckLeftover(s, id, v)), [update]);
  const onHover = useCallback((id: string | null, x: number, y: number) => setHover(id ? { id, x, y } : null), []);

  // Clicking a mussel harvests its pearl when ready (puffers puff up on their own in the scene).
  const onTap = useCallback((id: string) => {
    const p = previewRef.current;
    const w = worldRef.current;
    const s = p ?? (w && view(w));
    // a clump of decorative moss: trim it when fully grown
    const moss = !p && s?.decor.find((d) => d.id === id);
    if (w && moss) {
      let coins = 0;
      act((st) => {
        const r = trimMoss(st, id);
        coins = r.coins ?? 0;
        return r;
      });
      if (coins) setMsg(`Đã tỉa ${DECOR[moss.kind].name}: +${coins} xu.`);
      return;
    }
    const f = s?.fish.find((x) => x.id === id);
    if (!s || !f || !isMussel(f)) return;
    if (!pearlReady(f)) {
      setMsg(`Ngọc đang kết: ${Math.floor((f.pearl ?? 0) * 100)}%`);
      return;
    }
    if (p) {
      const r = harvestPearl(p, id);
      if (!r.ok) return setMsg(r.error);
      setPreview(r.state);
      return setMsg(`Thu hoạch ngọc trai ${PEARL_NAME[r.quality!]}: +${r.coins} xu! (xem thử)`);
    }
    let got: ReturnType<typeof harvestPearl> | null = null;
    act((st) => (got = harvestPearl(st, id)));
    const g = got as ReturnType<typeof harvestPearl> | null;
    if (g?.ok) setMsg(`Thu hoạch ngọc trai ${PEARL_NAME[g.quality!]}: +${g.coins} xu!`);
  }, [act]);

  if (!world) return <p className="loading">Đang tải…</p>;

  const state = view(world);
  const used = capacityUsed(state);
  const vacuumWait = Math.ceil((vacuumReadyAt(state) - state.lastTick) / 60_000);
  const shown = preview ?? state;
  const hovered = hover && shown.fish.find((f) => f.id === hover.id);
  const hoveredMoss = hover && !preview && state.decor.find((d) => d.id === hover.id);
  const scrubWait = Math.ceil((scrubReadyAt(state) - state.lastTick) / 60_000);
  const adults = state.fish.filter((f) => stageOf(f) === 'adult').length;
  const sickHere = state.fish.filter((f) => f.sick).length;
  const medLeft = Math.ceil(((state.tank.medicatedUntil ?? 0) - state.lastTick) / 3_600_000);
  const lvl = world.level;
  const xpInto = world.xp - xpForLevel(lvl);
  const xpPct = lvl >= MAX_LEVEL ? 100 : (xpInto / xpToNext(lvl)) * 100;
  const toggle = (p: Panel) => {
    setFeedMode(false);
    setPanel((cur) => (cur === p ? null : p));
  };

  const doExport = () => {
    const blob = new Blob([exportSave(world)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `aquarium-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const doImport = async (file: File) => {
    try {
      const w = importSave(await file.text());
      lastLevel.current = w.level;
      setWorld(advanceWorld(w, Date.now()));
      setMsg('Đã nhập save.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const upTo = nextSize(world);
  const nextRewards: [number, Reward[]][] = [];
  for (let l = lvl + 1; l <= MAX_LEVEL && nextRewards.length < 5; l++) if (LEVEL_REWARDS[l].length) nextRewards.push([l, LEVEL_REWARDS[l]]);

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
          <CoinIcon /> {world.coins}
        </span>
        {world.level >= buyerLevel('tiem') && (
          <span className="chip" title="Uy tín: giá tốt hơn và nhiều khách hơn">
            Uy tín {Math.floor(world.market.rep)}
          </span>
        )}
        <span className="chip level" title={lvl >= MAX_LEVEL ? 'Cấp tối đa' : `${xpInto}/${xpToNext(lvl)} EXP`}>
          Cấp {lvl}
          <span className="xp">
            <div style={{ width: `${xpPct}%` }} />
          </span>
        </span>
      </div>
      {!preview && world.tanks.length > 1 && (
        <div className="tabs">
          {world.tanks.map((t, i) => (
            <button
              key={i}
              className={i === world.active ? 'sel' : ''}
              onClick={() => {
                setFeedMode(false);
                setHover(null);
                setWorld({ ...world, active: i });
              }}
            >
              {tankName(i)} · {t.tank.litres} L{t.fish.some((f) => f.sick) && <span className="sick-dot" title="Có cá bệnh" />}
            </button>
          ))}
        </div>
      )}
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
          <span className="badge">{preview ? '∞' : world.food}</span>
        </button>
        {!preview && (
        <>
        <button className={panel === 'clean' ? 'icon-btn on' : 'icon-btn'} title="Chăm bể" onClick={() => toggle('clean')}>
          <CleanIcon />
          {sickHere > 0 && <span className="badge sick">{sickHere}</span>}
        </button>
        <button className={panel === 'shop' ? 'icon-btn on' : 'icon-btn'} title="Mua" onClick={() => toggle('shop')}>
          <ShopIcon />
        </button>
        <button className={panel === 'sell' ? 'icon-btn on' : 'icon-btn'} title="Bán" onClick={() => toggle('sell')}>
          <SellIcon />
          {adults > 0 && <span className="badge">{adults}</span>}
        </button>
        <button className={panel === 'tanks' ? 'icon-btn on' : 'icon-btn'} title="Bể & thiết bị" onClick={() => toggle('tanks')}>
          <TankIcon />
        </button>
        </>
        )}
      </nav>

      {panel === 'clean' && (
        <div className="panel">
          <h2>Chăm bể <span className="muted">· {tankName(world.active)}</span></h2>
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
          {used >= state.tank.capacity && (
            <p className="warn-text small-note">
              Bể đã đầy ({used}/{state.tank.capacity} chỗ): cá sẽ không đẻ thêm. Bán bớt, chuyển sang bể khác hoặc nâng bể.
            </p>
          )}
          {state.tank.leftoverFood > 0.01 && <p className="muted">Thức ăn thừa dưới đáy: {state.tank.leftoverFood.toFixed(2)} phần</p>}
          <div className="row">
            <button onClick={() => act(waterChange, 'Đã thay 30% nước.', XP_CARE)}>Thay 30% nước · {RULES.waterChangeCost} xu</button>
            <button disabled={vacuumWait > 0} onClick={() => act(vacuum, 'Đã hút sỏi.', XP_CARE)}>
              Hút sỏi{vacuumWait > 0 ? ` (${vacuumWait} ph)` : ''}
            </button>
            <button disabled={scrubWait > 0 || state.tank.algae < 1} onClick={() => act(scrubGlass, 'Đã chà kính.', XP_CARE)}>
              Chà kính{scrubWait > 0 ? ` (${scrubWait} ph)` : ''}
            </button>
          </div>
          <h3>Sức khỏe đàn cá</h3>
          <p className="muted small-note">
            {sickHere
              ? `${sickHere} con đang bệnh: không lớn, không đẻ, bán nửa giá. Cá không chết nhưng bệnh dễ lây.`
              : 'Cả bể khỏe mạnh. Nước bẩn, cá đói và cá yếu dễ sinh bệnh.'}
            {medLeft > 0 && ` Thuốc còn bảo vệ ${medLeft} giờ.`}
          </p>
          <div className="row">
            <button disabled={!sickHere && medLeft > 0} onClick={() => act(treatTank, sickHere ? `Đã chữa khỏi ${sickHere} con.` : 'Đã thả thuốc phòng bệnh.', XP_CARE)}>
              {sickHere ? 'Chữa bệnh cả bể' : 'Thả thuốc phòng bệnh'} · {MEDICINE_PRICE} xu
            </button>
          </div>
          <p className="muted small-note">Ốc gặm rêu hại suốt ngày đêm. Nước bẩn thì rêu mọc nhanh.</p>
        </div>
      )}

      {panel === 'shop' && (
        <div className="panel wide">
          <h2>
            Cửa hàng <span className="muted">· {tankName(world.active)} · sức chứa {used}/{state.tank.capacity}</span>
            {used >= state.tank.capacity && <span className="warn-text"> · bể đầy, cá không đẻ được</span>}
          </h2>
          <div className="shop">
            <button className="card" onClick={() => act(buyFood, 'Đã mua thức ăn.')}>
              <div className="food-thumb">
                <FeedIcon />
              </div>
              <b>Hộp thức ăn</b>
              <small>{RULES.foodBoxFeedings} lần cho ăn · dùng chung mọi bể</small>
              <span className="price">{RULES.foodBoxPrice} xu</span>
            </button>
            {(Object.keys(DECOR) as DecorKind[]).map((k) => (
              <button
                key={k}
                className="card"
                disabled={world.coins < DECOR[k].price || state.decor.length >= DECOR_SLOTS}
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
              .sort((a, b) => Math.max(0, speciesLevel(a.id)) - Math.max(0, speciesLevel(b.id)))
              .map((sp) => {
                if (!world.unlocked.includes(sp.id)) {
                  return (
                    <button key={sp.id} className="card locked" disabled>
                      <img src={thumbnail(sp.id, sp.randomTail ? '#9b59ff' : undefined)} alt="" />
                      <b>{sp.name}</b>
                      <small>
                        giống {sp.seedPrice} · bán {sp.basePrice} · {sp.capacity} chỗ
                      </small>
                      <span className="price">🔒 Cấp {speciesLevel(sp.id)}</span>
                    </button>
                  );
                }
                const cant = world.coins < sp.seedPrice || used + sp.capacity > state.tank.capacity;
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
        <div className="panel wide">
          <h2>
            Bán cá <span className="muted">· {tankName(world.active)}</span>
          </h2>
          <div className="buyers">
            {BUYER_KINDS.map((b) => (
              <button
                key={b}
                className={buyer === b ? 'sel' : ''}
                disabled={!buyerOpen(world, b)}
                title={buyerOpen(world, b) ? BUYERS[b].desc : `Mở ở cấp ${buyerLevel(b)}`}
                onClick={() => setBuyer(b)}
              >
                {BUYERS[b].name}
                {!buyerOpen(world, b) && ` 🔒${buyerLevel(b)}`}
                {b === 'quay' && world.market.stall.length > 0 && ` (${world.market.stall.length})`}
                {b === 'xuat-khau' && world.market.contract && ' •'}
              </button>
            ))}
          </div>
          <p className="muted small-note">{BUYERS[buyer].desc} Giá chợ đổi mỗi ngày; cá bệnh chỉ bán được nửa giá.</p>

          {buyer === 'xuat-khau' ? (
            world.market.contract ? (
              <div className="contract">
                <img src={thumbnail(world.market.contract.species)} alt="" />
                <span>
                  <b>
                    {world.market.contract.count} con {SPECIES[world.market.contract.species].name} trưởng thành, khỏe
                  </b>
                  <small>
                    Đã giao {world.market.contract.delivered}/{world.market.contract.count} · còn{' '}
                    {hoursLeft(world.market.contract.due, world.lastTick)} giờ · thưởng {world.market.contract.reward} xu
                  </small>
                  <Bar value={(world.market.contract.delivered / world.market.contract.count) * 100} warn={0} />
                </span>
                <button
                  onClick={() => {
                    const r = deliver(advanceWorld(world, Date.now()));
                    setWorld(r.world);
                    setMsg(r.ok ? (r.done ? `Hoàn thành hợp đồng: +${r.coins} xu!` : `Đã giao ${r.sent} con.`) : r.error);
                  }}
                >
                  Giao từ bể này
                </button>
              </div>
            ) : (
              <p className="muted">Chưa có đơn hàng. Mỗi ngày có tối đa một hợp đồng mới; trễ hạn sẽ mất uy tín.</p>
            )
          ) : (
            <>
              {buyer === 'quay' && (
                <>
                  <h3>
                    Đang bày {world.market.stall.length}/{STALL_SLOTS}
                  </h3>
                  {world.market.stall.length === 0 && <p className="muted small-note">Chưa bày con nào.</p>}
                  <ul className="sell">
                    {world.market.stall.map((it, i) => (
                      <li key={it.fish.id}>
                        <img src={thumbnail(it.fish.species, it.fish.tailColour)} style={it.fish.mutation ? { filter: MUTATION_CSS[it.fish.mutation] } : undefined} alt="" />
                        <span>
                          <FishName f={it.fish} />
                          <small>
                            Giá {it.price} xu · khách thấy đáng {stallFair(world, it.fish)} xu · ~
                            {Math.round(Math.min(100, stallChancePerHour(world, it.fish, it.price) * 100))}%/giờ
                          </small>
                        </span>
                        <button onClick={() => actW((w) => unlist(w, i), 'Đã thu về bể.')}>Thu về</button>
                      </li>
                    ))}
                  </ul>
                  <h3>Cá trong bể</h3>
                </>
              )}
              {state.fish.length === 0 && <p className="muted">Bể trống.</p>}
              <ul className="sell">
                {[...state.fish]
                  .sort((a, b) => sellPrice(b) - sellPrice(a))
                  .map((f) => {
                    const sp = SPECIES[f.species];
                    const o = buyer === 'quay' ? null : offer(world, f, buyer);
                    const fair = stallFair(world, f);
                    return (
                      <li key={f.id}>
                        <img src={thumbnail(f.species, f.tailColour)} style={f.mutation ? { filter: MUTATION_CSS[f.mutation] } : undefined} alt="" />
                        <span>
                          <FishName f={f} />
                          <small>
                            {STAGE_NAME[stageOf(f)]} · {(f.growth * 100).toFixed(0)}%
                            {stageOf(f) !== 'adult' && ` · lớn bán ${adultPrice(f)} xu`} · <Trend w={world} f={f} />
                          </small>
                        </span>
                        {world.tanks.length > 1 && (
                          <select
                            value=""
                            title="Chuyển sang bể khác"
                            onChange={(e) => actW((w) => moveFish(w, f.id, Number(e.target.value)), `Đã chuyển ${sp.name}.`)}
                          >
                            <option value="" disabled>
                              Chuyển…
                            </option>
                            {world.tanks.map((_, i) =>
                              i === world.active ? null : (
                                <option key={i} value={i}>
                                  {tankName(i)}
                                </option>
                              ),
                            )}
                          </select>
                        )}
                        {pearlReady(f) && <button onClick={() => onTap(f.id)}>Thu ngọc</button>}
                        {buyer === 'quay' ? (
                          <>
                            <input
                              className="ask"
                              type="number"
                              min={1}
                              value={ask[f.id] ?? String(fair)}
                              onChange={(e) => setAsk({ ...ask, [f.id]: e.target.value })}
                            />
                            <button
                              disabled={world.market.stall.length >= STALL_SLOTS}
                              onClick={() => actW((w) => listOnStall(w, f.id, Number(ask[f.id] ?? fair)), `Đã bày ${sp.name} lên quầy.`)}
                            >
                              Bày bán
                            </button>
                          </>
                        ) : o && 'price' in o ? (
                          <button onClick={() => actW((w) => sellTo(w, f.id, buyer), `Đã bán ${sp.name}: +${o.price} xu.`)}>{o.price} xu</button>
                        ) : (
                          <span className="why">{o && 'why' in o ? o.why : ''}</span>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </>
          )}
        </div>
      )}

      {panel === 'tanks' && (
        <div className="panel">
          <h2>
            Bể & thiết bị <span className="muted">· {tankName(world.active)} · {state.tank.litres} L · {state.tank.capacity} chỗ</span>
          </h2>
          <div className="row">
            {upTo ? (
              <button
                disabled={upTo > maxLitresAt(lvl) || world.coins < SIZE_PRICE[upTo]}
                onClick={() => actW((w) => upgradeTank(w), `Đã nâng lên bể ${upTo} L.`)}
              >
                Nâng lên {upTo} L · {upTo > maxLitresAt(lvl) ? `🔒 cấp cao hơn` : `${SIZE_PRICE[upTo]} xu`}
              </button>
            ) : (
              <span className="muted">Bể đã lớn nhất (500 L).</span>
            )}
            {world.tanks.length < MAX_TANKS && (
              <button
                disabled={world.tanks.length >= maxTanksAt(lvl) || world.coins < NEW_TANK_PRICE[world.tanks.length]}
                onClick={() => actW(buyTank, `Đã mua ${tankName(world.tanks.length)}.`)}
              >
                Mua bể mới (40 L) ·{' '}
                {world.tanks.length >= maxTanksAt(lvl) ? '🔒 cấp cao hơn' : `${NEW_TANK_PRICE[world.tanks.length]} xu`}
              </button>
            )}
          </div>
          <h3>Thiết bị của bể này</h3>
          <ul className="equip">
            {EQUIP_KINDS.map((e) => {
              const need = equipLevel(e);
              const have = hasEquip(state.tank, e);
              return (
                <li key={e}>
                  <span>
                    <b>{EQUIP[e].name}</b>
                    <small>{EQUIP[e].desc}</small>
                  </span>
                  {have ? (
                    <span className="done">Đã lắp</span>
                  ) : lvl < need ? (
                    <span className="muted">🔒 Cấp {need}</span>
                  ) : (
                    <button
                      disabled={world.coins < EQUIP[e].price}
                      onClick={() => act((s) => buyEquip(s, e), `Đã lắp ${EQUIP[e].name}.`)}
                    >
                      {EQUIP[e].price} xu
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <h3>Nhân viên <span className="muted">· trả lương mỗi ngày, làm cho mọi bể</span></h3>
          <ul className="equip">
            {STAFF_KINDS.map((k) => {
              const need = staffLevel(k);
              const have = world.market.staff.includes(k);
              return (
                <li key={k}>
                  <span>
                    <b>{STAFF[k].name}</b>
                    <small>
                      {STAFF[k].desc} · {STAFF[k].wage} xu/ngày
                    </small>
                  </span>
                  {lvl < need ? (
                    <span className="muted">🔒 Cấp {need}</span>
                  ) : have ? (
                    <button onClick={() => actW((w) => fire(w, k), `${STAFF[k].name} đã nghỉ.`)}>Cho nghỉ</button>
                  ) : (
                    <button onClick={() => actW((w) => hire(w, k), `Đã thuê ${STAFF[k].name}.`)}>Thuê</button>
                  )}
                </li>
              );
            })}
          </ul>
          <h3>
            Cấp {lvl}
            {lvl < MAX_LEVEL && <span className="muted"> · {xpInto}/{xpToNext(lvl)} EXP</span>}
          </h3>
          <p className="muted small-note">Kiếm EXP bằng cách bán cá, thu ngọc, cá đẻ con, cho ăn và chăm bể.</p>
          <ul className="road">
            {nextRewards.map(([l, rs]) => (
              <li key={l}>
                <b>Cấp {l}</b> {rs.map(rewardText).join(', ')}
              </li>
            ))}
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
              <>
                <button onClick={() => setWorld({ ...world, coins: world.coins + 500 })}>+500 xu (dev)</button>
                <button onClick={() => setWorld(applyLevelUps({ ...world, xp: xpForLevel(Math.min(MAX_LEVEL, levelOf(world.xp) + 1)) }))}>
                  +1 cấp (dev)
                </button>
              </>
            )}
            <button onClick={() => fileRef.current?.click()}>Nhập save</button>
            <button
              className="danger"
              onClick={() => {
                if (confirm('Xóa toàn bộ tiến trình và chơi lại?')) {
                  const w = starterGame(Date.now());
                  lastLevel.current = w.level;
                  setWorld(w);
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
          {hovered.sick && <small className="warn-text">Đang bệnh: ngừng lớn, bán nửa giá. Chữa ở bảng Chăm bể.</small>}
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
          {!preview && (
            <small className={breedBlocker(state, hovered) ? '' : 'ok-text'}>
              {breedBlocker(state, hovered) ? `Chưa đẻ: ${breedBlocker(state, hovered)}` : 'Sẵn sàng đẻ con'}
            </small>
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
