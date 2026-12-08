// Isometric hero: realms on a grid send notices into one inbox.
// Packets fly on a loop; click (or Enter on) a realm to send one yourself.
// When the inbox fills, it is cleared and the deposit comes back.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Kind } from "@crier/js";
import { prefersReduced } from "./motion.tsx";

const U = 30;
const C = 0.866;
const OX = 780;
const OY = 40;
const P = (x: number, y: number, z = 0): [number, number] => [OX + (x - y) * U * C, OY + (x + y) * U * 0.5 - z * U];
const pts = (...a: [number, number][]) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

export interface SceneNotice {
  kind: Kind;
  from: string;
  title: string;
  refund: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
}

interface Sender extends Box {
  id: string;
  label: string;
  path: string;
  kind: Kind;
  top: string;
  left: string;
  right: string;
  msgs: string[];
}

export const KIND_HEX: Record<Kind, string> = { action: "#d97706", payment: "#047857", governance: "#7c3aed", info: "#2563eb" };

const SENDERS: Sender[] = [
  {
    id: "questboard", label: "questboard v3", path: "r/g1ck…/questboard/v3", kind: "action",
    x: 0.6, y: 9.4, w: 2.6, d: 2.6, h: 2.3, top: "#fbd58e", left: "#e7a33c", right: "#c9821c",
    msgs: ["Quest #7 was claimed. Approve to pay 0.5 GNOT", "Quest #9 got a new claim from @mira", "Quest #4 is waiting on your approval"],
  },
  {
    id: "circle", label: "circle v3", path: "r/g1ck…/circle/v3", kind: "payment",
    x: 9.6, y: 0.8, w: 2.6, d: 2.6, h: 1.9, top: "#9fe3c0", left: "#3fb07b", right: "#22895a",
    msgs: ["Round 4 of 'Friday circle' paid you 25 GNOT", "Your turn: round 5 is due, 5 GNOT", "Round 3 closed. Pot: 30 GNOT"],
  },
  {
    id: "govdao", label: "gov/dao", path: "r/gov/dao", kind: "governance", x: 13.4, y: 9.2, w: 2.6, d: 2.6, h: 3.1,
    top: "#d7c6fb", left: "#9a74ee", right: "#7a50d8",
    msgs: ["Proposal 12 opened. Voting ends in 3 days", "Proposal 11 passed, 41 to 6", "You were added as a GovDAO T3 member"],
  },
  {
    id: "wallet", label: "g1jg…8m3q", path: "wallet", kind: "info", x: 3.2, y: 1.6, w: 1.8, d: 1.8, h: 1.3,
    top: "#bfd5fb", left: "#6c9cf0", right: "#4479dc",
    msgs: ["Sent you 2 GNOT for the logo", "Can you review my realm before Friday?"],
  },
];

const INBOX: Box = { x: 6.6, y: 5.8, w: 3.6, d: 3.6, h: 3.6 };
const SLOTS = 9;

function faces(b: Box) {
  const { x, y, w, d, h } = b;
  return {
    top: pts(P(x, y, h), P(x + w, y, h), P(x + w, y + d, h), P(x, y + d, h)),
    left: pts(P(x, y + d, 0), P(x + w, y + d, 0), P(x + w, y + d, h), P(x, y + d, h)),
    right: pts(P(x + w, y, 0), P(x + w, y + d, 0), P(x + w, y + d, h), P(x + w, y, h)),
  };
}

/** Transform for text drawn on the front-left face (runs along +x). */
const leftFace = (b: Box) => {
  const [ox, oy] = P(b.x, b.y + b.d, b.h);
  return `matrix(${C},0.5,0,1,${ox},${oy})`;
};
/** Transform for text drawn on the front-right face (runs along -y). */
const rightFace = (b: Box) => {
  const [ox, oy] = P(b.x + b.w, b.y + b.d, b.h);
  return `matrix(${C},-0.5,0,1,${ox},${oy})`;
};
/** Transform for text lying on the top face. */
const topFace = (b: Box) => {
  const [ox, oy] = P(b.x, b.y, b.h);
  return `matrix(${C},0.5,${-C},0.5,${ox},${oy})`;
};

const topCenter = (b: Box): [number, number] => P(b.x + b.w / 2, b.y + b.d / 2, b.h);

// Floor: soft tiles with a few coloured runs, like lanes on a map.
function tileFill(x: number, y: number): string | null {
  if (y === 4 && x >= -2 && x <= 9) return "#dff3e8";
  if (x === 12 && y >= -1 && y <= 13) return "#ece4fd";
  if (y === 13 && x >= 4 && x <= 16) return "#fdeccb";
  if (x === 2 && y >= 6 && y <= 16) return "#fbe0d7";
  if (y === -1 && x >= 13) return "#e1ebfd";
  const h = (x * 73856093) ^ (y * 19349663);
  return (h >>> 0) % 23 === 0 ? "#f1efe9" : null;
}

interface Packet {
  id: number;
  sender: Sender;
  start: number;
  msg: string;
}

const FLY_MS = 1500;

export function IsoScene({
  onArrive,
  onClear,
}: {
  onArrive: (n: SceneNotice, unread: number) => void;
  onClear: (ugnot: number) => void;
}) {
  const [unread, setUnread] = useState(3);
  const [pulse, setPulse] = useState(0);
  const [clearing, setClearing] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [packets, setPackets] = useState<Packet[]>([]);
  const groups = useRef(new Map<number, SVGGElement>());
  const svgRef = useRef<SVGSVGElement>(null);
  const nextId = useRef(1);
  const unreadRef = useRef(3);
  const visible = useRef(true);
  const reduced = useMemo(prefersReduced, []);
  const [compact, setCompact] = useState(() => typeof matchMedia !== "undefined" && matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    const mq = matchMedia("(max-width: 767px)");
    const on = () => setCompact(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const tiles = useMemo(() => {
    const out: { p: string; f: string | null }[] = [];
    for (let x = -6; x < 22; x++) for (let y = -6; y < 22; y++) out.push({ p: pts(P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)), f: tileFill(x, y) });
    return out;
  }, []);

  const send = useCallback((s: Sender) => {
    const id = nextId.current++;
    const msg = s.msgs[id % s.msgs.length]!;
    setPackets((ps) => [...ps, { id, sender: s, start: performance.now(), msg }]);
  }, []);

  // Automatic traffic.
  useEffect(() => {
    if (reduced) return;
    let i = 0;
    const order = [0, 1, 2, 0, 3, 1, 2, 0, 1];
    const t = setInterval(() => {
      if (!visible.current || document.hidden) return;
      send(SENDERS[order[i++ % order.length]!]!);
    }, 1700);
    return () => clearInterval(t);
  }, [send, reduced]);

  // Pause when off screen.
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => (visible.current = e!.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Fly packets along a raised arc; land them in the inbox.
  useEffect(() => {
    if (!packets.length) return;
    let raf = 0;
    const end = topCenter(INBOX);
    const tick = (now: number) => {
      const landed: Packet[] = [];
      for (const pk of packets) {
        const g = groups.current.get(pk.id);
        const t = Math.min(1, (now - pk.start) / FLY_MS);
        const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const a = topCenter(pk.sender);
        const cx = (a[0] + end[0]) / 2;
        const cy = Math.min(a[1], end[1]) - 150;
        const x = (1 - e) ** 2 * a[0] + 2 * (1 - e) * e * cx + e * e * end[0];
        const y = (1 - e) ** 2 * a[1] + 2 * (1 - e) * e * cy + e * e * end[1];
        if (g) {
          g.setAttribute("transform", `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${(1 - 0.35 * e).toFixed(3)})`);
          g.style.opacity = t > 0.92 ? String((1 - t) / 0.08) : "1";
        }
        if (t >= 1) landed.push(pk);
      }
      if (landed.length) {
        setPackets((ps) => ps.filter((p) => !landed.includes(p)));
        for (const pk of landed) {
          const n = Math.min(SLOTS, unreadRef.current + 1);
          unreadRef.current = n;
          setUnread(n);
          setPulse((v) => v + 1);
          onArrive({ kind: pk.sender.kind, from: pk.sender.label, title: pk.msg, refund: 0.024 + ((pk.id * 37) % 11) / 1000 }, n);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [packets, onArrive]);

  // Full inbox: dismiss all, refund comes back.
  useEffect(() => {
    if (unread < SLOTS || clearing) return;
    setClearing(true);
    const t = setTimeout(() => {
      const ugnot = unreadRef.current * 29_000 - 7_300;
      unreadRef.current = 0;
      setUnread(0);
      onClear(ugnot);
      setTimeout(() => setClearing(false), 900);
    }, 1100);
    return () => clearTimeout(t);
  }, [unread, clearing, onClear]);

  const inbox = faces(INBOX);
  const drawOrder = [...SENDERS].sort((a, b) => a.x + a.y - (b.x + b.y));
  const behind = drawOrder.filter((s) => s.x + s.y < INBOX.x + INBOX.y);
  const front = drawOrder.filter((s) => s.x + s.y >= INBOX.x + INBOX.y);

  const renderSender = (s: Sender) => {
    const f = faces(s);
    const on = hover === s.id;
    const [lx, ly] = P(s.x + s.w / 2, s.y + s.d / 2, s.h);
    return (
      <g
        key={s.id}
        role="button"
        tabIndex={0}
        aria-label={`Send a notice from ${s.label}`}
        className="iso-sender"
        style={{ transform: on ? "translateY(-6px)" : undefined }}
        onPointerEnter={() => setHover(s.id)}
        onPointerLeave={() => setHover(null)}
        onFocus={() => setHover(s.id)}
        onBlur={() => setHover(null)}
        onClick={() => send(s)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            send(s);
          }
        }}
      >
        <polygon points={f.left} fill={s.left} />
        <polygon points={f.right} fill={s.right} />
        <polygon points={f.top} fill={s.top} />
        <g transform={leftFace(s)} className="font-mono" fill="#fff">
          <text x={10} y={18} fontSize={10.5} fontWeight={600}>
            {s.label}
          </text>
          <text x={10} y={32} fontSize={8} opacity={0.8}>
            {s.path}
          </text>
        </g>
        <g transform={rightFace(s)} fill="#fff" opacity={0.55}>
          {Array.from({ length: Math.max(1, Math.floor(s.h * 1.6)) }, (_, i) => (
            <rect key={i} x={10} y={10 + i * 15} width={s.d * U - 28} height={6} rx={1} />
          ))}
        </g>
        {on && (
          <g transform={`translate(${lx},${ly - 22})`} className="pointer-events-none">
            <rect x={-62} y={-24} width={124} height={22} rx={6} fill="#17171b" />
            <text x={0} y={-9} textAnchor="middle" fontSize={11} fill="#fff" className="font-mono">
              click to send
            </text>
          </g>
        )}
      </g>
    );
  };

  const [ix, iy] = topCenter(INBOX);
  return (
    <svg ref={svgRef} viewBox={compact ? "470 40 640 520" : "0 20 1200 560"} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full select-none">
      <g>
        {tiles.map((t, i) => (
          <polygon key={i} points={t.p} fill={t.f ?? "#faf9f6"} stroke="#e3dfd5" strokeWidth={0.8} />
        ))}
      </g>

      {behind.map(renderSender)}

      {/* Inbox */}
      <g>
        <polygon points={pts(P(INBOX.x - 0.4, INBOX.y + INBOX.d + 0.1), P(INBOX.x + INBOX.w + 0.6, INBOX.y + INBOX.d + 0.1), P(INBOX.x + INBOX.w + 0.6, INBOX.y + INBOX.d + 1.1), P(INBOX.x - 0.4, INBOX.y + INBOX.d + 1.1))} fill="#17171b" opacity={0.06} />
        <polygon points={inbox.left} fill="#cc4119" />
        <polygon points={inbox.right} fill="#a3330f" />
        <polygon points={inbox.top} fill="#f08a6c" />
        <g transform={topFace(INBOX)}>
          <rect x={14} y={14} width={INBOX.w * U - 28} height={INBOX.d * U - 28} rx={6} fill="#fff" opacity={0.22} />
        </g>
        <g transform={leftFace(INBOX)} fill="#fff">
          <text x={12} y={20} fontSize={10.5} className="font-mono" fontWeight={600} letterSpacing={1}>
            INBOX · crier/v3
          </text>
          <text x={12} y={70} fontSize={44} fontWeight={600} className="tnum">
            {unread}
          </text>
          <text x={12} y={88} fontSize={10} className="font-mono" opacity={0.85}>
            {clearing ? "dismissing…" : "unread"}
          </text>
        </g>
        <g transform={rightFace(INBOX)}>
          {Array.from({ length: SLOTS }, (_, i) => (
            <rect
              key={i}
              x={12}
              y={INBOX.h * U - 18 - i * 11}
              width={INBOX.d * U - 24}
              height={7}
              rx={1.5}
              fill="#fff"
              opacity={i < unread ? 0.9 : 0.15}
              style={{ transition: "opacity 400ms" }}
            />
          ))}
        </g>
        <circle key={pulse} cx={ix} cy={iy} r={10} fill="none" stroke="#cc4119" strokeWidth={2} className={reduced ? "hidden" : "iso-pulse"} />
        {clearing && (
          <g transform={`translate(${ix},${iy - 40})`} className="iso-refund">
            <rect x={-74} y={-26} width={148} height={28} rx={8} fill="#047857" />
            <text x={0} y={-7} textAnchor="middle" fill="#fff" fontSize={13} fontWeight={600} className="tnum">
              {`+${(SLOTS * 0.029 - 0.0073).toFixed(3)} GNOT back`}
            </text>
          </g>
        )}
      </g>

      {front.map(renderSender)}

      {packets.map((pk) => (
        <g
          key={pk.id}
          ref={(el) => {
            if (el) groups.current.set(pk.id, el);
            else groups.current.delete(pk.id);
          }}
          transform={`translate(${topCenter(pk.sender).join(",")})`}
          className="pointer-events-none"
        >
          <circle r={14} fill={KIND_HEX[pk.sender.kind]} opacity={0.18} />
          <rect x={-9} y={-6.5} width={18} height={13} rx={2.5} fill="#fff" stroke={KIND_HEX[pk.sender.kind]} strokeWidth={1.8} />
          <path d="M-8 -5 L0 1.5 L8 -5" fill="none" stroke={KIND_HEX[pk.sender.kind]} strokeWidth={1.6} />
        </g>
      ))}
    </svg>
  );
}
