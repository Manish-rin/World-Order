import { MapPin } from 'lucide-react'
import { nations, pretty, type State } from './game'
import {
  profiles,
  archiveUrl,
  recentIncidents,
  forceUrl,
  reservesUrl,
  arrangements,
  measures,
  restrictionsFor,
  programs,
  zones,
  crises,
  ucdp,
  context,
  crisisLevel,
  unDprk,
  naturalEarth,
  controlSource,
  report,
  iranReport,
} from './worldStart'
const name = (id: string) => nations[id].name
const link = (url: string, text: string) => (
  <a href={url} target="_blank" rel="noreferrer">
    {text} ↗
  </a>
)
type Props = { s: State; id: string }
export function Pacts({ s, id }: Props) {
  if (!s.security.edition) return null
  const entries = arrangements.filter((p) => p.members.includes(id))
  if (!entries.length) return null
  return (
    <details className="file">
      <summary>Standing defense commitments · {entries.length}</summary>
      {entries.map((p) => (
        <p key={p.name}>
          {link(p.url, p.name)}
          <br />
          {p.members
            .filter((i) => i !== id)
            .map(name)
            .join(', ')}
        </p>
      ))}
      <p>
        Overlapping commitments count once per partner. The game simplifies treaty conditions into
        defensive support.
      </p>
    </details>
  )
}
function Restrictions({ s, id }: Props) {
  const keys = restrictionsFor(s, id)
  if (!keys.length && id !== 'PRK') return null
  return (
    <details className="file">
      <summary>Existing restrictions · {keys.length} bilateral</summary>
      {id === 'PRK' && (
        <p>{link(unDprk, 'UN Security Council · DPRK')} · Additional multilateral restrictions</p>
      )}
      {programs.map((p) => {
        const entries = keys.filter((k) => measures[k] === p)
        if (!entries.length) return null
        const issuer = p.issuers.includes(id)
        return (
          <p key={p.name + p.scope}>
            {link(p.url, p.name)} · {p.scope}
            <br />
            {issuer ? 'Against ' : 'From '}
            {entries.map((k) => name(issuer ? k.slice(3) : k.slice(0, 3))).join(', ')}
          </p>
        )
      })}
      <p>
        Trade suspensions and broad restrictions block new trade. Targeted and sectoral measures have
        smaller economic effects. Lifting a measure simulates a national waiver.
      </p>
    </details>
  )
}
function Crisis({ s, id }: Props) {
  const c = crises[id],
    note = context[id]
  if (!c && !note) return null
  return (
    <p>
      {c && (
        <>
          {link(ucdp, 'UCDP · Oct–Nov 2026')} · {c.actors.join(', ') || 'Multiple armed groups'}
          <br />
        </>
      )}
      {note && (
        <>
          {note[0]} {link(note[1], 'UN')}
          <br />
        </>
      )}
      Conflict pressure · {crisisLevel(s, id).toFixed(2)} / 3
    </p>
  )
}
export function Profile({ s, id }: Props) {
  if (!s.security.edition) return null
  const f = profiles[id]
  const source =
    (
      { GFP: 'Global Firepower', Guard: 'Swiss Guard', IISS: 'IISS compilation' } as Record<
        string,
        string
      >
    )[f.source || ''] || 'World Factbook archive'
  return (
    <div key={id}>
      <details className="file">
        <summary>
          Opening forces · {pretty(f.active)} {f.year ? ' · ' + f.year : ''}
        </summary>
        <p>
          {link(forceUrl(id), source)} · {f.year || 'Undated'}
          <br />
          {f.range
            ? 'Range ' + f.range.map((x) => pretty(x)).join(' – ') + ' · midpoint used'
            : f.active
              ? 'Estimated personnel'
              : 'No regular army counted'}
          . {f.note}
        </p>
        <p>
          {f.spendingYear ? (
            <>
              {link(archiveUrl(id), 'Military spending · ' + f.spendingYear)} · {f.spending}% of GDP
              {f.spendingYear < 2023 ? ' · historical only' : ''}
            </>
          ) : (
            'No spending estimate available.'
          )}
        </p>
        <p>
          {f.reserve ? (
            <>
              Reserve estimate · {pretty(f.reserve)}
              <br />
              {link(reservesUrl, '2024 personnel compilation')}
            </>
          ) : (
            'No separate reserve estimate in this dataset. Call-up unavailable.'
          )}
        </p>
        <p>
          Definitions vary by country. Readiness, costs and all losses after the start are simulated.
        </p>
      </details>
      <Pacts s={s} id={id} />
      <Restrictions s={s} id={id} />
      <Crisis s={s} id={id} />
      {zones(s)
        .filter((z) => [z.home, z.controller].includes(id))
        .map((z) => (
          <p key={z.key} className="adminNote">
            {z.label}
            {z.controller ? ' · ' + z.controller + ' control' : ''}
          </p>
        ))}
    </div>
  )
}
export function WorldFile({ s, locate }: { s: State; locate: (id: string) => void }) {
  if (!s.security.edition) return null
  const internal = Object.keys(s.security.pressure || {}).sort(
    (a, b) => crisisLevel(s, b) - crisisLevel(s, a),
  )
  return (
    <>
      <p>
        Opening sources · {link(report, 'Ukraine, 15 Dec')} · {link(iranReport, 'Iran, 22 Dec')}.
        Casualties and displacement count from campaign day one.
      </p>
      <details className="file">
        <summary>Armed groups and spillover · {internal.length} countries</summary>
        <p>
          Recent state–group violence from preliminary UCDP records, plus regional impacts for Palestine
          and Lebanon. Pressure affects stability, output and displacement. Countries are grouped by
          government involved, regardless of incident location.
        </p>
        {internal.map((id) => (
          <div key={id}>
            <button className="stateLink" onClick={() => locate(id)}>
              <MapPin size={14} />
              {name(id)}
            </button>
            <Crisis id={id} s={s} />
          </div>
        ))}
      </details>
      <details className="file">
        <summary>Recent interstate incidents · {recentIncidents.length} pairs</summary>
        <p>
          {link(ucdp, 'UCDP · Oct–Nov 2026')} records recent lethal incidents involving these
          governments. The scenario does not assume an ongoing war for each incident.
        </p>
        {recentIncidents.map(([a, b]) => (
          <p key={a}>
            {name(a)} · {name(b)}
          </p>
        ))}
      </details>
      <details className="file">
        <summary>Standing defense agreements · {arrangements.length}</summary>
        {arrangements.map((p) => (
          <p key={p.name}>
            {link(p.url, p.name)}
            <br />
            {p.members.map(name).join(', ')}
          </p>
        ))}
      </details>
      <details className="file">
        <summary>Sanctions and trade restrictions</summary>
        <p>
          Selected programs at the start. Check each government’s orders for current restrictions and
          waivers.
        </p>
        <p>{link(unDprk, 'UN · DPRK')}</p>
        {programs.map((p) => (
          <p key={p.name + p.scope}>
            {link(p.url, p.name)} · {p.scope}
            <br />
            {p.targets.map(name).join(', ')}
          </p>
        ))}
      </details>
      <details className="file">
        <summary>Territorial administration · {zones(s).length} areas</summary>
        <p>
          Teal shading marks separate administration or occupation. {link(naturalEarth, 'Natural Earth')}{' '}
          · {link(controlSource, 'DeepState archive')}. Generalized outlines. India’s political boundary
          follows its claim.
        </p>
        {zones(s).map((z) => (
          <button key={z.key} className="stateLink" onClick={() => locate(z.home)}>
            <MapPin size={15} />
            <span>
              {z.label}
              <small>{z.controller ? name(z.controller) + ' control' : 'Separate administration'}</small>
            </span>
          </button>
        ))}
        <p>
          Ukraine’s initial occupied share is about 19%. Only these wartime areas can change through
          front orders and settlement. Other overlays provide geographic context.
        </p>
      </details>
    </>
  )
}
