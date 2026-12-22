import { useState } from "react";
import FieldDemo from "../field-demo";

export function Sketch({ unit }: { unit: string }) {
  return (
    <svg
      viewBox="0 0 118 92"
      aria-hidden="true"
      className="sketch"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {unit === "functions" ? (
        <>
          <path opacity=".24" d="M16 20h90M16 40h90M16 60h90M32 8v72M52 8v72M72 8v72M92 8v72" />
          <path d="M12 57h96l-4-4m4 4-4 4M52 81V6l-4 4m4-4 4 4" />
          <path strokeWidth="3" d="M19 76 Q58 -49 99 76" />
          <circle cx="75" cy="23" r="4" fill="currentColor" />
        </>
      ) : unit === "linear" ? (
        <>
          {[0, 60, 120].map((n) => (
            <ellipse key={n} cx="59" cy="46" rx="46" ry="17" transform={"rotate(" + n + " 59 46)"} />
          ))}
          <circle cx="59" cy="46" r="6" fill="currentColor" />
          <circle cx="97" cy="37" r="4" fill="currentColor" />
          <circle cx="35" cy="77" r="4" fill="currentColor" />
        </>
      ) : (
        <>
          <path strokeWidth="2.4" d="M43 10h30M48 10v25L24 72q-4 8 7 8h54q10 0 6-8L67 35V10" />
          <path d="M38 51q12-7 23 0t17 0l12 21q5 8-6 8H32q-13 0-6-9Z" fill="currentColor" fillOpacity=".15" />
          <path d="M67 25h-7m7 7h-4M38 51q12-7 23 0t17 0" />
          <circle cx="56" cy="63" r="4" />
          <circle cx="71" cy="70" r="2" />
          <circle cx="81" cy="23" r="4" />
          <circle cx="88" cy="12" r="2" />
        </>
      )}
    </svg>
  );
}
function point(graph: SVGSVGElement, x: number) {
  const box = graph.getBoundingClientRect();
  return Math.max(-3, Math.min(2, Math.round((((x - box.left) * 300) / box.width - 150) / 12) / 2));
}
export function Experiment({ id }: { id: string }) {
  const [x, setX] = useState(1),
    [m, setM] = useState(18),
    [mass, setMass] = useState(18);
  const [north, setNorth] = useState(true);
  if (id === "linear") return <FieldDemo />;
  const fn = id === "functions",
    mol = id === "moles";
  const out = fn ? 2 * x + 1 : mass / m;
  return (
    <section className="experiment">
      <h2>{fn ? "移动输入点" : mol ? "换算实验" : "方向与分量"}</h2>
      {fn ? (
        <>
          <svg
            viewBox="0 0 300 194"
            style={{ touchAction: "pan-y", cursor: "ew-resize" }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setX(point(e.currentTarget, e.clientX));
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) setX(point(e.currentTarget, e.clientX));
            }}
            role="img"
            aria-label="直线 y 等于 2x 加 1"
          >
            {Array.from({ length: 13 }, (_, i) => (
              <path
                key={i}
                d={"M" + (6 + 24 * i) + " 10v174 M6 " + (13 + 14 * i) + "h288"}
                stroke="#406159"
                strokeWidth=".6"
              />
            ))}
            <path d="M6 97h288M150 10v174" stroke="#b6cebe" />
            <path d="M66 181L210 13" stroke="#b9ea8a" strokeWidth="3" />
            <path
              d={"M" + (150 + 24 * x) + " 97V" + (97 - out * 14) + "H150"}
              fill="none"
              stroke="#f2ba81"
              strokeDasharray="3 3"
            />
            <circle cx={150 + 24 * x} cy={97 - out * 14} r="5" fill="#ffcf93" />
            <text x="275" y="89" fill="white">
              x
            </text>
            <text x="159" y="16" fill="white">
              y
            </text>
          </svg>
          <label>
            输入 x = {x}
            <input type="range" min="-3" max="2" step=".5" value={x} onChange={(e) => setX(+e.target.value)} />
          </label>
          <output>f(x) = 2x + 1 = {out}</output>
        </>
      ) : mol ? (
        <>
          <div className="dots">
            {Array.from({ length: 48 }, (_, i) => (
              <i key={i} style={{ opacity: i < Math.round(out * 12) ? 1 : 0.12 }} />
            ))}
          </div>
          <small>每 12 个亮点表示 1 mol</small>
          <label>
            质量 m = {mass} g
            <input type="range" min="0" max="72" value={mass} onChange={(e) => setMass(+e.target.value)} />
          </label>
          <label>
            摩尔质量 M = {m} g/mol
            <input type="range" min="18" max="72" value={m} onChange={(e) => setM(+e.target.value)} />
          </label>
          <output>n = m / M ≈ {Number(out.toFixed(3))} mol</output>
        </>
      ) : id === "perpendicular" ? (
        <>
          <svg viewBox="0 0 280 200" aria-hidden="true">
            <g transform={north ? "" : "translate(0 200) scale(1 -1)"} strokeWidth="3" fill="none">
              <path stroke="#83d2ce" d="M60 160H180l-9-5m9 5-9 5M60 160V40l5 9m-5-9-5 9" />
              <path stroke="#ddf2a1" d="M60 160L180 40h-11m11 0v11" />
              <path d="M60 40h120v120" stroke="#abbab5" strokeDasharray="4 4" strokeWidth="1" />
            </g>
          </svg>
          <button onClick={() => setNorth(!north)}>切换南北方向</button>
          <output>向东 + {north ? "向北 → 东北" : "向南 → 东南"}</output>
        </>
      ) : (
        <>
          <p>固定电荷量为 +2 μC，观察受力和场强。</p>
          <label>
            电场力 F = {mass} μN
            <input type="range" min="2" max="40" value={mass} onChange={(e) => setMass(+e.target.value)} />
          </label>
          <output>E = F / q = {mass / 2} N/C</output>
        </>
      )}
    </section>
  );
}
