// All lights are evaluated together. Manual presets are deterministic, the clock mode uses Nanjing time.
function makeAmbience(){
 const {exp,sin,cos,PI}=Math
 const clamp=x=>Math.min(1,Math.max(0,x))
 const smooth=x=>{let t=clamp(x);return t*t*(3-2*t)}
 const mix=(x,y,t)=>x+(y-x)*t
 const palette=(c1,c2,t)=>new G.Color(c1).lerp(new G.Color(c2),t)
 const zones=['夏日','金秋','春花','冬雪']
 const hours=['日景','夕照','夜景','跟随时间']
 let step=0,mode=0,nightLevel=0,sunset=0
 let oldRegion=null,sunVector=new G.Vector3(-.48,.84,.32).normalize(),timer
 const lightSteel=new G.Color(0xf5f2e9),dayBackground=new G.Color(0xdbe9dc)
 // A sparse layer of pool lights. One instanced mesh, no per-lamp shadow passes.
 const glows=[]
 for(let [j,,k] of site.panes){
  if(k<1.36)continue
  let [x,y,z,w,h,d]=boxes[j]
  if(Math.max(w,d)<1.7&&y>4)glows.push([x,.22,z,7.9,1,7.9,0,0xffbb70])
 }
 for(let [x,z,v] of [[-355,-78,36],[-234,285,20],[-407,-236,18],[-109,-655,22],[-292,-493,14]]){
  glows.push([x,landY(x,z)+1.02,z,v,1,v,0,0xffcc8c])
 }
 // The light pools at the lane edges also make walkways legible after dusk.
 for(let [size,pts] of Geo.roads){
  if(size<7)continue
  for(let i=1;i<pts.length;i++){
   let [x,z]=pts[i-1],[X,Z]=pts[i],d=Math.hypot(X-x,Z-z)
   if(d<9)continue
   let dx=(X-x)/d,dz=(Z-z)/d
   for(let k=4;k<d;k+=24){
    const a=x+dx*k-dz*size*.38,b=z+dz*k+dx*size*.38
    glows.push([a,landY(a,b)+.27,b,14,1,14,0,0xfbb365])
   }
  }
 }
 let size=96,cv=document.createElement('canvas');cv.width=cv.height=size
 let ctx=cv.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48)
 g.addColorStop(0,'#ffffff');g.addColorStop(.08,'#ffffffb5');g.addColorStop(.32,'#ffffff54');g.addColorStop(.72,'#ffffff14');g.addColorStop(1,'#ffffff00')
 ctx.fillStyle=g;ctx.fillRect(0,0,size,size)
 const tex=new G.CanvasTexture(cv)
 const material=new G.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,blending:G.AdditiveBlending})
 const pads=cityBatch(glows,new G.PlaneGeometry().rotateX(-PI*.5),material,300)
 const glowPositions=[]
 for(let [i,,k] of site.panes){
  let [x,y,z,w,h,d]=boxes[i]
  if(k>1.39&&Math.max(w,d)<3.1&&y>4.4)glowPositions.push(x,y,z)
 }
 for(let [u,v] of [[-27,250],[27,250],[-27,264],[27,264],[-27,278],[27,278],[-27,292],[27,292],[-27,306],[27,306]]){
  let [x,z]=axis(u,v);glowPositions.push(x,2,z)
 }
 let gl=new G.BufferGeometry();gl.setAttribute('position',new G.Float32BufferAttribute(glowPositions,3))
 let lantern=new G.Points(gl,new G.PointsMaterial({map:tex,transparent:true,depthWrite:false,color:0xffcb75,blending:G.AdditiveBlending,size:18,sizeAttenuation:false}))
 s.add(lantern)
 const dome=new G.Mesh(new G.SphereGeometry(3300,32,20),new G.ShaderMaterial({
  side:G.BackSide,depthWrite:false,uniforms:{top:{value:new G.Color(0x87c4ed)},low:{value:new G.Color(0xfff7db)}},
  vertexShader:`varying float a;
   void main(){a=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float a;uniform vec3 top;uniform vec3 low;
   void main(){gl_FragColor=vec4(mix(low,top,smoothstep(0.,.46,a)),1.);
    #include <colorspace_fragment>
   }`
 }))
 dome.renderOrder=-10;s.add(dome)
 const neutral=0xf7faf2
 function apply(){
  clearTimeout(timer)
  const snow=step===3
  let n=+(mode===2),evening=+(mode===1),a=-.94,alt=.91
  if(mode===3){
   // Approximate solar declination and hour angle at Xianlin (China Standard Time).
   let d=new Date(Date.now()+8*3600000)
   let J=1+Math.floor((d-Date.UTC(d.getUTCFullYear(),0,1))/86400000)
   let delta=.4091*sin(2*PI*(284+J)/365),lat=.5604
   let hour=(d.getUTCHours()+d.getUTCMinutes()/60-12.07)*PI/12
   alt=Math.asin(sin(delta)*sin(lat)+cos(delta)*cos(lat)*cos(hour))
   a=Math.atan2(-cos(delta)*sin(hour),sin(lat)*cos(delta)*cos(hour)-cos(lat)*sin(delta))
   n=1-smooth((alt+.128)/.185)
   evening=(1-n)*(1-smooth((alt-.01)/.39))
   timer=setTimeout(()=>{if(mode===3){apply();draw()}},60000)
  }else if(evening){alt=.32;a=-1.24}
  nightLevel=n;sunset=evening;night=n>.5;season=step
  alt=Math.max(.24,alt)
  sunVector.set(sin(a)*cos(alt),sin(alt),cos(a)*cos(alt))
  if(n>.95)sunVector.set(-.45,.78,-.39).normalize()
  sun.intensity=mix(2.29+evening*1.25,.59,n)
  sun.color.copy(palette(0xffefcf,0xffaa5e,evening).lerp(new G.Color(0xa9c6ff),n))
  sky.intensity=mix(1.38-evening*.42,.47,n)
  sky.color.copy(palette(0xe6f2ff,0xebd7ef,evening).lerp(new G.Color(0x97b1ee),n))
  sky.groundColor.copy(palette(0xddd9ca,0xe5bb96,evening).lerp(new G.Color(0x5c78ac),n))
  s.background.copy(palette(0xdfe9df,0xf7c5a2,evening).lerp(new G.Color(0x273556),n))
  dome.material.uniforms.low.value.copy(palette(0xf3f6e9,0xffba79,evening).lerp(new G.Color(0x33436b),n))
  dome.material.uniforms.top.value.copy(palette(0x82c6ed,0x907ca3,evening).lerp(new G.Color(0x0d1838),n))
  pads.group.visible=lantern.visible=n+evening>.04
  material.opacity=n*.53+evening*.11;lantern.material.opacity=n*.95+evening*.33
  // Only a fraction of apartments and classrooms are lit. Unlit rooms stay dark blue.
  windows.forEach((w,i)=>{
   let c=new G.Color(w[7])
   let v=(Math.imul(i+57,2654435761)>>>0)/4294967296
   if(v<.31)c.lerp(new G.Color(v<.05?0xc0e6ff:0xffc376).multiplyScalar(2.3+v*5.5),n+evening*.25)
   win.setColorAt(i,c)
  })
  win.invalidate()
  for(let [mesh,col] of site.roofSlabs)mesh.material.color.set(snow?0xeef3f6:col)
  sceneGround.seasonChange(step)
  site.lighting(n,step,evening)
  oldRegion=null
  $('seasonButton').querySelector('span').textContent=zones[step]
  $('lightButton').querySelector('span').textContent=mode===3?'当地':hours[mode]
  $('lightButton').title=mode===3?'跟随南京当地时间，每分钟更新':'切换光照'
  document.body.classList.toggle('night',n>.5)
 }
 function cameraLight(){
  dome.visible=cam.isPerspectiveCamera;dome.position.copy(cam.position)
  lantern.material.size=Math.min(55,Math.max(5,innerHeight*3.3/span))
  const range=cam.isPerspectiveCamera?Math.max(190,span*3.6):span
  const shadeR=Math.round(Math.min(1760,Math.max(109,range*Math.max(1,innerWidth/innerHeight)*.88)))
  const radius=shadeR<168?168:shadeR<320?320:shadeR<605?605:shadeR<1000?1000:1840
  if(!oldRegion||(!dragging&&(oldRegion.r!==radius||Math.hypot(oldRegion.x-X,oldRegion.z-Z)>radius*.25))){
   const c=sun.shadow.camera,dist=radius*1.8+230
   sun.target.position.set(X,0,Z)
   sun.position.copy(sun.target.position).addScaledVector(sunVector,dist)
   Object.assign(c,{left:-radius,right:radius,bottom:-radius,top:radius,near:1,far:dist+radius*1.62+170})
   c.updateProjectionMatrix();sun.shadow.normalBias=Math.min(.74,.02+radius*.00078)
   sun.shadow.bias=-.00011;r.shadowMap.needsUpdate=true;oldRegion={x:X,z:Z,r:radius}
  }
  const tint=dome.material.uniforms.low.value.clone()
  if(cam.isPerspectiveCamera){
   const reach=Math.max(195,span*1.72)
   s.fog=new G.Fog(tint,reach*.72,Math.max(reach*3.4,735))
  }else{
   // Gentle aerial perspective, adjusted to the current composition.
   s.fog=new G.Fog(tint,3100+span*.04,3100+span*3.5+110)
  }
 }
 const labels=()=>({season:step,mode})
 function set(which,what){
  if(which==='season')step=what;else mode=what
  apply()
 }
 function match(look){
  if(!look)return
  if(zones.includes(look))step=zones.indexOf(look)
  if(hours.includes(look))mode=hours.indexOf(look)
  apply()
 }
 function restore(snapshot){
  if(!snapshot||mode===snapshot.mode&&step===snapshot.season)return
  mode=snapshot.mode;step=snapshot.season;apply()
 }
 apply()
 return {apply,cameraLight,set,match,restore,labels,zones,hours,dome,pads,lantern}
}

