let mode='AI',seat=0,who=0,player='플레이어',rival='AI',session=0,room=null,off,heartbeat,delay,deadline,record=[],replay=[],clock=0,swept=false,matchID='',rankReq=0
const mine=()=>who===seat
const bg=new Audio('./assets/bgm.mp3'),voice=new Audio()
const compact=matchMedia('(max-width:900px),(pointer:coarse),(max-aspect-ratio:9/10)')
function placePanel(){(compact.matches?document.body:layout).append(panel)}
placePanel();compact.addEventListener('change',placePanel)
let musicOn=true,duck=false,fxVolume=1,musicGain,voiceGain
bg.loop=true
function audioInit(){
 if(!window.AudioContext)return
 ac??=new AudioContext()
 ac.resume().catch(()=>{})
 if(!musicGain&&location.protocol!=='file:'){
  musicGain=ac.createGain();voiceGain=ac.createGain()
  ac.createMediaElementSource(bg).connect(musicGain).connect(ac.destination)
  ac.createMediaElementSource(voice).connect(voiceGain).connect(ac.destination)
  bg.volume=voice.volume=1
 }
 applyLevels()
}
function applyLevels(){
 const level=musicOn?Number(bgLevel.value)/100*(duck?.34:1):0
 fxVolume=muted?0:Number(fxLevel.value)/100
 if(musicGain){musicGain.gain.value=level;voiceGain.gain.value=fxVolume}
 else{bg.volume=level;voice.volume=fxVolume}
 bgNum.textContent=(musicOn?bgLevel.value:0)+'%'
 fxNum.textContent=(muted?0:fxLevel.value)+'%'
 sound.textContent=fxVolume?'소리 켜짐':'소리 꺼짐'
 music.textContent=musicOn&&+bgLevel.value?'BGM 켜짐':'BGM 꺼짐'
 try{localStorage.crepeLevels=JSON.stringify([+bgLevel.value,+fxLevel.value,musicOn,muted])}catch{}
}
function initSettings(){
 let a=[23,85,true,false]
 try{a=JSON.parse(localStorage.crepeLevels)||a}catch{}
 ;[bgLevel.value,fxLevel.value,musicOn,muted]=a
 applyLevels()
}
function openSettings(){
 held=null;force=dir=0;goHome.hidden=state==='menu'&&home.hidden===false
 statusLine.textContent=state==='menu'?'':turn.textContent+'　'+sum(seat)+' : '+sum(1-seat)
 bgLevel.value=musicOn?bgLevel.value:0;fxLevel.value=muted?0:fxLevel.value
 settings.showModal()
}
function playMusic(){audioInit();if(musicOn&&+bgLevel.value)bg.play().catch(()=>{})}
bgLevel.oninput=()=>{musicOn=+bgLevel.value>0;applyLevels();if(musicOn)playMusic();else bg.pause()}
fxLevel.oninput=()=>{muted=+fxLevel.value===0;applyLevels()}
fxLevel.onchange=()=>{audioInit();tone(650)}
music.onclick=()=>{musicOn=!musicOn||!+bgLevel.value;if(musicOn&&!+bgLevel.value)bgLevel.value=23;applyLevels();if(musicOn)playMusic();else bg.pause()}
function unduck(){duck=false;applyLevels()}
function speak(key){
 if(!fxVolume)return
 voice.pause();voice.src='./assets/Voice_Crepe_'+key+'.wav'
 duck=true;applyLevels();voice.onended=unduck;voice.play().catch(unduck)
}
function toggle(){muted=!!fxVolume;if(!muted&&!+fxLevel.value)fxLevel.value=85;applyLevels()}
try{nick.value=localStorage.crepeNick||''}catch{}
function show(s){panel.hidden=!s;for(let p of panel.children)p.hidden=p!==s}
function quit(){
 if(state==='menu'||state==='final'||confirm(room?'나가면 상대가 부전승합니다. 나갈까요?':'진행 중인 경기를 종료할까요?'))reset()
}
function reset(){
 stopWatch()
 session++
 if(room&&state!=='final')Cloud.touch(room,true).catch(()=>{})
 room=null;seat=who=0;balls=[];prepare();state='menu';meLabel.textContent='나';opLabel.textContent='상대'
 modeTag.textContent='1 VS 1';turn.textContent='대전 준비';show(home);err.textContent='';voice.pause();unduck()
}
function explain(e){
 if(e.code==='permission-denied')return 'Firestore 권한을 확인하세요. 통합 규칙 게시가 필요합니다.'
 if(e.code?.startsWith('auth/'))return 'Firebase 익명 로그인과 인터넷 연결을 확인하세요. '+e.code
 return (e.message||'연결 실패').slice(0,110)
}
function failed(e){reset();err.textContent=explain(e)}
function join(){if(!/^\d{6}$/.test(code.value)){err.textContent='6자리 방 코드를 입력하세요.';return}startGame('코드',code.value)}
async function startGame(kind,codeValue=''){
 playMusic();reset();const token=session
 player=nick.value.trim()||'플레이어';nick.value=player;try{localStorage.crepeNick=player}catch{}
 mode=kind;modeTag.textContent=kind;meLabel.textContent=player
 matchID=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
 if(mode==='AI'){rival='AI';begin();return}
 show(waiting);waitText.textContent='서버 연결 중';waitInfo.textContent='';roomno.textContent=''
 try{
 const m=await Cloud.match(mode,player,codeValue)
 if(token!==session){Cloud.touch(m,true).catch(()=>{});return}
 room=m;seat=m.seat;waitText.textContent=mode==='코드'?'코드 매칭':'랜덤 매칭'
 roomno.textContent=mode==='코드'?m.id:''
 waitInfo.textContent=mode==='코드'?'상대에게 이 코드를 보내 주세요.':'상대를 찾고 있어요…'
 const fail=e=>{if(session===token)failed(e)}
 if(!seat)heartbeat=setInterval(()=>Cloud.touch(m).catch(fail),20000)
 off=Cloud.watch(m,r=>{
 if(session!==token||r.status==='wait')return
 try{onRoom(r)}catch(e){fail(e)}
 },fail)
 }catch(e){if(session===token)failed(e)}
}
function begin(){show(null);opLabel.textContent=rival;prepare();if(!mine())waitTurn()}
let netPhase='',netRev=-1,limitAt=0,netWatch,peerId='',lastPeerStamp=0,lastPeerAt=0,checking=false,expiring=false,starting=false,launchWrite,notice='',noticeUntil=0
function flash(text){notice=text;noticeUntil=performance.now()+2200}
function stopWatch(){
 clearInterval(netWatch);clearInterval(heartbeat);clearTimeout(delay);clearTimeout(deadline)
 off?.();off=null;netPhase='';netRev=-1;limitAt=0;lastPeerStamp=0;timebox.hidden=true
 starting=checking=expiring=false;launchWrite=null;noticeUntil=0
}
function forfeit(r){
 const won=r.loser!==room.uid
 stopWatch();held=null;scouting=false;state='final';scoreboard()
 if(settings.open)settings.close()
 show(results);outcome.textContent=won?'부전승':'기권패'
 resultPts.textContent=sum(seat)+'  :  '+sum(1-seat)
 details.textContent=(won?'상대가 ':'내가 ')+(r.reason==='lost'?'25초 이상 연결되지 않았습니다.':'경기를 떠났습니다.')
 saved.textContent='플레이어 대전은 랭킹에 반영되지 않습니다.';retry.hidden=true
 speak(won?['Joy4','Joy5','Pleasure3','Pleasure4','Pleasure5'][Math.floor(Math.random()*5)]:'Sorrow'+(1+Math.floor(Math.random()*5)))
}
function tick(){
 if(!room||state==='final')return
 const now=performance.now(),m=room
 if(now-lastPeerAt>25100&&!checking&&netPhase!=='done'){
  checking=true
  Cloud.concede(m,peerId,'lost').catch(()=>{}).finally(()=>setTimeout(()=>{if(room===m)checking=false},1800))
 }
 timebox.hidden=netPhase!=='aim'||state==='run'||state==='sync'
 if(timebox.hidden)return
 const sec=Math.max(0,Math.ceil((limitAt-now)/1000))
 timebox.textContent=(netRev%2===seat?'내 차례　':'상대 차례　')+sec+'초'
 timebox.classList.toggle('low',sec<=5)
 if(sec===0&&!expiring){
  expiring=true;held=null;force=0
  Cloud.expire(m,netRev).catch(()=>{}).finally(()=>setTimeout(()=>{if(room===m)expiring=false},900))
 }
}
function openTurn(){
 if(!room||state==='final'||starting)return
 state='ready';const m=room;starting=true
 Cloud.phase(m,'aim').catch(e=>{if(room===m&&state==='ready')failed(e)})
}
function signalLaunch(){
 if(netPhase!=='aim'||netRev!==balls.length||performance.now()>=limitAt){tick();return false}
 const m=room,n=netRev
 const before=balls.map(b=>({...b}))
 launchWrite=Cloud.phase(m,'rolling').then(()=>true,()=>{
  if(room===m&&netRev===n&&state!=='final'){
   balls=before;state='expired';limitAt=0;tick()
  }
  return false
 })
 return true
}
function onRoom(r){
 if(r.status==='left'){forfeit(r);return}
 const now=performance.now()
 if(state==='menu'){
  clearInterval(heartbeat);rival=seat?r.na:r.nb;peerId=seat?r.a:r.b
  show(null);opLabel.textContent=rival;state='ready';lastPeerAt=now
  const m=room
  heartbeat=setInterval(()=>Cloud.pulse(m).catch(()=>{}),8000)
  netWatch=setInterval(tick,200)
 }
 const stamp=(seat?r.pa:r.pb)?.toMillis()
 if(stamp&&stamp!==lastPeerStamp){lastPeerAt=now;lastPeerStamp=stamp}
 if(netPhase===r.status&&netRev===r.rev)return
 // A throw can be released locally just as the server commits a timeout.
 if(r.move==='skip'&&netRev===r.rev-1&&balls.length===r.rev&&['run','sync'].includes(state))balls.pop()
 netPhase=r.status;netRev=r.rev;expiring=false
 if(r.status==='aim'){
  limitAt=now+30000;starting=false
  if(r.rev%2===seat)prepare();else waitTurn()
 }
 tick()
 if(r.move==='skip'&&r.rev>balls.length){
  held=null;scouting=false
  balls.push({owner:(r.rev-1)%2,out:true,x:X,y:0,vx:0,vy:0,angle:0,spin:0})
  ball=balls.at(-1);state='rest';scoreboard()
  flash((mine()?'내':'상대')+' 시간 초과 · 0점')
  advance();return
 }
 if(r.rev===0&&r.status==='play'){if(seat===0)openTurn();else waitTurn();return}
 if(r.rev>balls.length&&r.rev%2===seat){
  let frames=JSON.parse(r.move)
  if(r.rev!==balls.length+1||!Array.isArray(frames)||!frames.length||frames.length>400||!frames.every(f=>Array.isArray(f)&&f.length===r.rev*4&&f.every(Number.isFinite)))throw Error('유효하지 않은 경기 데이터입니다.')
  replay=frames;clock=0;state='replay';who=1-seat;cam=0;playFrame(0);scoreboard()
 }
}

function waitTurn(){state='wait';who=1-seat;scoreboard()}
function playFrame(i){
 let a=replay[i]
 balls=Array.from({length:a.length/4},(_,j)=>({x:a[4*j],y:a[4*j+1],angle:a[4*j+2],out:!!a[4*j+3],owner:j%2,vx:0,vy:0,spin:0}))
 ball=balls.at(-1);cam=clamp(ball.y,0,D-310)
}
function snap(exact=false){return balls.flatMap(b=>exact?[b.x,b.y,b.angle,+!!b.out]:[Math.round(b.x),Math.round(b.y),Math.round(b.angle*100)/100,+!!b.out])}
function startAI(){
 state='bot';who=1;scoreboard()
 delay=setTimeout(()=>{
 prepare()
 let target=balls.filter(b=>b.owner===0&&score(b)>=70).sort((a,b)=>a.y-b.y)[0]
 let x=target&&Math.random()<.58?target.x-X:(Math.random()-.5)*140
 // Choose an open lane when earlier throws block the middle.
 const blocked=v=>balls.some(b=>!b.out&&b.y<D-155&&Math.abs(b.x-X-v*b.y/D)<R*2.1)
 if(blocked(x))x=[-62,62,-110,110,-153,153].find(v=>!blocked(v))??x
 dir=(x+Math.random()*48-24)/6600
 force=.851+(Math.random()-.5)*.015
 launch()
 },1050)
}
function advance(){
 if(balls.length===20){endGame();return}
 if(balls.length%2===seat){state='rest';delay=setTimeout(room?openTurn:prepare,1050)}
 else if(mode==='AI')startAI()
 else waitTurn()
}
// Furthest trailing edge of the rotated egg, including the painted rim.
function hogTail(angle){
 const sn=Math.sin(angle),cs=Math.cos(angle)
 let tail=0
 for(let i=0;i<=128;i++){
  const t=i/128,u=1-t
  const x=54*u*u*t+117*u*t*t,y=-27*u*u*u-81*u*u*t+72*u*t*t+24*t*t*t
  tail=Math.max(tail,Math.abs(sn*x)+cs*y)
 }
 return 1.08*(tail+1.4)
}
async function finish(){
 if(!ball.out&&!ball.hit&&ball.y-hogTail(ball.angle)<=D-600){
  ball.out=true;flash('호그라인 미통과 · 0점')
 }
 let token=session;held=null;state='rest';scoreboard();tone(score(ball)?620:210,.27)
 if(room&&mine()){
 state='sync';record.push(snap(true))
 try{
  if(!await launchWrite||token!==session||state!=='sync')return
  await Cloud.send(room,balls.length,JSON.stringify(record))
 }
 catch(e){if(token===session&&state!=='final')failed(e);return}
 if(token!==session||state!=='sync')return
 for(let b of balls)b.spin=0
 }
 advance()
}
function endGame(){
 stopWatch()
 state='final';scoreboard()
 let a=sum(seat),b=sum(1-seat),result=a>b?'승리':a<b?'패배':'무승부'
 outcome.textContent=result;resultPts.textContent=a+'  :  '+b
 details.textContent='내 점수　'+team(seat).map(score).join(' + ')+' = '+a
 show(results)
 if(a!==b)speak(a>b?['Joy4','Joy5','Pleasure3','Pleasure4','Pleasure5'][Math.floor(Math.random()*5)]:'Sorrow'+(1+Math.floor(Math.random()*5)))
 retry.hidden=true;retry.onclick=null
 if(mode!=='AI'){saved.textContent='플레이어 대전은 랭킹에 반영되지 않습니다.';return}
 const token=session
 retry.onclick=async()=>{
 retry.hidden=true;saved.textContent='랭킹 등록 중…'
 try{await Cloud.save(matchID,player,a,mode,result);if(token===session)saved.textContent='랭킹 등록 완료'}
 catch(e){if(token===session){saved.textContent=explain(e);retry.hidden=false}}
 }
 retry.onclick()
}
async function ranks(day){
 show(rankView);let seq=++rankReq;today.classList.toggle('selected',day);allTime.classList.toggle('selected',!day)
 list.textContent='불러오는 중…'
 try{
 const data=await Cloud.list(day);if(seq!==rankReq)return
 list.textContent=data.length?'':'등록된 기록이 없어요.'
 data.forEach((r,i)=>{
 let row=document.createElement('div'),label=document.createElement('span'),meta=document.createElement('em'),val=document.createElement('b')
 label.textContent=(i+1)+'　'+r.name;meta.textContent=r.mode+' · '+r.result+' · '+r.createdAt.toDate().toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})
 val.textContent=r.score+'점';label.append(meta);row.append(label,val);list.append(row)
 })
 }catch(e){if(seq===rankReq)list.textContent=explain(e)}
}
