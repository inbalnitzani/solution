import React, { useState, useEffect, useRef, useCallback } from "react";
import { ClipboardList, AlertTriangle, Zap } from "lucide-react";

const fmt = (n) => {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(2) + "K";
  return Math.floor(n).toLocaleString();
};

const MANIFEST_LINES = [
  "MANIFEST // ROUTING ORDER NO. 7741-B — CLASSIFIED",
  "Component classification: Coupling Hardware & Sealant Units, Type IV",
  "Destination: Special Resettlement Transport, Eastern Rail Network",
  "End use, couplings: fixed-rail consignment cars. Interior release mechanisms omitted per spec §12.4.",
  "End use, sealant units: chamber door gaskets, airtight rated. Final assembly site classified.",
  "Remarks from oversight: \"The hand that builds the part is not told what the part is for. This is by design.\"",
  "Throughput logged this session is reclassified below as: Lives Cost.",
];

const UPGRADE_DEFS = [
  { key: "miner", name: "Auto-Miner", baseCost: 200, growth: 1.18, rate: 15 },
  { key: "smelter", name: "Smelter", baseCost: 1200, growth: 1.2, rate: 60 },
  { key: "assembler", name: "Assembly Bot", baseCost: 6000, growth: 1.22, rate: 220 },
];

export default function SolutionFactory() {
  const [raw, setRaw] = useState(0);
  const [steel, setSteel] = useState(0);
  const [units, setUnits] = useState(0);
  const [multiplier, setMultiplier] = useState(1);
  const [owned, setOwned] = useState({ miner: 0, smelter: 0, assembler: 0 });
  const [floaters, setFloaters] = useState([]);
  const [overdriveReady, setOverdriveReady] = useState(false);
  const [overdriveActive, setOverdriveActive] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [manifestVisible, setManifestVisible] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [revealStep, setRevealStep] = useState(0);
  const [locked, setLocked] = useState(false);
  const [extractorPunch, setExtractorPunch] = useState(false);
  const [extractorFlash, setExtractorFlash] = useState(false);
  const [overdriveFlash, setOverdriveFlash] = useState(false);
  const [flashKey, setFlashKey] = useState(null);
  const [poppedKey, setPoppedKey] = useState(null);
  const [rawPop, setRawPop] = useState(false);
  const [smelterFlare, setSmelterFlare] = useState(false);
  const [beltItems, setBeltItems] = useState([]);

  const floaterId = useRef(0);
  const beltItemId = useRef(0);
  const totalOwned = owned.miner + owned.smelter + owned.assembler;

  // master timer
  useEffect(() => {
    if (locked) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [locked]);

  // unlock manifest icon at 45s OR 10k final units
  useEffect(() => {
    if (!manifestVisible && (elapsed >= 45 || units >= 10000)) {
      setManifestVisible(true);
    }
  }, [elapsed, units, manifestVisible]);

  // unlock overdrive after 15s + at least 2 upgrades owned
  useEffect(() => {
    if (!overdriveReady && elapsed >= 15 && totalOwned >= 2) {
      setOverdriveReady(true);
    }
  }, [elapsed, totalOwned, overdriveReady]);

  // production loop
  useEffect(() => {
    if (locked) return;
    const mult = (overdriveActive ? 10 : 1) * multiplier;
    const interval = setInterval(() => {
      const minerOut = owned.miner * UPGRADE_DEFS[0].rate * 0.1 * mult;
      const smelterOut = owned.smelter * UPGRADE_DEFS[1].rate * 0.1 * mult;
      setRaw((r) => r + minerOut);
      setSteel((prevSteel) => {
        const afterSmelt = prevSteel + smelterOut;
        const assembleConsume = Math.min(afterSmelt, owned.assembler * 0.5 * 0.1 * mult);
        const assemblerOut = assembleConsume > 0 ? owned.assembler * UPGRADE_DEFS[2].rate * 0.1 * mult : 0;
        if (assemblerOut > 0) setUnits((u) => u + assemblerOut);
        return afterSmelt - assembleConsume;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [owned, multiplier, overdriveActive, locked]);

  // conveyor belt item spawner — speeds up with more machines owned
  useEffect(() => {
    if (locked) return;
    const spawnRate = Math.max(700, 1800 - totalOwned * 120);
    const spawner = setInterval(() => {
      const id = beltItemId.current++;
      const shape = ["box", "gear", "widget"][Math.floor(Math.random() * 3)];
      const travelMs = 3200;
      setBeltItems((arr) => [...arr, { id, shape, spawnedAt: Date.now(), travelMs }]);
      setTimeout(() => {
        setBeltItems((arr) => arr.filter((it) => it.id !== id));
      }, travelMs);
    }, spawnRate);
    return () => clearInterval(spawner);
  }, [locked, totalOwned]);

  const spawnFloat = useCallback((text, color) => {
    const id = floaterId.current++;
    const x = 30 + Math.random() * 40;
    setFloaters((arr) => [...arr, { id, text, color, x }]);
    setTimeout(() => setFloaters((arr) => arr.filter((f) => f.id !== id)), 1000);
  }, []);

  const handleExtract = () => {
    if (locked) return;
    const gain = 100 * multiplier * (overdriveActive ? 10 : 1);
    setRaw((r) => r + gain);
    setExtractorPunch(true);
    setExtractorFlash(true);
    setTimeout(() => setExtractorPunch(false), 150);
    setTimeout(() => setExtractorFlash(false), 200);
    spawnFloat(`+${fmt(gain)}`, "text-orange-500");
  };

  const handleSmelterClick = () => {
    if (locked) return;
    if (raw < 10) {
      spawnFloat("need 10 raw!", "text-slate-400");
      return;
    }
    setRaw((r) => r - 10);
    setSteel((s) => s + 1);
    setSmelterFlare(true);
    setTimeout(() => setSmelterFlare(false), 250);
    spawnFloat("-10", "text-sky-500");
    setTimeout(() => spawnFloat("+1 steel", "text-emerald-500"), 120);
  };

  const collectBeltItem = (id) => {
    if (locked) return;
    setBeltItems((arr) => arr.map((it) => (it.id === id ? { ...it, collected: true } : it)));
    const bonus = 5 * (overdriveActive ? 10 : 1);
    setUnits((u) => u + bonus);
    spawnFloat(`+${bonus} units!`, "text-fuchsia-500");
    setTimeout(() => {
      setBeltItems((arr) => arr.filter((it) => it.id !== id));
    }, 220);
  };

  const upgradeCost = (def) => Math.ceil(def.baseCost * Math.pow(def.growth, owned[def.key]));

  const buyUpgrade = (def) => {
    if (locked) return;
    const cost = upgradeCost(def);
    if (raw < cost) return;
    setRaw((r) => r - cost);
    setOwned((o) => ({ ...o, [def.key]: o[def.key] + 1 }));
    setMultiplier((m) => Math.min(20, m + 0.15));
    setFlashKey(def.key);
    setPoppedKey(def.key);
    setTimeout(() => setFlashKey((k) => (k === def.key ? null : k)), 200);
    setTimeout(() => setPoppedKey((k) => (k === def.key ? null : k)), 450);
  };

  const triggerOverdrive = () => {
    if (locked || overdriveActive || !overdriveReady) return;
    setOverdriveActive(true);
    setOverdriveFlash(true);
    setTimeout(() => setOverdriveFlash(false), 250);
    spawnFloat("OVERDRIVE!", "text-fuchsia-400");
    setTimeout(() => setOverdriveActive(false), 5000);
  };

  const confirmInspect = () => {
    setShowWarning(false);
    setLocked(true);
    setUnits((u) => Math.max(0, u - 5000));
    setMultiplier(0);
    setOverdriveActive(false);
    setTimeout(() => {
      setRevealed(true);
      setRevealStep(1);
    }, 500);
  };

  useEffect(() => {
    if (!revealed || revealStep >= MANIFEST_LINES.length) return;
    const t = setTimeout(() => setRevealStep((s) => s + 1), 1800);
    return () => clearTimeout(t);
  }, [revealed, revealStep]);

  return (
    <div
      className={`min-h-screen w-full font-sans transition-all duration-700 ${
        revealed ? "bg-black" : overdriveActive ? "bg-gradient-to-br from-fuchsia-900 via-indigo-900 to-black" : "bg-gradient-to-br from-sky-100 via-amber-50 to-emerald-50"
      }`}
    >
      <GlobalStyles />

      {!revealed ? (
        <div className="max-w-5xl mx-auto p-4 flex flex-col gap-4">
          <TopBar raw={raw} steel={steel} units={units} multiplier={multiplier} overdriveActive={overdriveActive} poppedKey={poppedKey} />

          <div className="grid grid-cols-1 md:grid-cols-[1fr_260px] gap-4">
            <FactoryFloor
              raw={raw}
              onExtract={handleExtract}
              extractorPunch={extractorPunch}
              extractorFlash={extractorFlash}
              owned={owned}
              poppedKey={poppedKey}
              floaters={floaters}
              overdriveActive={overdriveActive}
              manifestVisible={manifestVisible}
              onManifestClick={() => setShowWarning(true)}
              onSmelterClick={handleSmelterClick}
              smelterFlare={smelterFlare}
              beltItems={beltItems}
              onCollectItem={collectBeltItem}
              locked={locked}
            />

            <Dock
              owned={owned}
              raw={raw}
              upgradeCost={upgradeCost}
              buyUpgrade={buyUpgrade}
              flashKey={flashKey}
              poppedKey={poppedKey}
              overdriveReady={overdriveReady}
              overdriveActive={overdriveActive}
              overdriveFlash={overdriveFlash}
              triggerOverdrive={triggerOverdrive}
            />
          </div>
        </div>
      ) : (
        <RevealScreen step={revealStep} livesCost={Math.round(units) + 5000} />
      )}

      {showWarning && <WarningModal onCancel={() => setShowWarning(false)} onConfirm={confirmInspect} />}
    </div>
  );
}

function GlobalStyles() {
  return (
    <style>{`
      @keyframes floatUpBig { 0% { opacity:1; transform: translateY(0) scale(0.8); } 30% { transform: translateY(-10px) scale(1.2); } 100% { opacity:0; transform: translateY(-70px) scale(1); } }
      @keyframes punch { 0% { transform: scale(1) rotate(0deg); } 40% { transform: scale(0.82) rotate(-6deg); } 100% { transform: scale(1) rotate(0deg); } }
      @keyframes bounceLoop { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
      @keyframes beltMove { to { stroke-dashoffset: -200; } }
      @keyframes beltMoveFast { to { stroke-dashoffset: -400; } }
      @keyframes pulseGlow { 0%,100% { filter: drop-shadow(0 0 4px rgba(251,146,60,0.5)); } 50% { filter: drop-shadow(0 0 16px rgba(251,146,60,0.9)); } }
      @keyframes manifestIn { 0% { opacity:0; transform: scale(0.5) translateY(10px); } 100% { opacity:1; transform: scale(1) translateY(0); } }
      @keyframes spinFast { to { transform: rotate(360deg); } }
      @keyframes flicker { 0%,100% { opacity:1; } 45% { opacity:0.85; } 50% { opacity:0.4; } 55% { opacity:0.9; } }
      @keyframes clickFlash { 0% { box-shadow: 0 0 0 0 rgba(255,255,255,0.9), inset 0 0 0 0 rgba(255,255,255,0.9); } 30% { box-shadow: 0 0 0 6px rgba(255,255,255,0.6), inset 0 0 24px rgba(255,255,255,0.5); } 100% { box-shadow: 0 0 0 0 rgba(255,255,255,0), inset 0 0 0 0 rgba(255,255,255,0); } }
      @keyframes purchasePop { 0% { transform: scale(1); } 35% { transform: scale(1.35) rotate(-4deg); } 60% { transform: scale(0.92) rotate(3deg); } 100% { transform: scale(1) rotate(0deg); } }
      @keyframes badgePop { 0% { transform: scale(1); background-color: rgba(255,255,255,0.15); } 40% { transform: scale(1.5); background-color: rgba(253,224,71,0.9); } 100% { transform: scale(1); background-color: rgba(0,0,0,0.15); } }
      .click-flash { animation: clickFlash 0.25s ease-out; }
      .purchase-pop { animation: purchasePop 0.45s cubic-bezier(.34,1.56,.64,1); }
      .badge-pop { animation: badgePop 0.45s ease-out; }
      .belt-line { stroke-dasharray: 16 10; animation: beltMove 1.2s linear infinite; }
      .belt-line-fast { stroke-dasharray: 16 10; animation: beltMoveFast 0.25s linear infinite; }
      @keyframes travelBelt { from { left: -40px; } to { left: 100%; } }
      @keyframes furnaceFlare { 0% { filter: drop-shadow(0 0 4px rgba(251,146,60,0.5)); } 40% { filter: drop-shadow(0 0 30px rgba(253,224,71,1)) brightness(1.4); } 100% { filter: drop-shadow(0 0 4px rgba(251,146,60,0.5)); } }
      @keyframes popOut { 0% { opacity:1; transform: translateY(-50%) scale(1); } 100% { opacity:0; transform: translateY(-50%) scale(1.8); } }
    `}</style>
  );
}

/* ---------------- TOP BAR ---------------- */

function TopBar({ raw, steel, units, multiplier, overdriveActive, poppedKey }) {
  return (
    <div className="flex flex-wrap gap-3 justify-center sm:justify-between">
      <Pill label="Raw Materials" value={fmt(raw)} from="from-sky-400" to="to-sky-500" text="text-white" />
      <Pill label="Steel" value={fmt(steel)} from="from-slate-400" to="to-slate-500" text="text-white" />
      <Pill label="Final Units" value={fmt(units)} from="from-emerald-400" to="to-emerald-500" text="text-white" />
      <Pill
        label="Efficiency"
        value={`x${multiplier.toFixed(1)}${overdriveActive ? " 🔥10x" : ""}`}
        from={overdriveActive ? "from-fuchsia-400" : "from-orange-400"}
        to={overdriveActive ? "to-purple-500" : "to-orange-500"}
        text="text-white"
        popped={!!poppedKey}
      />
    </div>
  );
}

function Pill({ label, value, from, to, text, popped }) {
  return (
    <div className={`bg-gradient-to-r ${from} ${to} ${text} rounded-full px-5 py-2 shadow-lg shadow-black/10 flex items-center gap-2 min-w-[160px] justify-center ${popped ? "purchase-pop" : ""}`}>
      <span className="text-[10px] uppercase tracking-wide opacity-80">{label}</span>
      <span className="font-extrabold text-base tabular-nums">{value}</span>
    </div>
  );
}

/* ---------------- FACTORY FLOOR ---------------- */

function FactoryFloor({ raw, onExtract, extractorPunch, extractorFlash, owned, poppedKey, floaters, overdriveActive, manifestVisible, onManifestClick, onSmelterClick, smelterFlare, beltItems, onCollectItem, locked }) {
  return (
    <div className="relative bg-white/70 backdrop-blur rounded-3xl shadow-xl p-5 flex flex-col gap-4 overflow-hidden border border-white">
      <div className="flex flex-wrap gap-6 justify-center items-center relative">
        <ExtractorSVG onClick={onExtract} punch={extractorPunch} flash={extractorFlash} overdrive={overdriveActive} />
        <SmelterSVG
          active={owned.smelter > 0}
          overdrive={overdriveActive}
          popped={poppedKey === "smelter"}
          onClick={onSmelterClick}
          flare={smelterFlare}
          locked={locked}
        />

        {floaters.map((f) => (
          <span
            key={f.id}
            className={`absolute font-extrabold text-xl pointer-events-none ${f.color}`}
            style={{ left: `${f.x}%`, top: "10%", animation: "floatUpBig 1s ease-out forwards" }}
          >
            {f.text}
          </span>
        ))}

        {manifestVisible && (
          <button
            onClick={onManifestClick}
            className="absolute top-1 right-1 flex items-center justify-center w-11 h-11 rounded-full bg-zinc-800 text-amber-300 shadow-lg"
            style={{ animation: "manifestIn 0.5s ease-out forwards, bounceLoop 1.6s ease-in-out infinite 0.5s" }}
            aria-label="Shipping Manifest"
          >
            <ClipboardList className="w-5 h-5" />
          </button>
        )}
      </div>

      <ConveyorBelt overdrive={overdriveActive} items={beltItems} onCollect={onCollectItem} />
    </div>
  );
}

function ExtractorSVG({ onClick, punch, flash, overdrive }) {
  return (
    <button
      onClick={onClick}
      className={`relative rounded-full transition-transform duration-75 active:scale-90 select-none ${flash ? "click-flash" : ""}`}
      style={{ animation: punch ? "punch 0.15s ease" : "bounceLoop 1.4s ease-in-out infinite" }}
    >
      <svg viewBox="0 0 120 140" className="w-28 h-32 drop-shadow-lg">
        <rect x="20" y="110" width="80" height="14" rx="6" fill="#0ea5e9" />
        <rect x="50" y="20" width="20" height="95" rx="6" fill={overdrive ? "#d946ef" : "#fb923c"} />
        <polygon points="50,115 70,115 60,135" fill={overdrive ? "#a21caf" : "#ea580c"} />
        <circle cx="60" cy="20" r="16" fill={overdrive ? "#f0abfc" : "#fde047"} stroke="white" strokeWidth="3" />
        <text x="60" y="25" textAnchor="middle" fontSize="14" fontWeight="bold" fill="#78350f">⛏</text>
      </svg>
      <div className="text-center text-xs font-bold text-sky-700 mt-1">TAP TO MINE +100</div>
    </button>
  );
}

function SmelterSVG({ active, overdrive, popped, onClick, flare, locked }) {
  return (
    <button
      onClick={onClick}
      disabled={locked}
      className={`relative rounded-2xl transition-transform duration-75 active:scale-90 select-none ${flare ? "click-flash" : ""} ${popped ? "purchase-pop" : ""}`}
      style={{ animation: popped ? undefined : active ? "bounceLoop 1.6s ease-in-out infinite 0.3s" : "none" }}
    >
      <svg viewBox="0 0 120 140" className="w-28 h-32 drop-shadow-lg" style={{ animation: flare ? "furnaceFlare 0.25s ease-out" : active ? "pulseGlow 1.4s ease-in-out infinite" : "none" }}>
        <rect x="15" y="40" width="90" height="80" rx="14" fill="#34d399" />
        <rect x="35" y="60" width="50" height="40" rx="8" fill={overdrive ? "#f0abfc" : "#fef08a"} />
        <circle cx="60" cy="80" r={flare ? 22 : 16} fill={overdrive ? "#d946ef" : flare ? "#fde047" : "#fb923c"} opacity={active || flare ? 1 : 0.4} />
        <circle cx="60" cy="80" r={flare ? 14 : 8} fill="#fff7ed" opacity={active || flare ? 1 : 0.3} />
        <rect x="50" y="20" width="20" height="22" rx="4" fill="#10b981" />
      </svg>
      <div className="text-center text-xs font-bold text-emerald-700 mt-1">TAP TO SMELT (-10 raw)</div>
    </button>
  );
}

function ConveyorBelt({ overdrive, items, onCollect }) {
  return (
    <div className="relative h-16 rounded-2xl bg-white shadow-inner overflow-hidden border border-slate-200">
      <svg viewBox="0 0 200 36" className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
        <rect width="200" height="36" fill={overdrive ? "#1e1b4b" : "#e0f2fe"} />
        <line x1="0" y1="18" x2="200" y2="18" stroke={overdrive ? "#f0abfc" : "#fb923c"} strokeWidth="6" strokeLinecap="round" className={overdrive ? "belt-line-fast" : "belt-line"} />
      </svg>

      {items.map((item) => (
        <BeltItem key={item.id} item={item} overdrive={overdrive} onCollect={() => onCollect(item.id)} />
      ))}
    </div>
  );
}

const ITEM_ICONS = {
  box: { emoji: "📦", bg: "#fbbf24" },
  gear: { emoji: "⚙️", bg: "#94a3b8" },
  widget: { emoji: "🔩", bg: "#38bdf8" },
};

function BeltItem({ item, overdrive, onCollect }) {
  const icon = ITEM_ICONS[item.shape];
  return (
    <button
      onClick={item.collected ? undefined : onCollect}
      disabled={item.collected}
      className={`absolute top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-lg shadow-md transition-transform duration-75 ${
        item.collected ? "" : "active:scale-75 hover:scale-110"
      }`}
      style={{
        backgroundColor: icon.bg,
        left: "-40px",
        animation: item.collected
          ? "popOut 0.22s ease-out forwards"
          : `travelBelt ${item.travelMs}ms linear forwards`,
        animationPlayState: item.collected ? "paused, running" : "running",
        filter: overdrive ? "drop-shadow(0 0 8px #f0abfc)" : "none",
      }}
      aria-label={`Catch ${item.shape}`}
    >
      {icon.emoji}
    </button>
  );
}

/* ---------------- DOCK / SIDEBAR ---------------- */

function Dock({ owned, raw, upgradeCost, buyUpgrade, flashKey, poppedKey, overdriveReady, overdriveActive, overdriveFlash, triggerOverdrive }) {
  return (
    <div className="bg-white/80 backdrop-blur rounded-3xl shadow-xl p-4 flex flex-col gap-3 border border-white">
      <h2 className="text-xs font-extrabold uppercase tracking-widest text-slate-500">Automation</h2>
      {UPGRADE_DEFS.map((def) => {
        const cost = upgradeCost(def);
        const affordable = raw >= cost;
        const isFlashing = flashKey === def.key;
        const isPopped = poppedKey === def.key;
        return (
          <button
            key={def.key}
            onClick={() => buyUpgrade(def)}
            disabled={!affordable}
            className={`text-left rounded-2xl p-3 transition-all duration-75 active:scale-90 active:duration-75 ${
              affordable
                ? "bg-gradient-to-r from-emerald-400 to-sky-400 text-white shadow-md hover:scale-[1.02]"
                : "bg-slate-100 text-slate-400 cursor-not-allowed"
            } ${isFlashing ? "click-flash" : ""}`}
          >
            <div className="flex justify-between items-center text-sm font-bold">
              <span className={isPopped ? "purchase-pop inline-block" : ""}>{def.name}</span>
              <span className={`text-xs rounded-full px-2 py-0.5 ${isPopped ? "badge-pop" : "bg-black/15"}`}>
                x{owned[def.key]}
              </span>
            </div>
            <div className="text-xs mt-0.5 opacity-90">{fmt(cost)} raw materials</div>
          </button>
        );
      })}

      <div className="mt-2 pt-3 border-t border-slate-200">
        <button
          onClick={triggerOverdrive}
          disabled={!overdriveReady || overdriveActive}
          className={`w-full rounded-2xl py-4 font-extrabold text-white flex items-center justify-center gap-2 transition-all duration-75 active:scale-90 ${
            overdriveReady && !overdriveActive
              ? "bg-gradient-to-r from-fuchsia-500 via-purple-500 to-indigo-500 shadow-lg shadow-fuchsia-400/50"
              : "bg-slate-200 text-slate-400 cursor-not-allowed"
          } ${overdriveFlash ? "click-flash" : ""}`}
          style={overdriveReady && !overdriveActive ? { animation: "pulseGlow 1s ease-in-out infinite" } : {}}
        >
          <Zap className="w-5 h-5" />
          {overdriveActive ? "OVERDRIVE!" : overdriveReady ? "OVERDRIVE x10" : "OVERDRIVE (locked)"}
        </button>
      </div>
    </div>
  );
}

/* ---------------- MODAL / REVEAL ---------------- */

function WarningModal({ onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-zinc-900 border-2 border-red-600 rounded-2xl max-w-sm w-full p-6 shadow-2xl">
        <h2 className="text-red-500 font-bold text-base mb-3 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" /> WARNING
        </h2>
        <p className="text-slate-300 text-sm leading-relaxed mb-5">
          Halting production for inspection will reset <span className="text-amber-400 font-semibold">Efficiency to 0</span> and cost{" "}
          <span className="text-red-400 font-semibold">5,000 Final Units</span>. Continue?
        </p>
        <div className="flex gap-3 justify-end">
          <button onClick={onCancel} className="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium transition-colors active:scale-95">
            Cancel
          </button>
          <button onClick={onConfirm} className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-sm font-medium transition-colors active:scale-95">
            Inspect Anyway
          </button>
        </div>
      </div>
    </div>
  );
}

function RevealScreen({ step, livesCost }) {
  return (
    <div className="max-w-2xl mx-auto p-6 min-h-screen flex items-center">
      <div className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-6" style={{ animation: "flicker 4s ease-in-out infinite" }}>
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-zinc-800">
          <div>
            <div className="text-[10px] text-zinc-600 uppercase tracking-widest">Former metric: Final Units</div>
            <div className="text-xs text-zinc-400 uppercase tracking-widest">Lives Cost</div>
          </div>
          <div className="text-3xl font-bold text-zinc-300 tabular-nums">{livesCost.toLocaleString()}</div>
        </div>
        <div className="font-mono text-sm text-zinc-400 space-y-3 min-h-[200px]">
          {MANIFEST_LINES.slice(0, step).map((line, i) => (
            <p
              key={i}
              className={
                i === 0
                  ? "text-zinc-600 text-xs uppercase tracking-widest mb-2"
                  : i === MANIFEST_LINES.length - 1
                  ? "text-zinc-500 italic border-t border-zinc-800 pt-3 mt-3"
                  : "text-zinc-400"
              }
            >
              {line}
            </p>
          ))}
          {step < MANIFEST_LINES.length && <p className="text-zinc-700 text-xs animate-pulse">reading manifest…</p>}
          {step >= MANIFEST_LINES.length && (
            <p className="text-zinc-600 text-xs pt-4 border-t border-zinc-800 mt-4">
              The belt is dead still. Everything you built is still standing on the floor. Now you know what it was for.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}