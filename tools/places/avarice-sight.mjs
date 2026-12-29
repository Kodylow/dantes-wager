/** node tools/places/avarice-sight.mjs [--port 5393]
 *  Which stone of the fourth circle can be seen from where: draws every scanned piece in a colour of its own from the whole route, looking six ways,
 *  and prints the most pixels it ever covers (of a 160 x 160 view a quarter turn wide) for each 20 m of z. `Sight` in src/render/props/avarice/place.ts goes by it. */
import { openGame } from '../lab/page.mjs';
const port = process.argv.indexOf('--port'), { page, load, close, errors } = await openGame({ port: port < 0 ? 5393 : +process.argv[port + 1], width: 320 });
if (!await load('avarice')) { console.error(errors.join('\n')); await close(); process.exit(1); }
await page.waitForFunction(() => { let n = 0; window.__g.stage.scene.traverse(o => { if (/^bowl-/.test(o.name)) n++; }); return n > 0 && !window.__g.stage.loading; }, null, { timeout: 120000 });
const r = await page.evaluate(async()=>{const T=await import('/@id/three/webgpu');const g=window.__g,W=g.r.info?g.r:g.renderer;
 
 const sc=new T.Scene(),ms=[];g.stage.scene.updateMatrixWorld(true);g.stage.scene.traverse(m=>{if(m.isMesh&&/^avarice:(crag:)?\w+$/.test(m.material?.name||'')&&m.layers.mask===1)ms.push(m)});
 ms.forEach((m,i)=>{const k=new T.MeshBasicNodeMaterial();k.colorNode=null;k.color.setRGB(((i+1)&255)/255,0,0,T.LinearSRGBColorSpace);k.side=T.DoubleSide;k.fog=false;k.toneMapped=false;const c=new T.Mesh(m.geometry,k);c.matrixAutoUpdate=false;c.matrix.copy(m.matrixWorld);c.matrixWorld.copy(m.matrixWorld);sc.add(c)});
 const N=160,rt=new T.RenderTarget(N,N,{colorSpace:T.LinearSRGBColorSpace,samples:0}),cam=new T.PerspectiveCamera(90,1,0.1,900),D=[[0,0,-1],[0,0,1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]];
 const route=g.sim.level.route,out=[];const pts=[];route.forEach((w,i)=>{const n=route[i+1];pts.push([i,w.p]);if(n)pts.push([i,{x:(w.p.x+n.p.x)/2,y:Math.max(w.p.y,n.p.y),z:(w.p.z+n.p.z)/2}])});
 const t0=performance.now();
 for(const [i,q] of pts){const c=new Array(ms.length).fill(0);for(const h of [1.6,4.5])for(const d of D){cam.position.set(q.x,q.y+h,q.z);cam.up.set(0,d[1]?0:1,d[1]?1:0);cam.lookAt(q.x+d[0],q.y+h+d[1],q.z+d[2]);cam.updateMatrixWorld();W.setRenderTarget(rt);W.setClearColor(0,1);W.render(sc,cam);const a=await W.readRenderTargetPixelsAsync(rt,0,0,N,N);for(let j=0;j<a.length;j+=4)if(a[j])c[a[j]-1]=(c[a[j]-1]||0)+1}W.setRenderTarget(null);out.push([i,[q.x,q.y,q.z].map(v=>+v.toFixed(1)),c])}
 return {ms:ms.map(m=>[m.name,m.geometry.index.count/3|0,m.material.name]),out,sec:(performance.now()-t0)/1000}});
await close(); const Z = {}, zs = [...new Set(r.out.map(o => Math.round(o[1][2] / 20) * 20))].sort((a, b) => b - a);
for (const [, q, c] of r.out) r.ms.forEach((m, k) => { const n = Z[m[0]] ??= {}, z = Math.round(q[2] / 20) * 20; n[z] = Math.max(n[z] ?? 0, c[k] ?? 0); });
console.log('piece'.padEnd(14), zs.map(z => String(z).padStart(6)).join('')); for (const n in Z) console.log(n.padEnd(14), zs.map(z => String(Z[n][z]).padStart(6)).join(''));
