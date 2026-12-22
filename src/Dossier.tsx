import { useState } from 'react'
import { baseline, marketWeight, trustBetween } from './relations'
import { interests, pairContext, policy } from './agents'
import { all, nations, relationLabel, type State } from './game'

export function Evidence({ s, a, b }: { s: State; a: string; b: string }) {
  const ref = baseline(a, b),
    score = trustBetween(s, a, b)
  const relation = s.world[[a, b].sort().join('')]
  return (
    <div className="evidence">
      <div>
        <b>
          {relationLabel(a, b, score)} · {score}/100
        </b>
        <span>
          Start {ref.score} · Change {score - ref.score >= 0 ? '+' : ''}
          {score - ref.score}
        </span>
      </div>
      <p>{ref.reason}</p>
      {ref.url ? (
        <a href={ref.url} target="_blank" rel="noreferrer">
          {new URL(ref.url).hostname.replace('www.', '')} ↗
        </a>
      ) : (
        <small>Scenario assumption</small>
      )}
      {relation && (
        <p>
          Day {relation.day} · {nations[relation.actor].name} proposed {relation.subject} talks.{' '}
          {relation.accept ? 'Accepted' : 'Declined'}.
        </p>
      )}
      <p>Scores are game estimates, including when informed by official sources.</p>
    </div>
  )
}
export function Dossier({ s, id }: { s: State; id: string }) {
  const profile = interests(id),
    memory = s.memory[id],
    entries = pairContext(s, id),
    limits = policy(s, id)
  return (
    <details className="file">
      <summary>Interests &amp; negotiation history</summary>
      <p>
        {nations[id].name} prioritizes {profile.focus}.
      </p>
      {profile.buyers.length > 0 && <p>Key export markets · {profile.buyers.join(', ')}</p>}
      <p>
        {marketWeight(id, s.player) >= 3 ? 'Your market is important to their exporters. ' : ''}Trade
        threshold {limits.trade} · Security threshold {limits.peace}
      </p>
      <Evidence s={s} a={s.player} b={id} />
      <h4>Bilateral record</h4>
      {memory?.events.length ? (
        [...memory.events].reverse().map((event, i) => <p key={i}>{event}</p>)
      ) : (
        <p>No previous negotiation recorded.</p>
      )}
      {entries.length > 0 && <h4>Other recent talks</h4>}
      {entries.map((item) => (
        <p key={item.partner}>
          Day {item.day} · {item.partner} · {item.subject} · {item.accepted ? 'Accepted' : 'Declined'}
        </p>
      ))}
    </details>
  )
}
export function Compare({ s }: { s: State }) {
  const [a, first] = useState(s.player),
    [b, second] = useState(s.player === 'PAK' ? 'IND' : 'PAK')
  return (
    <>
      <p>
        Inspect any pair from the India-view scenario. Changes reflect negotiations in this campaign.
      </p>
      <div className="pair">
        {[
          [a, first],
          [b, second],
        ].map(([id, set], i) => (
          <select
            key={i}
            value={String(id)}
            aria-label={'Country ' + (i + 1)}
            onChange={(e) => (set as (id: string) => void)(e.target.value)}
          >
            {all.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        ))}
      </div>
      {a !== b ? (
        <>
          <Evidence s={s} a={a} b={b} />
          {[a, b].map((id) => (
            <p key={id}>
              <b>{nations[id].name}</b> · {interests(id).focus}
            </p>
          ))}
        </>
      ) : (
        <p>Select two different countries.</p>
      )}
      <p className="note">
        India’s MEA bilateral briefs inform India’s ties. Elsewhere the model combines selected security
        assessments, institutions, WTO agreements and 2025 IMF merchandise exports. Missing evidence
        starts at 50. Trade alone does not imply friendship.
      </p>
    </>
  )
}
