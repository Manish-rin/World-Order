import countries from './countries.json'
import {destinations, keyOf, marketWeight, marketsFor, trustBetween} from './relations.ts'
import type {State,Deal} from './game.ts'
const actors=countries.filter(c=>c.playable)
const byId=Object.fromEntries(actors.map(c=>[c.id,c]))
const priorities:Record<string,string>={
 IND:'strategic autonomy, affordable energy and domestic manufacturing',
 PAK:'regional security, water reliability and export access',
 RUS:'reliable energy buyers, alternative payment channels and industrial cooperation',
 USA:'technology standards, supply chain resilience and access for exporters',
 CHN:'industrial exports, energy access and regional stability',
 ARE:'secure oil revenues, logistics and diversification beyond oil',
 SAU:'stable oil revenues and industrial diversification',
 GBR:'services exports and investment links',FRA:'strategic autonomy and civil nuclear cooperation',
 JPN:'reliable energy imports and advanced manufacturing',DEU:'industrial exports and energy resilience',
 NPL:'transit rights, hydropower and jobs',BTN:'hydropower exports and environmental protection',
 BGD:'garment exports, water management and flood resilience',LKA:'port revenue, tourism and affordable imports',
 UKR:'sovereignty, reconstruction and agricultural exports',BRA:'agriculture, industrial growth and climate finance',
 AUS:'mineral exports and Indo-Pacific maritime security',IRN:'energy exports and regional connectivity',
 CAN:'resource exports and market diversification',ISR:'security and technology partnerships'
}
const islands=new Set('ATG BHS BRB BLZ CPV COM CUB DMA DOM FJI GRD GUY HTI JAM KIR MDV MHL MUS FSM NRU PLW PNG KNA LCA VCT WSM STP SYC SLB SUR TLS TON TTO TUV VUT'.split(' '))
const fuels=new Set('ARE SAU QAT OMN KWT IRQ BRA CAN NOR NGA RUS KAZ IRN MEX AGO AZE VEN GBR DZA LBY GUY COL MYS ECU'.split(' '))
export function interests(id:string){
 const c=byId[id], perCapita=c.gdp/Math.max(1,c.pop)
 const focus=priorities[id]||(islands.has(id)?'climate adaptation, tourism and affordable imports':fuels.has(id)?'energy export revenues and industrial diversification':perCapita>30000?'investment security, skilled jobs and advanced technology':perCapita<4000?'food affordability, infrastructure finance and employment':c.pop>30e6?'industrial jobs, reliable energy and market access':'regional connectivity, investment and stable trade')
 const buyers=marketsFor(id)
 return {focus,buyers,security: ['PAK','ISR','UKR','RUS','PRK','CHN'].includes(id),energy:fuels.has(id),income:perCapita}
}
export type Dossier={withdrawals:number,refusals:number,events:string[],notes:string[],last?:Deal}
export type Initiative={id:string,kind:'Trade'|'Non-aggression',day:number,text:string}
export function remember(s:State,id:string,description:string,note?:string){
 const d=s.memory[id]??={withdrawals:0,refusals:0,events:[],notes:[]}
 d.events=[...d.events,'Day '+s.day+' · '+description].slice(-12)
 if(note)d.notes=[...new Set([...d.notes,note.slice(0,180)])].slice(-12)
 return d
}
export function policy(s:State,id:string){
 const p=interests(id),trust=trustBetween(s,s.player,id)
 const resistance=Math.min(10,(s.memory[id]?.withdrawals||0)*2)
 const leverage=marketWeight(id,s.player)
 const threshold=43-leverage*2+resistance+(p.security?4:0)
 return {trade:threshold,peace:threshold+10+(p.security?4:0),
  discount:trust>=65?Math.max(0,2+Number(leverage>=3&&!p.energy)-Math.floor(resistance/3)):0,
  duration:trust>=65?730:trust>=50?365:90}
}
export const clip=(x:number)=>Math.max(0,Math.min(100,x))
const regions=new Map(actors.map(a=>[a.id,actors.filter(p=>p.region===a.region&&a!==p).map(p=>p.id)]))
const portfolios=Object.fromEntries(actors.map(a=>[a.id,[...new Set([...(destinations[a.id]||[]).slice(0,7),...regions.get(a.id)!.slice(0,7)])].filter(i=>i!==a.id)]))
// Each delegation evaluates its own partners once per month. An approach only succeeds
// when the counterpart also sees value. The player never signs automatically.
export function foreignTurn(s:State){
 const cycle=Math.floor((s.day-1)/30)
 let featured=''
 for(let i=(s.day-1)%30;i<actors.length;i+=30){
  const a=actors[i].id
  if(a===s.player)continue
  const opts=portfolios[a]
  let best=-Infinity,b=''
  for(const k of opts){
   const prior=s.world[keyOf(a,k)]
   const trust=trustBetween(s,a,k)
   const value=trust+marketWeight(a,k)*7+(byId[k].region===byId[a].region?5:0)
    -(prior&&s.day-prior.day<90?44:0)
    -(k===s.player?(s.memory[a]?.withdrawals||0)*8+(s.chats[a]?.length?25:0):0)
   if(value>best){best=value;b=k}
  }
  if(!b||best<45)continue
  if(b===s.player){
   const limits=policy(s,a),trust=trustBetween(s,a,b)
   const kind=trust>=limits.peace&&interests(a).security?'Non-aggression':'Trade'
   if(trust<(kind==='Trade'?limits.trade:limits.peace)||s.drafts[a]||s.contracts.some(c=>c.id===a&&c.kind===kind&&c.status==='Active')||s.inbox.some(m=>m.id===a))continue
   const text='We propose a '+kind.toLowerCase()+' pact. Our priorities include '+interests(a).focus+'. Would you like to discuss terms?'
   s.inbox.unshift({id:a,kind,text,day:s.day});s.inbox.length=Math.min(s.inbox.length,16)
   ;(s.chats[a]??=[]).push({text,you:false})
   remember(s,a,'Proposed a '+kind.toLowerCase()+' pact.')
   continue
  }
  const key=keyOf(a,b),last=s.world[key]
  if(last&&s.day-last.day<30)continue
  const before=trustBetween(s,a,b)
  const security=interests(a).security&&before>=65
  const recipient=interests(b)
  const threshold=security?72:recipient.security?62:recipient.income>30000?59:recipient.energy?55:52
  const accept=before+marketWeight(b,a)*4>=threshold
  const subject=security?'security dialogue':'market access'
  s.world[key]={trust:clip(before+(accept?1:-1)),day:s.day,actor:a,subject,accept}
  if(!featured)featured=byId[b].name+(accept?' agrees to talks with ':' declines talks with ')+byId[a].name+' on '+subject+'.'
 }
 s.inbox=s.inbox.filter(i=>s.day-i.day<30)
 if(featured&&s.day%4===0)s.news.unshift({day:s.day,text:featured})
 if(s.day%8===0){
  const buyers=actors.filter(x=>x.id!==s.player&&!fuels.has(x.id))
  const a=buyers[(Math.floor(s.day/8)+cycle)%buyers.length].id
  const supplier=[...fuels].filter(b=>b!==s.player&&trustBetween(s,a,b)>=40).sort((x,y)=>marketWeight(y,a)-marketWeight(x,a)||trustBetween(s,a,y)-trustBetween(s,a,x))[0]
  if(supplier){s.used[supplier]=(s.used[supplier]||0)+Math.ceil(s.need*.15);s.market=Math.min(105,s.market+2)
   s.news.unshift({day:s.day,text:byId[a].name+' contracts crude from '+byId[supplier].name+'. Benchmark oil reaches $'+s.market+'/bbl.'})}
 }
 s.news.length=Math.min(s.news.length,80)
}
export const pairContext=(s:State,id:string)=>Object.entries(s.world).filter(([key])=>key.startsWith(id)||key.endsWith(id)).sort((a,b)=>b[1].day-a[1].day).slice(0,3).map(([key,m])=>({partner:byId[key.replace(id,'')].name,subject:m.subject,day:m.day,accepted:m.accept}))
