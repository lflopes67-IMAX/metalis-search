import http from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
const env=process.env,port=Number(env.PORT||8732),prod=!!env.RENDER
const site=env.APP_URL||env.RENDER_EXTERNAL_URL||(!prod?'http://127.0.0.1:'+port:'')
const origin=new URL(site).origin
if(prod&&!origin.startsWith('https://'))throw Error('Configure APP_URL com https.')
const users=new Map(),sessions=new Map(),attempts=new Map()
const hash=s=>createHash('sha256').update(s).digest()
for(const [k,v] of Object.entries(env))if(k.startsWith('LOGIN_')){
 let name=k.slice(6).toLowerCase()
 if(!/^[a-z0-9_]{2,36}$/.test(name)||v.length<16)throw Error('Confira os acessos LOGIN_ e use 16 caracteres ou mais.')
 users.set(name,hash(v))
}
if(!users.has('gpcet'))throw Error('Defina LOGIN_GPCET com pelo menos 16 caracteres.')
const durable=!!env.DATA_DIR
if(durable&&!existsSync(env.DATA_DIR))throw Error('Confira o disco em DATA_DIR.')
const db=new DatabaseSync(durable?env.DATA_DIR+'/limits.db':':memory:')
db.exec('CREATE TABLE IF NOT EXISTS usage(month TEXT,user TEXT,n INTEGER,PRIMARY KEY(month,user))')
const own=Number(env.USER_LIMIT||10),cap=Number(env.GROUP_LIMIT||200)
if(![own,cap].every(v=>Number.isSafeInteger(v)&&v>0))throw Error('Limites inválidos')
function quota(user,reserve=false){
 let m=new Date().toISOString().slice(0,7)
 let u=db.prepare('SELECT coalesce(sum(n),0) total,coalesce(sum(case when user=? then n else 0 end),0) mine FROM usage WHERE month=?').get(user,m)
 let left=Math.max(0,Math.min(own-u.mine,cap-u.total))
 if(reserve&&left)db.prepare('INSERT INTO usage VALUES (?,?,1) ON CONFLICT(month,user) DO UPDATE SET n=n+1').run(m,user)
 return left
}
const allowed=s=>!!env.SERPAPI_KEY&&(durable||s.user==='gpcet')
const app=readFileSync(new URL('index.html',import.meta.url),'utf8'),login=readFileSync(new URL('login.html',import.meta.url),'utf8')
const cookie=prod?'__Host-ms':'ms'
const makeCookie=id=>cookie+'='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(id?14400:0)+(prod?'; Secure':'')
setInterval(()=>{for(let [id,s] of sessions)if(s.until<Date.now())sessions.delete(id)
 for(let [id,s] of attempts)if(s.until<Date.now())attempts.delete(id)},60000).unref()
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
 const send=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
 if(!prod&&req.headers.host!==new URL(origin).host)return send(403,{})
 const path=req.url.split('?')[0]
 if(path==='/health')return send(200,{ok:true})
 const id=(req.headers.cookie||'').split('; ').find(a=>a.startsWith(cookie+'='))?.slice(cookie.length+1)
 let s=sessions.get(id)
 if(s?.until<Date.now()){sessions.delete(id);s=null}
 if(req.method==='GET'&&['/','/index.html'].includes(path)){
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'})
 return res.end(s?app.replace('<!--CONNECT112-->', sessionMeta(s)):login)}
 if(req.method!=='POST'||req.headers.origin!==origin||!req.headers['content-type']?.startsWith('application/json'))return send(403,{})
 try{
 let raw=''
 for await(const c of req){raw+=c;if(raw.length>10000)return send(400,{})}
 let body=JSON.parse(raw)
 if(path==='/login'){
 let name=String(body.user||'').toLowerCase().trim()
 let tag=prod?(req.headers['x-forwarded-for']||'').split(',').at(-1).trim():req.socket.remoteAddress
 let tries=attempts.get(tag)
 if(!tries||tries.until<Date.now()){tries={n:0,until:Date.now()+600000};attempts.set(tag,tries)}
 if(tries.n>=12)return send(429,{})
 if(!timingSafeEqual(hash(String(body.password||'')),users.get(name)||Buffer.alloc(32))||!users.has(name)){tries.n++;return send(401,{})}
 let token=randomBytes(32).toString('hex')
 if(id)sessions.delete(id)
 sessions.set(token,{user:name,until:Date.now()+14400000,csrf:randomBytes(24).toString('hex'),mode:'',key:''})
 res.setHeader('Set-Cookie',makeCookie(token));return send(200,{ok:true})}
 if(!s)return send(401,{error:'Sessão expirada. Salve a busca e entre novamente.'})
 if(req.headers.authorization!=='Bearer '+s.csrf)return send(403,{error:'Sessão alterada. Salve a busca e entre novamente.'})
 if(path==='/logout'){sessions.delete(id);res.setHeader('Set-Cookie',makeCookie(''));return send(200,{ok:true})}
 if(path==='/api/textos'||path==='/pdf'){
 if(body.check===true)return send(200,{version:'1.019',unpaywall:!!env.UNPAYWALL_EMAIL?.trim(),openalex:!!env.OPENALEX_API_KEY?.trim()})
 return await recoverPDF(body,s,req,res,send)
 }
 if(!['/scholar','/account'].includes(path))return send(404,{})
 if(s.busy)return send(409,{error:'Aguarde a consulta em andamento.'})
 s.busy=true
 try{
 if(path==='/account'){
 s.mode='';s.key=''
 let group=body.mode==='group'
 if(group&&!allowed(s))return send(403,{error:'Franquia institucional indisponível.'})
 if(group&&!quota(s.user))return send(429,{error:'Cota GPCET atingida. Use a opção individual.'})
 let key=group?env.SERPAPI_KEY.trim():String(body.value||'').trim()
 if(!key||key.length>256||/\s/.test(key))return send(400,{error:'Confira a chave individual.'})
 let u=new URL('https://serpapi.com/account');u.searchParams.set('api_key',key)
 let a=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000)})
 if(!a.ok)return send(a.status,{error:'SerpApi · conta não validada. HTTP '+a.status})
 let info=await a.json()
 if(!info.account_id||info.error)return send(502,{error:'Conta não confirmada.'})
 let balance=info.total_searches_left??info.plan_searches_left
 if(balance===0)return send(429,{error:'Saldo esgotado.'})
 s.mode=group?'group':'personal';s.key=group?'':key
 return send(200,{left:group?Math.min(quota(s.user),balance??Infinity):balance})}
 if(!s.mode||body.mode!==s.mode)return send(409,{error:'Ative a modalidade novamente.'})
 let {q,a,b,start}=body
 if(typeof q!=='string'||!q.trim()||q.length>1800||!/^\d{4}$/.test(a)||!/^\d{4}$/.test(b)||+a>+b||![0,20,40,60,80].includes(start))return send(400,{})
 let key=s.mode==='group'?env.SERPAPI_KEY.trim():s.key
 if(s.mode==='group'&&!quota(s.user,true))return send(429,{error:'Cota GPCET atingida. Use a modalidade individual.'})
 let u=new URL('https://serpapi.com/search.json')
 u.search=new URLSearchParams({engine:'google_scholar',q,as_ylo:a,as_yhi:b,start,num:20,hl:'pt',api_key:key})
 let response=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(55000)})
 if(!response.ok)return send(response.status,{})
 let j=await response.json(),arr=j.organic_results
 if(!arr&&j.search_information?.organic_results_state==='Fully empty')arr=[]
 if(!Array.isArray(arr))return send(502,{})
 let rows=arr.map(r=>({id:r.result_id,title:r.title,link:r.link,summary:r.publication_info?.summary,authors:r.publication_info?.authors?.map(a=>a.name),snippet:r.snippet,cites:r.inline_links?.cited_by?.total,pdf:r.resources?.find(a=>a.file_format==='PDF')?.link}))
 send(200,{left:s.mode==='group'?quota(s.user):null,rows,total:j.search_information?.total_results,next:!!(j.serpapi_pagination?.next||j.pagination?.next)})
 }finally{s.busy=false}
 }catch{send(502,{error:'Falha de conexão ou resposta inválida. Confira o estado da consulta.'})}
}).listen(port,prod?'0.0.0.0':'127.0.0.1')
function sessionMeta(s){return '<meta name="server112" content="'+s.csrf+'" data-user="'+s.user+'" data-group="'+(allowed(s)?1:0)+'" data-disk="'+(durable?1:0)+'">'}

// Only public scholarly hosts. Never send cookies, API tokens or user headers to PDF hosts.
const pdfHosts=new Set('revistatopicos.com.br www.uticvirtual.edu.py jamanetwork.com flore.unifi.it europepmc.org www.ebi.ac.uk pmc.ncbi.nlm.nih.gov www.ncbi.nlm.nih.gov www.scielo.br www.scielo.org scielo.isciii.es www.scielo.cl www.frontiersin.org journals.plos.org link.springer.com bmcpediatr.biomedcentral.com bmcnurs.biomedcentral.com bmccancer.biomedcentral.com www.mdpi.com www.nature.com www.sciencedirect.com sciencedirect.com onlinelibrary.wiley.com files.eric.ed.gov arxiv.org'.split(' '))
let runningPDF=0
async function limitedPDF(r,max){
 if(!r.ok||Number(r.headers.get('content-length'))>max){await r.body?.cancel();throw Error(r.ok?'arquivo acima do limite':'HTTP '+r.status)}
 let chunks=[],n=0
 for await(let chunk of r.body){n+=chunk.length;if(n>max)throw Error('arquivo acima do limite');chunks.push(chunk)}
 return Buffer.concat(chunks,n)
}
async function recoverPDF(body,s,req,res,send){
 if(runningPDF>=4||s.loadingPDF>=2)return send(429,{error:'Servidor ocupado. Tente outra rodada.'})
 runningPDF++;s.loadingPDF=(s.loadingPDF||0)+1
 const ac=new AbortController(),end=()=>ac.abort()
 res.once('close',end)
 const signal=AbortSignal.any([ac.signal,AbortSignal.timeout(45000)])
 let reasons=[],links=new Map(),pmcURL=''
 function add(src,url){if(url&&!links.has(url))links.set(url,src)}
 async function read(src,url,parse){
 try{const r=await fetch(url,{redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(8500)])})
 parse(JSON.parse((await limitedPDF(r,4000000)).toString()))}
 catch(e){reasons.push(src+': '+(/^HTTP/.test(e.message)?e.message:'consulta indisponível'))}
 }
 try{
 const doi=String(body.doi||'').trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i,'')
 const id=encodeURIComponent(doi),mail=env.UNPAYWALL_EMAIL
 if(typeof body.direct==='string')add('Link aberto',body.direct)
 if(/^10\.\d{4,9}\/\S{1,240}$/.test(doi)){
 let tasks=[
 read('PMC','https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/?ids='+id+'&format=json',x=>{
 const match=x.records?.find(v=>v.doi?.toLowerCase()===doi.toLowerCase()&&/^PMC[0-9]+$/.test(v.pmcid))
 if(match){const code=match.pmcid+'.1';pmcURL='https://pmc-oa-opendata.s3.amazonaws.com/'+code+'/'+code+'.pdf'}
 }),
 read('Crossref','https://api.crossref.org/works/'+id,x=>{
 const m=x.message
 if(m.license?.some(l=>/^https?:\/\/creativecommons\.org\/(licenses|publicdomain)\//i.test(l.URL)&&l.start?.timestamp<=Date.now()&&['vor','unspecified'].includes(l['content-version'])))
 for(const l of m.link||[])if(l['content-type']==='application/pdf')add('Crossref',l.URL)
 }),
 read('OpenAlex','https://api.openalex.org/works/https://doi.org/'+id.replace(/%2F/gi,'/')+'?select=locations'+(env.OPENALEX_API_KEY?'&api_key='+encodeURIComponent(env.OPENALEX_API_KEY):''),x=>{
 for(let l of x.locations||[])if(l.is_oa)add('OpenAlex',l.pdf_url)
 })]
 if(mail)tasks.push(read('Unpaywall','https://api.unpaywall.org/v2/'+id.replace(/%2F/gi,'/')+'?email='+encodeURIComponent(mail),x=>{
 for(let l of x.oa_locations||[])add('Unpaywall',l.url_for_pdf)
 }))
 await Promise.all(tasks)
 }
 if(pmcURL)links=new Map([[pmcURL,'PMC'],...links])
 for(let [raw,src] of [...links].slice(0,6)){
 if(signal.aborted)break
 try{
 let u=new URL(raw),t=AbortSignal.any([signal,AbortSignal.timeout(src==='PMC'?30000:15000)])
 for(let j=0;j<5;j++){
 if(u.protocol!=='https:'||u.port||u.username||u.password||(!pdfHosts.has(u.hostname)&&u.href!==pmcURL))throw Error('domínio fora da lista permitida')
 const r=await fetch(u,{redirect:'manual',signal:t,headers:{Accept:'application/pdf'}})
 if([301,302,303,307,308].includes(r.status)){
 await r.body?.cancel();if(j===4||!r.headers.get('location'))throw Error('redirecionamento incompleto')
 u=new URL(r.headers.get('location'),u);continue
 }
 const buf=await limitedPDF(r,50000000)
 if(!buf.subarray(0,1024).includes('%PDF-')||!buf.subarray(-4096).includes('%%EOF'))throw Error('página ou arquivo diferente de PDF')
 res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'attachment','X-PDF-Source':src})
 return res.end(buf)
 }
 }catch(e){reasons.push(src+': '+(tamePDF(e.message)))}
 }
 if(!res.destroyed)send(422,{error:[...new Set([signal.aborted?'Tempo esgotado':links.size?'PDF não recuperado':'Sem PDF aberto localizado',...reasons])].join(' · ')})
 }finally{res.off('close',end);runningPDF--;s.loadingPDF--}
}
function tamePDF(msg){return /^(HTTP \d+|arquivo acima|domínio fora|página ou|redirecionamento)/.test(msg)?msg:'tempo esgotado ou falha de rede'}
