import { Profile, Pacts } from './Snapshot'
import { arrangements, profiles } from './worldStart'
import { Defense, SecurityStatus, Control } from './Defense'
import { blocked, securityEffects, isSecurity, securityText, warsOf, other, warWith } from './security'
import { engineName, modelReady, applyTurn, interpret } from './intelligence'
import { Dossier, Compare, Evidence } from './Dossier'
import { interests } from './agents'
import { migrate } from './game'
import { file } from './files.ts'
import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock3,
  Coins,
  Crosshair,
  Globe2,
  Handshake,
  Landmark,
  Map as MapIcon,
  Minus,
  Newspaper,
  Pause,
  Play,
  Plus,
  Radio,
  Save,
  ScrollText,
  Search,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Swords,
  TrendingUp,
  Users,
  Waypoints,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import {
  decision,
  resolveDecision,
  advance,
  all,
  available,
  relationLabel,
  capacity,
  clamp,
  compact,
  cost,
  date,
  departments,
  effects,
  intervene,
  lead,
  money,
  nations,
  newGame,
  partner,
  pending,
  pretty,
  price,
  problem,
  producers,
  relationship,
  remaining,
  reserved,
  sign,
  summary,
  type State,
} from './game.ts'
import { converse } from './diplomacy.ts'
import { MapView, home, layers, type Layer } from './Map.tsx'
import '@fontsource/cinzel/latin-600.css'
import '@fontsource/source-serif-4/latin-400.css'
import '@fontsource/source-serif-4/latin-600.css'
import './style.css'
const nav: [string, LucideIcon][] = [
  ['World', Globe2],
  ['Diplomacy', Handshake],
  ['Economy', Landmark],
  ['Government', Users],
  ['Defense', Shield],
  ['Treaties', ScrollText],
]
const icons = [MapIcon, Waypoints, TrendingUp, Zap, Swords]
const slots = 'world-order.1.'
function load(slot: string): State | null {
  try {
    const s = JSON.parse(localStorage.getItem(slots + slot) || 'null')
    return s && nations[s.player] && s.day > 0 ? migrate(s) : null
  } catch {
    return null
  }
}
function Flag({ id }: { id: string }) {
  return <img className="flag" alt="" src={file('flags/' + nations[id].iso + '.svg')} />
}
function Emblem() {
  return (
    <svg
      width="52"
      height="50"
      viewBox="-27 -26 54 52"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      aria-hidden="true"
    >
      <g transform="translate(0 -2)">
        <circle r="15" />
        <ellipse rx="7.5" ry="15" />
        <path d="M0-15V15M-15 0H15M-13 -8Q0-4 13-8M-13 8Q0 4 13 8" />
      </g>
      {[-1, 1].map((side) => (
        <g key={side} transform={'scale(' + side + ' 1)'}>
          <path d="M4 22Q-22 17-21-8" />
          {Array.from({ length: 8 }, (_, i) => (
            <path
              key={i}
              transform={'rotate(' + (-i * 10 + 12) + ' 0 0)'}
              d="M-21 0Q-26-4-24-8Q-20-4-21 0 M-21 0Q-21-4-17-6Q-17-2-21 0"
              fill="currentColor"
              stroke="none"
            />
          ))}
        </g>
      ))}
    </svg>
  )
}
function Row({ title, value }: { title: string; value: React.ReactNode }) {
  return (
    <div className="row">
      <span>{title}</span>
      <b>{value}</b>
    </div>
  )
}
const initial = load('auto') || newGame()
function App() {
  const [s, set] = useState(initial),
    [v, setV] = useState(home(initial.player)),
    [layer, setLayer] = useState<Layer>('Political')
  const [target, selectTarget] = useState('')
  const [panel, open] = useState(''),
    [id, focus] = useState(partner(initial)),
    [query, search] = useState(''),
    [message, type] = useState(''),
    [speed, run] = useState(0)
  const [small, fold] = useState(window.innerWidth < 760 || window.innerHeight < 620),
    [labels, toggle] = useState(true),
    [notice, notify] = useState(''),
    [oilScenario, setOilScenario] = useState(false),
    [choice, choose] = useState(''),
    [budget, edit] = useState(s.policy)
  const [manual, slot] = useState(load('save'))
  const c = nations[s.player],
    n = nations[id],
    e = effects(s),
    draft = s.drafts[id],
    trust = relationship(s, id)
  const chat = useRef<HTMLDivElement>(null)
  const [enabled, enable] = useState(true),
    [ready, online] = useState(false),
    [pendingText, waiting] = useState('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => {
    if (panel === 'Talk') modelReady().then(online)
  }, [panel, id])
  function cancelTurn() {
    request.current?.abort()
    request.current = null
    waiting('')
  }
  const modalPause =
    !!pendingText ||
    [
      'Cabinet decision',
      'Settings',
      'New campaign',
      'Start campaign',
      'How to play',
      'Load campaign',
    ].includes(panel)
  const show = (name: string) => {
    cancelTurn()
    search('')
    type('')
    if (name === 'Economy') edit(s.policy)
    open(name)
  }
  const pick = (key: string, name = 'Country') => {
    focus(key)
    if (key !== s.player && name === 'Country' && layer === 'Control') {
      selectTarget(key)
      show('Defense')
      return
    }
    show(key === s.player ? 'Overview' : name)
  }
  const act = (text: string) => {
    if (text.trim()) {
      set((prev) => converse(prev, id, text.trim()))
      type('')
    }
  }
  async function sendMessage() {
    const text = message.trim()
    if (!text || request.current) return
    if (!enabled || !ready) {
      act(text)
      return
    }
    const ctrl = new AbortController()
    request.current = ctrl
    waiting(text)
    type('')
    const timeout = setTimeout(() => ctrl.abort(), 60000)
    try {
      const result = await interpret(s, id, text, ctrl.signal)
      if (request.current === ctrl) set((prev) => applyTurn(prev, id, text, result))
    } catch {
      if (request.current === ctrl) {
        online(false)
        type(text)
        notify('AI unavailable · Message kept')
      }
    } finally {
      clearTimeout(timeout)
      if (request.current === ctrl) {
        request.current = null
        waiting('')
      }
    }
  }
  const restore = (state: State) => {
    set(state)
    setOilScenario(false)
    run(0)
    setV(home(state.player))
    setLayer('Political')
    focus(partner(state))
    show('')
  }
  useEffect(() => {
    try {
      localStorage.setItem(slots + 'auto', JSON.stringify(s))
    } catch {
      notify('Automatic save unavailable')
    }
  }, [s])
  useEffect(() => {
    if (!speed || modalPause) return
    const t = setInterval(() => set(advance), 10000 / speed)
    return () => clearInterval(t)
  }, [speed, modalPause])
  useEffect(() => {
    const attacked = s.security.wars.find((w) => w.b === s.player && w.start === s.day)
    if (attacked) {
      run(0)
      selectTarget(attacked.a)
      setLayer('Control')
      show('Defense')
      notify(nations[attacked.a].name + ' declared war')
    } else if (s.oilScenario !== false && s.day === 31 && speed) {
      run(0)
      show('Crisis report')
    } else if (panel === 'Cabinet decision' && !decision(s)) show('')
  }, [s.day])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => notify(''), 2800)
    return () => clearTimeout(t)
  }, [notice])
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight
  }, [panel, s.chats[id]?.length, pendingText])
  useEffect(() => {
    const keys = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') show('')
      if (
        ev.target instanceof HTMLSelectElement ||
        ev.target instanceof HTMLInputElement ||
        ev.target instanceof HTMLTextAreaElement ||
        ev.target instanceof HTMLButtonElement
      )
        return
      if (ev.code === 'Space') {
        ev.preventDefault()
        run((x) => (x ? 0 : 1))
      }
    }
    const pause = () => {
      if (document.hidden) run(0)
    }
    document.addEventListener('keydown', keys)
    document.addEventListener('visibilitychange', pause)
    return () => {
      document.removeEventListener('keydown', keys)
      document.removeEventListener('visibilitychange', pause)
    }
  }, [])
  const zoom = (factor: number) => setV({ ...v, zoom: clamp(v.zoom * factor, v.globe ? 0.65 : 0.24, 6) })
  const stats: [LucideIcon, string, string, string][] = [
    [Coins, 'Treasury', money(s.cash), 'Economy'],
    [TrendingUp, 'GDP', money(s.gdp), 'Economy'],
    [Users, 'Population', compact(c.pop), 'Overview'],
    [ShieldCheck, 'Stability', Math.round(s.stability) + '%', 'Government'],
  ]
  const issue = decision(s)
  const crisis = s.oilScenario !== false && s.day <= 30,
    deficit = remaining(s),
    unfilled = Math.max(0, deficit - pending(s)),
    buddy = partner(s)
  const fronts = warsOf(s, s.player)
  const openDefense = (id = '') => {
    selectTarget(id)
    show('Defense')
  }
  function locate(id: string) {
    setV(home(id, v.globe))
    setLayer('Control')
    show('')
  }
  const military = s.contracts.filter((t) => t.kind === 'Non-aggression' && t.status === 'Active')
  const label =
    panel === 'Country'
      ? n.name
      : panel === 'Overview'
        ? c.name
        : panel === 'Talk'
          ? 'Diplomatic channel'
          : panel
  const list = ['Diplomacy', 'Find country', 'New campaign', 'Suppliers'].includes(panel)
  const filtered = all.filter(
    (a) =>
      (!['Diplomacy', 'Suppliers'].includes(panel) || a.id !== s.player) &&
      (panel !== 'Suppliers' || producers.includes(a.id)) &&
      [a.name, a.id, a.capital, a.iso, a.id === 'ARE' ? 'UAE' : '']
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  const ahead =
    panel === 'Suppliers'
      ? filtered.sort((a, b) => lead(s, a.id) - lead(s, b.id))
      : panel === 'Diplomacy'
        ? filtered.sort(
            (a, b) =>
              Number(b.id === buddy) - Number(a.id === buddy) ||
              relationship(s, b.id) - relationship(s, a.id),
          )
        : filtered
  const dialog = (key: string) => {
    if (key === s.player) show('Overview')
    else pick(key, 'Talk')
  }
  const incoming = s.inbox.find((m) => isSecurity(m.kind)) ?? s.inbox[0]
  const invitation = s.inbox.find((m) => m.id === id)
  const sorted = s.news.slice(0, 3)
  const budgetEffect = effects(s, budget)
  const homeNation = panel === 'Overview' ? c : n
  function save() {
    try {
      localStorage.setItem(slots + 'save', JSON.stringify(s))
      slot(s)
      notify('Campaign saved · Day ' + s.day)
    } catch {
      notify('Save unavailable in this browser')
    }
  }
  return (
    <div className="app">
      <header>
        <button className="brand" onClick={() => show('How to play')}>
          <Emblem />
          <span>World Order</span>
        </button>
        <button className="country" title="Choose your country" onClick={() => show('New campaign')}>
          <Flag id={s.player} />
          <strong>{c.name}</strong>
          <ChevronDown size={16} />
        </button>
        <div className="stats">
          {stats.map(([Icon, title, value, page]) => (
            <button key={title} className={'stat ' + title} onClick={() => show(page)}>
              <Icon />
              <span>
                <small>{title}</small>
                <b>{value}</b>
              </span>
            </button>
          ))}
        </div>
        <div className="time">
          <div>
            <b>{date(s.day)}</b>
            <small className={speed && !modalPause ? 'green' : ''}>
              {speed && !modalPause ? 'Running' : 'Paused'}
            </small>
          </div>
          <div className="clock">
            <button
              title={speed ? 'Pause' : 'Play'}
              aria-label={speed ? 'Pause' : 'Play'}
              onClick={() => run(speed ? 0 : 1)}
            >
              {speed && !modalPause ? (
                <Pause size={16} fill="currentColor" />
              ) : (
                <Play size={16} fill="currentColor" />
              )}
            </button>
            <button
              title="Change speed"
              aria-label="Change speed"
              onClick={() => run(speed === 1 ? 4 : speed === 4 ? 12 : 1)}
            >
              {speed || 1}×
            </button>
          </div>
        </div>
        <button className="gear" aria-label="Settings" onClick={() => show('Settings')}>
          <Settings size={21} />
        </button>
      </header>
      <main>
        <MapView
          view={v}
          setView={setV}
          layer={layer}
          s={s}
          labels={labels}
          selected={['Country', 'Talk'].includes(panel) ? id : ''}
          select={pick}
        />
        <div className="shade" />
        <aside className="rail glass">
          {nav.map(([name, Icon]) => (
            <button
              aria-label={name}
              key={name}
              className={(panel || 'World') === name ? 'active' : ''}
              onClick={() => {
                if (name === 'World') {
                  setV(home(s.player, v.globe))
                  show('')
                } else if (name === 'Defense') openDefense()
                else show(name)
              }}
            >
              <Icon />
              {name}
              {name === 'Defense' && fronts.length > 0 && <i className="frontCount">{fronts.length}</i>}
            </button>
          ))}
        </aside>
        <div className="topTools">
          <div className="switch glass">
            {[false, true].map((g, i) => (
              <button
                key={i}
                className={g === v.globe ? 'active' : ''}
                onClick={() => setV({ ...v, globe: g, zoom: 1 })}
              >
                {g ? <Globe2 /> : <MapIcon />}
                {g ? '3D' : '2D'}
              </button>
            ))}
          </div>
          <button
            title="Find country"
            aria-label="Find country"
            className="glass find"
            onClick={() => show('Find country')}
          >
            <Search size={18} />
          </button>
        </div>
        {!panel && (
          <section className={'brief glass ' + (small ? 'fold' : '')}>
            <button className="briefhead" onClick={() => fold(!small)}>
              <Newspaper size={20} />
              <strong>Daily Briefing</strong>
              {small ? <ChevronDown /> : <ChevronUp />}
            </button>
            {!small && (
              <>
                {fronts.length > 0 && (
                  <button
                    className="briefrow issue"
                    onClick={() => openDefense(other(fronts[0], s.player))}
                  >
                    <span className="symbol">
                      <Swords />
                    </span>
                    <span>
                      <small>
                        At war · {fronts.length} {fronts.length === 1 ? 'front' : 'fronts'}
                      </small>
                      Review military orders
                    </span>
                    <ChevronRight />
                  </button>
                )}
                {issue && (
                  <button className="briefrow issue" onClick={() => show('Cabinet decision')}>
                    <span className="symbol">
                      <Users />
                    </span>
                    <span>
                      <small>Cabinet decision</small>
                      {issue.title}
                    </span>
                    <ChevronRight />
                  </button>
                )}
                {!s.security.edition && (
                  <button className="briefrow" onClick={() => show('New campaign')}>
                    <span className="symbol">
                      <Globe2 />
                    </span>
                    <span>
                      <small>December 2026 available</small>Start updated campaign
                    </span>
                    <ChevronRight />
                  </button>
                )}
                {s.oilScenario === false ? (
                  <div className="feature">
                    <div
                      className="atlasArt"
                      style={{
                        backgroundImage:
                          'linear-gradient(105deg,#11283c5c,#11283ceb 78%),url(' +
                          file('relief.jpg') +
                          ')',
                      }}
                    >
                      <Globe2 size={94} strokeWidth={0.65} />
                      <span>
                        WORLD ORDER
                        <br />
                        <b>22 DEC 2026</b>
                      </span>
                    </div>
                    <div className="story">
                      <h2>Global security</h2>
                      <p>
                        {s.security.wars.length} active interstate fronts ·{' '}
                        {Object.values(s.security.pressure || {}).filter(Boolean).length} countries
                        affected by armed groups or spillover.
                      </p>
                      <div className="action">
                        <span>
                          <MapIcon size={14} />
                          Day {s.day}
                        </span>
                        <button className="gold" onClick={() => openDefense('world')}>
                          World report
                          <ArrowRight size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="feature">
                    <div className="art">
                      <span className={'tag ' + (!deficit || !crisis ? 'clear' : '')}>
                        <i />
                        {!crisis ? 'REPORT' : !deficit ? 'SECURED' : 'CRISIS'}
                      </span>
                    </div>
                    <div className="story">
                      <h2>
                        {!crisis
                          ? 'Energy report'
                          : !deficit
                            ? 'Fuel supply secured'
                            : 'Oil supply crisis'}
                      </h2>
                      <p>
                        {s.report ||
                          (!deficit
                            ? 'Your emergency stock covers the full shortfall.'
                            : s.day >= 19
                              ? 'The shortage is reducing output and public confidence.'
                              : 'A delayed shipment threatens your national fuel reserves.')}
                      </p>
                      <div className="action">
                        <span>
                          <Clock3 size={14} />
                          {!crisis
                            ? 'Day 30'
                            : !deficit
                              ? 'Resolved'
                              : s.day < 19
                                ? 19 - s.day + ' days left'
                                : 'In progress'}
                        </span>
                        <button
                          className="gold"
                          onClick={() =>
                            show(
                              s.oilScenario === false
                                ? 'Suppliers'
                                : crisis
                                  ? 'Oil supply crisis'
                                  : 'Crisis report',
                            )
                          }
                        >
                          {crisis && deficit ? 'Respond' : 'Review'}
                          <ArrowRight size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                <button className="briefrow" onClick={() => dialog(incoming?.id ?? buddy)}>
                  <span className="symbol">
                    <Handshake />
                  </span>
                  <span>
                    <small>Diplomacy</small>
                    {incoming
                      ? nations[incoming.id].name + ' requests talks'
                      : s.contracts.some((t) => t.id === buddy)
                        ? 'Partner update'
                        : (buddy === 'ARE' ? 'UAE' : 'Saudi') + ' trade offer'}
                  </span>
                  <ChevronRight />
                </button>
                <button className="briefrow" onClick={() => show('Economy')}>
                  <span className="symbol">
                    <Landmark />
                  </span>
                  <span>
                    <small>Economy</small>
                    {s.reviewed ? 'Budget outlook' : 'Budget review'}
                  </span>
                  <ChevronRight />
                </button>
              </>
            )}
          </section>
        )}
        <div className="zoom glass">
          <button aria-label="Zoom in" onClick={() => zoom(1.3)}>
            <Plus />
          </button>
          <button aria-label="Zoom out" onClick={() => zoom(1 / 1.3)}>
            <Minus />
          </button>
          <button
            aria-label="Center map"
            title="Center map"
            onClick={() => setV(home(s.player, v.globe))}
          >
            <Crosshair />
          </button>
        </div>
        <div className="layers glass">
          {layers.map((key, i) => {
            const Icon = icons[i]
            return (
              <button key={key} className={layer === key ? 'active' : ''} onClick={() => setLayer(key)}>
                <Icon />
                {key}
              </button>
            )
          })}
        </div>
        {layer !== 'Political' && (
          <div className="legend glass">
            {(layer === 'Control'
              ? [
                  '#459a8a Ally',
                  '#bb5149 War',
                  '#926098 Sanctions',
                  '#e4a44f Occupied',
                  ...(s.security.edition ? ['#267782 Separate control', '#a66a46 Conflict'] : []),
                ]
              : layer === 'Energy'
                ? ['#39948b Supplier', '#586679 Importer']
                : layer === 'Economy'
                  ? ['#3a9186 GDP ≥ $1T', '#567b94 $100B–1T', '#68627b ≤ $100B']
                  : ['#388f77 Friendly', '#647789 Neutral', '#a45248 Strained', '#49575f Unassessed']
            ).map((l) => (
              <span key={l}>
                <i style={{ background: l.slice(0, 7) }} />
                {l.slice(8)}
              </span>
            ))}
          </div>
        )}
        <button className="help" title="How to play" onClick={() => show('How to play')}>
          <BookOpen size={17} /> Guide
        </button>
        {panel && (
          <div className="veil" onClick={() => show('')}>
            <section
              className={'dialog glass ' + (panel === 'Talk' ? 'talk' : '')}
              onClick={(ev) => ev.stopPropagation()}
              role="dialog"
              aria-label={label}
            >
              <div className="heading">
                <h2>{label}</h2>
                <button aria-label="Close" onClick={() => show('')}>
                  <X size={20} />
                </button>
              </div>
              <div className="body">
                {panel === 'Defense' && (
                  <Defense
                    key={target}
                    s={s}
                    initial={target}
                    pause={() => run(0)}
                    update={(next) => {
                      set(next)
                      setLayer('Control')
                    }}
                    budget={() => show('Economy')}
                    locate={locate}
                    negotiate={(peer, kind) => {
                      set(
                        converse(
                          s,
                          peer,
                          kind === 'Alliance'
                            ? 'Propose a defense alliance'
                            : kind === 'Peace'
                              ? 'Propose a peace treaty'
                              : 'Propose an armistice',
                        ),
                      )
                      dialog(peer)
                    }}
                  />
                )}
                {panel === 'Compare relations' && (
                  <>
                    <Compare s={s} />
                    <button className="wide line" onClick={() => show('Diplomacy')}>
                      Back to diplomacy
                    </button>
                  </>
                )}
                {panel === 'Diplomacy' && (
                  <>
                    <button className="line wide compare" onClick={() => show('Compare relations')}>
                      <Waypoints size={16} />
                      Compare any two countries
                    </button>
                    {s.inbox.length > 0 && (
                      <details className="file">
                        <summary>Incoming proposals · {s.inbox.length}</summary>
                        {s.inbox.map((m) => (
                          <button className="inbound" key={m.id} onClick={() => dialog(m.id)}>
                            <Flag id={m.id} />
                            {nations[m.id].name} · {m.kind}
                            <ChevronRight size={14} />
                          </button>
                        ))}
                      </details>
                    )}
                  </>
                )}
                {list && (
                  <>
                    <label className="input">
                      <Search size={18} />
                      <input
                        autoFocus
                        placeholder="Search by country or capital"
                        value={query}
                        onChange={(ev) => search(ev.target.value)}
                      />
                    </label>
                    <p>
                      {panel === 'New campaign'
                        ? 'Choose a nation to start a new campaign.'
                        : panel === 'Suppliers'
                          ? 'Available simulated exports · earliest delivery first'
                          : panel === 'Diplomacy'
                            ? 'Select a delegation to start negotiations.'
                            : 'Select a country to locate it on the map.'}
                    </p>
                    <div className="results">
                      {ahead.map((a) => (
                        <button
                          key={a.id}
                          onClick={() => {
                            if (panel === 'New campaign') {
                              choose(a.id)
                              show('Start campaign')
                            } else if (panel === 'Find country') {
                              setV(home(a.id, v.globe))
                              pick(a.id)
                            } else dialog(a.id)
                          }}
                        >
                          <Flag id={a.id} />
                          <span>
                            {a.name}
                            <small>
                              {panel === 'Suppliers'
                                ? pretty(capacity(s, a.id)) +
                                  ' bbl · $' +
                                  price(s, a.id) +
                                  ' · ' +
                                  lead(s, a.id) +
                                  ' days'
                                : a.capital}
                            </small>
                          </span>
                          {panel === 'Diplomacy' ? (
                            <em>{relationLabel(s.player, a.id, relationship(s, a.id))}</em>
                          ) : (
                            <ChevronRight size={16} />
                          )}
                        </button>
                      ))}
                      {!ahead.length && <p>No matching nations.</p>}
                    </div>
                  </>
                )}
                {panel === 'Start campaign' && (
                  <>
                    <div className="delegate">
                      <Flag id={choice} />
                      {nations[choice].name}
                    </div>
                    <p>
                      Begin on {date(1)} with reported military estimates, selected conflicts, defense
                      commitments and restrictions. Events after day one are simulated. Your current
                      autosave will be replaced. Your manual save is kept.
                    </p>
                    <label className="scenario">
                      <input
                        type="checkbox"
                        checked={oilScenario}
                        onChange={(e) => setOilScenario(e.currentTarget.checked)}
                      />{' '}
                      Add a fictional oil supply crisis
                    </label>
                    <button
                      className="gold wide"
                      onClick={() => restore(newGame(choice, true, oilScenario))}
                    >
                      Start as {nations[choice].name}
                    </button>
                    <button className="wide line" onClick={() => show('New campaign')}>
                      Back to nations
                    </button>
                  </>
                )}
                {['Country', 'Overview'].includes(panel) && (
                  <>
                    <div className="delegate">
                      <Flag id={homeNation.id} />
                      {homeNation.region}
                    </div>
                    <Row title="Capital / seat" value={homeNation.capital} />
                    <Row title={'Population · ' + homeNation.py} value={pretty(homeNation.pop)} />
                    <Row
                      title={'GDP · ' + homeNation.gy}
                      value={homeNation.gdp ? money(homeNation.gdp) : 'Unavailable'}
                    />
                    <Profile s={s} id={homeNation.id} />
                    {panel === 'Country' ? (
                      <>
                        <SecurityStatus s={s} id={id} />
                        <Evidence s={s} a={s.player} b={id} />
                        <Row title="Available oil exports" value={pretty(capacity(s, id)) + ' bbl'} />
                        <button className="wide gold" onClick={() => dialog(id)}>
                          <Handshake />
                          Open diplomacy
                        </button>
                        <button className="wide line" onClick={() => openDefense(id)}>
                          <Swords />
                          Defense &amp; sanctions
                        </button>
                      </>
                    ) : (
                      <>
                        <Row title="GDP · simulated" value={money(s.gdp)} />
                        <Row title="Treasury" value={money(s.cash)} />
                        <Row title="Stability" value={Math.round(s.stability) + '%'} />
                        <button className="wide gold" onClick={() => show('Government')}>
                          Manage government
                        </button>
                      </>
                    )}
                    <p className="note">
                      Starting figures from the World Bank and Natural Earth. Diplomatic ties, supplies
                      and treasury are simulated.
                    </p>
                  </>
                )}
                {panel === 'Talk' && (
                  <>
                    <div className="delegate">
                      <Flag id={id} />
                      <span>
                        {n.name}
                        <small>
                          {relationLabel(s.player, id, trust)} · {trust}/100
                        </small>
                      </span>
                      <button onClick={() => show('Diplomacy')}>Change</button>
                    </div>
                    <div className="modebar">
                      <button
                        onClick={() => {
                          if (!ready) modelReady().then(online)
                          enable(ready ? !enabled : true)
                        }}
                        disabled={!!pendingText}
                        title="Switch dialogue mode"
                        className={ready && enabled ? 'live' : ''}
                      >
                        <i />
                        {enabled && ready
                          ? 'Local AI · ' + engineName()
                          : ready
                            ? 'Quick replies · Enable AI'
                            : 'Rules mode · Check AI'}
                      </button>
                      <span>Day {s.day}</span>
                    </div>
                    <button className="securityLink" onClick={() => openDefense(id)}>
                      <Swords size={14} />
                      {warWith(s, s.player, id)
                        ? 'At war · Review front and peace terms'
                        : 'Alliances, sanctions & defense'}
                      <ChevronRight size={14} />
                    </button>
                    {invitation && !draft && (
                      <button
                        className="securityLink"
                        disabled={!!pendingText}
                        onClick={() =>
                          act(
                            'Please draft your ' +
                              (invitation.kind === 'Peace' ? 'peace treaty' : invitation.kind) +
                              ' proposal.',
                          )
                        }
                      >
                        <Handshake size={14} />
                        Review {invitation.kind.toLowerCase()} proposal
                        <ChevronRight size={14} />
                      </button>
                    )}
                    <Dossier key={id} s={s} id={id} />
                    <div className="chat" ref={chat} aria-live="polite">
                      <p>
                        {warWith(s, s.player, id)
                          ? 'We can discuss peace or a ceasefire along the current lines.'
                          : blocked(s, s.player, id)
                            ? 'Sanctions are interrupting normal trade.'
                            : id === buddy
                              ? 'We can discuss a trade pact or offer up to ' +
                                pretty(capacity(s, id)) +
                                ' barrels of oil at $' +
                                price(s, id) +
                                ' each. What are your terms?'
                              : 'Welcome to the ' +
                                n.name +
                                ' delegation. Our priorities include ' +
                                interests(id).focus +
                                '.'}
                      </p>
                      {s.chats[id]?.map((m, i) => (
                        <p className={m.you ? 'me' : ''} key={i}>
                          {m.text}
                        </p>
                      ))}
                      {pendingText && (
                        <>
                          <p className="me">{pendingText}</p>
                          <button
                            className="thinking"
                            onClick={() => {
                              type(pendingText)
                              cancelTurn()
                            }}
                          >
                            Consulting the delegation… · Cancel
                          </button>
                        </>
                      )}
                    </div>
                    {draft && (
                      <div className="draft">
                        <small>Proposed agreement</small>
                        <b>{summary(draft)}</b>
                        {isSecurity(draft.kind) && <p>{securityText(draft.kind)}</p>}
                        {draft.kind === 'Oil' && (
                          <p>
                            {money(cost(draft) * 0.2)} now · {money(cost(draft) * 0.8)} on{' '}
                            {date(s.day + draft.days)}
                          </p>
                        )}
                        {draft.kind === 'Trade' && (
                          <p>Up to +0.25 percentage points to annual growth.</p>
                        )}
                        {draft.kind === 'Non-aggression' && (
                          <p>Improves domestic stability while active.</p>
                        )}
                        {problem(s, draft) && <p className="warning">{problem(s, draft)}</p>}
                        <div className="action">
                          <button
                            disabled={!!pendingText}
                            className="line"
                            onClick={() => act('Discard draft')}
                          >
                            Discard
                          </button>
                          <button
                            disabled={!!pendingText || !!problem(s, draft)}
                            className="gold"
                            onClick={() => {
                              set(sign(s, draft))
                              notify('Agreement signed')
                            }}
                          >
                            Sign agreement
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="options">
                      {[
                        ['Oil', 'How much oil can you offer?'],
                        ['Trade', 'Propose a trade pact'],
                        warWith(s, s.player, id)
                          ? ['Peace', 'Propose a peace treaty']
                          : ['Peace', 'Sign a non-aggression pact'],
                        ['Aid', 'Offer development aid'],
                      ].map(([l, t]) => (
                        <button disabled={!!pendingText} key={l} onClick={() => act(t)}>
                          {l}
                        </button>
                      ))}
                    </div>
                    <form
                      className="input"
                      onSubmit={(ev) => {
                        ev.preventDefault()
                        void sendMessage()
                      }}
                    >
                      <input
                        disabled={!!pendingText}
                        aria-label="Message"
                        placeholder="Ask for terms or make an offer…"
                        maxLength={500}
                        value={message}
                        onChange={(e) => type(e.target.value)}
                      />
                      <button aria-label="Send" disabled={!!pendingText || !message.trim()}>
                        <Send size={18} />
                      </button>
                    </form>
                    <p className="note">
                      {enabled && ready
                        ? 'Type freely to negotiate with the local model. Shortcuts draft terms instantly. Only signed agreements take effect.'
                        : 'Quick replies support oil, trade, alliances, peace and aid. For local AI, run the game on localhost with the local AI service or Ollama and qwen3:1.7b.'}
                    </p>
                  </>
                )}
                {['Oil supply crisis', 'Crisis report'].includes(panel) && (
                  <>
                    <div className="art large" />
                    <p>
                      {s.report ||
                        'Replace the delayed shipment by the end of day 18. Each day without sufficient fuel reduces economic growth and public confidence until regular shipments resume on day 31.'}
                    </p>
                    {crisis && (
                      <>
                        <Row title="Required supply" value={pretty(s.need) + ' bbl'} />
                        <Row title="Stock on hand" value={pretty(s.stock) + ' bbl'} />
                        <Row title="In transit" value={pretty(pending(s)) + ' bbl'} />
                        <Row title="Uncovered shortfall" value={pretty(unfilled) + ' bbl'} />
                      </>
                    )}
                    <Row title="Shortage days" value={s.shortage} />
                    {crisis && (
                      <>
                        <button className="gold wide" onClick={() => show('Suppliers')}>
                          Negotiate with suppliers
                          <ArrowRight />
                        </button>
                        <button
                          className="wide line"
                          disabled={s.released || !unfilled}
                          onClick={() => set(intervene(s, 'released'))}
                        >
                          {s.released ? 'Reserves released' : 'Release up to 40% of need · −4 readiness'}
                        </button>
                        <button
                          className="wide line"
                          disabled={!unfilled || available(s) < unfilled * (s.market + 22)}
                          onClick={() => set(intervene(s, 'spot'))}
                        >
                          Buy uncovered fuel now · {money(unfilled * (s.market + 22))}
                        </button>
                        <button
                          className="wide line"
                          disabled={s.relief || available(s) < s.gdp * 0.0001}
                          onClick={() => set(intervene(s, 'relief'))}
                        >
                          {s.relief
                            ? 'Transport relief active'
                            : 'Soften price shock · ' + money(s.gdp * 0.0001)}
                        </button>
                      </>
                    )}
                    <button className="wide line" onClick={() => show('Treaties')}>
                      Track agreements
                    </button>
                  </>
                )}
                {panel === 'Cabinet decision' && issue && (
                  <>
                    <h2>{issue.title}</h2>
                    <p>{issue.detail}</p>
                    <Row title="Deadline" value={date(issue.until)} />
                    <Row title="Available funds" value={money(available(s))} />
                    {issue.choices.map((o, i) => (
                      <button
                        className="decision"
                        disabled={available(s) < (s.gdp * o.fee) / 100}
                        key={o.title}
                        onClick={() => {
                          set(resolveDecision(s, i))
                          show('')
                          notify('Cabinet decision enacted')
                        }}
                      >
                        <b>{o.title}</b>
                        <span>
                          {money((s.gdp * o.fee) / 100)} ·{' '}
                          {[
                            [o.approval, 'stability'],
                            [o.readiness, 'readiness'],
                            [o.output, '% GDP'],
                            [o.trust, 'ties with ' + nations[issue.id].name],
                          ]
                            .filter(([v]) => v !== 0)
                            .map(([x, l]) => (Number(x) > 0 ? '+' : '') + x + ' ' + l)
                            .join(' · ')}
                        </span>
                      </button>
                    ))}
                    <p className="note">Missing the deadline costs two stability points.</p>
                  </>
                )}
                {panel === 'Economy' && (
                  <>
                    <Row title="Available treasury" value={money(available(s))} />
                    <Row
                      title="Security costs / day"
                      value={money((s.gdp * securityEffects(s, s.player).spending) / 365)}
                    />
                    <Row title="Committed funds" value={money(reserved(s))} />
                    <Row title="GDP · simulated" value={money(s.gdp)} />
                    <h3>Annual budget</h3>
                    <p>
                      Allocate a base budget of {money(s.gdp * 0.24)}. Extra security costs are separate.
                    </p>
                    {s.security.edition && (
                      <p>
                        Defense · {pretty(budget[2] * 0.24)}% of GDP.{' '}
                        {profiles[s.player].active === 0
                          ? 'No regular military counted.'
                          : (profiles[s.player].spendingYear || 0) >= 2023
                            ? 'Starting allocation rounded from the ' +
                              profiles[s.player].spendingYear +
                              ' estimate.'
                            : 'No recent estimate. Opening allocation modeled.'}
                      </p>
                    )}
                    {departments.map((dept, i) => (
                      <label key={dept} className="budget">
                        <span>
                          {dept}
                          <b>{budget[i]}%</b>
                        </span>
                        <input
                          type="range"
                          min="0"
                          max="65"
                          value={budget[i]}
                          onChange={(ev) =>
                            edit(budget.map((x, j) => (i === j ? Number(ev.target.value) : x)))
                          }
                        />
                      </label>
                    ))}
                    <Row
                      title={'Daily balance · ' + budgetEffect.spend + '% allocated'}
                      value={money(budgetEffect.balance)}
                    />
                    <Row title="Projected annual growth" value={budgetEffect.growth.toFixed(2) + '%'} />
                    <Row title="Daily stability change" value={budgetEffect.stability.toFixed(2)} />
                    <button
                      className="wide gold"
                      onClick={() => {
                        set({ ...s, policy: budget, reviewed: true })
                        show('')
                        notify('National budget adopted')
                      }}
                    >
                      Adopt budget
                    </button>
                  </>
                )}
                {panel === 'Government' && (
                  <>
                    <Row title="National stability" value={s.stability.toFixed(1) + ' / 100'} />
                    <Row title="Defense readiness" value={s.defense.toFixed(1) + ' / 100'} />
                    <Row
                      title="Security pacts"
                      value={
                        military.length +
                        (s.security.edition
                          ? arrangements.filter((p) => p.members.includes(s.player)).length
                          : 0) +
                        s.security.bonds.filter((b) => b.a === s.player || b.b === s.player).length
                      }
                    />
                    <Control s={s} id={s.player} />
                    <p>
                      {'Public services, fuel shortages and security pacts affect public confidence. Stability is changing by ' +
                        (e.stability - (available(s) < 0 ? 0.3 : 0)).toFixed(2) +
                        ' points per day. Foreign affairs spending affects ties each week.'}
                    </p>
                    {issue && (
                      <button className="wide gold" onClick={() => show('Cabinet decision')}>
                        {issue.title}
                      </button>
                    )}
                    <button className="wide gold" onClick={() => show('Economy')}>
                      Adjust funding
                    </button>
                    <button className="wide line" onClick={() => show('Diplomacy')}>
                      Negotiate a pact
                    </button>
                    <button
                      className="wide line"
                      onClick={() =>
                        show(
                          s.oilScenario === false
                            ? 'Suppliers'
                            : crisis
                              ? 'Oil supply crisis'
                              : 'Crisis report',
                        )
                      }
                    >
                      {s.oilScenario === false ? 'Find energy suppliers' : 'Review energy security'}
                    </button>
                  </>
                )}
                {panel === 'Treaties' && (
                  <>
                    <Pacts s={s} id={s.player} />
                    {!s.contracts.length && (
                      <p>
                        No new agreements in this campaign. Select a delegation to negotiate supplies,
                        security, aid or trade.
                      </p>
                    )}
                    {s.contracts.map((t, i) => (
                      <div className="treaty" key={i}>
                        <div className="delegate">
                          <Flag id={t.id} />
                          {nations[t.id].name}
                        </div>
                        <b>{summary(t)}</b>
                        {isSecurity(t.kind) && <p>{securityText(t.kind)}</p>}
                        <p>
                          {t.status} · {date(t.start)} – {date(t.end)}
                          {t.kind === 'Oil' ? ' · ' + money(cost(t)) : ''}
                        </p>
                      </div>
                    ))}
                    <button className="gold wide" onClick={() => show('Diplomacy')}>
                      Open diplomacy
                    </button>
                  </>
                )}
                {panel === 'World news' && (
                  <>
                    <p>Simulated events in this campaign</p>
                    {s.news.map((item, i) => (
                      <div key={i} className="event">
                        <small>{date(item.day)}</small>
                        {item.text}
                      </div>
                    ))}
                  </>
                )}
                {panel === 'Settings' && (
                  <>
                    <Row title="Autosave" value={'Day ' + s.day + ' · ' + c.name} />
                    <button className="wide gold" onClick={save}>
                      <Save /> Save campaign
                    </button>
                    <button
                      className="wide line"
                      disabled={!manual}
                      onClick={() => show('Load campaign')}
                    >
                      {manual
                        ? 'Load ' + nations[manual.player].name + ' · Day ' + manual.day
                        : 'No manual save'}
                    </button>
                    <button className="wide line" onClick={() => show('New campaign')}>
                      New campaign
                    </button>
                    <button className="wide line" onClick={() => toggle(!labels)}>
                      {labels ? 'Hide' : 'Show'} map labels
                    </button>
                    <button className="wide line" onClick={() => show('How to play')}>
                      <BookOpen /> How to play
                    </button>
                    <p className="note">
                      Saved on this browser. Switching countries starts a new campaign.
                    </p>
                  </>
                )}
                {panel === 'Load campaign' && manual && (
                  <>
                    <p>
                      Replace your current campaign with the manual save for{' '}
                      {nations[manual.player].name} from {date(manual.day)}?
                    </p>
                    <button className="wide gold" onClick={() => restore(manual)}>
                      Load save
                    </button>
                    <button className="wide line" onClick={() => show('Settings')}>
                      Cancel
                    </button>
                  </>
                )}
                {panel === 'How to play' && (
                  <>
                    <h3>Lead a nation</h3>
                    <p>
                      Choose your flag to switch country. Drag the map to explore and scroll to zoom.
                      Select any playable country to talk to its government. Use search for small
                      territories.
                    </p>
                    <h3>Secure your fuel supply</h3>
                    <p>
                      If you choose the oil crisis scenario, open the daily briefing. Before day 19,
                      replace the delayed shipment through negotiations, reserves or an instant purchase.
                      Try offering less per barrel. Only signed deals affect your treasury.
                    </p>
                    <h3>Negotiate with governments</h3>
                    <p>
                      Open Diplomacy to compare countries or respond to offers. Expand a delegation’s
                      history to see its goals, trust score and sources. Local AI can discuss broader
                      proposals and recall earlier talks. Rules mode and shortcut buttons handle oil,
                      aid, trade, non-aggression, alliances and peace. Review every draft before signing.
                    </p>
                    <h3>Defense and territory</h3>
                    <p>
                      Choose Defense to mobilize reserves or issue orders. The Control layer shows wars,
                      sanctions and allies. Teal marks areas under separate administration. Stripes show
                      campaign occupations. Select a country there to manage relations. Each country has
                      eight simulated sectors of equal strategic weight.
                    </p>
                    <p>
                      Each front divides your forces. Advancing costs more. Holding conserves resources
                      and withdrawing returns occupied territory. At 100% pressure one sector or region
                      changes hands. Occupation reduces local production and costs the occupier money.
                      Damage and displacement persist after combat.
                    </p>
                    <p>
                      Allies automatically provide defensive assistance at a daily cost. War or trade
                      suspensions cancel bilateral trade and pending oil deliveries, forfeiting deposits.
                      Peace restores borders. Armistices preserve current control. Review worldwide
                      decisions in Defense → World.
                    </p>
                    <h3>Run the clock</h3>
                    <p>
                      Press Play or Space. Select the speed to cycle between 1×, 4× and 12×. One day
                      takes ten seconds at 1×. Pause while negotiating to hold today's terms.
                    </p>
                    <h3>Stay in power</h3>
                    <p>
                      Balance industrial growth against public services, defense and your treasury. After
                      the first month, a new cabinet decision is due every 30 days. Follow the news bar
                      for simulated events.
                    </p>
                    <p className="note">
                      World Order · Single player. World Bank GDP and population with Natural Earth
                      fallback data. Dates are shown in country profiles. Borders show India’s claimed
                      boundary including PoK and Aksai Chin, using Natural Earth geometry. The Control
                      layer distinguishes selected areas under separate administration. All trust scores
                      are game estimates. News, policies and forecasts are simulated.
                    </p>
                    <button className="gold wide" onClick={() => show('')}>
                      Return to world
                    </button>
                  </>
                )}
              </div>
            </section>
          </div>
        )}
        {notice && (
          <div className="notice glass">
            <Check size={17} />
            {notice}
          </div>
        )}
      </main>
      <footer>
        <button onClick={() => show('World news')}>
          <strong>
            <Radio />
            World News
          </strong>
          <div className="feed">
            {sorted.map((t, i) => (
              <span key={i}>{t.text}</span>
            ))}
          </div>
          <ChevronRight size={16} />
        </button>
      </footer>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
