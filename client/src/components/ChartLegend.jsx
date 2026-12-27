/** The names under a chart. Recharts' own legend reads its icons out in English. */
export const ChartLegend = ({ payload = [] }) => (
  <ul className="m-0 p-0 list-none flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs font-semibold text-primary">
    {payload.map(({ value, color }) => (
      <li key={value} className="flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} aria-hidden="true" />
        {value}
      </li>
    ))}
  </ul>
);
