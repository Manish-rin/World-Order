import { Profile, WorldFile } from './Snapshot'
import { profiles, commitments, restricted, inheritedOccupation } from './worldStart'
import { keyOf } from './relations'
import { useState } from 'react'
import {
  Shield,
  Swords,
  Users,
  ShieldCheck,
  Ban,
  MapPin,
  Handshake,
  ChevronRight,
  Globe2,
  ArrowUpRight,
  AlertTriangle,
} from 'lucide-react'
import { all, nations, compact, money, pretty, date, relationship, type State } from './game'
import {
  allies,
  bond,
  warWith,
  warsOf,
  other,
  orderProblem,
  orderState,
  military,
  occupied,
  lossOfControl,
  sanctions,
  securityEffects,
  supports,
  type Order,
  type SecurityDeal,
} from './security'
import { file } from './files'

const flag = (id: string) => (
  <img className="flag" src={file('flags/' + nations[id].iso + '.svg')} alt="" />
)
const name = (id: string) => nations[id].name
export function Control({ s, id }: { s: State; id: string }) {
  const owners = s.security.control[id] ?? Array(8).fill('')
  return (
    <div className="sectors">
      {inheritedOccupation(s, id) > 0 && (
        <div className="split">
          <span>Opening occupation remaining</span>
          <b>{pretty(inheritedOccupation(s, id) * 12.5)}% of area</b>
        </div>
      )}
      <div className="split">
        <span>Campaign sectors held</span>
        <b>{8 - occupied(s, id)} / 8 sectors</b>
      </div>
      <div className="territory">
        {owners.map((x: string, i: number) => (
          <i key={i} title={'Sector ' + (i + 1) + ' · ' + name(x || id)} className={x ? 'taken' : ''}>
            {i + 1}
          </i>
        ))}
      </div>
      {[...new Set<string>(owners.filter(Boolean))].map((owner) => (
        <small className="red" key={owner}>
          {name(owner)} holds sectors{' '}
          {owners
            .map((x: string, i: number) => (x === owner ? i + 1 : 0))
            .filter(Boolean)
            .join(', ')}
        </small>
      ))}
    </div>
  )
}
export function SecurityStatus({ s, id }: { s: State; id: string }) {
  const treaty = bond(s, s.player, id),
    war = warWith(s, s.player, id)
  return (
    <>
      {war && <p className="red">At war since {date(war.start)}</p>}
      {treaty && (
        <p>
          {Number.isFinite(treaty.end)
            ? treaty.kind + ' · Guaranteed until ' + date(treaty.end)
            : commitments[keyOf(s.player, id)].join(' · ')}
        </p>
      )}
      {sanctions(s, s.player, id) && (
        <p className="red">Your measures · {restricted(s, s.player, id)?.scope || 'Trade sanctions'}</p>
      )}
      {sanctions(s, id, s.player) && (
        <p className="red">
          {name(id)} · {restricted(s, id, s.player)?.scope || 'Trade sanctions'}
        </p>
      )}
      {occupied(s, id) > 0 && <Control s={s} id={id} />}
    </>
  )
}
type Props = {
  s: State
  initial: string
  update: (s: State) => void
  negotiate: (id: string, kind: SecurityDeal) => void
  locate: (id: string) => void
  budget: () => void
  pause: () => void
}
export function Defense({ s, initial, update, negotiate, locate, budget, pause }: Props) {
  const me = s.player,
    k = s.security,
    wars = warsOf(s, me),
    friends = allies(s, me)
  const [tab, selectTab] = useState(initial === 'world' ? 'World' : initial ? 'Orders' : 'Forces')
  const [id, select] = useState(
    (initial !== 'world' && initial) ||
      (wars[0]
        ? other(wars[0], me)
        : all.filter((c) => c.id !== me).sort((a, b) => relationship(s, a.id) - relationship(s, b.id))[0]
            .id),
  )
  const [confirm, ask] = useState<Order | null>(null)
  const own = military(s, me),
    target = military(s, id),
    effects = securityEffects(s, me),
    war = warWith(s, me, id)
  const orders = (peer: string) => {
    select(peer)
    selectTab('Orders')
    ask(null)
  }
  const apply = (order: Order) => {
    update(orderState(s, id, order))
    ask(null)
  }
  const request = (order: Order) => {
    pause()
    ask(order)
  }
  const price: Partial<Record<Order, string>> = {
    Mobilize:
      money(s.gdp * 0.001) +
      ' now and ' +
      money((s.gdp * 0.016) / 365) +
      ' per day. Reserves arrive over seven days. Stability falls one point. Civilian output slows.',
    'Declare war':
      money(s.gdp * 0.002) +
      ' now, six stability points and at least ' +
      money((s.gdp * 0.055) / 365) +
      ' per day. Expect casualties, displacement and diplomatic backlash. ' +
      (allies(s, id).length ? name(id) + ' has defense partners. ' : '') +
      'Trade ends. Pending oil deposits are lost.',
    'Impose sanctions':
      'Trade and oil contracts with ' +
      name(id) +
      ' end immediately. Oil deposits are lost. Both economies suffer, relations fall ten points and retaliation is possible.',
    'Return territory': 'Return every sector held in ' + name(id) + ' and end its occupation costs.',
  }
  const action = (order: Order, danger = false) => {
    const reason = orderProblem(s, me, id, order)
    if (confirm === order)
      return (
        <div className="confirm">
          <strong>
            <AlertTriangle size={16} />
            {order}
            {order === 'Declare war' ? ' on ' + name(id) : ''}?
          </strong>
          <p>{price[order]}</p>
          <div className="cmdGrid">
            <button className="line" onClick={() => ask(null)}>
              Cancel
            </button>
            <button
              className={danger ? 'danger' : 'gold'}
              disabled={!!reason}
              onClick={() => apply(order)}
            >
              Confirm {order.toLowerCase()}
            </button>
          </div>
        </div>
      )
    return (
      <div className="order">
        <button
          className={danger ? 'danger' : 'line'}
          disabled={!!reason}
          onClick={() => (price[order] ? request(order) : apply(order))}
        >
          {order.includes('sanctions') ? <Ban /> : order === 'Declare war' ? <Swords /> : <Shield />}
          {order}
        </button>
        {reason && <small>{reason}</small>}
      </div>
    )
  }
  const link = (peer: string, caption: string) => (
    <button className="stateLink" onClick={() => orders(peer)}>
      {flag(peer)}
      <span>
        {name(peer)}
        <small>{caption}</small>
      </span>
      <ChevronRight size={16} />
    </button>
  )
  const propose = (kind: SecurityDeal, title: string) => (
    <button className="line" onClick={() => negotiate(id, kind)}>
      <Handshake size={15} />
      {title}
    </button>
  )
  return (
    <div className="command">
      <nav>
        {(['Forces', 'Orders', 'World'] as const).map((t, i) => {
          const Icon = [Shield, Swords, Globe2][i]
          return (
            <button
              key={t}
              className={tab === t ? 'active' : ''}
              onClick={() => {
                selectTab(t)
                ask(null)
              }}
            >
              <Icon size={15} />
              {t}
            </button>
          )
        })}
      </nav>
      {tab === 'Forces' && (
        <>
          <div className="strength">
            <div className="split">
              <span className="minor">
                {flag(me)}
                {name(me)}
              </span>
              <small>
                {own.mobilized
                  ? own.progress === 1
                    ? 'Mobilized'
                    : 'Mobilizing · ' + Math.round(own.progress * 100) + '%'
                  : 'Standing forces'}
              </small>
            </div>
            <div className="strengthNumbers">
              <div>
                <Users size={16} />
                Personnel<b>{compact(own.active)}</b>
              </div>
              <div>
                <ShieldCheck size={16} />
                Readiness<b>{own.readiness.toFixed(1)}%</b>
              </div>
            </div>
            <div className="readiness">
              <i style={{ width: own.readiness + '%' }} />
            </div>
            <div className="split">
              <span>Reserves available</span>
              <b>
                {k.edition && !profiles[me].reserve
                  ? 'Unreported'
                  : pretty(Math.round(own.reserve * (1 - own.progress)))}
              </b>
            </div>
          </div>
          <Profile s={s} id={me} />
          {action(own.mobilized ? 'Stand down' : 'Mobilize')}
          <button className="gold wide" onClick={() => selectTab('Orders')}>
            <Swords />
            Issue international orders
            <ChevronRight />
          </button>
          {wars.map((w) => (
            <div key={w.a + w.b}>
              {link(other(w, me), 'At war · ' + (s.day - w.start) + ' days · ' + w.orders[me])}
            </div>
          ))}
          {s.inbox
            .filter((i) => ['Peace', 'Alliance', 'Armistice'].includes(i.kind))
            .map((i) => (
              <div key={i.id}>{link(i.id, i.kind + ' proposal · Review terms')}</div>
            ))}
          <h3>National impact · since day one</h3>
          <Control s={s} id={me} />
          <div className="details">
            {[
              ['Extra spending / day', money((s.gdp * effects.spending) / 365)],
              ['Annual growth penalty', effects.drag.toFixed(2) + ' pts'],
              ['War exhaustion', own.fatigue.toFixed(1) + ' / 100'],
              ['Military casualties', pretty(own.losses)],
              ['Replacements trained', pretty(own.replaced || 0)],
              ['Civilians displaced', pretty(own.displaced)],
              ['Infrastructure damage', own.damage.toFixed(1) + '%'],
            ].map(([a, b]) => (
              <div className="split" key={a}>
                <span>{a}</span>
                <b>{b}</b>
              </div>
            ))}
          </div>
          {friends
            .filter((peer) => Number.isFinite(bond(s, me, peer)!.end))
            .map((peer) => (
              <div key={peer}>{link(peer, 'Defense ally · ' + date(bond(s, me, peer)!.end))}</div>
            ))}
          {k.sanctions
            .filter((p) => [p.a, p.b].includes(me))
            .map((p) => (
              <div key={p.a + p.b}>
                {link(other(p, me), p.a === me ? 'Sanctioned by you' : 'Sanctions against you')}
              </div>
            ))}
          <button className="wide line" onClick={budget}>
            Adjust defense funding
            <ArrowUpRight />
          </button>
          <p className="note">
            Personnel estimates vary by source. Losses are simulated. Readiness responds to defense
            spending, deployments and cash shortages. Allies provide defensive support automatically at a
            daily cost.
          </p>
        </>
      )}
      {tab === 'Orders' && (
        <>
          <div className="target">
            {flag(id)}
            <select aria-label="Foreign government" value={id} onChange={(e) => orders(e.target.value)}>
              {all
                .filter((n) => n.id !== me)
                .map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
            </select>
            <button
              className="line"
              title="Locate on control map"
              aria-label="Locate on control map"
              onClick={() => locate(id)}
            >
              <MapPin size={17} />
            </button>
          </div>
          <div className="comparison">
            <div className="split">
              <span>{name(me)}</span>
              <span>{name(id)}</span>
            </div>
            <div className="versus">
              <i style={{ width: (100 * own.power) / Math.max(1, own.power + target.power) + '%' }} />
            </div>
            <div className="split">
              <b>{compact(own.active)}</b>
              <small>Personnel</small>
              <b>{compact(target.active)}</b>
            </div>
            <div className="split">
              <b>{Math.round(own.readiness)}%</b>
              <small>Readiness</small>
              <b>{Math.round(target.readiness)}%</b>
            </div>
            <div className="split">
              <b>{friends.length}</b>
              <small>Defense allies</small>
              <b>{allies(s, id).length}</b>
            </div>
            <small>Estimated strength before distance, allies and other fronts.</small>
          </div>
          <details className="file">
            <summary>{name(id)} · Campaign impact</summary>
            <p>
              Output {money(target.economy)} · Stability {Math.round(target.stability)}% · Exhaustion{' '}
              {Math.round(target.fatigue)}%
            </p>
            <p>
              {pretty(target.losses)} military casualties · {pretty(target.displaced)} displaced ·{' '}
              {target.damage.toFixed(1)}% damage
            </p>
            <p>
              Security costs {money((target.economy * securityEffects(s, id).spending) / 365)} / day ·
              Growth penalty {securityEffects(s, id).drag.toFixed(2)} pts
            </p>
          </details>
          <Profile s={s} id={id} />
          <SecurityStatus s={s} id={id} />
          {war ? (
            <div className="front">
              <div className="split">
                <b>Front orders</b>
                <small>{s.day - war.start} days</small>
              </div>
              <div className="stance">
                {(['Advance', 'Hold', 'Withdraw'] as const).map((o) => (
                  <button
                    key={o}
                    disabled={!!orderProblem(s, me, id, o)}
                    className={war.orders[me] === o ? 'active' : ''}
                    onClick={() => apply(o)}
                  >
                    {o}
                  </button>
                ))}
              </div>
              <p>
                {war.limited
                  ? 'Limited hostilities. Only diplomatic settlement can end this front.'
                  : war.orders[me] === 'Hold'
                    ? 'Defend current lines and conserve resources.'
                    : war.orders[me] === 'Withdraw'
                      ? 'Relinquish occupied sectors gradually. The war continues until a settlement.'
                      : 'Press for control at higher cost and risk.'}
              </p>
              <div className="split">
                <span>Front pressure</span>
                <b>
                  {war.limited
                    ? 'No ground front'
                    : war.pressure === 0
                      ? 'Even'
                      : (war.pressure > 0 ? war.a : war.b) +
                        ' · ' +
                        Math.round(Math.abs(war.pressure)) +
                        '%'}
                </b>
              </div>
              <div className="split">
                <span>Campaign casualties</span>
                <b>
                  {compact(war.losses[me])} / {compact(war.losses[id])}
                </b>
              </div>
              <div className="split">
                <span>Newly displaced</span>
                <b>{pretty(war.displaced)}</b>
              </div>
              <small>
                {!war.limited && 'At 100% pressure, control shifts by one region or sector. '}
                {supports(s, war).length
                  ? 'Supporting the defender · ' + supports(s, war).map(name).join(', ')
                  : ''}
              </small>
              {!occupied(s, id) && <Control s={s} id={id} />}
              <Control s={s} id={me} />
              <div className="cmdGrid">
                {propose('Peace', 'Peace treaty')}
                {propose('Armistice', 'Armistice')}
              </div>
              <p>
                Peace restores borders. An armistice freezes current control. Both require agreement.
              </p>
            </div>
          ) : (
            <>
              <div className="split">
                <span>Trust · {relationship(s, id)}/100</span>
                <b>{target.mobilized ? 'Mobilized' : 'Standing forces'}</b>
              </div>
              {allies(s, id).length > 0 && (
                <p>Defense partners · {allies(s, id).map(name).join(', ')}</p>
              )}
              {lossOfControl(s, id, me) > 0 && action('Return territory')}
              {!bond(s, me, id) && (
                <div className="propose">{propose('Alliance', 'Propose defense alliance')}</div>
              )}
            </>
          )}
          {action(sanctions(s, me, id) ? 'Lift sanctions' : 'Impose sanctions')}
          {!war && action('Declare war', true)}
        </>
      )}
      {tab === 'World' && (
        <>
          <div className="split">
            <b>Interstate fronts</b>
            <small>{k.wars.length} worldwide</small>
          </div>
          {!k.wars.length && <p>No active wars in this campaign.</p>}
          {k.wars.map((w) => (
            <button className="stateLink" key={w.a + w.b} onClick={() => locate(w.b === me ? w.a : w.b)}>
              <Swords className="red" />
              <span>
                {name(w.a)} · {name(w.b)}
                <small>
                  {w.limited ? 'Limited · ' : ''}
                  {date(w.start)}
                  {w.displaced ? ' · ' + pretty(w.displaced) + ' newly displaced' : ''}
                </small>
              </span>
              <MapPin size={16} />
            </button>
          ))}
          <WorldFile s={s} locate={locate} />
          <h3>Campaign sectors</h3>
          {!Object.keys(k.control).length && <p>No additional sector changes.</p>}
          {Object.keys(k.control).map((home) => (
            <div key={home}>
              <button className="stateLink" onClick={() => locate(home)}>
                {flag(home)}
                {name(home)}
                <MapPin size={16} />
              </button>
              <Control s={s} id={home} />
            </div>
          ))}
          <details className="file">
            <summary>Campaign treaties · {k.bonds.length}</summary>
            {k.bonds.map((p) => (
              <p key={p.a + p.b}>
                {name(p.a)} · {name(p.b)}
                <br />
                {p.kind} until {date(p.end)}
              </p>
            ))}
          </details>
          <details className="file">
            <summary>Campaign sanctions · {k.sanctions.length}</summary>
            {k.sanctions.map((p) => (
              <p key={p.a + p.b}>
                {name(p.a)} → {name(p.b)} · {date(p.start)}
              </p>
            ))}
          </details>
          <h3>Security dispatches</h3>
          {k.log.slice(0, 30).map((e, i) => (
            <div key={i} className="event">
              <small>{date(e.day)}</small>
              {e.text}
            </div>
          ))}
          {!k.log.length && <p>Start the clock to follow decisions by other governments.</p>}
        </>
      )}
    </div>
  )
}
