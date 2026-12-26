// Guns as JSON instead of the placeholder, one browser per group: see aim.mjs. Does a shot from the hip hit what the crosshair shows? Standing and running targets, every gun. Aims at the DRAWN soldier.
const r=await p.evaluate(async()=>{const g=__game,out=[],wait=ms=>new Promise(r=>setTimeout(r,ms)),frame=()=>new Promise(r=>requestAnimationFrame(r));__settings.sway=false;
// a clear lane: start point and direction with 22 m of free space, 2 m to both sides
let lane=null;const clear=(x,z,dx,dz)=>{for(const o of [-1.9,-1,0,1,1.9])for(const h of [.4,1.1,1.6]){const p={x:x+dz*o,y:h,z:z+dx*o};if(g.phys.ray(p,{x:0,y:-1,z:0},2)?.t<h-.12)return false;if(g.phys.ray(p,{x:dx,y:0,z:dz},21.5))return false}return true};
for(let x=-3;x<32&&!lane;x+=.5)for(let z=-21;z<21&&!lane;z+=.5)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(clear(x,z,dx,dz)){lane=[x,z,dx,dz];break}
if(!lane)return['no clear lane, hit,'];const [LX,LZ,DX,DZ]=lane,Y=Math.atan2(-DX,-DZ),at=(d,o)=>({x:LX+DX*d-DZ*o,y:.03,z:LZ+DZ*d+DX*o,vx:0,vz:0});out.push('lane '+lane+' hit,');
for(const gun of __GUNS__){for(const [D,vx,ads] of [[5,0,0],[10,0,0],[20,0,0],[10,3.2,0],[18,3.2,0],[20,0,1]]){
if(!g.__m||g.__m!==gun){g.__m=gun;g.local({mode:'ffa',size:2,level:'easy',loadout:{primary:gun==='pistol'||gun==='deagle'?'akm':gun,side:gun==='deagle'?'deagle':'pistol'}});}g.active=true;const M=g.session.match,me=g.session.me,q=[...M.players.values()].find(q=>q!==me);q.brain=null;q.cmd={x:0,z:0,yaw:0,pitch:0};if(gun==='pistol'||gun==='deagle'){me.slot=1}
const n={hits:0,torso:0,shots:0},ev=[];const e0=M.emit.bind(M);M.emit=e=>{if(e.type==='hurt'&&e.id===q.id)ev.push(e.zone);e0(e)};const done=()=>{M.emit=e0};
for(let k=0;k<3;k++){Object.assign(me.mover.s,at(0,0));me.mover._sync?.();const side=k%2?1:-1;Object.assign(q.mover.s,at(D,vx?-side*1.5:0));q.mover._sync?.();q.body.reset();me.body.reset();q.alive=true;me.spawnT=q.spawnT=9;q.cmd={x:vx?side:0,z:0,yaw:Y,pitch:0};g.view.yaw=Y;g.input.ads=!!ads;const t0=performance.now();
while(performance.now()-t0<(vx?520:gun==='sniper'?1300:420)+(ads?350:0)){await frame();const J=g.men.men.get(q.id)?.J;if(!J)continue;const c=g.camera.position,dx=J.chest.x-c.x,dy=J.chest.y-.05-c.y,dz=J.chest.z-c.z;g.view.yaw=Math.atan2(-dx,-dz);g.view.pitch=Math.atan2(dy,Math.hypot(dx,dz));}
const a=ev.length;me.gun.chamber=true;me.gun.act=null;me.gun.spent=false;me.gun.mag={n:5};me.gun.cool=0;g.input.fire=true;const s0=me.gun.shots;await wait(34);g.input.fire=false;await wait(130);n.shots++;if(ev.length>a){n.hits++;if(ev[a]==='torso')n.torso++;}}
done();g.input.ads=false;out.push(`${gun} ${D}m${vx?' running':''}${ads?' sights':''}: ${n.hits}/${n.shots} hit, ${n.torso} chest`);}}
return out});console.log(r.join('\n'));
