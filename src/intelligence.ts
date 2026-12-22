import {capacity, price, relationship, summary,copyState, nations,lead, type State} from './game.ts'
import {interests, policy, pairContext, remember} from './agents.ts'
import {baseline} from './relations.ts'
import {contractNumbers} from './numbers.ts'
import {converse} from './diplomacy.ts'


import {schema,instructions} from '../data/negotiation.json'
const model='qwen3:1.7b'
const local='http://127.0.0.1:11434/api/'
const accelerated='http://127.0.0.1:5182/'
let gpu=false
export async function modelReady(){
 if(!['localhost','127.0.0.1'].includes(location.hostname))return false
 try{
 const res=await fetch(accelerated+'ready',{signal:AbortSignal.timeout(1500)})
 gpu=res.ok&&(await res.json()).model==='qwen3:4b'
 if(gpu)return true
 }catch{gpu=false}
 try{
 const res=await fetch(local+'tags',{signal:AbortSignal.timeout(3000)})
 return res.ok && (await res.json()).models.some((m:{name:string})=>m.name===model)
 }catch{return false}
}
export const engineName=()=>gpu?'Qwen 3 · 4B':'Qwen 3 · 1.7B'
function context(s:State,id:string,text:string){
 const chat=s.chats[id]||[],dossier=s.memory[id]
 const words=new Set(text.toLowerCase().match(/[\p{L}\d]{4,}/gu)||[])
 const earlier=chat.slice(0,-8).filter(m=>m.you).map(m=>({m,score:(m.text.toLowerCase().match(/[\p{L}\d]{4,}/gu)||[]).filter(w=>words.has(w)).length})).filter(m=>m.score).sort((a,b)=>b.score-a.score).slice(0,2).map(v=>v.m.text.slice(0,260))
 return {delegation:nations[id].name,player:nations[s.player].name,day:s.day,agenda:interests(id),
 context:baseline(s.player,id).reason,trust:relationship(s,id),limits:policy(s,id),
 oil:{barrels:capacity(s,id),usd:price(s,id),days:lead(s,id)},draft:s.drafts[id]??null,
 signed:s.contracts.filter(t=>t.id===id).slice(0,5).map(t=>summary(t)+' '+t.status),
 regionalTalks:pairContext(s,id),record:dossier?.events.slice(-5),notes:dossier?.notes.slice(-5),earlier,
 recent:chat.slice(-8).map(m=>[m.you?'player':'delegation',m.text.slice(0,300)]),playerMessage:contractNumbers(text)}
}
export type Interpretation={intent:string,quantity:number,price:number,days:number,reply:string,note:string}
export async function interpret(s:State,id:string,text:string,signal:AbortSignal){
 const fast=gpu
 const payload=context(s,id,text)
 const response=await fetch(fast?accelerated+'talk':local+'chat',{method:'POST',headers:{'Content-Type':'application/json'},signal,
 body:JSON.stringify(fast?payload:{model,stream:false,think:false,format:schema,options:{temperature:.35,num_ctx:3072,num_batch:128,num_predict:310},
 messages:[{role:'system',content:instructions},{role:'user',content:JSON.stringify(payload)}]})})
 if(!response.ok)throw Error('Model unavailable')
 const data:Interpretation=fast?await response.json():JSON.parse((await response.json()).message.content)
 if(!schema.properties.intent.enum.includes(data.intent)||!data.reply?.trim()||typeof data.note!=='string'||![data.price,data.days,data.quantity].every(v=>Number.isFinite(v)&&v>=0&&v<1e15))throw Error('Invalid model response')
 return data
}
export function applyTurn(s:State,id:string,text:string,output:Interpretation){
 let cmd='',{intent,quantity,price:rate,days}=output
 const prev=s.drafts[id]
 const literal=contractNumbers(text)
 const proposal=!/\b(?:what if|hypothetical|remember|previous|last time|did we|not|don't|never|cancel|withdraw|refuse|sell you|buy from us)\b/i.test(literal)
 if(proposal && /\b(?:buy|order|supply|send|purchase|request|want|need|deliver|offer|procure|provide)\b/i.test(literal)&&/\d[\d,.]*\s*(?:million |thousand |k\s*)?(barrels?|bbl)/i.test(literal))intent='oil'
 if(proposal && /\b(?:propose|sign|negotiate|discuss|offer|agree to)\b/i.test(literal)){
   if(/trade (?:pact|agreement|deal)/i.test(literal))intent='trade'
   if(/non.?aggression/i.test(literal))intent='peace'
 }
 const term=literal.match(/\d+\s*(days?|weeks?|months?|years?)\b/i)?.[0] || (days?days+' days':'')
 if(intent==='withdraw')cmd='Discard draft'
 if(intent==='trade'||intent==='peace')cmd=(intent==='peace'?'Non-aggression pact':'Trade pact')+(term?' for '+term:'')
 if(intent==='aid')cmd='Offer development aid'+(quantity?' $'+quantity:'')
 if(intent==='oil')cmd='Buy oil '+(quantity?quantity+' barrels':'')+(rate?' at $'+rate:'')+(days?' within '+days+' days':'')
 // Preserve literal prices and quantities for the existing deal parser, including decimal prices.
 if(intent==='oil'&&/\d[\d,.]*\s*(?:million |thousand |k\s*)?(barrels?|bbl)/i.test(literal))cmd=literal
 if(prev?.kind==='Oil'&&/make (it|that) [\d,]{3,}/i.test(text))cmd=text
 if(/^(withdraw|discard draft|decline draft)/i.test(text))cmd='Discard draft'
 const next=cmd?converse(s,id,cmd):copyState(s)
 const history=next.chats[id]??=[]
 const answer=output.reply.trim().slice(0,900)
 if(cmd){
   history[history.length-2].text=text
   const result=history.at(-1)!
   result.text=answer+'\n\n'+result.text.trim()
 }else{
   history.push({you:true,text},{you:false,text:answer})
 }
 next.inbox=next.inbox.filter(m=>m.id!==id)
 remember(next,id,'Discussed '+(output.note||text).slice(0,110),output.note)
 return next
}
