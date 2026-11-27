import type { HourlySlot } from '../../schemas/index.js';
import { AccessibleIcon } from '../common/index.js';

interface RoutinePlanProps {
  hourlyPlan: readonly HourlySlot[];
}

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

/**
 * Hour-by-hour low-emission daily routine planner driven by the Open-Meteo forecast.
 */
export function RoutinePlan({ hourlyPlan }: RoutinePlanProps) {
  const ventHours = hourlyPlan
    .filter((s) => s.ventilationOk)
    .map((s) => formatHour(s.hour));
  const outdoorHours = hourlyPlan
    .filter((s) => s.safeForOutdoor)
    .map((s) => formatHour(s.hour));

  return (
    <section className="card" aria-labelledby="routine-heading">
      <h2 id="routine-heading">Hour-by-hour routine for today</h2>
      <p className="muted">
        Best ventilation windows:{' '}
        <strong>
          {ventHours.length > 0
            ? ventHours.slice(0, 4).join(', ')
            : 'Keep windows sealed today'}
        </strong>
        . Safe outdoor windows:{' '}
        <strong>
          {outdoorHours.length > 0
            ? `${outdoorHours.length} hours`
            : 'Avoid prolonged outdoor stay'}
        </strong>
        .
      </p>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Hour</th>
              <th scope="col">Outdoor &amp; Ventilation</th>
              <th scope="col">Recommended Routine &amp; Forecast Reason</th>
            </tr>
          </thead>
          <tbody>
            {hourlyPlan.map((slot) => (
              <tr key={slot.hour}>
                <td>
                  <strong>{formatHour(slot.hour)}</strong>
                </td>
                <td>
                  <div className="pill-list">
                    <span className="checkbox-pill">
                      <AccessibleIcon
                        name={
                          slot.safeForOutdoor
                            ? 'check-circle'
                            : 'alert-triangle'
                        }
                        size={14}
                      />
                      <span>
                        {slot.safeForOutdoor ? 'Outdoor OK' : 'Stay indoors'}
                      </span>
                    </span>
                    <span className="checkbox-pill">
                      <AccessibleIcon
                        name={slot.ventilationOk ? 'wind' : 'shield-alert'}
                        size={14}
                      />
                      <span>
                        {slot.ventilationOk ? 'Ventilate briefly' : 'Keep shut'}
                      </span>
                    </span>
                  </div>
                </td>
                <td>
                  <div>{slot.recommendation}</div>
                  <div className="muted">{slot.reason}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
