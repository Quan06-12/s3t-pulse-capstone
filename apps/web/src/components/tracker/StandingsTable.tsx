import { OUTCOME_LABEL } from '../../lib/trackerText';
import type { StandingRow } from '../../lib/trackerSchemas';

interface StandingsTableProps {
  rows: StandingRow[];
  focusTeam: string;
}

// Native <table> with caption and scoped headers. The focus team and the 2nd-from-bottom line are
// marked with text (not colour alone), so the meaning survives high-contrast mode and screen readers.
export function StandingsTable({ rows, focusTeam }: StandingsTableProps) {
  const secondFromBottom = rows.length - 1;

  return (
    <section className="panel" aria-labelledby="table-title">
      <h2 id="table-title" className="section-title">
        League table
      </h2>
      <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="table-title">
        <table className="standings">
          <caption className="visually-hidden">
            League table ordered by points, goal difference and goals scored. {focusTeam} is highlighted; the line under
            position {secondFromBottom} marks 2nd from bottom.
          </caption>
          <thead>
            <tr>
              <th scope="col">
                <abbr title="Position">Pos</abbr>
              </th>
              <th scope="col" className="standings__team">
                Team
              </th>
              <th scope="col">
                <abbr title="Played">P</abbr>
              </th>
              <th scope="col">
                <abbr title="Won">W</abbr>
              </th>
              <th scope="col">
                <abbr title="Drawn">D</abbr>
              </th>
              <th scope="col">
                <abbr title="Lost">L</abbr>
              </th>
              <th scope="col">
                <abbr title="Goal difference">GD</abbr>
              </th>
              <th scope="col">
                <abbr title="Points">Pts</abbr>
              </th>
              <th scope="col">Form</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isFocus = row.team === focusTeam;
              const classes = [isFocus && 'standings__row--focus', row.position === secondFromBottom && 'standings__row--line']
                .filter(Boolean)
                .join(' ');
              return (
                <tr key={row.team} className={classes || undefined} data-testid={`row-${row.position}`}>
                  <td>{row.position}</td>
                  <th scope="row" className="standings__team">
                    {isFocus ? <strong>{row.team}</strong> : row.team}
                    {row.position === secondFromBottom && <span className="tag">2nd from bottom</span>}
                  </th>
                  <td>{row.played}</td>
                  <td>{row.won}</td>
                  <td>{row.drawn}</td>
                  <td>{row.lost}</td>
                  <td>{row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}</td>
                  <td>
                    <strong>{row.points}</strong>
                  </td>
                  <td>
                    <ol className="form" aria-label={`Last ${row.form.length} results, newest first`}>
                      {row.form.map((o, i) => (
                        <li key={i} className={`form__item form__item--${o}`}>
                          <abbr title={OUTCOME_LABEL[o]}>{o}</abbr>
                        </li>
                      ))}
                    </ol>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
