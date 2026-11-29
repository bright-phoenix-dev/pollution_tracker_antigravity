import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HourlyAq } from '../../schemas/index.js';

interface ForecastChartProps {
  hourly: HourlyAq;
}

/**
 * Lazy-loaded 24-hour forecast chart paired with an accessible HTML data table.
 */
export default function ForecastChart({ hourly }: ForecastChartProps) {
  const rows = hourly.time.slice(0, 24).map((iso, idx) => {
    const hourLabel = iso.includes('T') ? (iso.split('T')[1] ?? iso) : iso;
    return {
      hour: hourLabel,
      usAqi: Math.round(hourly.us_aqi[idx] ?? 0),
      pm25: Number((hourly.pm2_5[idx] ?? 0).toFixed(1)),
    };
  });

  return (
    <section className="card forecast-card" aria-labelledby="forecast-heading">
      <h2 id="forecast-heading">24-hour forecast (US EPA AQI &amp; PM2.5)</h2>
      <p className="muted">
        Scale shown: <strong>US EPA AQI</strong> (0–500) and PM2.5 (µg/m³).
      </p>

      <div className="forecast-chart-box" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={rows}
            margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="hour" interval={3} />
            <YAxis />
            <Tooltip />
            <Line
              type="monotone"
              dataKey="usAqi"
              name="US EPA AQI"
              stroke="#1d4ed8"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="pm25"
              name="PM2.5 (µg/m³)"
              stroke="#b91c1c"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <details>
        <summary className="form-label" style={{ cursor: 'pointer' }}>
          View accessible hourly forecast table
        </summary>
        <div className="table-wrap" style={{ marginTop: '0.5rem' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">US EPA AQI</th>
                <th scope="col">PM2.5 (µg/m³)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.hour}>
                  <td>{r.hour}</td>
                  <td>{r.usAqi}</td>
                  <td>{r.pm25}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
