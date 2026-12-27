"use client";

import { useState } from "react";
import { Ruler } from "lucide-react";
import { areaName, areas, checkRows, mergeRows, type Area, type Draft, type Preview, type Row, type Sizing } from "@/lib/fit";
import type { ProductSize } from "@/lib/sizes";

type Props = {
  preview: Preview;
  draft: Draft;
  onChange: (value: Draft) => void;
  productId?: string;
};

function Measurement({ label, inches, cm, change }: {
  label: string; inches: number; cm: boolean; change: (value: number) => void;
}) {
  const scale = cm ? 2.54 : 1;
  const display = Number.isFinite(inches) ? String(Number((inches * scale).toFixed(2))) : "";
  return <input type="number" inputMode="decimal" min={10 * scale} max={100 * scale} step="any"
    aria-label={label + (cm ? " in centimetres" : " in inches")}
    value={display}
    onChange={event => change(event.target.value === "" ? NaN : Number((event.target.valueAsNumber / scale).toFixed(5)))}
    className="min-w-0 w-full rounded-lg border border-neutral-300 p-2 text-sm tabular-nums" />;
}

export default function FitPreview({ preview, draft, onChange, productId }: Props) {
  const [selected, setSelected] = useState<ProductSize>();
  const [cm, setCm] = useState(false);
  const rows = mergeRows(preview.rows, draft.rows);
  const fields = areas.filter(area => rows[0][area]);
  const examples = preview.examples.filter(example => example.productId !== productId);
  const error = checkRows(rows);
  const active = rows.find(row => row.size === selected);
  const format = (value: number) => Number.isFinite(value) ? Number((value * (cm ? 2.54 : 1)).toFixed(2)) : "…";
  function replace(row: Row, area: Area, edge: "min" | "max", value: number) {
    const next = { ...row, [area]: { ...row[area], [edge]: value } };
    onChange({ ...draft, rows: [...draft.rows.filter(r => r.size !== row.size), next] });
  }

  return <section className="rounded-xl bg-white border border-neutral-200 p-4 text-black min-w-0 space-y-3">
    <header className="flex flex-wrap items-center gap-2">
      <Ruler size={17} aria-hidden="true" />
      <h3 className="font-semibold text-sm">What shoppers will see</h3>
      <div className="ml-auto inline-flex rounded-lg bg-neutral-100 p-0.5">
        {["in", "cm"].map(unit => <button key={unit} type="button" aria-pressed={cm === (unit === "cm")}
          onClick={() => setCm(unit === "cm")}
          className="rounded-md px-3 py-1 text-xs aria-pressed:bg-white aria-pressed:shadow-sm">{unit}</button>)}
      </div>
    </header>
    <p className="text-sm text-neutral-600">
      Check the body measurements for each size. If your sizing differs, adjust the ranges below.
      Accurate measurements help shoppers choose confidently and can reduce size-related returns.
    </p>
    <div className="overflow-auto">
      <table className="w-full text-left text-sm tabular-nums whitespace-nowrap">
        <caption className="sr-only">Customer size chart in {cm ? "centimetres" : "inches"}</caption>
        <thead className="text-neutral-500 text-xs"><tr><th className="p-2">Size</th>
          {fields.map(area => <th key={area} className="p-2">{areaName(area, preview)} ({cm ? "cm" : "in"})</th>)}
          <th><span className="sr-only">Adjust</span></th>
        </tr></thead>
        <tbody>{rows.map(row => <tr key={row.size} className={row === active ? "bg-orange-50" : "border-t border-neutral-100"}>
          <th scope="row" className="p-2">{row.size}</th>
          {fields.map(area => <td className="p-2" key={area}>{format(row[area]!.min)}–{format(row[area]!.max)}</td>)}
          <td className="text-right"><button type="button" className="p-2 text-xs underline underline-offset-2"
            aria-label={`Adjust size ${row.size}`} aria-expanded={row === active}
            onClick={() => setSelected(row === active ? undefined : row.size)}>{row === active ? "Done" : "Adjust"}</button></td>
        </tr>)}</tbody>
      </table>
    </div>
    {active && <div className="rounded-xl border border-neutral-200 p-3 space-y-2">
      <div className="flex justify-between gap-2 items-center">
        <strong className="text-sm">Size {active.size} · {cm ? "centimetres" : "inches"}</strong>
        <button type="button" className="text-xs underline" onClick={() =>
          onChange({ ...draft, rows: draft.rows.filter(row => row.size !== active.size) })}>Reset size</button>
      </div>
      <p className="text-xs text-neutral-600">Enter the body circumference this size fits. A flat garment width is a different measurement.</p>
      {fields.map(area => <div key={area} className="grid items-center gap-2 grid-cols-[5rem_1fr_auto_1fr]">
        <span className="text-sm">{areaName(area, preview)}</span>
        <Measurement label={areaName(area, preview) + " minimum"} cm={cm} inches={active[area]!.min}
          change={value => replace(active, area, "min", value)} />
        <span>–</span>
        <Measurement label={areaName(area, preview) + " maximum"} cm={cm} inches={active[area]!.max}
          change={value => replace(active, area, "max", value)} />
      </div>)}
    </div>}
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    <div className="flex flex-wrap gap-3 items-center text-xs">
      <label>Fabric stretch
        <select className="ml-2 rounded-lg border border-neutral-200 p-2" value={draft.stretch}
          onChange={e => onChange({ ...draft, stretch: e.target.value as Sizing["stretch"] })}>
          <option value="unknown">Unsure</option><option value="rigid">None</option>
          <option value="moderate">Moderate</option><option value="high">High</option>
        </select>
      </label>
      {examples.length > 0 && <select aria-label="Copy measurements from a previous product"
        className="max-w-full rounded-lg p-2 border border-neutral-200" value="" onChange={e => {
          const example = examples.find(item => item.productId === e.target.value);
          if (example) onChange({ ...draft, rows: example.rows });
        }}>
        <option value="">Copy sizing from…</option>
        {examples.map(example => <option key={example.productId} value={example.productId}>{example.name}</option>)}
      </select>}
      {!!draft.rows.length && <button type="button" className="underline"
        onClick={() => onChange({ ...draft, rows: [] })}>Reset all sizes</button>}
    </div>
    <p className="text-xs text-neutral-500">Changes save with this product only. Stock is managed separately below.</p>
  </section>;
}
