import { SampleLabel } from "@/components/site/mock-ui";

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"] as const;

type TakeoffLine = { name: string; count: number; months: readonly number[]; perVisit: number };

/** Invented sample: a fictitious roof, priced as visits a year times units times the cost of a visit. */
const LINES: readonly TakeoffLine[] = [
  { name: "Rooftop units", count: 3, months: [2, 5, 8, 11], perVisit: 480 },
  { name: "Exhaust fans", count: 2, months: [3, 9], perVisit: 240 },
  { name: "Boiler", count: 1, months: [9], perVisit: 1140 },
];

const yearly = (line: TakeoffLine) => line.count * line.months.length * line.perVisit;
const money = (dollars: number) => `$${dollars.toLocaleString("en-CA")}`;
const TOTAL = LINES.reduce((sum, line) => sum + yearly(line), 0);

/** A rooftop drawn as a site plan: the units the estimator walked, with dimension and crop marks. Decorative; the takeoff beside it carries the data. */
function Roof() {
  const units = [
    { x: 70, label: "RTU-1" },
    { x: 205, label: "RTU-2" },
    { x: 340, label: "RTU-3" },
  ];
  return (
    <svg viewBox="0 0 480 300" aria-hidden="true" className="h-auto w-full text-action-glow">
      {/* dimension line over the roof */}
      <g className="stroke-current" strokeWidth="1" opacity="0.6">
        <path d="M40 22v14M440 22v14M40 29h400" />
      </g>
      <text x="240" y="18" textAnchor="middle" className="fill-night-ink text-[11px]">
        62.4 m
      </text>
      {/* roof outline and parapet */}
      <rect x="40" y="44" width="400" height="230" rx="2" className="fill-night-raised stroke-current" strokeWidth="1.5" />
      <rect x="50" y="54" width="380" height="210" className="fill-none stroke-current" strokeWidth="1" strokeDasharray="4 5" opacity="0.5" />
      {/* rooftop units */}
      {units.map((unit) => (
        <g key={unit.label}>
          <rect x={unit.x} y="80" width="76" height="52" rx="3" className="fill-action/25 stroke-action-glow" strokeWidth="1.5" />
          <path d={`M${unit.x + 8} 92h60M${unit.x + 8} 102h60M${unit.x + 8} 112h60`} className="stroke-current" strokeWidth="1" opacity="0.45" />
          <text x={unit.x + 38} y="150" textAnchor="middle" className="fill-surface text-[11px] font-semibold">
            {unit.label}
          </text>
        </g>
      ))}
      {/* exhaust fans */}
      {[110, 200].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy="208" r="18" className="fill-action/15 stroke-action-glow" strokeWidth="1.5" />
          <path d={`M${x - 10} 208h20M${x} 198v20`} className="stroke-current" strokeWidth="1" opacity="0.6" />
          <text x={x} y="244" textAnchor="middle" className="fill-surface text-[11px] font-semibold">
            EF-{i + 1}
          </text>
        </g>
      ))}
      {/* mechanical room with the boiler */}
      <rect x="292" y="182" width="124" height="70" rx="3" className="fill-none stroke-current" strokeWidth="1.5" strokeDasharray="2 4" />
      <text x="354" y="210" textAnchor="middle" className="fill-night-ink text-[10px]">
        Mechanical room
      </text>
      <text x="354" y="232" textAnchor="middle" className="fill-surface text-[11px] font-semibold">
        B-1 Boiler
      </text>
      {/* crop marks */}
      <g className="stroke-current" strokeWidth="1" opacity="0.7">
        <path d="M24 44h10M40 284v10M446 44h10M440 284v10M24 274h10M446 274h10" />
      </g>
    </svg>
  );
}

/** Concept A's hero visual: the roof as the estimator walked it, and the takeoff it becomes. */
export function SitePlanDrawing() {
  return (
    <figure className="flex flex-col gap-3">
      <div className="relative rounded-panel border border-night-line bg-night/60 p-3 sm:p-4">
        <Roof />
        <div className="mt-3 rounded-card bg-surface p-4 text-ink shadow-panel sm:absolute sm:right-[-1rem] sm:bottom-[-2.5rem] sm:mt-0 sm:w-[19rem] lg:right-[-2rem]">
          <p className="text-[13px] font-semibold">Harbour Point Tower, roof</p>
          <ul className="mt-3 flex flex-col gap-2.5">
            {LINES.map((line) => (
              <li key={line.name} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
                  <span className="font-medium">
                    {line.name} <span className="text-ink-2">x{line.count}</span>
                  </span>
                  <span className="font-semibold">{money(yearly(line))}</span>
                </div>
                <div className="grid grid-cols-12 gap-0.5" aria-label={`${line.months.length} visits a year`}>
                  {MONTHS.map((month, i) => (
                    <span key={i} className={`h-2 rounded-[2px] ${line.months.includes(i) ? "bg-action" : "bg-board"}`} title={month} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-baseline justify-between border-t border-hairline pt-2.5">
            <span className="text-[12.5px] text-ink-2">A year</span>
            <span className="text-[18px] font-bold tracking-tight">{money(TOTAL)}</span>
          </div>
        </div>
      </div>
      <figcaption className="flex items-center gap-2 text-[12px] text-night-ink sm:mt-10">
        <SampleLabel /> An invented roof and its takeoff.
      </figcaption>
    </figure>
  );
}
