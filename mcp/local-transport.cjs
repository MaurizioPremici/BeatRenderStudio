'use strict';
// Same-user local socket only. No HTTP listener, shell commands or network exposure.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),net=require('node:net'),crypto=require('node:crypto');
const {validateCall}=require('./tools.cjs');
const MAX=1024*1024,MAX_RESPONSE=2*1024*1024;
const sessionDir=()=>path.join(os.homedir(),'.beatrender-mcp-010');
function privateDir(dir,create=false){if(create)fs.mkdirSync(dir,{recursive:true,mode:0o700});const st=fs.lstatSync(dir);if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid()))throw Error('MCP directory is not private: '+dir);return dir}
function secureFile(file){const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid()))throw Error('Untrusted session file');return st}
function live(pid){if(!Number.isInteger(pid)||pid<1)return false;try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}}
function discover(dir=sessionDir(),pid){if(!fs.existsSync(dir))throw Error('No connected BeatRender session. Open the app and enable MCP.');privateDir(dir);const sessions=[];for(const name of fs.readdirSync(dir)){if(!/^session-\d+\.json$/.test(name))continue;try{const file=path.join(dir,name);secureFile(file);const x=JSON.parse(fs.readFileSync(file,'utf8'));if(name!==`session-${x.pid}.json`||!live(x.pid)||typeof x.socket!=='string'||!path.isAbsolute(x.socket)||!/^brmcp-/.test(path.basename(path.dirname(x.socket)))||path.basename(x.socket)!=='rpc.sock'||!/^([a-f0-9]{64})$/.test(x.token)||pid&&x.pid!==pid)continue;privateDir(path.dirname(x.socket));const st=fs.lstatSync(x.socket);if(!st.isSocket()||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid()))continue;sessions.push(x)}catch{}}
 if(sessions.length!==1)throw Error(sessions.length?'Multiple BeatRender sessions: close the extra app or set BEATRENDER_PID':'No connected BeatRender session. Open the app and enable MCP.');return sessions[0]}
function tokenEqual(a,b){return typeof a==='string'&&a.length===b.length&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b))}
// One in-flight request. No retry of mutations after a timeout.
async function startLocal(handler,{dir=sessionDir(),pid=process.pid,timeout=20000}={}){
 if(process.platform==='win32')throw Error('MCP local socket currently supports macOS/Linux');privateDir(dir,true);
 const tmp=Buffer.byteLength(os.tmpdir())>72?'/tmp':os.tmpdir(),socketDir=fs.mkdtempSync(path.join(tmp,'brmcp-'));fs.chmodSync(socketDir,0o700);const socketPath=path.join(socketDir,'rpc.sock'),token=crypto.randomBytes(32).toString('hex'),file=path.join(dir,`session-${pid}.json`);let fileOwned=false,busy=false,closed=false;
 const sockets=new Set();const server=net.createServer(sock=>{sockets.add(sock);sock.on('close',()=>sockets.delete(sock));sock.on('error',()=>{});sock.setTimeout(timeout+2000,()=>sock.destroy());let chunks=[],size=0,handled=false;
 const send=message=>{if(sock.destroyed)return;let encoded=JSON.stringify(message)+'\n';if(Buffer.byteLength(encoded)>MAX_RESPONSE)encoded=JSON.stringify({error:'Response exceeds the size limit'})+'\n';sock.end(encoded)};
 sock.on('data',async buf=>{if(handled)return;size+=buf.length;if(size>MAX){handled=true;return send({error:'Request too large'})}chunks.push(buf);if(!buf.includes(10))return;handled=true;let ownsBusy=false;
  try{const source=Buffer.concat(chunks).toString('utf8');const end=source.indexOf('\n');if(source.slice(end+1).trim())throw Error('Exactly one request per connection');const req=JSON.parse(source.slice(0,end));if(!tokenEqual(req.token,token))throw Error('Unauthorized');if(closed)throw Error('MCP disconnected');if(busy)throw Error('Editor busy; retry after the current call finishes');validateCall(req.name,req.args);busy=true;ownsBusy=true;const result=await handler(req.name,req.args);send({result})}catch(e){send({error:e.message||String(e)})}finally{if(ownsBusy)busy=false}
 });});
 try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(socketPath,()=>{server.removeListener('error',reject);resolve()})});fs.chmodSync(socketPath,0o600);fs.writeFileSync(file,JSON.stringify({pid,socket:socketPath,token}),{mode:0o600,flag:'wx'});fileOwned=true}catch(e){for(const s of sockets)s.destroy();try{server.close()}catch{}fs.rmSync(socketDir,{recursive:true,force:true});throw e}
 server.on('error',e=>console.error('[BeatRender MCP]',e.message));
 return {pid,stop(){if(closed)return;closed=true;for(const s of sockets)s.destroy();server.close();if(fileOwned)try{fs.unlinkSync(file)}catch{}fs.rmSync(socketDir,{recursive:true,force:true})}};
}
function callLocal(name,args,{dir=sessionDir(),pid=process.env.BEATRENDER_PID?Number(process.env.BEATRENDER_PID):undefined,timeout=25000}={}){
 validateCall(name,args);let session;try{session=discover(dir,pid)}catch(e){return Promise.reject(e)}
 return new Promise((resolve,reject)=>{const sock=net.createConnection(session.socket);let chunks=[],size=0,done=false;
 const finish=(err,result)=>{if(done)return;done=true;sock.destroy();err?reject(err):resolve(result)};sock.setTimeout(timeout,()=>finish(Error('Editor call timed out; inspect state before retrying any write')));sock.on('error',e=>finish(Error('BeatRender connection failed: '+e.message)));sock.on('connect',()=>sock.write(JSON.stringify({token:session.token,name,args})+'\n'));sock.on('data',buf=>{size+=buf.length;if(size>MAX_RESPONSE)return finish(Error('Editor response too large'));chunks.push(buf);if(buf.includes(10)){try{const r=JSON.parse(Buffer.concat(chunks).toString('utf8').trim());if(r.error)finish(Error(r.error));else if(!Object.hasOwn(r,'result'))finish(Error('Invalid editor response'));else finish(null,r.result)}catch(e){finish(e)}}});sock.on('end',()=>finish(Error('Editor disconnected; inspect state before retrying')));});
}
module.exports={startLocal,callLocal,discover,sessionDir};
