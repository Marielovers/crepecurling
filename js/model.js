let sw;
async function software(im){
 let img=new Image();img.src=cfg.FileReferences.Textures[0];await img.decode()
 const buf=document.createElement('canvas');buf.width=buf.height=2048
 let q=buf.getContext('2d');q.drawImage(img,0,0)
 let tex=q.getImageData(0,0,2048,2048).data
 let view=document.createElement('canvas');view.width=300;view.height=200;avatar.append(view)
 let g=view.getContext('2d'),frame=g.createImageData(300,200),a=frame.data,elapsed=0
 let m=im.coreModel._model,d=m.drawables
 return dt=>{
 elapsed+=dt;im.update(dt*1000,elapsed*1000);a.fill(0)
 for(let k of Array.from(m.renderOrders.keys()).sort((u,v)=>m.renderOrders[u]-m.renderOrders[v])){
 if(!d.opacities[k])continue
 let p=im.getDrawableVertices(k),uv=d.vertexUvs[k],idx=d.indices[k]
 for(let i=0;i<p.length;i++)p[i]*=.1
 for(let i=0;i<idx.length;i+=3){
 let h=2*idx[i],j=2*idx[i+1],l=2*idx[i+2],x=p[h],y=p[h+1],u=p[j],v=p[j+1],s=p[l],t=p[l+1]
 let den=(v-t)*(x-s)+(s-u)*(y-t);if(Math.abs(den)<.000001)continue
 let left=Math.max(0,Math.floor(Math.min(x,u,s))),right=Math.min(299,Math.max(x,u,s)),bottom=Math.min(199,Math.max(y,v,t))
 for(let b=Math.max(0,Math.floor(Math.min(y,v,t)));b<=bottom;b++)for(let c=left;c<=right;c++){
 let w=((v-t)*(c+.5-s)+(s-u)*(b+.5-t))/den,z=((t-y)*(c+.5-s)+(x-s)*(b+.5-t))/den,r=1-w-z
 if(w<0||z<0||r<0)continue
 let src=4*((2048*(w*uv[h]+z*uv[j]+r*uv[l])|0)+2048*(2048*(1-w*uv[h+1]-z*uv[j+1]-r*uv[l+1])|0))
 let alpha=tex[src+3]/255*d.opacities[k];if(!alpha)continue
 let dest=4*(b*300+c),old=a[dest+3]/255*(1-alpha)
 for(let f=0;f<3;f++)a[dest+f]=(tex[src+f]*alpha+a[dest+f]*old)/(alpha+old)
 a[dest+3]=255*(alpha+old)
 }
 }
 }
 g.putImageData(frame,0,0);return a
 }
}
let actor,app,tx=0,ty=0,bx=0,by=0,ready=false
async function init(){
if(PIXI.utils.isWebGLSupported())app=new PIXI.Application({width:300,height:200,backgroundAlpha:0,autoStart:false,antialias:true,preserveDrawingBuffer:true})
if(app)avatar.append(app.view)
actor=await PIXI.live2d.Live2DModel.from(cfg,{autoInteract:false,autoUpdate:false})
let im=actor.internalModel,m=im.coreModel._model
m.drawables.renderOrders=m.renderOrders
im.updateFocus=im.updateNaturalMovements=()=>{}
im.on('afterMotionUpdate',()=>{
 im.coreModel.setParameterValueById('ParamBodyAngleX',bx)
 im.coreModel.setParameterValueById('ParamBodyAngleY',by)
})
if(app)app.stage.addChild(actor);else sw=await software(im);actor.scale.set(.1)
ready=true
}
// Rasterize the actual rotated egg and its rim in model coordinates.
// Skip the active egg, transparent canvas margins and shadow pixels.
const avatarPixels=new Uint8Array(300*200*4)
const eggMask=document.createElement('canvas')
eggMask.width=eggMask.height=50
const maskCtx=eggMask.getContext('2d',{willReadFrequently:true})
function touchesEgg(pixels,b){
 const x=ax+(b.x-px)/1.4,y=ay+(sy(b)-py)/1.4
 const left=Math.floor(x)-25,top=Math.floor(y)-25
 if(left>=300||top>=200||left<=-50||top<=-50)return false
 const g=maskCtx
 g.clearRect(0,0,50,50);g.save();g.translate(x-left,y-top)
 g.scale(1.08/1.4,1.08/1.4);g.rotate(b.angle);g.lineWidth=2.8
 g.fill(eggOutline);g.stroke(eggOutline);g.restore()
 const a=g.getImageData(0,0,50,50).data
 for(let j=Math.max(0,-top);j<Math.min(50,200-top);j++){
  let row=300*(sw?top+j:199-top-j)
  for(let i=Math.max(0,-left);i<Math.min(50,300-left);i++){
   if(a[4*(j*50+i)+3]&&pixels[4*(row+left+i)+3])return true
  }
 }
 return false
}

let ax=150,ay=198,scan=0
function puppet(dt){
 if(settings.open||!ready||!mine()||state!='run'||!inside){avatar.style.display='none';return}
 let k=1-Math.exp(-dt*20)
 bx+=(tx-bx)*k;by+=(ty-by)*k;tx*=Math.exp(-dt*9);ty*=Math.exp(-dt*9)
 let data;if(sw)data=sw(dt);else{actor.update(dt*1000);app.render()}
 const nearby=balls.filter(b=>b!==ball&&!b.out&&Math.abs(b.x-px)<455&&Math.abs(sy(b)-py)<315)
 let overlap=false
 if(scan++%3===0||nearby.length){
 const gl=app?.renderer.gl,a=data||avatarPixels
 if(!sw)gl.readPixels(0,0,300,200,gl.RGBA,gl.UNSIGNED_BYTE,a)
 let l=300,r=0,b=0
 for(let i=0;i<60000;i++)if(a[4*i+3]>60){let x=i%300;l=Math.min(x,l);r=Math.max(x,r);if(sw)b=1+Math.floor(i/300);else if(!b)b=200-Math.floor(i/300)}
 if(b){ax=(l+r+1)/2;ay=b}
 overlap=nearby.some(other=>touchesEgg(a,other))
 }
 avatar.style.opacity=overlap?'0.5':'1'
 avatar.style.display='block';avatar.style.transformOrigin='0 0'
 avatar.style.transform='translate('+(mx-ax*1.4*scale)+'px,'+(my-ay*1.4*scale)+'px) scale('+scale+')'
}
setTimeout(()=>init().catch(e=>{console.error(e);warning.textContent='Live2D 로드 실패'}),150)
