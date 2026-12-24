"use client";
import { Bar, BarChart, Cell, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { STATUS, type Report, type Status } from "@/lib/types";

const ORDER: Status[] = ["open", "claimed", "cleaned"];
const LIMIT = 8;

// Empty segments are not drawn, so the total goes after the last status that has reports.
const lastStatus = (row: Record<Status, number>) => ORDER.findLast((s) => row[s] > 0);

type Props = { reports: Report[]; selected: string; onSelect: (area: string) => void };

export default function AreaChart({ reports, selected, onSelect }: Props) {
  const byArea = new Map<string, Record<Status, number>>();
  for (const r of reports) {
    const row = byArea.get(r.area) ?? { open: 0, claimed: 0, cleaned: 0 };
    row[r.status]++;
    byArea.set(r.area, row);
  }
  const total = (r: Record<Status, number>) => r.open + r.claimed + r.cleaned;
  const data = [...byArea].map(([area, row]) => ({ area, ...row, total: total(row) })).sort((a, b) => b.total - a.total);
  // The selected area always stays visible, even when it is not one of the busiest.
  const shown = data.filter((d, i) => i < LIMIT || d.area === selected);
  return (
    <>
      <ResponsiveContainer width="100%" height={40 + shown.length * 34}>
        <BarChart
          data={shown}
          layout="vertical"
          margin={{ left: 0, right: 32 }}
        >
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis
            type="category"
            dataKey="area"
            width={132}
            interval={0}
            tickLine={false}
            axisLine={false}
            tick={({ x, y, payload }) => (
              <text
                x={x}
                y={y}
                dy={4}
                textAnchor="end"
                fontSize={13}
                fontWeight={payload.value === selected ? 700 : 400}
                fill="#14235c"
                className="cursor-pointer"
                onClick={() => onSelect(payload.value)}
              >
                {payload.value}
              </text>
            )}
          />
          <Tooltip cursor={{ fill: "#eff4fc" }} itemSorter={(item) => ORDER.indexOf(item.dataKey as Status)} itemStyle={{ color: "#14235c" }} />
          <Legend itemSorter={null} formatter={(label) => <span style={{ color: "#14235c" }}>{label}</span>} />
          {ORDER.map((s) => (
            <Bar key={s} dataKey={s} name={STATUS[s].label} stackId="a" fill={STATUS[s].color} stroke="#fff" strokeWidth={2} barSize={20} isAnimationActive={false} className="cursor-pointer" onClick={(bar) => onSelect(bar.payload.area)}>
              {shown.map((d) => (
                <Cell key={d.area} fillOpacity={selected && d.area !== selected ? 0.3 : 1} />
              ))}
              <LabelList dataKey={(d) => (lastStatus(d) === s ? d.total : undefined)} position="right" fill="#14235c" stroke="none" fontSize={13} fontWeight={700} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
      {data.length > LIMIT && <p className="text-sm text-muted">Showing the {LIMIT} areas with the most reports.</p>}
    </>
  );
}
