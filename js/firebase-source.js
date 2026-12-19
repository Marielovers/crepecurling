import {initializeApp} from 'firebase/app'
import {getAuth,signInAnonymously} from 'firebase/auth'
import {getFirestore,doc,collection,query,updateDoc,startAfter,orderBy,where,limit,getDocsFromServer,getDocFromServer,runTransaction,serverTimestamp,onSnapshot,setDoc,connectFirestoreEmulator} from 'firebase/firestore'
const config={"apiKey": "AIzaSyB5lHhwpQgyPqzLRkUBa0ROkNxKVLAG-Y8", "authDomain": "exit-bol.firebaseapp.com", "projectId": "exit-bol", "appId": "1:259374629685:web:56bdb417ef6269c1b5827c", "storageBucket": "exit-bol.firebasestorage.app", "messagingSenderId": "259374629685"};
const app=initializeApp(config,'crepe'),db=getFirestore(app)
async function login(){
 const auth=getAuth(app);await auth.authStateReady()
 return (auth.currentUser|| (await signInAnonymously(auth)).user).uid
}
const room=code=>doc(db,'crepe_rooms',code),queue=doc(db,'crepe_queue','random'),scores=collection(db,'crepe_scores')
async function match(mode,name,code){
 const uid=await login(),id=String(100000+Math.floor(Math.random()*900000))
 return runTransaction(db,async t=>{
 let target=code
 if(mode==='랜덤'){
  const q=(await t.get(queue)).data()
  if(q&&q.uid!==uid&&Date.now()-q.time.toMillis()<80000)target=q.code
 }
 if(target){
  const r=(await t.get(room(target))).data()
  if(!r||r.status!=='wait'||r.mode!==mode||Date.now()-r.time.toMillis()>85000)throw Error('만료되었거나 없는 코드입니다.')
  if(r.a===uid)throw Error('다른 브라우저 또는 기기에서 참가하세요.')
  t.update(room(target),{b:uid,nb:name,status:'play',time:serverTimestamp(),pa:serverTimestamp(),pb:serverTimestamp()})
  if(mode==='랜덤')t.delete(queue)
  return {id:target,seat:1,uid}
 }
 t.set(room(id),{a:uid,b:'',na:name,nb:'',status:'wait',mode,rev:0,time:serverTimestamp(),move:''})
 if(mode==='랜덤')t.set(queue,{code:id,uid,time:serverTimestamp()})
 return {id,seat:0,uid}
 })
}
function watch(m,cb,fail){return onSnapshot(room(m.id),{includeMetadataChanges:true},s=>{if(!s.metadata.hasPendingWrites&&!s.metadata.fromCache&&s.exists())cb(s.data())},fail)}
async function touch(m,leave=false){
 return runTransaction(db,async t=>{
 let ref=room(m.id),r=(await t.get(ref)).data()
 if(!r||['left','done'].includes(r.status))return
 if(r.status==='wait'&&r.mode==='랜덤'){
 let q=(await t.get(queue)).data()
 if(q?.code===m.id){if(leave)t.delete(queue);else t.update(queue,{time:serverTimestamp()})}
 else if(!leave)throw Error('매칭이 만료됐습니다. 다시 시도하세요.')
 }
 if(leave)t.update(ref,{status:'left',loser:m.uid,reason:'quit',time:serverTimestamp()})
 else if(r.status==='wait')t.update(ref,{time:serverTimestamp()})
 })
}
async function send(m,rev,move){
 return runTransaction(db,async t=>{
 let ref=room(m.id),r=(await t.get(ref)).data()
 if(r.rev>=rev)return
 if(r.status!=='rolling'||r.rev!==rev-1)throw Error('경기 상태가 바뀌었습니다.')
 t.update(ref,{rev,move,status:rev===20?'done':'play',time:serverTimestamp()})
 })
}
const pulse=m=>updateDoc(room(m.id),{[m.seat?'pb':'pa']:serverTimestamp()})
const phase=(m,status)=>updateDoc(room(m.id),{status,time:serverTimestamp()})
const concede=(m,loser,reason)=>updateDoc(room(m.id),{status:'left',loser,reason,time:serverTimestamp()})
async function expire(m,rev){
 return runTransaction(db,async t=>{
  const ref=room(m.id),r=(await t.get(ref)).data()
  if(!r||r.rev!==rev||r.status!=='aim')return
  t.update(ref,{status:rev===19?'done':'play',time:serverTimestamp(),rev:rev+1,move:'skip'})
 })
}
async function save(id,name,score,mode,result){
 if(mode!=='AI')return
 await login()
 const ref=doc(scores,id)
 try{await setDoc(ref,{name,score,mode,result,createdAt:serverTimestamp()})}
 catch(e){let old=(await getDocFromServer(ref)).data();if(!old||old.name!==name||old.score!==score)throw e}
}
async function list(today){
 let now=Date.now(),start=Math.floor((now+32400000)/86400000)*86400000-32400000
 const sort=today?[where('createdAt','>=',new Date(start)),where('createdAt','<',new Date(start+86400000)),orderBy('createdAt','desc')]:[orderBy('score','desc')]
 let top=[],cursor=null
 for(;;){
  const page=await getDocsFromServer(query(scores,...sort,...(cursor?[startAfter(cursor)]:[]),limit(30)))
  const ai=page.docs.map(d=>d.data()).filter(r=>r.mode==='AI')
  top=top.concat(ai).sort((a,b)=>b.score-a.score).slice(0,30)
  if(page.size<30||(!today&&top.length===30))return top
  cursor=page.docs[page.docs.length-1]
 }
}
window.Cloud={pulse,phase,concede,expire,match,watch,touch,send,save,list}
