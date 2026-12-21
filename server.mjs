import http from 'node:http'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
let key='',verified=false
const remote=!!process.env.RENDER
if(remote)key=process.env.SERPAPI_KEY?.trim()
const pass=remote?process.env.METALIS_ACCESS:randomBytes(24).toString('hex')
if(remote&&!key||!pass||pass.length<16){console.error('Configure SERPAPI_KEY. No Render, configure também METALIS_ACCESS com 16 ou mais caracteres.');process.exit(1)}
const port=Number(process.env.PORT||8732),host=remote?'0.0.0.0':'127.0.0.1',origin=remote?process.env.RENDER_EXTERNAL_URL:'http://127.0.0.1:'+port
if(!origin)throw Error('RENDER_EXTERNAL_URL ausente')
const html=readFileSync(new URL('index.html',import.meta.url),'utf8').replace('<!--CONNECT112-->','<meta name="server112" content="'+(remote?'remote':pass)+'">')
let calls=0
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer')
 const send=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
 if(!remote&&req.headers.host!==new URL(origin).host)return send(403,{})
 if(req.method==='GET'&&['/','/index.html'].includes(req.url.split('?')[0])){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});res.end(html);return}
 if(req.method!=='POST'||!['/account','/scholar'].includes(req.url))return send(404,{})
 if(req.headers.origin!==origin||req.headers.authorization!=='Bearer '+pass)return send(403,{})
 try{
 let raw=''
 for await(const c of req){raw+=c;if(raw.length>10000)return send(400,{})}
 if(req.url==='/account'){
 verified=false
 if(!remote)key=''
 let candidate=remote?key:String(JSON.parse(raw).value||'').trim()
 if(!candidate||candidate.length>256||/\s/.test(candidate))return send(400,{})
 let check=new URL('https://serpapi.com/account')
 check.searchParams.set('api_key',candidate)
 let a=await fetch(check,{redirect:'error',signal:AbortSignal.timeout(15000)})
 if(!a.ok)return send(a.status===403?401:a.status,{})
 let info=await a.json()
 if(!info.account_id||info.error)return send(502,{})
 key=candidate;verified=true
 return send(200,{status:info.account_status,remaining:info.total_searches_left??info.plan_searches_left})
 }
 if(!verified)return send(409,{error:'Valide a chave na seção 04.'})
 let {q,a,b,start}=JSON.parse(raw)
 if(typeof q!=='string'||!q.trim()||q.length>1800||!/^\d{4}$/.test(a)||!/^\d{4}$/.test(b)||+a>+b||![0,20,40,60,80].includes(start))return send(400,{})
 if(calls>=25)return send(429,{error:'Limite local de 25 solicitações por execução do servidor.'})
 calls++
 let u=new URL('https://serpapi.com/search.json')
 u.search=new URLSearchParams({engine:'google_scholar',q,as_ylo:a,as_yhi:b,start,num:20,hl:'pt',api_key:key})
 let response=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(55000)})
 if(!response.ok)return send(response.status,{})
 let j=await response.json(),arr=j.organic_results
 if(!arr&&j.search_information?.organic_results_state==='Fully empty')arr=[]
 if(!Array.isArray(arr))return send(502,{})
 let rows=arr.map(r=>({id:r.result_id,title:r.title,link:r.link,summary:r.publication_info?.summary,authors:r.publication_info?.authors?.map(a=>a.name),snippet:r.snippet,cites:r.inline_links?.cited_by?.total,pdf:r.resources?.find(a=>a.file_format==='PDF')?.link}))
 send(200,{rows,total:j.search_information?.total_results,next:!!(j.serpapi_pagination?.next||j.pagination?.next)})
 }catch{send(502,{})}
}).on('error',e=>{console.error(e.code==='EADDRINUSE'?'Porta ocupada. Feche a janela anterior do METALIS SEARCH.':'Erro ao iniciar o servidor.');process.exit(1)}).listen(port,host,()=>{
 console.log('METALIS SEARCH 1.013.2027 - '+origin+' - mantenha esta janela aberta')
 if(!remote&&process.platform==='win32')import('node:child_process').then(({execFile})=>execFile('explorer.exe',[origin],()=>{}))
})
