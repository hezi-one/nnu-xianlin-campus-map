const $=id=>document.getElementById(id),G=THREE,canvas=document.querySelector('canvas'),r=new G.WebGLRenderer({canvas,antialias:true}),s=new G.Scene(),ortho=new G.OrthographicCamera(-1,1,1,-1,1,7000),v=new G.Vector3()
const perspective=new G.PerspectiveCamera(42,1,.22,6400)
let cam=ortho
r.setPixelRatio(Math.min(devicePixelRatio,1.75))
const sun=new G.DirectionalLight(0xffefcf,2),sky=new G.HemisphereLight(0xfffaff,0xe9dfca,1.85)
sun.position.set(-500,800,320);s.add(sun,sky)
s.background=new G.Color(0xdfe6da)
const mat=color=>new G.MeshLambertMaterial({color,side:G.DoubleSide})
const texture=new G.TextureLoader().load(ground,()=>window.draw?.());texture.colorSpace=G.SRGBColorSpace;texture.anisotropy=4
const plane=new G.Group();plane.material=new G.MeshLambertMaterial({map:texture})
plane.rotation.x=-Math.PI/2;plane.position.set(-700,0,-560);s.add(plane)
let boxes=[],leaves=[],windows=[],targets=[],seed=41
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const box=(...a)=>boxes.push(a)
const namesByBox=[]
const axis=(u,v)=>[-359+.93937*u+.3429*v,-96-.3429*u+.93937*v]
const local=(x,z)=>[(x+359)*.93937-(z+96)*.3429,(z+96)*.93937+(x+359)*.3429]
const vistas={'敬文广场':[110,.71,178],'世纪广场':[265,.56,160],'喷泉':[280,.37,98],'敬文鼎':[183,.31,47],'人物石刻':[84,.29,56],'学明楼':[0,.88,130],'学正楼':[0,.88,130]}
for(let [n,[d]] of Object.entries(vistas)){
 if(!d)continue
 const p=P.find(p=>p[0]==n)
 if(p)p.splice(1,2,...axis(0,d));else P.push([n,...axis(0,d)])
}
function quad(n,x,z,side){
 const base=local(x,z),white=0xfff8e9,glass=0x7294a2
 function block(u,y,v,w,h,d,col=white){
 let [a,b]=axis(base[0]+u*side,base[1]+v)
 namesByBox[boxes.length]=n;box(a,y,b,w,h,d,.35,col)}
 block(0,-2.5,0,80,5.1,63,0xb6a890)
 block(0,-.18,0,80.5,.44,63.5,0xe4d8c2)
 for(let i=0;i<18;i++){
  const top=-3.2+3.2*(i+1)/18
  block(49.6-i*.39,(top-4)/2,0,.41,top+4,18,i%2?0xd4c7b0:0xe3d8c5)
  for(let j of [-1,1])block(49.6-i*.39,(top-3.5)/2,j*9.25,.42,top+4.5,.52,0xafa58f)
 }
 block(41.25,-.16,0,3,.33,19)
 block(0,.13,0,79,.26,61,0xdba994)
 for(let k of [-1,1]){
 let v=k*26
 block(0,10,v,78,20,10)
 block(0,20.2,v,80,.7,11,0xbdb7ab)
 for(let f of [-1,1]){
 for(let y=2;y<20;y+=3.8)block(0,y,v+f*5,75,2,.3,glass)
 for(let u=-36;u<=36;u+=3)block(u,10,v+f*5.25,.45,20,.65)
 block(0,21,v+f*5.25,80,1,.55)
 }
 for(let u=-36;u<=36;u+=9)block(u,21.2,v,.52,1.6,13)
 let u=k*27
 block(u,10,0,18,20,42)
 block(u,20.5,0,19,1,42,0xc7bdac)
 for(let f of [-1,1]){
 for(let y=2;y<20;y+=3.8)block(u+f*9,y,0,.35,2.4,40,glass)
 for(let t=-20;t<=20;t+=4)block(u+f*9.25,11,t,.8,22,.62)
 block(u+f*9,21,0,.65,1,43)}
 block(36,12,k*19,3,24,4)
 block(1,.42,k*12,22,.55,8,0xf2d5b5)
 for(let a of [-7,0,7]){
 let [tx,tz]=axis(base[0]+a,base[1]+k*12)
 box(tx,6.2,tz,.5,4,.5,0,0x83664c);leaves.push([tx,8.2,tz,2.7,3.4,2.7,0,0x649251])}
 }
 for(let s of [-1,1]){
  for(let j=0;j<5;j++){
   block(0,3.12+3.8*j,s*31.28,76,.146,.58,0xeeeadd)
   block(0,2.55+3.8*j,s*31.16,76,.085,.12,0xe1ddd4)
   block(s*36.34,3.31+3.8*j,0,.78,.19,39)
  }
  for(let i=-34;i<36;i+=3)block(i,20.77,s*26,.11,.19,9,0x959b98)
  for(let i=-18;i<=18;i+=3)block(s*27,21.08,i,17,.14,.09,0x939999)
  for(let i=-18;i<21;i+=6){
   block(i,.51,s*18,5.81,.58,2.52,0xa1a475)
   block(i,1.05,s*18,5.65,.77,2.17,0x678151)
  }
  for(let i=-3;i<=3;i++){
   block(s*27,21.76,4*i,2.91,1.51,1.77,0xdadad1)
   block(s*27,22.57,4*i,1.56,.14,1.19,0x758383)
  }
  for(let j=0;j<6;j++)block(38,5.38,s*(1+j*1.07),6,.12,.13,0x888c89)
 }
 block(40,5,0,10,.6,16)
 for(let v of [-7,7])block(44,2.5,v,.55,5,.55)
}
function avenue(){
 let id='敬文广场'
 function b(u,y,v,w,h,d,col=0xf2e2ca){
 let [x,z]=axis(u,v);namesByBox[boxes.length]=id;box(x,y,z,w,h,d,.35,col)}
 function tree(u,v,q){
 let [x,z]=axis(u,v);box(x,q*.72,z,q*.19,q*1.44,q*.19,.35,0x826245)
 leaves.push([x,q*1.55,z,q,q*1.16,q,v,0x52734c])}
 b(0,.07,110,79,.14,154,0xd8a58b)
 for(let u=-36;u<=36;u+=6)b(u,.149,110,.09,.015,154)
 for(let v=34;v<188;v+=6)b(0,.149,v,79,.015,.09)
 b(0,.26,85,37,.21,26);b(0,.42,85,34,.15,23,0x8db464)
 id='人物石刻'
 for(let i=0;i<4;i++){
 let h=[5.8,4.1,4.6,5.2][i],u=i*4.6-6.9
 let path=new G.Shape([[-1.55,0],[1.55,0],[1.4,h-.42],[.6-i*.4,h],[-1.72,h-.76]].map(([x,y])=>new G.Vector2(x,y)))
 let m=new G.Mesh(new G.ExtrudeGeometry(path,{depth:1.65,bevelThickness:.09,bevelSize:.09,bevelSegments:1}),mat(0x966e60))
 let [x,z]=axis(u,83.2);m.position.set(x,.52,z);m.rotation.y=.35;m.name=id;s.add(m);targets.push(m)
 let fig=new G.Shape();fig.moveTo(-.79,0);fig.lineTo(-.67,h*.43);fig.lineTo(-.21,h*.5);fig.lineTo(-.3,h*.63);fig.lineTo(0,h*.68);fig.lineTo(.29,h*.63);fig.lineTo(.22,h*.52);fig.lineTo(.7,h*.43);fig.lineTo(.8,0)
 let relief=new G.Mesh(new G.ShapeGeometry(fig),mat(0xb9907c));relief.position.copy(m.position);relief.rotation.y=.35;relief.translateZ(1.76);s.add(relief)}
 for(let i=0;i<8;i++)b(0,.66+i*.045,96-i*.4,12,.3,.44,0xd7baa7)
 id='敬文广场';b(0,.22,146,32,.12,41,0x86a96a)
 for(let side of [-1,1]){
 for(let v=129;v<=166;v+=7)tree(side*13,v,3.25)
 for(let v=40;v<=99;v+=9)tree(side*43,v,5.5)
 for(let v=211;v<=316;v+=8)tree(side*36,v,5)
 for(let u=13;u<=107;u+=8)tree(side*u,200,5)
 }
 id='敬文鼎';let metal=0x503e31
 b(0,.42,183,8,.7,6)
 for(let i of [-1,1]){
 for(let j of [-1,1])b(1.7*i,1.48,183+j*1.15,.46,1.7,.46,metal)
 b(1.9*i,4.5,183,.38,1.2,.6,metal)}
 b(0,3,183,4.7,1.95,3.5,metal);b(0,4,183,5.2,.3,4,0x80664f)
 for(let side of [-1,1]){
 for(let v of [181.18,184.82]){
 let line=[[.1,3.8],[.1,2.5],[.52,2.26],[.82,2.26],[.82,2.58],[.55,2.58],[.55,2.9],[1.35,2.9],[1.35,3.32],[.96,3.32],[.96,3.08],[.58,3.08],[.58,3.67],[1.86,3.67],[1.86,2.3],[1.5,2.3],[1.5,2.65]]
 for(let j=1;j<line.length;j++){
 let [x,y]=line[j-1],[a,c]=line[j];b(side*(x+a)/2,(y+c)/2,v,Math.abs(x-a)+.1,Math.abs(y-c)+.1,.15,0x967655)}
 }
 for(let v of [181.85,184.15])b(side*1.7,1.92,v,.68,1,.68,0x755947)}
 id='世纪广场' 
 b(0,.08,268,61,.16,99,0xe1d6bf)
 for(let k=0;k<4;k++){
 let m=new G.Mesh(new G.CylinderGeometry(28-k*3,28-k*3,.18,64),mat(k===3?0x559e99:0xddcfb7))
 m.position.set(...[axis(0,246)[0],.21+k*.17,axis(0,246)[1]]);s.add(m)}
 b(0,.55,279,60,.9,66,0xe9dfca)
 id='喷泉';b(0,1,279,32,.25,51,0xa8997f);b(0,1.16,279,29,.15,48,0x509e9c)
 for(let i of [-1,1]){
 for(let v=256;v<=304;v+=4)tree(i*23,v,1.38)
 for(let v=250;v<=306;v+=14){
 b(i*27,3.8,v,.21,6,.21,0x585449);b(i*27,7,v,.82,1,.82,0xffebac)}
 }
 const foam=new G.MeshBasicMaterial({color:0xddffff,transparent:true,opacity:.64})
 for(let j=0;j<28;j++){
 let t=j*2.4,rad=j<10?2:7,h=j<10?10+j%5:3+j%3,pts=[]
 for(let i=0;i<=14;i++){
 let k=i/14,[x,z]=axis(rad*k*Math.cos(t),279+rad*k*Math.sin(t));pts.push(new G.Vector3(x,1.2+4*h*k*(1-k),z))}
 s.add(new G.Mesh(new G.TubeGeometry(new G.CatmullRomCurve3(pts),20,.115,4,false),foam))}
}
avenue()

const site=buildCampus(),landY=makeRelief(),fixed=new Map();site.roofSlabs=[]
site.framing=new Map()
let dragging=false
for(let [name,p,h] of B){
 if(site.replace.has(name))continue
 // The library subparts are already included in the new single building.
 if(!name&&p[0][0]>=-500&&p[0][0]<=-468&&p[0][1]>=-1378&&p[0][1]<=-1313)continue
 if(name=='学明楼'||name=='学正楼'){quad(name,...P.find(q=>q[0]==name).slice(1),name=='学明楼'?1:-1);continue}

 const start=boxes.length,startW=windows.length
 const level=landY(...[0,1].map(i=>p.reduce((s,a)=>s+a[i],0)/p.length))
 const dorm=name.includes('栋'),campusDorm=/^(0[1-6]|1[1-6]|3[1-7])栋/.test(name)&&!name.includes('管理站')
 if(p.length<3)continue
 let path=new G.Shape(p.map(([x,z])=>new G.Vector2(x,-z)))
 function slab(base,height,color){
 let geo=new G.ExtrudeGeometry(path,{depth:height,bevelEnabled:false});geo.rotateX(-Math.PI/2)
 let mesh=new G.Mesh(geo,mat(color));if(base===h)site.roofSlabs.push([mesh,color]);fixed.set(mesh,level);mesh.position.y=base;mesh.name=name;s.add(mesh);targets.push(mesh)}
 slab(-2.9,3.02,0xbeb5a4)
 slab(.1,h,campusDorm?0xeae3d8:dorm?0xeed5b0:0xffeed5)
 slab(h,.9,campusDorm?(name.startsWith('1')?0x555559:0x676c6d):dorm?0xb37b62:0xe6dcc9)
 p.forEach(([x,z],i)=>{
 let [a,b]=p[(i+1)%p.length],dx=a-x,dz=b-z,l=Math.hypot(dx,dz),rot=-Math.atan2(dz,dx)
 if(l<3)return
 box(x+dx/2,h+1,z+dz/2,l+.25,campusDorm?.34:.8,campusDorm?.32:1.1,rot,campusDorm?0xb0b1aa:0xfff5e1)
 if(l<3.1)return
 if(!campusDorm&&l>8){
  const ox=dz/l,oz=-dx/l
  for(let j=3;j<h-1;j+=4){
   for(let side of [-1,1]){
    box(x+dx/2+ox*.21*side,j-1.14,z+dz/2+oz*.21*side,l,.16,.4,rot,0xe8e5de)
   }
  }
  for(let j=0;j<=l;j+=7.8){
   box(x+dx*j/l,h*.5,z+dz*j/l,.22,h,.69,rot,0xf2e8dc)
  }
 }
 for(let j=campusDorm?2.19:3;j<h-1;j+=campusDorm?3.63:4){
 let count=Math.max(1,Math.floor(l/4))
 for(let k=0;k<count;k++){let t=(k+.5)/count;windows.push([x+dx*t,j,z+dz*t,l/count*.69,2,.32,rot,rand()<.33?0x607983:0x78939b])}
 }
 })
 if(campusDorm){
  // Use the actual long elevations of each wing, including those facing the inner courts.
  const signed=p.reduce((s,[x,z],j)=>{const [u,v]=p[(j+1)%p.length];return s+x*v-z*u},0)
  const edges=p.map(([x,z],j)=>{
   const [X,Z]=p[(j+1)%p.length],w=Math.hypot(X-x,Z-z)
   const a=Math.atan2(Math.sign(signed)*(Z-z),-Math.sign(signed)*(X-x))
   return {x:(x+X)*.5,z:(z+Z)*.5,w,a}
  })
  const front=edges.reduce((best,e)=>e.w>best.w?e:best)
  const {x,z,w,a}=front
  const add=(u,y,v,W,H,D,col)=>{
   namesByBox[boxes.length]=name
   box(x+Math.cos(a)*u+Math.sin(a)*v,y,z-Math.sin(a)*u+Math.cos(a)*v,W,H,D,a,col)
  }
  if(w>18){
   const n=Math.max(5,Math.round(w/4.1)),bay=w/n
   const rear=Math.min(...p.map(([X,Z])=>(X-x)*Math.sin(a)+(Z-z)*Math.cos(a)))
   const mid=Math.max(-6.28,rear*.47)
   add(0,h+.985,mid,w-.71,.19,.42,0x898b89)
  for(let i=0;i<n;i++){
   const x=(i+.5)*bay-w/2
   add(x,h+.936,mid,.068,.07,Math.abs(mid)*1.79,0x75797b)
   if(name!=='16栋')for(let k=0;k<6;k++){
    const y=.33+k*3.63
    add(x,y+1.04,1.55,.083,.51,.09,0x91908a)
    add(x+bay*.26,y+1.04,1.55,.071,.51,.09,0x91908a)
   }
  }
   for(let j=0;j<n;j++){
    const u=(j+.5)*bay-w/2
    add(u,h+.926,mid,w/n*.96,.069,.29,0xbdbab0)
    if(j%3===1){
     add(u,h+1.36,mid+2,.37,.91,.39,0x94928c)
     add(u,h+1.83,mid+2,.56,.12,.52,0xe8e7df)
    }
   }
   for(let j=0;j<=n;j++){
    const u=j*bay-w/2
    add(u,h+1.43,-.08,.245,1.46,1.41,0xfffcf6)
    add(u,h+1.89,-.62,.245,.51,1.28,0xdad7cd)
   }
   if(name!=='16栋'){
    for(let j=0;j<6;j++){
     const y=3.63*j+.33
     add(0,y,.71,w,.22,1.79,0xf2eee6)
     add(0,y+.6,1.53,w,.88,.16,0xd5cec1)
     add(0,y+1.22,1.55,w,.095,.13,0x606c6c)
     for(let k=0;k<n;k+=2){
      const u=(k+.65)*bay-w/2
      add(u,y+2.52,.41,.92,.65,.67,0xd8d6cb)
      add(u,y+2.52,.76,.53,.4,.055,0x879093)
     }
    }
    for(let j=0;j<=n;j++)add(bay*j-w/2,h*.5+1,.74,.21,h+1.91,1.98,0xfaf7ef)
    add(0,h+.26,.76,w+.28,.36,2.14,0xe8e7de)
   }
   for(let j of [-1,1]){
    add(j*(w*.5-.64),h*.5,-4.73,.79,h-.11,6.31,0xe9e5da)
    for(let v of [-3,-6.65])add(j*w*.5,h*.52,v,.28,h,.49,0xf6f2e8)
   }
  }
 }
 else {
 let inside=(x,z)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){let [a,b]=p[i],[c,d]=p[j];if((b>z)!=(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes}return yes}
 let xx=p.map(a=>a[0]),zz=p.map(a=>a[1])
 for(let x=Math.min(...xx)+7;x<Math.max(...xx);x+=16)for(let z=Math.min(...zz)+6;z<Math.max(...zz);z+=14){
 if(![[-5,-4],[5,4],[5,-4],[-5,4]].every(([u,v])=>inside(x+u,z+v)))continue
 let rot=z<-980?0:.35
 box(x,h+1.5,z,9,1.3,6,rot,dorm?0xe1ab86:0xc6bba6)
 box(x,h+2.25,z,8,.3,5,rot,dorm?0xffd7aa:0xede7d9)
 if(rand()<.57)for(let j=-1;j<=1;j++)box(x+j*2,h+2.6,z-j*.65,1.65,.5,3.6,rot,0x799198)
 }}
 if(name&& !site.views[name]){
  const signed=p.reduce((sum,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return sum+x*v-z*u},0)
  let front=null
  for(let i=0;i<p.length;i++){
   const [x,z]=p[i],[u,v]=p[(i+1)%p.length],l=Math.hypot(u-x,v-z)
   const a=Math.atan2(Math.sign(signed)*(v-z),-Math.sign(signed)*(u-x))
   const score=l*(1+.35*Math.cos(a-.35))
   if(!front||score>front.score)front={x:(x+u)/2,z:(z+v)/2,a,l,score}
  }
  const {x,z,a,l}=front
  const center=p.reduce(([u,v],[x,z])=>[u+x/p.length,v+z/p.length],[0,0])
  const radius=Math.max(...p.map(([x,z])=>Math.hypot(x-center[0],z-center[1])))
  const width=2.22*radius+h*.65
  if(!site.framing.has(name)||site.framing.get(name).width<width)
   site.framing.set(name,{x:center[0],z:center[1],a:a+.34,width:Math.max(54,width),y:h*.5})
  const add=(u,y,v,w,H,d,c)=>{
   namesByBox[boxes.length]=name
   box(x+u*Math.cos(a)+v*Math.sin(a),y,z-u*Math.sin(a)+v*Math.cos(a),w,H,d,a,c)
  }
  if(l>9&&h>=5){
   const dining=name.includes('食堂'),w=Math.min(l*.52,dining?17:dorm?6:10)
   add(0,2,.22,w*.76,3.8,.42,0x517482)
   add(0,4.06,1.32,w,.34,3,0xece2cf)
   for(let k of [-1,1])add(k*w*.43,2,2.48,.34,4,.34,0xfff4db)
   for(let j=0;j<3;j++)add(0,.11+j*.09,3.8-j*.48,w,.22+j*.18,.51,0xd4cabc)
   if(campusDorm){
    add(0,4.29,1.29,w+.19,.2,3.1,0xd8d7cd)
   }else if(dorm||dining){
    for(let y=4.55;y<h;y+=4){
     add(0,y, .53,l,.23,1.55,0xfff4e0)
     add(0,y+.65,1.16,l,.61,.13,dining?0x748b89:0xe7d4b6)
    }
    for(let j=0;j<=Math.floor(l/4);j++)add(l*(j/Math.floor(l/4)-.5),h/2,.63,.18,h,1.37,0xfff7eb)
   }else{
    for(let k of [-1,1])add(k*w*.46,h*.5,.37,.5,h+1,.78,0xfff9ee)
    for(let j=-1;j<=1;j++)add(w*.28*j,h+.97,.35,.24,1.52,2.3,0xe9dfd1)
   }
  }
 }
 for(let i=start;i<boxes.length;i++)fixed.set(boxes[i],level)
 for(let i=startW;i<windows.length;i++)fixed.set(windows[i],level)
}
settle()
const sceneGround=landscape()
const structures=cityBatch(boxes,new G.BoxGeometry(),mat(0xffffff))
const win=cityBatch(windows,new G.BoxGeometry(),mat(0xffffff))
r.shadowMap.enabled=true;r.shadowMap.type=G.PCFSoftShadowMap
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
sun.target.position.set(-356,0,67);sun.position.copy(sun.target.position).add(new G.Vector3(-500,800,320));s.add(sun.target)
Object.assign(sun.shadow.camera,{left:-450,right:450,top:450,bottom:-450,near:150,far:1900});sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias=.32;sun.shadow.bias=-.00016
s.traverse(o=>{if(o.isMesh&&o.parent!==win.group){o.castShadow=o.parent!==plane;o.receiveShadow=true}})
r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true
for(let mesh of [...sceneGround.flat,...site.painted])mesh.castShadow=false
for(let [mesh] of site.litSigns)mesh.castShadow=false

