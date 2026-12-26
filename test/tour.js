// Pictures of a map from several places; names, position and view come from the map's zones.
await p.evaluate(()=>{const g=__game;__settings.sway=false;g.session.match.step=()=>{};g.session.match.take=()=>[];g.ui.hud=()=>{};g._noHud=true});
const V=await p.evaluate(()=>{const Z=__game.map.zones,c=[];const add=(n,a,b)=>c.push([n,a,Math.atan2(-(b[0]-a[0]),-(b[2]-a[2]))]);const T0=Z.team[0].p,T1=Z.team[1].p;add('east',T1,T0);add('west',T0,T1);Z.hardpoint.forEach((h,i)=>{const p=h.p,q=__game.session.match.nav,s=q.pos(q.nearest({x:p[0]+(i%2?2.4:-2.4),y:p[1],z:p[2]+2.2}));add('hp'+i,[s.x,s.y,s.z],p)});const S=__game.map.spawns[2]??__game.map.spawns[0];c.push(['mid',S.p,S.yaw]);return c});
for(const [n,q,y] of V){await p.evaluate(([q,y])=>{const g=__game,me=g.session.me;Object.assign(me.mover.s,{x:q[0],y:q[1],z:q[2],vx:0,vz:0,speed:0});me.alive=true;g.prev={...me.mover.s};g.view.yaw=y;g.view.pitch=-.02},[q,y]);await p.waitForTimeout(1500);await shot(n);}
await p.evaluate(()=>{});
