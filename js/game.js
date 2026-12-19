const ctx=ice.getContext('2d'),mc=map.getContext('2d'),D=5600,R=22,X=256,Y=607,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),hyp=Math.hypot
ctx.scale(2,2);mc.scale(2,2)
let scale,state,balls,ball,cam,px,py,mx=0,my=0,inside=false,held=null,dir,force,heat,side,lastStroke,stroke,sign,time,parts,ac,muted=false
initSettings()
function resize(){
 if(compact.matches){
 const wide=innerWidth>innerHeight&&innerHeight<=520
 scale=Math.min((innerWidth-16)/512,(innerHeight-(wide?14:95))/868)
 }else
 scale=Math.min(innerWidth/layout.offsetWidth,innerHeight/layout.offsetHeight)
 layout.style.transform='scale('+scale+') translate(-50%,-50%)'
}
onresize=resize;resize()
function tone(f,t=.13,v=.06,end=f*1.35){
 if(!ac||muted)return
 let o=ac.createOscillator(),g=ac.createGain(),s=ac.currentTime;o.connect(g);g.connect(ac.destination);o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(end,s+t);g.gain.value=v*fxVolume;g.gain.exponentialRampToValueAtTime(.0001,s+t);o.start();o.stop(s+t)
}
sound.onclick=toggle
// Preview only changes the view. Throw positions and match state stay intact.
let scouting=false
const inspectBtn=document.createElement('button'),track=document.createElement('input')
inspectBtn.id='inspectEggs';inspectBtn.textContent='은석공 위치 보기'
track.type='range';track.min=0;track.max=D-310;track.step=1;track.setAttribute('aria-label','빙판 위치 (왼쪽 출발, 오른쪽 표적)')
const controlStyle='position:absolute;left:50%;transform:translateX(-50%);z-index:3;touch-action:manipulation;'
inspectBtn.style.cssText=controlStyle+'top:4%;background:#233455;color:white;font-size:21px;padding:12px 26px;border:2px solid #ffffffab;border-radius:32px;box-shadow:0 3px 9px #21355040;white-space:nowrap'
track.style.cssText=controlStyle+'top:86%;width:78%;height:48px;accent-color:#ffd479;margin:0;padding:0 14px;border-radius:24px;background:#233455;touch-action:none'
track.hidden=inspectBtn.hidden=true
layout.append(inspectBtn,track)
function previewUI(){
 const available=state==='aim'&&mine()&&held===null&&panel.hidden
 inspectBtn.hidden=!available
 if(!available)scouting=false
 track.hidden=!scouting
 let caption=scouting?'투구 위치로 돌아가기':'은석공 위치 보기'
 if(inspectBtn.textContent!==caption)inspectBtn.textContent=caption
}
function inspectToggle(){
 if(state!=='aim'||!mine()||held!==null||!panel.hidden)return
 scouting=!scouting;cam=scouting?D-310:0;track.value=cam;previewUI()
}
inspectBtn.onclick=inspectToggle
track.oninput=()=>{if(scouting)cam=Number(track.value)}
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&scouting&&!settings.open)inspectToggle()})
function drawTrack(){
 pill(X,726,414,56,'#233455')
 let count=0
 for(const b of balls)if(!b.out){
  count++;circle(ctx,72+368*clamp(b.y/(D-310),0,1),736,5,b.owner===seat?'#ff8ca5':'#79caff')
 }
 label(count?'내 은석공 '+team(seat).filter(b=>!b.out).length+'개　·　상대 은석공 '+team(1-seat).filter(b=>!b.out).length+'개':'아직 빙판에 남은 은석공이 없어요',X,714,18,'#fff')
 label('출발　←　옆으로 밀어 확인　→　표적',X,822,18)
}
const eggOutline=new Path2D()
eggOutline.moveTo(0,-27);eggOutline.bezierCurveTo(18,-27,39,24,0,24);eggOutline.bezierCurveTo(-39,24,-18,-27,0,-27)

function prepare(){
 scouting=false;track.hidden=true
 held=null;state='aim';cam=force=dir=heat=side=time=stroke=sign=0;lastStroke=-1;parts=[];record=[];swept=false
 who=balls.length%2
 ball={x:X,y:0,vx:0,vy:0,spin:0,angle:0,owner:who};scoreboard()
}
function score(b){let d=hyp(b.x-X,b.y-D);return b.out?0:d<=37?100:d<=78?70:d<=125?40:d<=174?10:0}
const team=n=>balls.filter(b=>b.owner===n)
function sum(n){return team(n).reduce((a,b)=>a+score(b),0)}
function scoreboard(){
 let n=Math.min(10,1+Math.floor((balls.length-(['run','replay'].includes(state)?1:0))/2))
 turn.textContent=state==='final'?'경기 종료':n+' / 10　'+(mine()?'내 차례':'상대 차례')
 total.textContent=sum(seat);otherTotal.textContent=sum(1-seat);mobile.textContent=n+'/10　'+sum(seat)+' : '+sum(1-seat)
 for(let k of [0,1]){
 let arr=team(k);(k===seat?shots:otherShots).innerHTML=Array.from({length:10},(_,i)=>'<i>'+(arr[i]?score(arr[i]):'–')+'</i>').join('')
 }
}
const sy=b=>Y+cam-b.y
function pos(e){
 let r=ice.getBoundingClientRect();mx=e.clientX;my=e.clientY;px=(mx-r.left)/scale;py=(my-r.top)/scale;inside=px>=0&&px<=512&&py>=0&&py<=868
}
function aim(){
 let y=Math.max(0,Y-py)
 dir=clamp((px-X)/Math.max(120,y)*.095,-.053,.053)
 force=clamp(y/500,0,1)
}
ice.onpointerdown=e=>{
 if(scouting||settings.open||!mine()||held!==null||e.button!==0)return
 pos(e);if(state==='aim'&&hyp(px-X,py-Y)>51||!['aim','run'].includes(state))return
 held=e.pointerId;ice.setPointerCapture(held);stroke=sign=0;lastStroke=-1
 if(window.AudioContext){ac??=new AudioContext();ac.resume()}
}
ice.onpointerleave=()=>inside=false
ice.onpointermove=e=>{
 let x=px,y=py;pos(e);if(x==null)return
 let dx=px-x,dy=py-y
 tx=clamp(dx*1.4,-10,10);ty=clamp(-dy*1.4,-10,10)
 if(!mine()||e.pointerId!==held)return
 if(state==='aim')aim()
 else if(state==='run'&&Math.abs(px-ball.x)<169&&sy(ball)-py>20&&sy(ball)-py<330&&Math.abs(dx)>.3){
 let s=Math.sign(dx)
 if(sign!==s){
 if(stroke>18){if(!swept){speak("Start3");swept=true}lastStroke=time;tone(280,.09,.018,80)}
 sign=s;stroke=0
 }
 stroke+=Math.abs(dx)
 if(time-lastStroke<.36){
 let w=Math.min(55,Math.abs(dx))
 heat=Math.min(1,heat+w*.008);side+=(clamp((px-ball.x)/65,-1,1)-side)*(1-Math.exp(-w/140))
 for(let i=0;i<3;i++)parts.push([px,py,Math.random()*50-25,.36])
 }
 }else if(state==='run'){stroke=sign=0;lastStroke=-1}
}
ice.onpointerup=e=>{
 if(!mine()||e.pointerId!==held)return
 held=null;pos(e)
 if(state!='aim')return
 aim();if(force<.12){force=dir=0;return}
 launch()
}
function launch(){
 if(room&&!signalLaunch())return
 state='run';ball.vy=942*force;ball.vx=ball.vy*dir;ball.spin=dir*10
 balls.push(ball);record=[snap()];tone(170,.36,.09,680)
}
ice.onpointercancel=window.onblur=()=>{held=null;force=0;dir=0}
function step(dt){
 time+=dt;heat*=Math.exp(-dt*2.7)
 for(let b of balls){
 if(b.out)continue
 let v=hyp(b.vx,b.vy);if(!v)continue
 let h=b===ball?heat:0,angle=(b.spin*1.85*(1-h)+side*h*23)*dt/Math.max(v,100),c=Math.cos(angle),s=Math.sin(angle)
 let f=Math.max(0,1-(57.15-6.62*h)*dt/v),vx=b.vx
 b.vx=(vx*c+b.vy*s)*f;b.vy=(b.vy*c-vx*s)*f
 b.angle+=b.spin*dt;b.spin*=Math.exp(-.15*dt)
 b.x+=b.vx*dt;b.y+=b.vy*dt
 if(b.x<R+13||b.x>499-R||b.y>D+246||b.y< -190){b.out=true;b.vx=b.vy=0}
 }
 for(let i=0;i<balls.length;i++)for(let j=0;j<i;j++){
 let a=balls[i],b=balls[j];if(a.out||b.out)continue
 let x=b.x-a.x,y=b.y-a.y,d=hyp(x,y);if(d>=2*R||!d)continue
 x/=d;y/=d;let z=(2*R-d)/2
 a.x-=z*x;a.y-=z*y;b.x+=z*x;b.y+=z*y
 let u=(a.vx-b.vx)*x+(a.vy-b.vy)*y;if(u<=0)continue
 if(a===ball||b===ball)ball.hit=true
 let n=u*.94,t=clamp(((a.vy-b.vy)*x-(a.vx-b.vx)*y+(a.spin+b.spin)*R)/6,-.09*n,.09*n)
 let fx=n*x-t*y,fy=n*y+t*x
 a.vx-=fx;a.vy-=fy;b.vx+=fx;b.vy+=fy;a.spin-=2*t/R;b.spin-=2*t/R
 if(u>25)tone(900,.14,.08,300)
 }
 cam=Math.min(D-310,Math.max(cam,ball.y))
 if(room&&record.length<300&&time>=record.length/12)record.push(snap())
 if(balls.every(b=>!b.vx&&!b.vy))finish()
}
function circle(g,x,y,r,color){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=color;g.fill()}
function star(g,x,y,r,color,n=5){
 g.beginPath();for(let i=0;i<n*2;i++){let a=i*Math.PI/n,z=i%2?r*.39:r;g.lineTo(x+Math.sin(a)*z,y-Math.cos(a)*z)}g.closePath();g.fillStyle=color;g.fill()
}
function label(t,x,y,size,color='#353957'){
 ctx.fillStyle=color;ctx.font='bold '+size+'px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,x,y)
}
function pill(x,y,w,h,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,h/2);ctx.fill()}
function house(g,x,y,k){
 ;[174,125,78,37].forEach((r,i)=>circle(g,x,y,r*k,['#4479c9','#fff','#ec6179','#ffda83'][i]))
 star(g,x,y,k*24,'#fff')
}
function egg(b){
 let g=ctx;g.save();g.translate(b.x,sy(b));g.scale(1.08,1.08)
 g.shadowColor='#35497266';g.shadowBlur=12;g.shadowOffsetY=9
 g.rotate(b.angle)
 let grad=g.createLinearGradient(-12,-25,14,24)
 ;['#8899af','#fdfefe','#c2cddd','#758399','#e2ecfa'].forEach((c,i)=>grad.addColorStop(i/4,c))
 g.fillStyle=grad;g.fill(eggOutline);g.shadowColor='transparent';g.lineWidth=2.8;g.strokeStyle=b.owner===seat?'#db4769':'#3176d6';g.stroke(eggOutline);g.clip(eggOutline)
 let shine=g.createRadialGradient(-7,-11,1,-7,-11,13);shine.addColorStop(0,'#fff');shine.addColorStop(1,'#fff0');g.fillStyle=shine;g.fillRect(-22,-27,44,50);g.restore()
}
const frost=Object.assign(document.createElement('canvas'),{width:512,height:900}),fg=frost.getContext('2d')
for(let i=0;i<6000;i++){
 let x=Math.random()*512,y=Math.random()*900
 fg.strokeStyle=i%2?'#ffffff88':'#658dca12';fg.beginPath();fg.moveTo(x,y);fg.lineTo(x+Math.random()*8-4,y+Math.random()**6*48);fg.stroke()
}
function draw(dt){
 let g=ctx,grad=g.createLinearGradient(0,0,512,0)
 ;['#9bc5eb','#d7edff','#f5fcff','#d7edff','#9bc5eb'].forEach((c,i)=>grad.addColorStop(i/4,c))
 g.fillStyle=grad;g.fillRect(0,0,512,868)
 let cy=Y+cam-D
 if(cy> -180)house(g,X,cy,1)
 g.fillStyle='#6685b84a';g.fillRect(255,0,2,868)
 for(let k=0;k<=D;k+=100){
 let y=Y+cam-k;if(y< -100||y>900)continue
 for(let i of [0,1]){
 let x=i?487:25
 g.fillStyle='#557cb790';g.fillRect(x-i*(k%500?12:26),y,k%500?12:26,2)
 if(k%500===0)label(k/100+' m',i?461:51,y-16,14,'#4d6c9c')
 }
 if(k===500||k===D-600){g.fillStyle='#ea637595';g.fillRect(0,y,512,6);if(k===D-600)label('50 m  ·  호그라인',X,y+24,16,'#9a435a')}
 if(k%500===200&&k<D-200)for(let x of [112,400])star(g,x,y,14,'#fff9',4)
 }
 for(let y=cam%900-900;y<868;y+=900)g.drawImage(frost,0,y)
 for(let x of [0,498]){
 g.fillStyle='#f7fbff';g.fillRect(x,0,14,868)
 for(let i=cam%160-160;i<868;i+=160){g.fillStyle='#6882b9';g.fillRect(x,i,14,90);g.fillStyle='#f79995';g.fillRect(x,i+90,14,14)}
 }
 if(cam<380){
 g.fillStyle='#849dcc55';g.fillRect(14,Y+cam,484,3)
 for(let i of [-1,1])pill(X+i*38,Y+cam+66,52,16,'#7791b4')
 }
 if(state==='aim'&&!scouting){
 let active=held!==null
 for(let i=1;i<20;i++)circle(g,X+dir/.095*i*20,Y-i*20,3.6,active&&i*20<force*500?'#ef6d62':'#6790c590')
 let top=Y-(active?force*500:380)
 let x=X+dir/.095*(Y-top)
 g.save();g.translate(x,top);g.rotate(Math.atan(dir/.095));g.fillStyle='#e96662';g.beginPath();g.moveTo(0,-20);g.lineTo(-16,12);g.lineTo(0,5);g.lineTo(16,12);g.fill();g.restore()
 g.strokeStyle='#e88d49';g.lineWidth=3;g.setLineDash([7,6]);g.beginPath();g.moveTo(136,Y-425);g.lineTo(376,Y-425);g.stroke();g.setLineDash([])
 g.strokeStyle='#2380ac';g.beginPath();g.moveTo(158,Y-400);g.lineTo(354,Y-400);g.stroke();
 g.strokeStyle='#de905a';g.beginPath();g.arc(X,Y,42+3*Math.sin(performance.now()/240),0,7);g.stroke()
 egg(ball)
 }
 for(let b of balls)if(!b.out)egg(b)
 if(state==='run'&&mine()&&!ball.out){
 let x=ball.x,y=sy(ball)-175
 g.strokeStyle=heat>.12?'#ea8a43':'#5387aba6';g.setLineDash([9,7]);g.lineWidth=2;g.beginPath();g.roundRect(x-169,y-155,338,310,27);g.stroke();g.setLineDash([])
 label('‹　 ↔　 ›',x,y,24,'#4276ab99')
 for(let p of parts){p[1]+=dt*ball.vy;p[0]+=p[2]*dt;p[3]-=dt;if(p[3]>0)star(g,p[0],p[1],p[3]*22,'#fff',4)}
 parts=parts.filter(p=>p[3]>0)
 }
 let hint=state==='aim'?(held===null?'은석공을 잡고 위로 드래그':'놓으면 투구　'+Math.round(force*100)+'%'):
 state==='run'&&mine()?(heat>.12?'스위핑 중　'+Math.round(heat*100)+'%':'점선 안을 누르고 좌우로 쓸기'):
 state==='rest'?'다음 투구 준비':state==='wait'?'상대 투구를 기다리는 중':state==='sync'?'투구 전송 중':state==='bot'?'AI 조준 중':state==='replay'?'상대 투구 다시보기':'AI 투구 중'
 if(scouting)drawTrack()
 else if(panel.hidden){
 if(room&&state==='wait')hint=netPhase==='rolling'?'상대의 은석공이 이동 중':netPhase==='play'?'상대가 투구를 확인하는 중':'상대가 조준 중'
 if(notice&&performance.now()<noticeUntil)hint=notice
 pill(X,765,396,58,'#2b2949f2');label(hint,X,765,21,'#fff5de')
 label(compact.matches?mobile.textContent:state==='aim'?'50m 선을 완전히 넘겨야 해요':state==='run'&&mine()?'한쪽을 더 쓸면 그쪽으로 휘어요':'내 점수 '+sum(seat)+'　 :　 상대 '+sum(1-seat),X,823,16,'#526487')
 }
 mc.clearRect(0,0,185,185);house(mc,92,92,.48)
 for(let b of balls)if(!b.out&&Math.abs(D-b.y)<200){let x=92+(b.x-X)*.48,y=92+(D-b.y)*.48;circle(mc,x,y,11,b.owner===seat?'#d52f59':'#1853a6');circle(mc,x,y,8,'#dbe5f2')}
 distance.textContent=(Math.max(0,D-ball.y)/100).toFixed(1)+' m'
 let running=state==='run',power=running?heat:state==='aim'?force:0
 meter.textContent=running?'스위핑 강도':'투구 세기';reading.textContent=Math.round(power*100)+'%';fill.style.width=power*100+'%'
}
reset()
let last=performance.now(),acc=0
function frame(now){
 let dt=clamp((now-last)/1000,0,.35);last=now;acc+=dt*(state==='run'&&!mine()?4.2:1)
 if(settings.open&&mode==='AI'){avatar.style.display='none';acc=0;requestAnimationFrame(frame);return}
 if(state==='replay'){
 clock+=dt*46;let i=Math.min(replay.length-1,Math.floor(clock));playFrame(i)
 if(i===replay.length-1){state='rest';scoreboard();advance()}
 }
 while(acc>=1/120){if(state==='run')step(1/120);acc-=1/120}
 previewUI();if(panel.hidden||!compact.matches)draw(dt);puppet(dt);requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
