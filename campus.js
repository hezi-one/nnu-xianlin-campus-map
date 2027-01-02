// Rebuilt landmarks. World units are metres in the existing local east/south grid.
// Local front of each model is +v. Clockwise aerial rotation is expressed in radians.
function buildCampus(){
 const C={stone:0xf3ead9,cream:0xfffaf0,white:0xfffcf3,concrete:0xc8c3b5,edge:0xe1d8c6,
  metal:0x8b9b9c,dark:0x465756,sign:0x27384a,roof:0xb4bab3,blue:0x537789,glass:0x7499a7,sea:0x628d8f,
  pine:0x3c785d,grass:0x85b569,bronze:0x95704d,clay:0xb96942,gold:0xeebf53}
 const tau=2*Math.PI, {sin,cos,PI,abs,hypot}=Math
 const views={},replace=new Set(),clearings=[],nightSurfaces=[],panes=[],litSigns=[],snow=[],snowMesh=[],ribs=[],ribsID=[],painted=[],lakeFX=[]
 
 const materials=new Map()
 const point=(n,x,z)=>{let p=P.find(p=>p[0]===n);if(!p)P.push([n,x,z]);else if(x!=null){p[1]=x;p[2]=z}}
 function view(n,x,z,a,tilt,width,y=8){point(n,x,z);views[n]={x,z,a,tilt,width,y}}
 function surface(c){
  if(c?.isMaterial)return c
  if(!materials.has(c))materials.set(c,mat(c))
  return materials.get(c)
 }
 function drawing(w,h,fn){
  let cv=document.createElement('canvas');cv.width=w;cv.height=h
  let ctx=cv.getContext('2d');fn(ctx,w,h)
  let texture=new G.CanvasTexture(cv);texture.colorSpace=G.SRGBColorSpace;texture.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy())
  return texture
 }
 // All structures use one box instance buffer. Thin diagonal members share a second one.
 class Frame{
  constructor(n,x,z,a=0){Object.assign(this,{n,x,z,a,c:cos(a),s:sin(a)})}
  at(u,v){return [this.x+this.c*u+this.s*v,this.z-this.s*u+this.c*v]}
  here(x,z){return [this.c*(x-this.x)-this.s*(z-this.z),this.s*(x-this.x)+this.c*(z-this.z)]}
  move(u,v,a=0,n=this.n){return new Frame(n,...this.at(u,v),this.a+a)}
  clear(u,v,w,d){clearings.push([this.move(u,v),w*.5,d*.5])}
  look(offset,tilt,width,height=8){view(this.n,this.x,this.z,this.a+offset,tilt,width,height)}
  b(u,y,v,w,h,d,color=C.stone,angle=0){
   const [x,z]=this.at(u,v),i=boxes.length
   if(this.n)namesByBox[i]=this.n
   box(x,y,z,w,h,d,this.a+angle,color);return i
  }
  roof(u,y,v,w,h,d,col=C.cream,angle=0){
   const i=this.b(u,y,v,w,h,d,col,angle);snow.push([i,col]);return i
  }
  glass(u,y,v,w,h,d,col=C.glass,angle=0,lit=1){
   let i=this.b(u,y,v,w,h,d,col,angle);panes.push([i,col,lit]);return i
  }
  mesh(geo,col,u=0,y=0,v=0,turn=0,interactive=true){
   const o=new G.Mesh(geo,surface(col)),[x,z]=this.at(u,v)
   o.position.set(x,y,z);o.rotation.y=this.a+turn;o.name=this.n
   s.add(o)
   if(interactive && this.n)targets.push(o)
   return o
  }
  drum(u,y,v,rt,rb,h,col,seg=24){return this.mesh(new G.CylinderGeometry(rt,rb,h,seg),col,u,y,v)}
  beam(u,y,v,U,Y,V,w=.16,col=C.stone,thickness=w){
   let [x,z]=this.at(u,v),[X,Z]=this.at(U,V),dir=new G.Vector3(X-x,Y-y,Z-z)
   let length=dir.length()
   if(length<.0001)return
   let a=new G.Quaternion().setFromUnitVectors(new G.Vector3(0,1,0),dir.normalize())
   let m=new G.Matrix4().compose(new G.Vector3((x+X)/2,(y+Y)/2,(z+Z)/2),a,new G.Vector3(w,length,thickness))
   ribsID.push(this.n);ribs.push([m,col])
  }
  // Vertical slab with a custom profile in the u/y plane.
  shape(profile,v,d,col,bev=.025){
   let path=new G.Shape(profile.map(([a,b])=>new G.Vector2(a,b)))
   let geo=new G.ExtrudeGeometry(path,{depth:d,bevelEnabled:bev>0,bevelThickness:bev,bevelSize:bev,bevelSegments:1})
   return this.mesh(geo,col,0,0,v-d/2)
  }
  floor(outline,y,col){
   const geometry=new G.ShapeGeometry(new G.Shape(outline.map(([x,z])=>new G.Vector2(x,-z))))
   geometry.rotateX(-PI/2);return this.mesh(geometry,col,0,y,0)
  }
  path(pts,width,col,closed=false){
   let vs=[],idx=[]
   for(let i=0;i<pts.length;i++){
    let [x,y,z]=pts[i],pre=pts[i?i-1:closed?pts.length-1:0],next=pts[i===pts.length-1?(closed?0:i):i+1]
    let dx=next[0]-pre[0],dz=next[2]-pre[2],k=width*.5/(hypot(dx,dz)||1)
    vs.push(x-k*dz,y,z+k*dx,x+k*dz,y,z-k*dx)
    if(i||closed){let a=2*((i+pts.length-1)%pts.length),b=i*2;idx.push(a,b,a+1,a+1,b,b+1)}
   }
   const g=new G.BufferGeometry();g.setAttribute('position',new G.Float32BufferAttribute(vs,3));g.setIndex(idx);g.computeVertexNormals()
   return this.mesh(g,col)
  }
  label(text,u,y,v,w,h,ink='#23394e',vertical=true,angle=0,bright=false){
   let texture=drawing(vertical?160:Math.min(text.length*160,1800),vertical?text.length*160:160,(ctx,W,H)=>{
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 132px KaiTi, STKaiti, SimSun, serif'
    ctx.fillStyle=ink
    for(let j=0;j<text.length;j++)ctx.fillText(text[j],vertical?W/2:(j+.5)*W/text.length,vertical?(j+.5)*H/text.length:H*.52)
   })
   let m=new G.MeshBasicMaterial({map:texture,alphaTest:.26,transparent:true,depthWrite:false})
   let obj=this.mesh(new G.PlaneGeometry(w,h),m,u,y,v,angle,false)
   obj.renderOrder=3;litSigns.push([obj,bright])
   return obj
  }
  tree(u,v,radius,color=C.pine,scale=1,base=0){
   const [x,z]=this.at(u,v)
   box(x,base+radius*.72,z,.18*radius,radius*1.45,.18*radius,0,0x806047)
   leaves.push([x,base+radius*1.48,z,radius,radius*scale,radius,u+v,color])
  }
  steps(u,v,width,n,rise,run){
   for(let i=0;i<n;i++)this.b(u,(i+1)*rise*.5,v-(i+.5)*run,width,(i+1)*rise,Math.abs(run)+.02,i%2?C.stone:C.edge)
  }
  rail(u,v,U,V,y,h=1.1,col=C.metal){
   const count=Math.ceil(hypot(U-u,V-v)/2)
   for(let j=0;j<=count;j++)this.b(u+(U-u)*j/count,y+h/2,v+(V-v)*j/count,.08,h,.08,col)
   for(let k of [.36,1])this.beam(u,y+k*h,v,U,y+k*h,V,.084,col)
  }
  lamp(u,v,y=0){
   this.b(u,y+2.5,v,.13,5,.13,C.dark)
   this.b(u,y+4.55,v,.58,.1,.58,C.dark)
   this.glass(u,y+4.9,v,.4,.6,.4,0xfff0bf,0,2)
   this.b(u,y+5.25,v,.64,.16,.64,C.dark)
  }
 }
 function gate(){
  const f=new Frame('1号主校门',-229,285,.35)
  replace.add(f.n);f.look(-.065,.167,60,5.2);f.clear(0,0,63,45)
  f.b(0,.055,-2,23,.11,111,0x9e9f98)
  f.b(0,.025,-47,103,.05,15,0xb6afa0)
  f.b(0,.036,-2,28,.065,112,0xe3daca)
  for(let i of [-1,1]){
   f.b(i*8.56,.126,-27,.13,.017,24,C.white)
   f.b(i*8.56,.126,30,.13,.017,37,C.white)
   for(let j=0;j<6;j++){
    f.b(i*(3.55+j*1.27),.134,-41,.66,.04,3.62,C.white)
    f.b(i*(3.55+j*1.27),.134,38,.66,.04,4.18,C.white)
   }
   f.b(i*30,.21,-29,29,.41,17,0x7a9f58)
   for(let k=0;k<6;k++){
    f.tree(i*(17+5*k),-25,2.18,0x447452)
    f.tree(i*(17+5*k),-35,1.87,0x538352)
   }
  }
  f.b(0,.125,4,.16,.03,66,0xffd259)
  for(let dir of [-1,1]){
   const u=dir*14
   for(let k of [-1,1]){
    f.beam(dir*8,3.05,3,dir*(8+1.9*k),2.38,3,.17,C.sea)
    f.beam(dir*8,3.05,8,dir*(8+1.9*k),2.38,8,.17,C.sea)
    f.b(dir*(8+k*1.85),1.27,8,.1,2.52,.1,C.metal)
   }
   f.b(dir*8,2.59,5.5,3.9,.14,5.34,C.sea)
   f.b(u,.18,0,11,.35,8,C.edge)
   f.b(u+dir*4,2.08,0,4.5,4,7.3,0xd3c1ad)
   f.glass(u-dir*1.25,2,0,6.5,3.4,6.95,C.blue)
   for(let j=-3;j<=3;j++)f.b(u-dir*1.25+j,2,0,.085,3.4,7.1,C.edge)
   f.b(u-dir*1.25,2.8,0,6.55,.15,7.1,C.edge)
   f.roof(u,4.3,0,12.8,1.1,8,0xd6c6b7)
   f.b(u,5.6,0,.85,2,.85,C.metal)
   for(let j of [-1,1]){
    f.beam(u,5.55,0,u+j*1.95,7,j*1.9,.18,C.metal)
    f.beam(u,10.8,0,u+4*j,9.1,0,.08,C.dark)
    f.b(u+j*1.55,7.7,0,.14,1.45,7.4,C.metal)
   }
   f.b(u,10,0,.17,3.6,.17,C.metal)
   f.b(dir*8,1.16,4,.21,2.28,.21,C.metal)
   f.rail(dir*9,4.4,dir*10,17,.25,.95,C.white)
   for(let z=1;z<21;z+=5)f.b(dir*5,.13,z,.16,.035,2.7,C.white)
   f.b(dir*2.5,.13,13,.27,.03,4.2,C.white)
   for(let s1 of [-1,1])f.beam(dir*2.5,.14,13-2*dir,dir*2.5+s1*.78,.14,13-.5*dir,.14,C.white)
   for(let k=0;k<3;k++){
    f.b(dir*(13+3*k),.48,7,2.6,.92,1.6,0xa46a51)
    for(let s1 of [-.7,0,.7])f.tree(dir*(13+3*k)+s1,7,.57,0x6b9941,.75,.35)
   }
   f.lamp(dir*21,5)
  }
  f.b(0,7.05,0,40.5,.38,6.9,C.metal)
  f.roof(0,8,0,41,1.52,7.2,0x9aa7ae)
  for(let j=-20;j<=20;j+=2)f.b(j,8,0,.039,1.46,7.25,0x667984)
  for(let dir of [1,-1]){
   f.b(0,7.93,dir*3.72,17,2.34,.28,0x748891)
   f.b(0,7.93,dir*3.93,16.68,2.18,.15,0xb0bbbd)
   f.label('南京师范大学',0,7.94,dir*4.04,13.7,1.9,'#966118',false,dir>0?0:PI,true)
  }
 }
 function tower(){
  const f=new Frame('逐日塔（阳光塔）',-407,-239,.35-PI/2)
  replace.add(f.n);f.look(.52,.29,122,22);f.clear(0,0,36,36)
  const path=new Frame('逐日塔登山步道',...axis(2.6,-81),.35)
  path.look(.18,.86,117,4);path.clear(0,0,6.82,85)
  f.floor([[-14,-6],[12,-8],[20,-2],[20,6],[11,11],[-9,9]],.16,0xcbbba8)
  f.path([[12,.2,0],[23,.2,.5],[28,.2,1]],3.2,0xc3b5a0)
  f.b(0,.18,0,15.34,.33,10.35,C.edge)
  for(let k of [-1,1])f.b(-2.23,22.31,-1.75+k*5.07,15.2,.26,.23,0xb78669)
  for(let k of [-1,1])f.b(-2.23+k*7.48,22.31,-1.75,.23,.26,10.27,0xb78669)
  f.b(0,2,0,14,4,8,C.concrete);f.glass(0,2.15,4.28,8,3.6,.6,C.sea)
  for(let x=-4;x<=4;x+=2)f.b(x,2,4.61,.11,4,.11,C.cream)
  f.roof(0,4.03,4.95,9.3,.35,3.3)
  f.steps(0,8,6,3,.15,.56)
  f.shape([[-6,0],[-.9,0],[-.9,49.3],[-9.1,44.4],[-6,37.5]],0,5.3,0xe9dec9)
  f.shape([[1.7,0],[5.25,0],[5.25,53],[1.7,50.8]],0,5.3,C.stone)
  f.b(.35,42.2,0,2.8,7.3,5.2,C.edge)
  // The orbit reveals daylight between the two shafts, above and below the landing.
  for(let k of [-1,1])f.rail(-9.28,k*4.8-1.75,5,k*4.8-1.75,22.18,.82,C.metal)
  f.b(0,.14,7,16,.28,21,0xdacdb4)
  f.shape([[-9.7,22],[-7.4,16.8],[5.2,16.8],[5.2,22]],-1.75,10,C.concrete)
  f.roof(-2.25,22,-1.75,15,.34,10.3,C.metal)

  f.b(-8.6,8.56,-4,1.05,17.1,1.12)
  for(let j of [8,12])f.b(-7.5,j,-2.6,4.8,.7,4.8,C.concrete)
  f.b(2.45,34.05,1.8,12.5,.94,9.4,C.stone)
  f.shape([[-3.75,34.5],[8.55,34.5],[10.1,39.05],[-3.75,39.05]],1.85,9.3,C.blue)
  for(let k=0;k<10;k++){
   let u=-3.05+1.26*k
   f.glass(u,36.72,1.84,1.18,4.35,9.51,0x739ea5,0,1.4)
   f.b(u-.62,36.85,1.8,.075,4.5,9.62,C.edge)
  }
  for(let j of [35.4,37.55])f.b(2.94,j,1.8,13.12,.15,9.68,C.edge)
  f.roof(3.15,39.42,1.83,14.14,.84,9.95)
  for(let i=-2;i<=2;i++){
   f.beam(8.62,34.46,1.85+1.8*i,10.15,39.13,1.85+1.8*i,.13,C.edge)
  }
  f.move(5.26,0,PI/2).label('逐日塔',0,47,.05,1.42,5.8,'#806139')
  f.rail(-3.6,6.6,9.9,6.6,39.8,.75)
  f.b(4.6,55,0,.13,5.15,.13,C.dark)
  for(let q of [-1,1])for(let j=0;j<5;j++)f.tree(-6+j*3,11*q,1.65,C.pine,1.32)
  for(let side of [-1,1]){
   f.glass(5.74,18.95,side*.85,.24,30,2,C.glass,-side*.44,.55)
   f.b(5.32,19,side*1.78,.17,30,.11,C.white)
  }
  f.b(6.19,19,0,.16,30,.14,C.white)
  for(let j=4;j<34;j+=2)for(let k of [-1,1])f.beam(6.18,j,0,5.32,j,k*1.76,.093,C.white)

 }

 function readingRoom(){
  // The reference places the reading room near gate 4. Its survey footprint isn't in the OSM extract.
  const f=new Frame('德风园书房',-109,-659,-.5)
  f.clear(0,1,45,34);f.look(.23,.36,55,5.6)
  const wood=0xcb976c,red=0xd9462e
  f.b(0,.32,3,35,.65,19,0xbeb7a3)
  f.b(0,.71,3,34,.16,18,0xdaceb6)
  for(let j=-15;j<=15;j+=2)f.b(j,.798,5,.033,.015,12,0xb3977f)
  for(let side of [-1,1]){
   const w=f.move(0,-4,-side*.51)
   const len=side==1?15.4:16.9
   w.b(side*len/2,4.78,-.1,len,8,7.1,wood)
   for(let j=0;j<2;j++){
    const y=2.7+4.05*j
    for(let k=0;k<5;k++){
     let u=side*(k+.5)*len/5
     w.glass(u,y,.06,len/5-.19,3.45,7.56,0x507d83,0,1.45)
     w.b(u,y+.82,3.88,len/5,.11,.11,wood)
     w.b(u,y,3.9,.085,3.52,.09,wood)
     w.b(side*k*len/5,y,.1,.29,4.12,7.89,wood)
    }
    w.glass(side*len,y,0,.17,3.38,6.72,0x77a4a1)
    for(let k=-3;k<4;k+=1.5)w.b(side*(len+.08),y,k,.13,3.52,.13,wood)
   }
   w.b(side*(len-.12),4.8,0,.34,8,7.97,wood)
   w.b(side*len/2,4.76,.1,len,.32,7.91,wood)
   if(side>0){
    w.b(8,4.69,5.1,18,.33,2.92,C.white);w.b(16.86,4.69,0,2.93,.33,10.4)
    w.rail(.6,6.42,17.72,6.42,4.86,1.03,wood);w.rail(17.75,6.4,17.75,-3.5,4.86,1.03,wood)
    w.steps(16.46,11.92,2.05,20,.204,.33)
    for(let k of [-1,1])w.beam(16.46+k,1.64,11.92,16.46+k,5.72,5.36,.09,C.metal)
    w.b(12.6,2.74,-3.4,5.3,4,.9,C.white)
   }else w.b(-len+1.25,2.72,3.81,2.67,3.82,.3,C.white)
   // A continuous curved eave, sampled in both directions. Red fascia follows the outer rim.
   const roofY=(t,v)=>9.02+1.6*(t-.45)**2*3.2+.025*v*v+(side>0?.13:0)
   const width=5.25
   const N=24,M=10,vs=[],face=[]
   for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
    const t=i/N,v=width*(2*j/M-1),u=side*(t*(len+2.6)-1.35)
    vs.push(u,roofY(t,v),v)
    if(i<N&&j<M){let k=i*(M+1)+j;face.push(k,k+1,k+M+1,k+1,k+M+2,k+M+1)}
   }
   let g=new G.BufferGeometry();g.setAttribute('position',new G.Float32BufferAttribute(vs,3));g.setIndex(face);g.computeVertexNormals()
   let top=w.mesh(g,mat(red));snowMesh.push([top,red])
   for(let k=0;k<N;k++){
    let u1=side*(k/N*(len+2.6)-1.35),u2=side*((k+1)/N*(len+2.6)-1.35)
    for(let v of [-width,width])w.beam(u1,roofY(k/N,v)-.14,v,u2,roofY((k+1)/N,v)-.14,v,.28,0xba3622)
   }
   for(let j=0;j<6;j++){
    const u=side*j*len/5
    let gap=roofY((abs(u)+1.35)/(len+2.6),3.76)-8.63
    for(let e of [-1,1])w.b(u,8.56+gap/2,e*3.76,.26,gap,.26,wood)
   }
   w.beam(side*(len+1.25),roofY(1,0),-5.2,side*(len+1.25),roofY(1,0),5.2,.3,red)
  }
  f.b(0,8.7,-4,2,1.14,7,wood)
  f.shape([[-5.6,10.33],[2,11.72],[6,10.14],[2,11.36]],-4,6.62,red,.055)
  for(let i=0;i<4;i++)f.b(-13+8*i,.37,12.74,.25,.73,.28,C.metal)
  for(let i of [-1,1])for(let j=0;j<4;j++)f.tree(i*(17+j*1.8),-.3+j*3.3,1.8,0x609447,.94)
  f.b(-7,2.31,11.41,7.4,3.15,.24,C.dark)
  f.b(-7,2.31,11.57,6.97,2.76,.11,C.edge)
  f.label('德风园书房',-7,2.36,11.66,5.78,1.38,'#754829',false)
  f.steps(2,16,6,5,.16,.68)
  for(let i of [-1,1])f.lamp(i*14,11,.76)
  for(let u=-14;u<=14;u+=2)if(abs(u)>4)f.tree(u,13.6,.8,0x6a9838,.94)
 }
 function lakesideHotel(){
  replace.add('仙林宾馆')
  const f=new Frame('仙林宾馆',-234,-599,.555)
  f.look(-.32,.56,182,7);f.clear(0,-1,133,113)
  for(let [u,v,w,d,h] of [[10,-4,104,14,19],[-46,4,25,15,14],[-32,2,17,9,14],[1,-42,84,14,16]]){
   f.b(u,h/2,v,w,h,d,C.white)
   f.roof(u,h,v,w+1,.68,d+1,C.edge)
   f.b(u,h+.39,v,w-1.3,.2,d-1.6,C.roof)
   for(let k=2.6;k<h-1;k+=3.16)for(let i=-w/2+1.75;i<w/2;i+=3.42)f.glass(u+i,k,v,1.9,1.68,d+.16,C.blue)
   for(let j=-w/2+5;j<w/2-2;j+=12)if(v!==-42||j<8)f.b(u+j,h+.9,v,4,1,2.8,C.cream)
  }
  f.glass(-5,8.2,6,25,14.4,9,0x528a91)
  for(let i=0;i<16;i++){
   let t=PI*(i+.5)/16,ang=t-PI*.5
   let u=-6-11*cos(t),v=5+11*sin(t)
   f.glass(u,8.4,v,2.3,13.4,.5,0x7fa9af,ang)
   f.b(u-1.09*cos(ang),8.4,v+1.09*sin(ang),.13,14,.36,C.edge,ang)
   for(let y of [4.7,8.1,11.65,15.22])f.b(u,y,v,2.35,.18,.7,C.edge,ang)
  }
  f.drum(-6,15.45,5,11.5,11.5,.4,C.concrete,40)
  f.drum(-6,15.71,5,10.7,10.7,.15,0x88b8bd,40)
  f.b(-33,20.9,-5,19,4,7,C.white)
  f.label('仙林宾馆',-33,21,-1.4,15,2.6,'#25786f',false)
  // The central links enclose a planted patio. The north roof carries two rows of panels.
  for(const u of [-30,4]){
   f.b(u,5.1,-23,10.3,10.2,24.5,C.white)
   f.glass(u,6.3,-23,10.45,4.55,22.5,0x80979d)
   f.roof(u,10.42,-23,10.8,.42,25,C.cream)
   for(let j=0;j<6;j++)f.b(u,10.85,-31+j*3.2,8.8,.42,1.8,C.metal)
  }
  f.b(-13,.13,-23,24,.26,24,0xa7b879)
  for(let j=-2;j<=2;j++)f.tree(-12+4*j,-22+3*cos(j*5),1.7,0x68854b)
  for(let j=0;j<17;j++)for(let k of [-1,1]){
   let u=12+j*1.62
   f.b(u,17.26,-42+2.63*k,1.58,.21,5.02,0x455964)
   f.b(u,17.05,-42+2.6*k,1.65,.25,.28,C.metal)
  }
  for(let j=-5;j<=5;j++)f.roof(-19+1.62*j,18.71,7.9,.55,.38,9.2,C.white)
  for(let v of [4.8,11.4])f.b(-19,18.51,v,17.38,.47,.49,C.white)
  for(let j=0;j<5;j++){
   f.b(-7,.32+j*.155,24.35-j*.87,31,.38+j*.28,1.1,C.stone)
  }
  f.b(-7,.48,16.52,31,.96,8.4,C.edge)
  f.b(-10,.25,30.6,42,.46,12.9,0xd3caba)
  for(let j=-5;j<=5;j++)f.b(-10+j*3.6,.489,30.61,.072,.023,12.8,0xb5aa97)
  for(let k of [-1,1]){
   f.b(-7+k*14.5,1.23,17.51,3.5,.6,6.3,0x93a974)
   f.tree(-7+k*14.5,17.71,2.3,C.pine,1.18,1.45)
  }
  // Both ends meet the bank. The two short landings project beyond the bend.
  const curve=new G.CatmullRomCurve3([[8,25],[10,34],[15,40.4],[25,40.1],[36,35],[44,28],[48,19]].map(([u,v])=>new G.Vector3(u,.98,v)))
  const rail=[]
  for(let j=0;j<=64;j++){
   let p=curve.getPointAt(j/64),dir=curve.getTangentAt(j/64),angle=Math.atan2(-dir.z,dir.x)
   const q=f.move(p.x,p.z,angle)
   q.b(0,.84,0,1.03,.28,2.7,j%3===0?0xa77958:0xb88860)
   for(const k of [-1,1]){
    if(k===1&&(j>=14&&j<=17||j>=27&&j<=30))continue
    if(j%2===0)q.b(0,1.21,k*1.31,.135,1.8,.135,0x694932)
    q.b(0,1.95,k*1.31,1.23,.13,.16,0x805839)
    q.b(0,1.54,k*1.31,1.25,.071,.079,0x815b42)
   }
   if(j%5===0)q.b(0,.49,0,.19,.94,2.43,0x694732)
   if(j===16||j===28)rail.push(q)
  }
  for(const [i,q] of rail.entries()){
   const len=i?6.3:4.34
   q.b(0,.83,len/2+1.22,3.64,.26,len+.22,0xba8c68)
   for(let j=1;j<len/.52;j++)q.b(0,.968,1.23+j*.52,3.57,.012,.035,0x90674b)
   for(let k of [-1,1])q.rail(k*1.74,1.25,k*1.74,len+1.18,.98,.97,0x80563c)
   q.b(0,.83,len+2.56,i?10:5.45,.29,2.82,0xba8964)
   const w=i?4.93:2.65
   q.rail(-w,len+3.87,w,len+3.87,.98,.97,0x825734)
   for(let k of [-1,1]){
    q.rail(k*w,len+1.21,k*w,len+3.87,.98,.97,0x825734)
    q.b(k*w,.51,len+2.5,.18,.85,.18,0x694932)
   }
  }
  const island=f.move(-5,50,-.27)
  island.floor([[-10,1],[-8,-1],[-1,-3],[3,-2.6],[8,-4.1],[11,.4],[9,2.82],[1,3.4],[-4,3.8]],.42,0x908f69)
  for(let j=-3;j<=3;j++){
   const u=j*2.67
   island.tree(u,sin(u),1.7+.72*cos(u),j%2?0x879553:0x678644,1.08,.32)
   for(let k of [-1,1])island.b(u,.42,k*(2.4+.38*cos(u)),2.32,.38,1.12,0x9f976e,u)
  }
  for(const [u,v] of [[-45,22],[-38,21],[-29,18],[16,22],[21,20],[27,17],[35,16],[42,15],[54,15],[62,15],[70,16]]){
   f.tree(u,v,3.54,0x698e4d,1.21)
   f.tree(u-2.43,v+2.61,1.56,0x6f9856,.94)
  }
  const raft=f.move(108,72,-.53)
  for(let k of [-1,1]){
   raft.b(0,.43,k*2.37,8.6,.39,.91,0x477dab)
   raft.b(k*3.97,.43,0,.7,.39,4.9,0x4284aa)
   raft.b(k*3.54,.94,0,.11,1.58,.12,C.metal)
  }
  for(let j=-2;j<=2;j++)raft.b(j*1.16,.54,0,.12,.09,4.22,C.metal)
 }
 function lake(){
  const name='采月湖(情人湖)',f=new Frame(name,0,0),poly=Geo.water.find(w=>w[0].startsWith('采月湖'))[1]
  const bank=f.floor(Geo.bank,.12,0xbdb695)
  const edge=f.path(Geo.bank.map(([x,z])=>[x,.16,z]),1.7,0xe3d5b0,true)
  const water=f.floor(poly,.21,new G.ShaderMaterial({
   uniforms:{mirror:{value:null},reflecting:{value:0},dim:{value:1},soft:{value:0}},
   side:G.DoubleSide,
   vertexShader:`varying vec2 world;varying vec4 clip;
    void main(){world=(modelMatrix*vec4(position,1.)).xz;clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip;}`,
   fragmentShader:`varying vec2 world;varying vec4 clip;
    uniform sampler2D mirror;uniform float reflecting,dim,soft;
    void main(){
     vec2 q=world;float a=sin(q.y*3.7+sin(q.x*.45)*1.1)+.6*cos(q.y*7.+q.x*.23)+.51*sin(q.y*11.+sin(q.x*.41));
     float b=.45+.14*sin(q.y*.06+q.x*.04)+.17*sin(q.x*.065)+a*.043;
     vec3 base=mix(vec3(.041,.25,.26),vec3(.216,.54,.49),b);
     base=mix(base,vec3(.3,.49,.6),soft*.52);
     vec3 col=base*dim;
     if(reflecting>.1){
       vec2 p=clip.xy/clip.w*.5+.5;vec4 view=texture2D(mirror,vec2(p.x+.00084*a,1.-p.y+.004*a));
       col=mix(col,view.rgb*.76+base*.24*dim,.51*view.a);
     }
     col+=vec3(.15,.19,.155)*smoothstep(1.85,2.11,a)*dim;
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
    }`
  }))
  water.castShadow=false;water.receiveShadow=false;painted.push(water)
  lakeFX.push(water,bank,edge)
  view(name,-184,-538,-.5,.78,369,3)
  // Music stage and radial beds, following the two overhead shots of Qixia lawn.
  const t=new Frame('音乐台',...Geo.stage,-1.08)
  t.look(.16,.82,77,2);t.clear(0,3,30,28)
  t.drum(0,.44,0,13.5,13.5,.46,C.stone,60)
  t.drum(0,.74,0,11.8,11.8,.18,0x558e8d,60)
  t.drum(0,.85,0,9.6,9.6,.5,0xccb7a8,60)
  t.drum(0,1.13,0,9.15,9.15,.18,0xc4a48a,60)
  for(let k=-16;k<=16;k++){
   const a=k*.092,q=t.move(11.2*sin(a),11.2*cos(a),a)
   q.b(0,1.23,0,1.12,.45,1.13,C.white)
   q.b(0,1.1,1.15,1.28,.25,1.24,C.concrete)
  }
  for(let j=-3;j<=3;j++)t.b(0,1.229,j*2,2*Math.sqrt(81-4*j*j),.015,.044,0xaa907b)
  for(let k=-4;k<=4;k++)t.tree(k*2,-Math.sqrt(11*11-4*k*k),1.07,0x648f45,.84,.55)
  const lawn=t.move(0,0,0,'起霞坡（情人坡）')
  view(lawn.n,...t.at(0,33),-.96,.78,147,5)
  const h=(u,v)=>.23+6.6*Math.pow(Math.min(1,Math.max(0,(v-10)/63)),1.3)
  let verts=[],ids=[]
  const field=(frac,j)=>{
   const angle=.09+.9*PI*j,rad=13+frac*(60+13*Math.sin(angle)-13)
   return [rad*cos(angle),rad*sin(angle)]
  }
  for(let i=0;i<=20;i++)for(let k=0;k<=48;k++){
   const [u,v]=field(i/20,k/48)
   verts.push(u,h(u,v),v)
   if(i<20&&k<48){let n=i*49+k;ids.push(n,n+1,n+49,n+1,n+50,n+49)}
  }
  let g=new G.BufferGeometry();g.setAttribute('position',new G.Float32BufferAttribute(verts,3));g.setIndex(ids);g.computeVertexNormals()
  const turf=lawn.mesh(g,0xa6c769)
  const border=[]
  for(let i=0;i<=20;i++)border.push(field(i/20,0))
  for(let i=1;i<=48;i++)border.push(field(1,i/48))
  for(let i=19;i>=0;i--)border.push(field(i/20,1))
  const skirt=[],order=[]
  for(let i=0;i<border.length;i++){
   let [u,v]=border[i];skirt.push(u,h(u,v),v,u*1.1,.03,v*1.12)
   if(i){let j=i*2;order.push(j-2,j-1,j,j,j-1,j+1)}
  }
  const rim=new G.BufferGeometry();rim.setAttribute('position',new G.Float32BufferAttribute(skirt,3));rim.setIndex(order);rim.computeVertexNormals();lawn.mesh(rim,0x92b464)
  for(let frac of [.2,.42,.65,.88]){
   let line=[]
   for(let i=0;i<=48;i++){let [u,v]=field(frac,i/48);line.push([u,h(u,v)+.069,v])}
   lawn.path(line,.85,0x68934d)
  }
  for(let k=0;k<=5;k++){
   const line=[]
   for(let j=0;j<=20;j++){let [u,v]=field(j/20,k/5);line.push([u,h(u,v)+.066,v])}
   lawn.path(line,.84,0x6c974e)
  }
  for(let k=0;k<4;k++){
   let u=13+k*1.6,v=53+k*.64
   let rock=lawn.mesh(new G.DodecahedronGeometry(1.27,0),0x9c8967,u,h(u,v)+.37,v)
   rock.scale.y=k==1?1.65:.9;rock.rotation.z=k*.16
  }
  for(let k=0;k<=20;k++){
   let [u,v]=field(1,k/20)
   lawn.tree(1.015*u,1.015*v,1.37+Math.cos(k)*.31,0x739a47,.96,h(u,v)*.8)
  }
  lawn.label('起霞坡',14.6,h(14.6,54)+.72,55.17,.58,1.63,'#47382c')
  for(let k=0;k<12;k++){
   let x=-252+k*16.6,z=-465-k*4.36
   let f2=new Frame('',x,z,.26)
   f2.tree(0,0,4.4,0x759945,1.18)
   for(let j=0;j<7;j++){
    let a=j*tau/7
    leaves.push([x+3.95*cos(a),5,z+3.95*sin(a),1.3,4,1.3,a,0x91b156])
   }
  }
  for(let [x,z] of Geo.shore.filter((_,i)=>i%3===0))if(z>-564&&x>-261)f.lamp(x,z)
  for(let o of [turf,water])o.frustumCulled=true
  readingRoom();lakesideHotel()
 }

 // Sample the bridge and both approaches on the mapped Sanjiang Road centreline.
 // The deck and Xuelin Road must be independent at their crossing.
 const roads=Geo.roads.map(([w,p])=>[w,p.slice()])
 function overpass(){
  const f=new Frame('学林恒力桥',-46,-899)
  const at=([x,z],X,Z)=>x===X&&z===Z
  const north=roads.find(([w,p])=>w===7&&at(p[p.length-1],-33.6,-944.1))
  const mid=roads.find(([w,p])=>w===7&&at(p[0],-33.6,-944.1))
  const south=roads.find(([w,p])=>w===7&&at(p[0],-43,-860.7))
  if(!north||!mid||!south)return
  const controls=[...north[1].slice(-3,-1),...mid[1],...south[1].slice(1,3)]
  north[1].splice(-2);south[1].splice(0,2);mid[1]=[]
  f.look(.64,.5,189,6)
  // Interpolate horizontal bends while keeping a level span over both carriageways.
  const bend=new G.CatmullRomCurve3(controls.map(([x,z])=>new G.Vector3(x-f.x,0,z-f.z)))
  const deck=[],steps=86
  for(let i=0;i<=steps;i++){
   const u=i/steps,p=bend.getPointAt(u),dir=bend.getTangentAt(u)
   const a=Math.atan2(dir.x,dir.z),q=f.move(p.x,p.z,a)
   let t=Math.min(1,u/.37,(1-u)/.415)
   let y=.162+7.45*t*t*(3-2*t)
   const pt=(side,dy)=>[p.x+side*dir.z,y+dy,p.z-side*dir.x]
   deck.push({pt,y,q})
   if(i%4===0)q.clear(0,0,14,10)
   if(i<3||i>steps-3)continue
   for(const k of [-1,1]){
    q.b(k*5.25,y+.83,0,.14,1.19,.16,C.cream)
    if(i%2===0)q.b(k*5.23,y+.44,0,.28,.6,.33,C.concrete)
    if(i%12===6){
     q.b(k*5.02,y+3.29,0,.12,6.2,.12,C.dark)
     q.beam(k*5.02,y+6.35,0,k*4.14,y+6.64,0,.1,C.dark)
     q.glass(k*4.11,y+6.59,0,.73,.175,.38,C.white,0,1.5)
    }
   }
   // No supports in the through lanes below.
   if([19,29,52,63,72].includes(i)){
    let height=y-1.05
    if(height>1.4){
     q.b(0,height-.45,0,9.2,.95,1.35,C.concrete)
     for(const k of [-1,1]){
      q.b(k*2.62,height*.5-.55,0,1.14,height+.6,1.13,0xc0bbaa)
      q.b(k*2.62,.26,0,2.21,.68,2.08,C.concrete)
     }
    }
   }
  }
  function strip(x1,y1,x2,y2,color){
   const vs=[],idx=[]
   for(const {pt} of deck){
    const k=vs.length/3
    vs.push(...pt(x1,y1),...pt(x2,y2))
    if(k)idx.push(k-2,k,k-1,k-1,k,k+1)
   }
   const g=new G.BufferGeometry()
   g.setAttribute('position',new G.Float32BufferAttribute(vs,3));g.setIndex(idx);g.computeVertexNormals()
   f.mesh(g,color)
  }
  strip(-5.45,0,5.45,0,0x9d9d95)
  strip(5.15,-1.1,-5.15,-1.1,0xb8b4ab)
  strip(-.065,.023,.065,.023,0xffecb1)
  for(let k of [-1,1]){
   strip(k*5.45,0,k*5.15,-1.1,0xd5cfc3)
   strip(k*4.18,.24,k*5.45,.24,0xe5e0d3)
   strip(k*4.18,0,k*4.18,.24,C.concrete)
   strip(k*3.71,.026,k*3.84,.026,C.white)
   for(let j=3;j<steps-3;j++)for(const h of [.61,.97,1.4]){
    f.beam(...deck[j].pt(k*5.25,h),...deck[j+1].pt(k*5.25,h),h===1.4?.122:.064,h===1.4?C.white:C.metal)
   }
  }
  for(const j of [10,steps-10]){
   const {q,y}=deck[j]
   q.b(0,(y-1)*.5,0,10.4,y-.8,1.4,C.concrete)
  }
  // Grassed abutments end at the piers on either bank.
  for(let j=0;j<steps;j++){
   const {pt,q,y}=deck[j]
   if(j>17&&j<69||y<1)continue
   q.b(0,(y-1.04)*.5-.13,0,10.23,Math.max(.12,y-.74),2.4,0xbeb9a9)
  }
 }
 overpass()
 function sports(){
  function tile(f,w,d,fn){
   const scale=Math.min(16,1536/Math.max(w,d))
   let tex=drawing(Math.round(w*scale),Math.round(d*scale),(ctx,W,H)=>{
    ctx.scale(W/w,H/d);ctx.lineCap='round';ctx.lineJoin='round'
    const line=(x,y,x1,y1)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.stroke()}
    const arc=(x,y,rad,a=0,b=tau)=>{ctx.beginPath();ctx.arc(x,y,rad,a,b);ctx.stroke()}
    fn(ctx,line,arc)
   })
   const m=new G.MeshLambertMaterial({map:tex,side:G.DoubleSide})
   let g=new G.PlaneGeometry(w,d);g.rotateX(-PI/2);let o=f.mesh(g,m,0,.19,0)
   o.castShadow=false;painted.push(o)
  }
  function track(f,w,d,blue){
   const hw=w*.5,hd=d*.5
   const fieldW=w*.635,fieldD=d*.63
   tile(f,w,d,(c,line,arc)=>{
    c.fillStyle=blue?'#bf7864':'#cf8b72';c.fillRect(0,0,w,d)
    const pill=(inset,color)=>{
     let r=hw-inset
     c.beginPath();c.arc(hw,hw,r,PI,tau);c.arc(hw,d-hw,r,0,PI);c.closePath()
     if(color){c.fillStyle=color;c.fill()}else c.stroke()
    }
    pill(2,blue?'#416f9f':'#c66651')
    c.lineWidth=.115;c.strokeStyle='#f9e4c5'
    for(let j=0;j<=8;j++)pill(2+j*1.17)
    pill(11.57,blue?'#587fa7':'#b45d49')
    for(let j=0;j<9;j++){
     line(2,d-hw-j*1.4,11.5,d-hw-j*1.4)
     line(w-11.5,hw+j*1.4,w-2,hw+j*1.4)
    }
    c.fillStyle='#569b67';c.fillRect(hw-fieldW/2-1.3,hd-fieldD/2-1.2,fieldW+2.6,fieldD+2.4)
    c.translate(hw,hd)
    for(let j=0;j<12;j++){
     c.fillStyle=blue?(j%2?'#92a563':'#99ad6e'):(j%2?'#6ead70':'#76b579');c.fillRect(-fieldW/2,-fieldD/2+j*fieldD/12,fieldW,fieldD/12+.03)}
    c.strokeStyle='#fffde9';c.lineWidth=.2
    c.strokeRect(-fieldW/2,-fieldD/2,fieldW,fieldD);line(-fieldW/2,0,fieldW/2,0);arc(0,0,8.7);arc(0,0,.32)
    for(let i=0;i<2;i++){
     c.rotate(PI)
     c.strokeRect(-18,-fieldD/2,36,14.4);c.strokeRect(-8.3,-fieldD/2,16.6,5)
     arc(0,-fieldD/2+10,.26);arc(0,-fieldD/2+10,8.1,.575,PI-.575)
     arc(-fieldW/2,-fieldD/2,1.15,0,PI/2);arc(fieldW/2,-fieldD/2,1.15,PI/2,PI)
     for(let x of [-fieldW/2-5,fieldW/2+5])line(x,-hd+hw+1,x,hd-hw-1)
    }
   })
   for(let side of [-1,1]){
    let z=side*fieldD/2
    for(let i of [-1,1]){
     f.b(3.65*i,1.36,z,.12,2.4,.12,C.white)
     f.beam(3.65*i,2.54,z,3.65*i,.2,z+side*2,.095,C.white)
     f.b(side*(hw-1),7.6,i*(hd-29),.26,15,.26,C.metal)
     f.glass(side*(hw-1),15,i*(hd-29),.58,1,3.9,0xdde4df,0,1.4)
    }
    f.b(0,2.54,z,7.4,.15,.15,C.white)
    for(let j=-3;j<=3;j++)f.beam(j,2.54,z,j,.2,z+side*2,.049,C.white)
    for(let j=0;j<4;j++)f.b(0,.37+j*.58,z+side*(1.85-.47*j),7.3,.04,.045,C.white)
   }
  }
  function courts(f,w,d,sport,nx,nz){
   const dw=w/nx,dd=d/nz
   let isTennis=sport=='tennis',isVolley=sport=='volleyball',badminton=sport==='badminton'
   tile(f,w,d,(c,line,arc)=>{
    c.fillStyle=isTennis?'#589e85':isVolley?'#428e9a':badminton?'#3c7569':'#367b6b';c.fillRect(0,0,w,d)
    for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){
     c.save();c.translate(dw*(x+.5),dd*(z+.5))
     let a=dw*.414,b=dd*.418;c.lineWidth=.123;c.strokeStyle='#fffce5'
     c.fillStyle=isTennis?'#5797be':isVolley?'#bd785d':badminton?'#437f70':'#409478'
     c.fillRect(-a,-b,a*2,b*2);c.strokeRect(-a,-b,a*2,b*2)
     line(-a,0,a,0)
     if(isTennis){
      for(let j of [-1,1]){line(a*.72*j,-b,a*.72*j,b);line(-a*.72,b*.55*j,a*.72,b*.55*j)}
      line(0,-b*.55,0,b*.55)
     }else if(badminton){
      for(let k of [-1,1]){line(k*a*.83,-b,k*a*.83,b);line(-a,k*b*.29,a,k*b*.29);line(-a,k*b*.87,a,k*b*.87);line(0,k*b*.29,0,k*b)}
     }else if(isVolley){for(let j of [-1,1])line(-a,b*.33*j,a,b*.33*j)}
     else{
      arc(0,0,1.65)
      for(let j=0;j<2;j++){
       c.rotate(PI);c.fillStyle='#31946f';c.fillRect(-2.25,-b,4.5,5.15)
       c.strokeRect(-2.25,-b,4.5,5.15);arc(0,-b+5.15,1.5)
       arc(0,-b+1.27,a*.87,0,PI)
       for(let k of [-1,1])line(k*a*.87,-b+1.27,k*a*.87,-b)
      }
     }
     c.restore()
    }
   })
   for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){
    let u=-w*.5+dw*(x+.5),v=-d*.5+dd*(z+.5)
    if(isTennis||isVolley||badminton){
     let h=isTennis?1.3:badminton?1.55:2.54
     for(let k of [-1,1])f.b(u+k*dw*.46,.18+h/2,v,.11,h,.11,C.cream)
     f.b(u,h+.16,v,dw*.92,.084,.12,C.white)
     for(let j=1;j<6;j++)f.b(u,h+.16-j*.17,v,dw*.92,.037,.045,C.dark)
    }else for(let side of [-1,1]){
     let k=v+side*dd*.427
     f.b(u,1.74,k,.21,3.1,.22,C.pine)
     f.beam(u,2.38,k,u,3.77,k-side*1.45,.17,C.pine)
     f.b(u,3.74,k-side*1.48,1.84,1.08,.12,C.cream)
     f.b(u,3.74,k-side*1.56,1.35,.65,.08,C.sea)
     f.b(u,3.21,k-side*1.83,.53,.1,.55,C.clay)
    }
   }
   for(let side of [-1,1]){
    let a=w*.5*side
    for(let j=0;j<=d;j+=4.3)f.b(a,1.91,j-d*.5,.11,3.55,.11,0x285846)
    for(let k=0;k<4;k++)f.b(a,.88*k+.77,0,.07,.07,d,C.pine)
    for(let j=0;j<w;j+=4)f.b(j-w*.5,1.91,d*.5*side,.12,3.55,.12,C.pine)
    f.b(0,3.6,d*.5*side,w,.11,.09,C.pine)
    for(let k of [-1,1]){
     f.b(a,5,d*.36*k,.18,10,.18,C.metal)
     f.glass(a,10,d*.36*k,.37,.74,1.94,C.white,0,1.4)
    }
   }
  }
  // The east field has a fenced striped pitch and a separate open practice area.
  function eastPitch(f,w,d){
   const fw=68,fd=103,cx=w/2,cz=d-fd/2-5,center=cz-d/2
   tile(f,w,d,(c,line,arc)=>{
    c.fillStyle='#849561';c.fillRect(0,0,w,d)
    let seed=41
    const noise=()=>(seed=seed*16807%2147483647)/2147483647
    for(let j=0;j<1650;j++){
     c.fillStyle=j%2?'rgba(191,157,92,.21)':'rgba(90,123,68,.18)'
     c.fillRect(noise()*w,noise()*(d-fd-8),noise()*3.4,noise()*2.3)
    }
    for(let j=1;j<10;j++){c.fillStyle='#acac77';c.fillRect(w*j/10,1,.16,d-fd-10)}
    const back=cz-fd/2-4
    c.fillStyle='#d0caaa';c.fillRect(0,back-.8,w,.9)
    c.fillStyle='#437b4c';c.fillRect(0,back,w,d-back)
    for(let j=0;j<22;j++){
     c.fillStyle=j%2?'#63a257':'#92ba5f';c.fillRect(.8,back+j*(d-back)/22,w-1.6,(d-back)/22+.04)
    }
    c.translate(cx,cz);c.lineWidth=.19;c.strokeStyle='#fffce9'
    c.strokeRect(-fw/2,-fd/2,fw,fd);line(-fw/2,0,fw/2,0);arc(0,0,9.15);arc(0,0,.28)
    for(let k=0;k<2;k++){
     c.rotate(PI)
     c.strokeRect(-20.15,-fd/2,40.3,16.5);c.strokeRect(-9.16,-fd/2,18.32,5.5)
     arc(0,-fd/2+11,.19);arc(0,-fd/2+11,9.15,.646,PI-.646)
     arc(-fw/2,-fd/2,1.1,0,PI/2);arc(fw/2,-fd/2,1.1,PI/2,PI)
    }
   })
   const a=f.move(0,center)
   for(let k of [-1,1]){
    let z=k*fd/2
    for(let side of [-1,1]){
     a.b(side*3.66,1.42,z,.13,2.47,.13,C.white)
     a.beam(side*3.66,2.63,z,side*3.66,.23,z+k*2,.1,C.white)
    }
    a.b(0,2.63,z,7.42,.13,.13,C.white)
    for(let j=-6;j<=6;j++)a.beam(j*.56,2.63,z,j*.56,.22,z+k*2,.04,C.cream)
    for(let j=0;j<4;j++)a.b(0,.24+.52*j,z+k*(2-.43*j),7.32,.044,.044,C.white)
    for(let j=0;j<=24;j++)a.b(k*(w/2-.5),2.58,-55+j*4.58,.14,4.85,.14,0x295242)
    for(let j=0;j<=20;j++)a.b((w-1)*(j/20-.5),2.58,k*55,.14,4.85,.14,0x295242)
    for(let y of [1,2.95,4.95]){
     a.b(k*(w/2-.5),y,0,.12,.092,110,0x297257)
     a.b(0,y,k*55,w-.95,.092,.12,0x297257)
    }
    for(let j of [-1,0,1]){
     a.b(k*(w/2-.32),8.2,j*44,.3,16.4,.3,C.metal)
     a.glass(k*(w/2-.32),16.4,j*44,.8,1.32,4,C.cream,0,1.45)
    }
    for(let j=0;j<=10;j++)f.tree(k*(w/2+3.65),d*(j/10-.5),3.38+.48*cos(j),0x628747,1.24)
   }
   const post=f.move(-w*.21,-d/2+16,PI/2)
   for(let j of [-1,1])post.b(j*3.65,1.44,0,.15,2.5,.15,C.white)
   post.b(0,2.68,0,7.46,.16,.16,C.white)
   f.look(-2.87,.73,227,1)
  }
  function westCourts(){
   const f=new Frame('西区球场',-812,220,.35)
   f.look(-.61,.91,163,2);f.clear(-3,-1,95,112)
   f.b(-3,.083,0,87.5,.155,105,0x777d72)
   courts(f.move(-3,17),84,65,'basketball',5,2)
   courts(f.move(-27.5,-34),34.5,34,'tennis',2,1)
   courts(f.move(15,-39),47,22,'badminton',5,1)
   courts(f.move(20,-22.5,PI/2),10,37,'badminton',1,2)
   const booth=f.move(-4,-21)
   booth.b(0,1.86,0,7.5,3.58,8.4,C.stone)
   booth.roof(0,3.83,0,8.2,.4,9.3,C.cream)
   booth.b(0,4.1,0,7.6,.16,8.6,C.edge)
   booth.glass(0,2.25,0,5.45,1.86,8.58,C.glass)
   booth.b(0,2.25,0,.22,1.88,8.7,C.cream)
   booth.roof(0,3.64,4.88,8.3,.17,1.54)
   for(let j=-4;j<=4;j++){
    f.tree(-51,j*11,2.55+.55*cos(j),0x527e51,1.17)
    f.tree(j*10,55,2.76+.48*sin(j),0x789655,1.24)
   }
  }
  westCourts()
  for(let [name,sport,p,area] of Geo.pitches){
   const [A,B,C1]=p,distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
   const [x,z]=[(A[0]+C1[0])/2,(A[1]+C1[1])/2],w=distance(A,B),d=distance(B,C1)
   let ang=Math.atan2(A[1]-B[1],B[0]-A[0])
   if(w>d)ang-=PI/2
   ang=Math.atan2(sin(ang),cos(ang));if(ang>PI/2)ang-=PI;if(ang< -PI/2)ang+=PI
   if(!name)name=x< -500?'新北区篮球场':'东苑球场'
   const f=new Frame(name,x,z,ang),W=Math.min(w,d),D=Math.max(w,d)
   f.clear(0,0,W+10,D+10)
   if(area>7500){
    if(name==='东区运动场')eastPitch(f,W,D)
    else {
     const west=name==='西区田径场'
     track(f,W,D,west);f.look(.21,.93,D*1.45,1)
     if(west){
      for(let j of [-1,0,1]){
       const q=f.move(j*15.4,-D/2+3.1)
       for(let k of [-1,1])for(let i of [-1,1])q.b(i*6.7,1.67,k*1.71,.16,3.2,.16,C.cream)
       q.roof(0,3.44,0,14.6,.32,4.6,0x5088af)
       for(let i=0;i<2;i++)q.b(0,.58+i*.46,.63-i*1.47,13.6,.53,.84,0x99c3cd)
      }
     }
    }
   }else{
    let nx=Math.max(1,Math.round(W/16)),nz=Math.max(1,Math.round(D/31))
    if(sport=='volleyball'){nx=1;nz=3}
    courts(f,W,D,sport,nx,nz);f.look(-.22,.92,D*1.5,1)
   }
  }
  view('东区球场',-60,-165,.35,1,132,2)
 }

 gate();tower();lake();sports()
 for(let [n,x,z] of Geo.gates)point(n,x,z)
 // Extra models registered before the single instanced draw is assembled.
 // Facades use grouped window bays with deep reveals, sun screens and projecting fins.
 // Every wing stays independent, so a courtyard remains empty in a top view.
 function wing(f,u,v,w,d,h=20,stories=5,col=C.cream,sides=4,screen=false){
  const wng=f.move(u,v)
  wng.b(0,h/2,0,w,h,d,col)
  wng.roof(0,h+.17,0,w+.36,.35,d+.36,C.concrete)
  wng.roof(0,h+.4,0,w-1,.14,d-1,C.roof)
  for(let j=0;j<4;j++){
   let width=j%2?d:w,depth=j%2?w:d,side=wng.move(0,0,j*PI/2).move(0,depth*.5)
   side.b(0,h+.55,0,width+.36,.74,.4,C.cream)
   if(j%2&&sides<4)continue
   const count=Math.max(2,Math.floor((width-1)/3.55)),step=(width-1.45)/count
   for(let k=0;k<stories;k++){
    let floor=h/stories,y=floor*(k+.55)
    for(let i=0;i<count;i++){
     const q=(i-(count-1)/2)*step
     side.glass(q,y,0,step*.78,floor*.6,.24,(i+k)%5===0?0x69858e:0x859ba2,0,.78)
     side.b(q,y,.14,.085,floor*.6,.08,C.edge)
    }
    side.b(0,y-floor*.32,.15,width-1,.13,.48,C.edge)
    side.b(0,y+floor*.31,.16,width-1,.12,.47,C.white)
    if(width>10)side.b(0,y+floor*.14,.129,width-1,.069,.082,C.cream)
    if(width>18&&!screen){
     for(let j=1;j<count;j+=4){
      const x=(j-(count-1)/2)*step
      side.b(x,y-floor*.4,.41,.91,.55,.57,0xd9d7c9)
      side.b(x-.12,y-floor*.4,.71,.49,.41,.046,0x869495)
     }
    }
   }
   if(!screen&&width>10){
    for(let t=0;t<=count;t+=3)side.b((t-count/2)*step,h*.51,.19,.21,h,.36,C.cream)
    for(let k of [-1,1])side.b(k*(width/2-.53),h/2,.19,.14,h,.16,0xa3a699)
   }
   if(screen&&!(j%2)){
    for(let i=0;i<count+1;i++)side.b((i-count/2)*step,h*.57,.44,.3,h*.8,1.15,C.white)
    for(let k=0;k<stories*4;k++)side.b(0,h*.21+k*h*.73/(stories*4),.72,width-1.1,.108,.31,C.edge)
   }
  }
  if(w>24){
   wng.b(0,h+.61,d*.16,w-2,.23,.37,0x8d9390)
   for(let i=-w/2+3;i<w/2-1;i+=5.67)wng.b(i,h+.51,0,.061,.081,d-.63,0xa0a49e)
   for(let k=0;k<Math.floor(w/13);k++){
    let q=6+k*12-w/2
    wng.b(q,h+.94,-d*.22,3.4,1,1.72,C.cream)
    for(let f1 of [-1,0,1])wng.b(q+f1,h+1.46,-d*.22,.66,.08,.92,C.metal)
   }
  }
  return wng
 }
 function fins(f,w,h,num,from=3){
  const gap=w/num
  f.glass(0,from+h/2,0,w,h,.34,C.blue)
  for(let i=0;i<=num;i++)f.b(-w/2+i*gap,from+h/2,.3,.38,h+.9,1.27,C.white)
  for(let i=0;i<Math.floor(h/.76);i++)f.b(0,from+.2+i*.76,.52,w,.15,.29,C.edge)
  f.roof(0,from+h+.5,.25,w+1,.38,2.8)
 }
 function stairCore(f,u,v,w,d,h,title){
  const c=f.move(u,v)
  c.b(0,h/2,0,w,h,d,C.white)
  c.b(w*.4,h/2+.52,0,.4,h+1.18,d+.24,C.cream)
  c.glass(w*.28,h*.47,d/2,.72,h*.83,.19,C.blue)
  c.label(title,-w*.09,h*.69,d/2+.043,Math.min(2.2,w*.39),Math.min(h*.39,8.3),'#223652')
  for(let j=2;j<h-2;j+=3.6)c.b(w*.28,j,d/2+.11,.86,.28,.23)
 }
 function teaching(){
  // Building pair next to Century Square. U-shaped wings and connecting lecture halls.
  for(let [n,x,z,sgn] of [['行敏楼',-187,110,1],['行建楼',-380,181,-1]]){
   const f=new Frame(n,x,z,.35)
   replace.add(n);f.look(.27*sgn,.54,122,10);f.clear(0,0,75,62)
   f.b(0,.1,0,63,.2,52,0xd7bca0)
   wing(f,-26*sgn,8,11,79,22,6,C.white,4)
   wing(f,4*sgn,-24,51,15,20,5,C.cream,2)
   wing(f,27*sgn,-2,16,42,20,5,C.cream,4)
   wing(f,6*sgn,19,55,16,20,5,C.cream,2)
   for(let i of [-1,0,1]){
    let q=sgn*(6.6+i*7.4)
    fins(f.move(q,27.15),6.68,15,2,3.25)
    f.b(q,20.9,26.7,.26,2.64,3.5)
   }
   let facade=f.move(-31.7*sgn,1,-sgn*PI/2)
   fins(facade.move(0,0),32,15.9,8,4)
   stairCore(f,-12*sgn,25.66,9.1,7,22.7,n)
   f.roof(6*sgn,5,29,16,.5,5,C.edge)
   for(let i of [-1,1])f.b(6*sgn+i*7.5,2.5,31,.4,5,.42)
   f.b(0,4,-3,24,8,18,C.stone)
   f.roof(0,8.1,-3,24.6,.4,18.4,C.roof)
   f.glass(0,8.4,-3,16,.35,10,0x8fb3bf,0,.5)
   for(let k=-8;k<=8;k+=4)f.b(k,8.58,-3,.24,.27,10.4,C.white)
   for(let i of [-1,1])for(let k of [-11,5])f.tree(i*15,k,2.12,C.pine,1.08,.2)
  }
  {
   const f=new Frame('学海楼',-88,77,.35)
   replace.add(f.n);f.look(.25,.51,132,10);f.clear(-3,-23,76,27);f.clear(4,15,56,62)
   wing(f,-10,-25,70,18,21.5,5,C.white,2)
   wing(f,-2,-1,15,33,18,5,C.cream,4)
   wing(f,20,6,23,21,15.7,4,C.cream,4)
   wing(f,-1,35,47,18,20.4,5,C.white,2)
   wing(f,-6,20,35,13,18,5,C.cream,2)
   for(let i of [-1,1])f.roof(i*19,21.24,35,.42,1.51,19,C.white)
   stairCore(f,18.45,35,9.85,20.63,22.7,f.n)
   let lift=f.move(9,46.1)
   lift.glass(0,10.8,0,4.15,21.6,3.65,0x739794,0,.58)
   for(let x of [-2,0,2])for(let v of [-1.8,1.8])lift.b(x,10.95,v,.19,21.9,.21,C.metal)
   for(let y=0;y<=22;y+=3.57)lift.b(0,y,0,4.45,.22,4,C.concrete)
   for(let k=0;k<5;k++){
    f.roof(-7,4.15+k*3.98,44.6,26,.3,2.43)
    f.rail(-19,45.7,5,45.7,4.31+k*3.98,.87)
   }
   for(let x of [-18,-10,-2,5])f.b(x,10,45.3,.42,20,.42,C.white)
  }
  {
   const f=new Frame('厚生楼',-134,186,.35)
   replace.add(f.n);f.look(.38,.42,114,10);f.clear(0,0,80,49)
   wing(f,0,-13.8,74,14,22.3,6,C.cream,2)
   wing(f,-25,6,20,31,23,6,C.white,4)
   wing(f,27,-.7,12,15,12,3,C.white,2)
   wing(f,8,13,54,17,13.2,3,C.white,2,true)
   stairCore(f,-29.1,18,9.2,9,24.4,f.n)
   f.b(0,12.9,21.87,48,.38,1.13)
   f.b(5,3.97,22,27,.93,.11,0xbe4e3a)
   f.glass(5,1.81,21.76,19,3.45,.34,C.blue)
   for(let j=-1;j<=1;j++)f.b(5+j*6,1.8,22.1,.47,3.74,.6)
   for(let j=0;j<7;j++)f.b(4*j-5,14.24,8,2.3,1.65,1.7,C.white)
  }
  {
   const f=new Frame('格物楼',-380,275,.35)
   replace.add(f.n);f.look(-.37,.59,127,10);f.clear(-3,1,96,47)
   wing(f,6,-16.5,74,14,21,5,C.cream,2)
   wing(f,-3,13,92,15.5,18.6,5,C.cream,2,true)
   wing(f,-35,-5,15,21,18,5,C.white,4)
   wing(f,31,-4,19,22,22,6,C.white,4)
   stairCore(f,32,17,8,10,23,f.n)
   f.roof(-5,4,23,21,.41,6)
   for(let j of [-1,1])f.b(-5+9*j,2,25.5,.4,4,.4)
   for(let j=-2;j<=2;j++)f.tree(j*6,-2,2.1,C.pine)
  }
  for(let [n,x,z,sign] of [['学明楼',-399,69,1],['学正楼',-241,14,-1]]){
   const f=new Frame(n,x,z,.35),face=f.move(36.5*sign,0,sign*PI/2)
   for(let k of [-1,1]){
    let q=face.move(9.73*k,0)
    fins(q,14.77,12.82,5,4.2)
    face.b(k*21,12,.3,3.7,24,2.7,C.white)
    face.b(k*21.6,24.5,.4,.36,3.69,3.55,C.white)
    face.b(k*19.26,13,.4,.26,24,2.3,C.white)
    for(let r=-1;r<=1;r++)face.b(k*21+1.2,10+r*4,1.7,.46,2,.16,C.blue)
   }
   face.label(n,21*sign,18.5,3.12,1.65,6.47,'#253550')
   for(let r=0;r<3;r++)f.glass(23*sign,21.2,r*10-10,5.7,.18,8.5,C.glass,0,.56)
   f.roof(-28*sign,21.19,0,10,.55,23,C.edge);f.look(sign*1.14,.58,142,9)
  }
 }
 // Preserve each surveyed outline, including inward corners between wings.
 function followOutline(name,dining){
  replace.add(name)
  const world=new Frame(name,0,0)
  for(const [,poly] of B.filter(b=>b[0]===name)){
   const next=i=>poly[(i+1)%poly.length]
   const sign=Math.sign(poly.reduce((t,[x,z],i)=>t+x*next(i)[1]-z*next(i)[0],0))
   const path=new G.Shape(poly.map(([x,z])=>new G.Vector2(x,-z)))
   const top=dining?10.38:16.45
   const solid=(y,h,c)=>{
    let g=new G.ExtrudeGeometry(path,{depth:h,bevelEnabled:false})
    g.rotateX(-PI/2);return world.mesh(g,c,0,y)
   }
   const piloti=!dining&&poly[0][0]>-210
   if(piloti){
    solid(3.54,top-3.54,C.white)
    for(const [x,z] of [[-193,-196],[-192,-203],[-191,-213],[-190,-222],[-186,-231],[-179,-239],[-176,-246],[-178,-253]]){
     world.b(x,1.78,z,6,3.54,8.31,C.stone,z< -225?-.79:-.14)
    }
   }else solid(-2.5,top+2.5,C.white)
   const roofColor=dining?0x5a5a60:C.roof,roof=solid(top,.21,mat(roofColor));snowMesh.push([roof,roofColor])
   poly.forEach(([x,z],i)=>{
    const [X,Z]=next(i),w=hypot(X-x,Z-z)
    const f=new Frame(name,(x+X)/2,(z+Z)/2,Math.atan2(sign*(Z-z),-sign*(X-x)))
    f.b(0,top+.39,0,w+.22,.58,.34,C.cream)
    if(!piloti)f.b(0,.43,0,w+.15,.86,.26,C.concrete)
    if(w<3.75||(!dining&&i===0&&x>-210))return
    const corridor=!dining&&x>-202&&x< -170&&z> -239&&i>=1&&i<=6
    const bays=Math.max(1,Math.round(w/(dining?3.75:3.32)))
    for(let j=0;j<(dining?2:4);j++){
     if(!j&&piloti)continue
     let h=dining?5.19:4.1,y=j*h+h*.53
     for(let k=0;k<bays;k++){
      let u=(k+.5)*w/bays-w/2,b=w/bays*(dining?.86:.68)
      f.glass(u,y,.09,b,dining?2.95:2.1,.18,dining?0x638994:0x65828b)
      f.b(u,y,.21,.08,dining?3:2.13,.1,C.cream)
      f.b(u,y+.57,.21,b,.09,.11,C.cream)
     }
     if(corridor&&j){
      f.roof(0,h*j,.82,w+.21,.32,2.15)
      f.b(0,h*j+.55,1.74,w+.18,.93,.22,C.white)
      f.rail(-w/2,1.74,w/2,1.74,h*j,1.2,C.dark)
     }
     if(dining)f.roof(0,(j+1)*h-.25,.27,w+.23,.43,.95,C.stone)
    }
    if(corridor||dining)for(let k=0;k<=bays;k++)f.b(k*w/bays-w/2,top/2,corridor?1.48:.31,.31,top,corridor?1.01:.62,C.white)
    if(corridor)f.roof(0,top,.91,w+.52,.35,2.4)
   })
  }
 }
 function diningHall(){
  const f=new Frame('西区食堂',-713,69,.35)
  followOutline(f.n,true)
  f.look(-.47,.51,118,6);f.clear(0,4,71,58)
  f.b(0,.12,24,60,.24,13,0xd6c3aa)
  // Two main storeys, a deep central bay and raised service rooms at the rear.
  const middle=f.move(0,18.24)
  middle.b(0,5.72,0,9.66,11.44,.93,C.cream)
  middle.glass(0,5.87,.55,6.94,9.04,.34,0x65818a)
  for(let k=-2;k<=2;k++)middle.b(k*1.54,5.56,.74,.12,9.21,.16,C.edge)
  for(let y of [4.76,7.66])middle.b(0,y,.74,7.16,.21,.16,C.cream)
  middle.roof(0,5.02,1.77,9.4,.37,3.45,C.stone)
  middle.b(0,10.51,.71,10.6,2.01,.44,C.cream)
  middle.label('西区食堂',0,10.49,.96,8.38,1.58,'#88452d',false)
  for(let j of [-1,1]){
   const q=f.move(j*18,22.88)
   q.b(0,5.13,.14,5.56,10.41,1.13,0xc2876f)
   q.glass(0,2.41,.89,4.62,4.05,.41,C.blue)
   q.glass(0,7.52,.82,3.69,3.92,.41,0x5b787e)
   for(let k=-1;k<=1;k++)q.b(k*1.36,5.11,1.15,.11,8.96,.14,C.edge)
   q.roof(0,4.83,1.91,7.7,.37,4,C.white)
   for(let k of [-1,1])q.b(k*3.45,2.42,3,.39,4.86,.39,C.stone)
   q.steps(0,5.62,7.5,4,.12,.46)
   for(let k=0;k<5;k++){
    f.b(j*(5.35+k*2.11),5.3,18.75,.24,10.6,.86,C.stone)
    f.b(j*(5.35+k*2.11),5.17,18.62,1.83,1.02,.3,0x9a6256)
   }
   const rear=f.move(j*14,-11.32)
   rear.b(0,11.67,0,14.12,2.4,7.63,C.edge)
   rear.roof(0,13.03,0,14.61,.37,8.17,C.cream)
   for(let k=-2;k<=2;k++)rear.b(k*2.26,11.7,3.9,1.64,1.41,.22,C.metal)
   rear.b(0,10.91,7.77,20.5,.55,.94,C.metal)
   for(let k=-2;k<=2;k++){
    rear.b(k*4.1,11.05,6.5,.94,.79,3.3,C.concrete)
    rear.b(k*4.1,11.31,9.6,1.54,1.21,2.16,C.edge)
    rear.b(k*4.1,11.98,9.6,1.12,.16,1.37,C.metal)
   }
   f.b(j*8.75,.32,24.1,8.6,.45,2.4,C.edge)
   for(let k=-2;k<=2;k++)f.tree(j*8.75+k*1.56,24.1,1.03,C.pine,.85,.37)
  }
 }
 function arts(){
  diningHall()
  {
   let f=new Frame('广乐楼',-185,-228,-.25)
   followOutline(f.n,false)
   f.clear(-6,0,23,91);f.clear(0,45,32,18);f.clear(-43,-23,35,72)
   let end=new Frame(f.n,-194.85,-190.7,-.243)
   end.b(0,9.92,0,13.56,13.05,.67,C.white)
   end.label('广乐楼',4.85,12.63,.396,1.78,5.83,'#193052')
   end.glass(0,1.83,.4,12.66,3.4,.18,C.blue)
   for(let j of [-1,0,1])end.b(j*5.87,1.8,.6,.54,3.65,.68)
   for(let h of [7.3,11.5]){
    end.glass(-1,h-1.3,.41,2.5,2.35,.25,C.blue)
    end.b(-1,h,1.64,5.31,.54,2.83,C.cream)
    end.b(-1,h+.71,2.94,5.43,1.21,.37,C.white)
    end.b(1.55,h+.61,1.84,.22,1,2.37,C.white)
   }
   end.move(7,-6,PI/2).roof(0,17.32,0,4.7,.39,4.5)
   for(let k=0;k<5;k++)end.b(6.82,9,-4-k*.73,.56,14.64,.18,C.white)
   view(f.n,-205,-229,.32,.63,139,8)
   // The pond reaches under the covered gallery on the eastern wing.
   const water=new Frame(f.n,0,0)
   const rim=[[-184.4,-215],[-178,-225],[-171,-231],[-166,-233],[-159,-230],[-152,-221],[-146,-214],[-145,-209],[-148,-201],[-154,-194],[-164,-189],[-171,-186],[-176,-188],[-181,-194],[-185,-199],[-186,-206]]
   const surface=water.floor(rim,.255,0x507b69)
   painted.push(surface)
   water.path(rim.map(([x,z])=>[x,.3,z]),1.05,0xbab7a8,true)
   const pad=new Frame(f.n,-183.5,-207,1.44)
   pad.b(0,.43,0,17.2,.34,11.58,C.concrete)
   pad.b(0,.61,0,16.89,.13,11.23,0x909c89)
   for(let k of [-1,1]){
    pad.b(8.4*k,.69,0,.22,.26,11.34,C.white)
    pad.b(5.8*k,2.12,-.16,.61,3.35,.61,C.white)
   }
   pad.b(0,.69,5.66,16.83,.27,.22,C.white)
   for(let i=0;i<52;i++){
    const t=i*2.4,rad=Math.sqrt(i/52)
    const x=-165+rad*13*cos(t),z=-208+rad*17*sin(t)
    for(let j=0;j<4;j++){
     const size=.53+.19*sin(j*3+i)
     water.b(x+1.19*cos(j*1.6+i),.29+.023*j,z+1.13*sin(j*1.6+i),size,.065,size*.83,t>22?0x799955:0x94a457,t+j)
    }
    if(i%6===0)water.b(x,.42,z,.32,.15,.37,0xf2b3af,t)
   }
   for(const [x,z] of [[-185,-191],[-172,-182],[-160,-187],[-150,-193],[-159,-235],[-165,-237]]){
    water.tree(x,z,3.1,0x658e48,1.36)
    for(let j=0;j<9;j++){
     const t=j*tau/9
     water.b(x+2.7*sin(t),3.5+cos(4*t),z+2.7*cos(t),.33,4.1,.22,0x84a350,t)
    }
   }
   // Light service screens and roof joints follow the curved outer wall.
   const galleryWing=B.find(([n,p])=>n===f.n&&p[0][0]>-210)[1]
   for(let j=1;j<=6;j++){
    const [x,z]=galleryWing[j],[X,Z]=galleryWing[j+1]
    const q=new Frame(f.n,(x+X)/2,(z+Z)/2,Math.atan2(z-Z,X-x))
    const length=hypot(X-x,Z-z)
    q.b(0,16.83,-1.6,length,.27,.18,C.metal)
    for(let u=-length/2+1.35;u<length/2;u+=3.32){
     q.b(u,14.44,.67,.17,5.7,1.38,C.cream)
     if(j!==5)for(let y of [6.65,10.71,14.77]){
      q.b(u,y,1.33,1.06,.6,.58,C.edge)
      q.b(u,y,1.65,.57,.39,.07,C.metal)
     }
    }
   }
   // Small sculpture stands around the entrance.
   let court=f.move(-2,44)
   court.b(0,.15,0,22,.26,9,0xdac7b0)
   for(let i of [-1,1]){
    court.b(i*7,.71,.3,6.6,1,2,C.concrete)
    for(let k=-1;k<=1;k++){
     let u=i*7+k*2.17
     court.drum(u,1.85,0,.51,.72,1.49,0x976d4d,7)
     court.mesh(new G.IcosahedronGeometry(.53),0x956646,u,2.83,0)
    }
   }
  }
  {
   const f=new Frame('原美楼',-170,-122,.69)
   replace.add(f.n)
   f.clear(-5,2,84,33);f.look(.25,.47,118,8)
   for(let j=0;j<6;j++){
    let u=-34+j*8.45,v=-2+j*3
    f.b(u,8,v,8.65,16,19.4,C.white);f.roof(u,16.2,v,8.8,.47,19.92,C.cream)
    for(let y of [2.3,6.3,10.3,14.3]){
     f.glass(u,y,v,7.4,1.78,19.62,C.blue)
     for(let k=-1;k<=1;k++)f.b(u+k*2.14,y,v+9.86,.11,1.88,.14)
    }
   }
   wing(f.move(-30,-24,.34),0,0,13,37,15.8,4,C.white,4)
   wing(f,32,2,18,40,16,4,C.white,4)
   wing(f,22,13,31,19,16,4,C.cream,2)
   f.b(29,16.5,21,13,5,4,C.white)
   f.label(f.n,31.75,15.4,23.06,1.88,6.33,'#2d2a29')
   for(let i of [7,22])f.b(i,18.66,21.65,.67,5,.72,C.white)
   f.b(14.5,21.2,21.65,15.6,.72,.8,C.white)
   for(let i=7;i<=22;i+=3.75)f.b(i,21.2,13.45,.47,.6,17,C.cream)
   for(let i=0;i<=12;i++){
    let q=-1.35+i*.14
    f.b(30+11*cos(q),8,11*sin(q)-7,1.81,16,.45,C.white,PI*.5-q)
   }
   f.clear(29,6,32,57)
   for(let j=0;j<6;j++){
    const q=f.move(-34+j*8.45,-2+j*3)
    for(let k of [-1,1]){
     q.b(k*4.12,8.61,9.83,.3,16.83,.48,C.cream)
     for(let y of [3.41,7.41,11.41,15.41])q.b(0,y,k*9.93,8.51,.19,.49,C.cream)
    }
    q.b(0,16.62,9.61,8.57,.42,.29,C.edge)
    q.b(0,16.48,0,7.93,.12,18.61,0xa1a6a0)
    for(let i=-2;i<=2;i++)q.b(i*1.64,16.6,0,.057,.07,18.4,0x838f91)
   }
   f.glass(14.5,9.18,22.67,13.94,12.67,.33,0x6c8c93)
   for(let i=0;i<10;i++)f.b(8.23+i*1.39,9.41,22.95,.14,12.86,.19,C.white)
   for(let y of [3.2,7.3,11.4,15.46])f.b(14.5,y,23.06,14.8,.21,.66,C.cream)
   for(let i=0;i<6;i++)f.b(14.5,.091*i+.09,26.1-i*.45,14.5,.18*i+.18,.49,C.edge)
   f.roof(14.5,4.56,24.23,15,.41,3.51)
   for(let i of [7.6,21.4])f.b(i,2.23,25.57,.4,4.46,.4,C.white)
   for(let i=0;i<8;i++)f.b(7.9+i*1.88,20.93,21.67,.11,.39,.98,C.metal)
  }
 }
 function geography(){
  const f=new Frame('行远楼 地理科学学院',109,-1345,0)
  f.look(.3,.54,146,12);replace.add(f.n);f.clear(0,0,109,60)
  wing(f,0,-17,102,18,22,5,C.white,2,true)
  wing(f,10,18,67,26,22,5,C.cream,2,true)
  wing(f,-9,-.8,22,13,21.4,5,C.white,2)
  wing(f,-39,-4,25,14,21.4,5,C.white,2)
  f.b(10,24,17,56,3,21,C.glass)
  for(let j of [-1,1]){
   f.b(10+32*j,14.5,19,3.4,29,23,C.white)
   f.b(10+26*j,13,29,2.7,26,6,C.white)
  }
  for(let j=-3;j<=3;j++){
   f.b(10+j*7.3,25.2,27,.45,4,.67)
   f.b(10+j*7.3,28.5,17,.39,.34,23,C.metal)
  }
  const canopy=new G.Shape([[-23,6],[43,6],[43,32],[-23,32]].map(([x,z])=>new G.Vector2(x,-z)))
  const hole=new G.Path();hole.absellipse(10,-18,21,9.9,0,tau,false,0);canopy.holes.push(hole)
  const geo=new G.ExtrudeGeometry(canopy,{depth:1,bevelEnabled:false});geo.rotateX(-PI/2)
  f.mesh(geo,C.white,0,28.25,0)
  f.b(10,28.7,18,44,.38,.42,C.metal)
  f.b(41,14.5,31.68,6.5,29,1.15,C.cream);f.label('行远楼',41,20,32.3,1.89,7.7,'#223248')
 }

 function library(){
  const f=new Frame('敬文图书馆',-359,-96,.35)
  replace.add(f.n);f.clear(0,-4,158,66);f.look(.13,.35,196,17)
  const stone=0xf2ebe0,linen=0xe2dfd4,green=0x6d8d91
  // Readable full-height side wings under two outboard-rising roof plates.
  for(let k of [-1,1]){
   let u=k*51
   f.b(u,15.4,0,40,30.8,18,stone)
   f.b(u,31.8,0,37,2.2,16.7,C.glass)
   f.b(k*31.1,17,-.3,6,34,19,C.white)
   for(let h=4.5;h<31;h+=3.58)f.b(k*31.5,h,9.32,2.4,.45,.18,C.metal)
   // Local facade depth changes from the forward reading bay to the narrow end.
   for(let face of [-1,1]){
    for(let j=0;j<8;j++){
     const y=2.15+3.7*j
     for(let m=0;m<12;m++){
      let q=k*(35.4+3.01*m)
      f.glass(q,y,face*9.05,2.46,2.12,.24,(j+m)%3===1?0x68858e:0x7896a0,0,.8)
      f.b(q,y,face*9.19,.064,2.14,.07,C.edge)
     }
     f.b(k*51.85,y-1.19,face*9.26,36.1,.23,.49,C.edge)
    }
    for(let m=0;m<=9;m++){
     let a=k*(43.45+2.85*m)
     f.b(a,20,face*9.5,.34,20.9,1.47,C.white)
     f.beam(a,29.9,face*9.6,a,32.3,face*11.5,.19,C.edge)
    }
    f.b(k*56.2,9.39,face*9.32,26,.78,1.45,stone)
    f.b(k*56.2,30.65,face*9.53,26,.55,2.66,stone)
   }
   for(let y=2.25;y<31;y+=3.74){
    f.glass(k*71.08,y,-1,.31,2.47,14.8,C.glass)
    f.b(k*71.24,y-1.27,-1,.4,.25,15.05,C.edge)
   }
   for(let v=-8;v<=7;v+=3)f.b(k*71.4,16,v,.51,31,.28,stone)
   f.b(k*38.87,20.06,10.52,9.67,21.14,4.6,linen)
   for(let j=0;j<6;j++){
    const y=11.37+j*3.43
    f.glass(k*38.87,y,11.23,9.94,2.56,3.89,green,0,1.05)
    f.b(k*38.87,y+1.32,11.39,10.12,.19,4.61,stone)
    for(let q=-2;q<=2;q++)f.b(k*38.87+q*1.8,y,13.22,.083,2.58,.15,C.metal)
   }
   for(let q=0;q<13;q++){
    let a=32+q*3.32
    f.b(k*a,32.42,0,.3,4.65,18,C.cream)
    f.beam(k*a,32.3,8.75,k*(a+1),34.1+(a-25)*.099,11.8,.17,C.edge)
   }
   const h=u=>34.12+(u-26)*.103
   const plate=[[26,h(26)],[72,h(72)],[72,h(72)+.98],[26,h(26)+.98]].map(([a,y])=>[k*a,y])
   const top=f.shape(plate,0,27,0xe7e8df)
   top.material=mat(0xe7e8df);snowMesh.push([top,0xe7e8df])
   for(let v of [-13.3,13.3]){
    f.beam(k*26,h(26),v,k*82,h(82),v,.61,0x88959b)
    f.beam(k*26,h(26)+.99,v,k*82,h(82)+.99,v,.23,0x99a4a9)
   }
   for(let a=72;a<=82;a+=2)f.b(k*a,h(a)+.44,0,.49,.93,26.85,C.edge)
   for(let v of [-11.8,0,11.8])f.beam(k*71,h(71)+.26,v,k*82,h(82)+.26,v,.56,C.metal)
   for(let i=0;i<6;i++)for(let v of [-3.8,0,3.8]){
    let a=57+i*1.93
    f.roof(k*a,h(a)+1.19,v,1.72,.23,3.48,0x72868c)
   }
   for(let j of [-1,1])f.b(k*63,2,j*4,5,4,3)
  }
  // Central skybridge, covered entry and broad stair.
  f.b(0,5.75,-5,58,11.5,20,C.cream)
  f.b(0,17.26,-1,59,11.52,21,C.edge)
  for(let j=0;j<3;j++){
   let y=13.16+3.48*j
   f.glass(0,y,9.81,57.8,2.94,1.35,0x7d9eaa,0,1.13)
   f.b(0,y-1.59,10.2,58.22,.41,2,stone)
   for(let a=-28;a<=28;a+=2.1)f.b(a,y,10.56,.082,2.94,.23,C.metal)
   f.b(0,y+.18,10.54,57.9,.12,.29,C.edge)
  }
  f.b(0,22.25,9.6,58,.54,2.8,stone)
  for(let i=-27;i<=27;i+=3){
   f.b(i,24.11,-.2,.21,2.9,.22,C.metal)
   f.b(i,25.55,4.2,.28,.42,12,C.metal)
  }
  f.b(0,25.55,10.1,56,.44,.36,C.metal)
  f.glass(0,7.47,5.25,29,7.86,.69,C.blue,0,1.8)
  f.glass(0,8.34,5.77,10.3,4.1,.49,0x44646d,0,1.95)
  for(let u of [-10,-5,0,5,10])f.b(u,7.42,6.03,.47,7.87,.19,stone)
  for(let j of [-1,1]){
   for(let q=1;q<=3;q++)f.glass(j*(15+q*3.67),6.7,5.06,2.8,2,.22,C.blue)
   f.b(j*29,3.65,12,42,.67,12,C.cream)
   for(let q=1;q<=6;q++)f.b(j*(6+q*7),1.8,16,.45,3.68,.58,C.white)
   f.rail(j*10,17.96,j*49,17.96,3.97,1.02)
   f.b(j*11,4.03,9.5,6,1,7,C.edge)
  }
  for(let i=0;i<34;i++){
   let v=30-.625*i,w=i<16?22:15
   f.b(0,.097*(i+1),v,w,.194*(i+1),.65,i%2?0xd8c9b5:0xe2d5c0)
   if(i%4==0)for(let j of [-1,0,1])f.b(j*w*.48,.194*i+.67,v,.085,1.17,.1,C.dark)
  }
  for(let j of [-1,0,1]){
   f.beam(j*10.56,1.34,30,j*10.56,4.35,20.65,.11,C.dark)
   f.beam(j*7.2,4.37,20.6,j*7.2,7.89,9.35,.11,C.dark)
  }
  f.b(0,6.35,7.53,15,.5,4.51,C.stone)
  // A landscaped terrace faces the hill on the north side.
  f.b(0,4.23,-19,78,8.46,19,C.cream)
  f.glass(0,4.23,-28.56,19,7.55,.35,C.sea)
  f.glass(0,10.26,-16.93,27,3.55,12,0x72999d)
  for(let j=-6;j<=6;j++)f.b(j*2.11,12,-16.9,.12,.23,12,C.metal)
  for(let k of [-1,1]){
   f.b(24.25*k,8.59,-19,28,.24,16,0x88a56d)
   for(let i=0;i<7;i++){
    f.tree((13+i*3.52)*k,-24,1.4,C.pine,1.12,8.67)
    f.glass((13+i*3.52)*k,4.47,-28.59,2.57,6.73,.25,C.glass)
   }
   f.b(k*10,4.74,-30.55,3,9.5,5,C.white)
  }
  f.roof(0,9.65,-30.7,23.1,.5,4.93)
  // Glazed enclosure above the stair, set back from the main facade.
  for(let z of [-3,1.1,5.2,9.3])f.b(0,25.74,z,53,.29,.3,C.white)
  for(let u=-22;u<=22;u+=5.5){
   f.b(u,24.37,8.31,.36,3.05,.38,C.cream)
   f.b(u,25.97,3.1,.34,.25,13.1,C.white)
  }
  for(let j of [-1,1]){
   for(let k=0;k<12;k++)f.b(j*(35.5+2.95*k),31.5,9.57,.29,2.46,.47,C.cream)
   // Recessed forecourt strips to either side of the lower stairs.
   const bay=f.move(j*17.56,23.84)
   bay.b(0,.26,0,11.4,.3,11.81,C.concrete)
   bay.b(0,.432,0,10.9,.12,11.29,0x608481)
   for(let k of [-1,1]){
    bay.b(5.53*k,.557,0,.27,.21,11.7,C.stone)
    bay.b(0,.557,5.72*k,11.3,.21,.22,C.stone)
   }
   for(let u of [-3.8,3.8])for(let v of [-4.3,0,4.3]){
    bay.b(u,.73,v,1.69,.5,1.73,0xba9c80)
    bay.tree(u,v,.83,C.pine,.78,.83)
   }
   for(let i=0;i<9;i++)f.b(j*(13.6+4.01*i),4.03,12,.067,.08,11.63,0xb8aa97)
   for(let k=0;k<7;k++)f.tree(j*(54.43+3.6*k),22.25,3.22+.61*cos(k),0x406b49,1.16)
  }
  f.b(0,.11,31,81,.22,14,0xd9b09b)
  f.b(0,.97,35,33,1.94,1.26,0x9b9589)
  f.label('敬文图书馆',0,1.09,35.7,18.8,1.73,'#f5edda',false,0,true)
  for(let j of [-1,1])for(let i=2;i<6;i++){
   const u=j*(18+i*4.44)
   f.tree(u,32.2,1.62,0x608a4e,.92)
   f.tree(u,23,2.27,0x56804e,.95)
  }
 }

 function gym(){
  // The courtyard and track elevations of the sports centre are different.
  const f=new Frame('西区体育馆',-749,353,1.925-PI)
  replace.add(f.n);f.look(-.24,.31,235,15);f.clear(0,0,171,104)
  f.b(0,1,0,143,2,78,C.concrete)
  f.b(0,2,0,145,.24,79,C.edge)
  for(let k of [-1,1]){
   const u=40*k
   f.b(u,12.5,0,58,21,70,C.cream)
   f.b(u,23.41,0,56,1.1,68,C.edge)
   for(let i=0;i<=8;i++)for(let j=0;j<3;j++){
    let x=u-21+i*5.22,y=j*4.12+6.05
    f.glass(x,y,0,2.41,3,70.37,C.blue,0,.69)
    for(let s1 of [-1,1]){
     f.b(x,y,35.26*s1,.1,3,.125,C.edge)
     f.b(x,y+.56,35.26*s1,2.47,.11,.11,C.white)
    }
   }
   for(let v=-29;v<=29;v+=5.8){
    f.glass(k*69,6.3,v,.45,3.6,2.74,C.blue)
    f.glass(k*11,20.3,v,.38,1.2,2.03,C.blue)
    f.b(k*10.6,3.83,v,.9,3.6,.42)
    f.glass(k*11,7.7,v,.39,1.71,1.63,C.blue)
    f.b(k*69.41,5.2,v+.8,.86,6.1,.29,C.white)
   }
   // Curved butterfly roof with braced overhang and raised upper clerestory.
   const h=(x,v)=>26.3+.00082*v*v+.00062*x*x+(k>0?1.34:0)
   let verts=[],order=[]
   for(let i=0;i<=16;i++)for(let j=0;j<=24;j++){
    let x=(10+4.4*i)*k,v=j*4-48
    verts.push(x,h(x,v),v)
    if(i!==16&&j!==24){let n=i*25+j;order.push(n,n+1,n+25,n+1,n+26,n+25)}
   }
   const g=new G.BufferGeometry();g.setAttribute('position',new G.Float32BufferAttribute(verts,3));g.setIndex(order);g.computeVertexNormals()
   let roof=f.mesh(g,mat(C.cream));snowMesh.push([roof,C.cream])
   for(let s1 of [-1,1]){
    for(let j=0;j<16;j++){
     let p=10+j*4.4,q=p+4.4
     f.beam(p*k,h(p,48)-.36,s1*48,q*k,h(q,48)-.36,s1*48,.75,C.edge)
    }
    for(let i=-24;i<=24;i+=6){
     let x=u+i
     for(let q of [-3,3])f.beam(x,22.45,34.9*s1,x+q,h(x+q,43)-.3,43*s1,.31,C.white)
     f.beam(x,22.5,35*s1,x,h(x,35),35*s1,.26,C.white)
    }
   }
   for(let v=-48;v<48;v+=4){
    for(let p of [10,80.4])f.beam(k*p,h(p,v)-.32,v,k*p,h(p,v+4)-.32,v+4,.77,C.edge)
    if(v%8===0)f.beam(k*69,22.4,v*.73,k*77,h(77,v)-.33,v,.32,C.white)
   }
   for(let v of [-42,42])f.beam(k*14,h(14,v)-.35,v,k*78,h(78,v)-.35,v,.26,C.concrete)
   f.b(u,h(u,0),-3,51,6.2,51,C.white)
   f.glass(u,h(u,0)+2.44,-3,51.16,1.1,51.16,C.metal,0,.8)
   f.roof(u,h(u,0)+3.28,-3,52.6,.58,52.5,C.stone)
  }
  for(let sign of [-1,1]){
   for(let i=0;i<10;i++){
    const z=-32.4+i*7.2
    f.b(sign*10.72,12.1,z,.68,20.19,.74,C.white)
    f.b(sign*10.31,3.79,z,.51,3.68,.77,C.concrete)
    f.beam(sign*10.24,17.84,z,sign*6.14,26.23,z,.32,C.white)
    f.beam(sign*10.24,20.27,z,sign*7.14,26.23,z+3.06,.21,C.edge)
    f.glass(sign*10.95,12.19,z+2.14,.36,2.69,2.21,C.blue)
    f.b(sign*10.74,12.43,z+2.14,.12,.12,2.31,C.edge)
   }
   for(let y of [5.7,9.42,14.19,22.64])f.b(10.68*sign,y,0,.82,.22,69,C.edge)
   for(let j of [-1,1])for(let x of [1.94,7.22]){
    f.beam(j*x,2.26,39.56*sign,j*x,.24,47.36*sign,.11,C.metal)
    for(let i=0;i<4;i++)f.b(j*x,2.84-i*.47,(39.7+i*1.88)*sign,.085,1.24,.085,C.metal)
    f.beam(j*x,3.43,39.56*sign,j*x,1.39,47.36*sign,.11,C.metal)
   }
  }
  for(let i=0;i<2;i++)f.beam(-10,26.45,i?39:-39,10,27.76,i?39:-39,.45,C.metal)
  for(let k=-39;k<=39;k+=3){
   f.beam(-10,26.45,k,10,27.76,k,.48,C.metal)
   if(k%9===0)for(let j of [-1,1])f.beam(11*j,22.8,k,5*j,26.86,k,.27,C.white)
  }
  f.glass(0,26.34,0,21.68,.23,78,0xadc3c6,0,.54)
  for(let k of [-1,1])for(let i=-5;i<=5;i++){
   let x=40*k+i*4.8
   f.b(x,33.02+(k>0?1.34:0),-3,.085,.06,51,0xb7afa4)
  }
  for(let v=-24;v<=24;v+=12){
   for(let q of [-1,1]){
    f.b(q*2.5,2.38,v,4.52,.4,4.67,C.concrete)
    const skylight=f.mesh(new G.CylinderGeometry(1.04,2.76,1.57,4),0x63949b,q*2.5,3.29,v,PI/4)
    f.b(q*2.5,4.07,v,1.65,.17,1.65,C.dark)
    for(let k of [-1,1])for(let l of [-1,1])f.beam(q*2.5+k*1.9,2.6,v+l*1.9,q*2.5+k*.7,4.04,v+l*.7,.12,C.dark)
   }
  }
  for(let side of [-1,1]){
   f.steps(0,47*side,20,9,.23,.85*side)
   for(let i of [-1,1])f.beam(i*10,3.05,39.5*side,i*10,1.08,47*side,.2,C.metal)
   f.b(40,16.38,39*side,52,8.5,9)
   f.glass(40,16.6,43.6*side,51,3.6,.4,C.glass)
   for(let i=16;i<66;i+=2.81)f.b(i,16.51,43.92*side,.18,4.2,.28)
   // Slanted soffit below the projecting gallery.
   f.move(40,0,PI/2).shape([[35*side,5.8],[43.45*side,12.16],[35*side,12.16]],0,51,C.edge)
   for(let i=15;i<68;i+=7)f.b(i,6.84,36.5*side,.55,9.5,.6,C.cream)
   f.b(13,13,37.4*side,4.34,24,5.49,C.metal)
   for(let k=1;k<26;k+=4)f.b(13,k,37.4*side,4.76,.52,5.99,C.white)
   for(let j of [-1,1])f.b(13+2.13*j,12.9,40.22*side,.26,23,.46,C.white)
  }
  f.b(-15,12.5,35.55,7.15,21.7,2.4,C.cream)
  f.label('体育中心',-15,13,36.84,3.47,15.22,'#54493c')
  const back=f.move(-40,-35.6,PI)
  for(let i of [-1,1])fins(back.move(i*12,0),20.64,15.63,5,5.34)
  f.move(69.31,0,PI/2).label('体育中心',0,17,.21,26,4.07,'#3e4748',false)
 }
 function concert(){
  let f=new Frame('音乐厅',-244,-183,.35)
  f.look(.24,.46,77,7);f.clear(0,1,43,46);replace.add(f.n)
  f.drum(0,.25,0,19.6,19.6,.48,C.concrete,64)
  f.drum(-1.9,3.5,0,16.4,16.4,6.32,C.blue,64)
  f.drum(-1.9,8.25,0,16.78,16.78,4.18,C.white,64)
  f.drum(-1.9,10.43,0,16.22,16.22,.29,0x86827d,64)
  f.drum(-1.9,12.22,0,12.91,12.91,3.91,C.cream,64)
  let roof=f.drum(-1.9,14.22,0,12.4,12.4,.16,mat(0x716961),64)
  snowMesh.push([roof,0x716961])
  for(let i=0;i<32;i++){
   let a=i*tau/32
   let w=f.move(-1.9+16.35*sin(a),16.35*cos(a),a)
   w.b(0,3.4,.04,.44,6.5,.6,C.white)
   w.b(0,10.64,-.05,3.28,.34,.42,C.cream)
   w.glass(1.6,3.52,-.05,2.86,5.33,.21,C.sea,0,1)
   if(i%4==0)f.b(-1.9+14.55*sin(a),10.68,14.55*cos(a),.36,.52,3.6,C.edge,a)
  }
  for(let i=-6;i<=8;i++){
   let t=.136*i+1.28
   f.b(17.31*sin(t),6.17,17.31*cos(t),2.7,8.31,3.9,C.white,t)
   f.b(18.93*sin(t),10.54,18.93*cos(t),2.7,.43,.4,C.white,t)
  }
  f.b(2,5.18,-15.5,14,10.36,7.6,C.white)
  f.roof(2,10.48,-15.5,14.45,.24,8.6,C.roof)
  f.b(-1.9,.49,18.15,8,.23,4.9,C.edge)
 }

 function moreDetails(){
  let f=new Frame('美术学院',-29,-256,.35)
  replace.add(f.n);wing(f,0,-1,24.8,22.7,9.73,2,C.white,2)
  f.look(-.09,.34,61,6)
  f.clear(0,16,44,24)
  f.b(0,4.52,10.93,25,9.04,1.04,C.white)
  for(let j of [2.42,6.7]){
   f.glass(0,j,11.6,24,2.34,.4,C.blue)
   for(let x=-12;x<=12;x+=1.5)f.b(x,j,11.88,.12,2.46,.15)
   f.b(0,j+.68,11.88,24,.12,.14)
  }
  f.b(6,2.53,13.7,8.8,5.06,3,0xb8462b)
  f.glass(6,1.93,15.28,6.75,3.8,.22,0x38565a)
  f.b(6,1.89,15.42,.1,3.72,.09,C.metal)
  f.b(4,9.26,11.44,17,2.76,.27,C.white)
  f.label('美术学院',8,9.91,11.61,6.8,1.24,'#1a3746',false)
  f.label('美术与设计实验教学示范中心',4,8.75,11.61,14.2,.84,'#1a3746',false)
  f.b(0,.16,15,29,.27,8,0xe3cfb3)
  f=new Frame('天工楼',-580,-1320,0)
  f.look(.11,.34,105,9)
  f.clear(0,12,40,29)
  stairCore(f,-6,.64,10,7.1,22,'天工楼')
  f.b(4,15,3,11.1,10,1.8,C.white)
  for(let j=0;j<4;j++){
   f.glass(4,6+j*3.57,4.1,10.2,2.79,.4,0x588893)
   f.b(4,6+j*3.57,4.39,.3,2.76,.3)
  }
  f.roof(4,4.48,5.9,13,.45,5.3)
  f.glass(4,2.13,4,9,4.13,.18,C.blue)
  f.steps(4,10,11,4,.19,.52)
  for(let k of [1,-1])for(let j=0;j<4;j++)f.tree(4+k*12,9+j*3,1.35,C.pine)
  // The two south-facing wings of dormitory 16 have continuous balcony rails.
  for(let [x,z] of [[-814,101],[-804,131]]){
   let dorm=new Frame('16栋',x,z,.35)
   dorm.clear(0,1,69,10)
   for(let j=0;j<6;j++){
    let h=.32+3.63*j
    dorm.roof(0,h,1.35,66.8,.28,2.49,C.edge)
    dorm.b(0,h+.67,2.45,66.8,1.04,.21,C.cream)
    dorm.b(0,h+1.22,2.45,66.8,.1,.17,C.dark)
    for(let k=-7;k<=7;k++){
     dorm.b(k*4.4,h+2.3,.66,1.13,.73,.62,C.concrete)
     dorm.b(k*4.4,h+2.3,1,.86,.49,.07,C.metal)
    }
   }
   for(let i=0;i<16;i++)dorm.b((i-7.5)*4.39,11.36,1.09,.22,22.61,3.14,C.white)
   dorm.b(0,22.17,1,67,.39,3.19,C.white)
   dorm.label('16',33.63,11.7,-4,3,2.14,'#254054',false,PI/2)
  }
  view('16栋',-807,114,.83,.46,121,10)
  // Planted roundels and radial joints in the plaza tiles.
  f=new Frame('世纪广场',...axis(0,246),.35)
  for(let i=0;i<=20;i++){
   const a=PI*i/20
   for(let k=0;k<3;k++){
    const p=19+k*3,r=p+3,y=.82-k*.17
    f.beam(p*cos(a),y,-p*sin(a),r*cos(a),y,-r*sin(a),.093,0x8d897f)
   }
  }
  f.b(0,1.16,1,10,.32,3.2,0xbe8170)
  for(let k=-1;k<=1;k++)f.b(3.7*k,6.8,1,.1,11,.1,C.metal)
  for(let side of [-1,1]){
   f.b(side*17.55,1.15,33,2,.28,48,0x795748)
   for(let k=0;k<24;k++)f.b(side*17.55,1.53,10+k*2,1.66,.63,1.89,0x668643)
  }
  for(let r of [20.6,23.6,26.2]){
   let pts=[]
   for(let i=0;i<=54;i++){
    let a=PI*i/54
    pts.push([r*cos(a),.51+(28-r)*.062,-r*sin(a)])
   }
   f.path(pts,.24,0xb29e87)
  }
  for(let j of [-1,1]){
   f.drum(j*15.9,1.36,-2.96,3.87,3.74,.76,C.white)
   f.drum(j*15.9,1.8,-2.96,3.5,3.57,.34,0xd68446)
   f.drum(j*15.9,2.08,-2.96,2.54,2.94,.36,0xb74936)
   f.drum(j*15.9,2.32,-2.96,1.32,1.92,.38,0xe99749)
   for(let i=0;i<5;i++){
    let a=(i+1)*.22
    f.tree(j*31*cos(a),-31*sin(a),1.54,0x60964e)
   }
   for(let i=0;i<16;i++)f.b(j*18.4,1.04,10+i*3.04,1.91,.18,2.64,0xbca98a)
   {
    let bed=f.move(j*27,111)
    bed.b(0,.2,0,32,.4,23,0x779955)
    for(let q=0;q<5;q++)bed.tree(-12+q*6,-8,1.73,C.pine,1.21,.38)
   }
  }

  for(let u of [-1,1])for(let i=0;i<3;i++)f.lamp(u*29,10+i*19,1)
  // Photo-based roof frames and floor joints at the library forecourt.
  const q=new Frame('敬文广场',...axis(0,0),.35)
  for(let i=0;i<3;i++){
   q.b(0,.174,51+i*3,25-5*i,.07,.24,0xb48369)
   q.b(0,.174,72-i*3,25-5*i,.07,.24,0xb48369)
   for(let k of [-1,1])q.b(k*(12.5-i*2.5),.174,61.5,.24,.07,21.13-6*i,0xb48369)
  }
  // Plane tree promenade and planted edging make the open grass legible.
  for(let side of [-1,1])for(let i=0;i<10;i++){
   q.tree(side*37,42+5.1*i,1.6,0x5a8b48,.88,.13)
   if(i%3===0)q.lamp(side*33,44+i*5,.18)
  }
 }

 // North sector: local +v is the approach from Gate 8.
 function northCampus(){
  const entry=new Frame('8号门',-617,-1248,-.99)
  replace.add(entry.n);entry.look(.18,.48,94,4);entry.clear(0,-37,46,154)
  entry.b(0,.18,-37,36,.32,151,0x91928e)
  for(let k of [-1,1]){
   const booth=entry.move(k*18,0)
   booth.b(0,2.55,0,9,5,11,C.white)
   booth.glass(0,2.55,0,9.15,2.7,11.2,C.blue)
   booth.roof(0,5.32,0,11.5,.52,13.5)
   for(let u of [-4,4])booth.b(u,2.6,5.6,.45,5.2,.45)
   entry.b(8*k,1.24,0,11,.15,.18,C.white)
   for(let j=0;j<6;j++)entry.b(k*(3+j*1.8),1.24,.12,.68,.15,.09,0xbe513c)
   for(let j=0;j<11;j++){
    entry.tree(k*18,-19-j*8,3.9,0x538453)
    entry.b(k*10,.37,-19-j*8,.15,.03,3.5,C.white)
   }
   for(let i=-5;i<=5;i++){
    let a=i*3,b=10-Math.abs(a)*.57
    entry.beam(a-b,.38,12-k*b,a+b,.38,12+k*b,.095,0xffdd76)
   }
  }
  entry.b(0,.61,-59,10,.59,76,C.edge)
  entry.b(0,.95,-59,9.4,.14,75,0x739c4b)
  for(let i=0;i<15;i++)entry.tree(Math.sin(i)*2,-24-i*4.8,1.66,0x56804b,.86,1)
  entry.b(0,.62,0,6,.59,7,0x759c53)
  entry.shape([[-2.7,.9],[2.7,.9],[2.45,2.43],[.67,2.82],[-2.49,2.37]],2,1.07,C.stone)
  entry.label('南京师范大学',0,1.81,2.59,4.3,.82,'#a06a2a',false)
  const hall=new Frame('新北区大礼堂',-509,-1236,-.592)
  replace.add(hall.n);hall.look(-1.85,.64,119,12);hall.clear(0,0,53,73)
  hall.drum(0,10,-8,22.6,22.6,22,C.white,64)
  hall.drum(0,21.2,-8,22.8,22.8,.54,C.edge,64)
  hall.drum(0,21.67,-8,20,20,.53,0x98b3c4,64)
  hall.drum(0,22,-8,19.65,19.65,.24,0xb5c7d4,64)
  wing(hall,0,14,39,29,24,5,C.white,4)
  hall.roof(0,24.8,14,38,.32,28,0x797976)
  for(let i=-4;i<=4;i++)hall.b(4*i,25,14,.1,.22,28,C.dark)
  for(let i=-3;i<=3;i++)hall.b(0,25,14+i*4,38,.22,.12,C.dark)
  for(let k of [-1,1])hall.b(k*15,10.7,29,6,22,4,C.white)
  for(let i=-16;i<=16;i++){
   let a=PI+i*.095,q=hall.move(22.55*sin(a),-8+22.55*cos(a),a)
   if(i> -1&&i<12){
    q.glass(0,3.51,0,2.14,5.75,.35,C.blue)
    q.b(0,3.34,.37,.27,6.65,.63,C.white)
    q.roof(0,6.74,1.05,2.73,.43,3.11)
    q.steps(0,4.82,2.68,7,.15,.55)
   }
   for(let h of [9,13,17])if(i%5!==0)q.glass(0,h,0,.89,1.05,.28,C.blue)
   q.b(0,21.9,0,2.33,.9,.26,C.white)
  }
  const lib=new Frame('生地图书馆（南师大档案馆）',-469,-1347,-.99)
  replace.add(lib.n);lib.look(.17,.37,113,12);lib.clear(0,0,74,55)
  wing(lib,0,-6,61,31,23,5,C.cream,4)
  wing(lib.move(-23,-10,-.58),-3,-1,34,25,20,5,C.white,4)
  lib.b(0,.12,21,71,.25,28,C.concrete)
  for(let i=-13;i<=13;i++){
   let u=i*2.21,v=13-u*u*.004
   const bay=lib.move(u,v,.008*u)
   bay.glass(0,12,-2,2.33,21,4.4,C.blue)
   for(let k of [-1,1])bay.b(k*.51,13,.46,.31,18,1.1,0x895e46)
   for(let y of [5,9,13,17,21])bay.b(0,y,.23,2.26,.22,.4,C.edge)
   if(i%3===0)bay.b(0,15,.99,.73,20.8,1.23,C.white)
   bay.roof(0,25.4,-1,2.5,.62,6.1)
  }
  lib.roof(-12,5.15,16,28,.5,7,C.metal)
  lib.steps(-12,21,29,6,.16,.48)
 }
 northCampus()
 {
  const f=new Frame('芳菲楼',-61,154,.35)
  replace.add(f.n);f.look(-.28,.32,82,7);f.clear(0,3,53,55)
  wing(f,4,-6,35,17,14,3,C.white,4)
  wing(f,-7,9,15,22,14,3,C.white,4)
  f.b(-7,7,20,15,14,.55,C.white)
  f.label('芳菲楼',-5,10.45,20.33,1.58,5.18)
  f.b(8,.2,14,16,.38,24,C.edge)
  f.glass(8,3,2.73,12,5.5,.51,C.blue)
  f.roof(8,5.74,15,12,.62,26,C.white)
  for(let i of [-1,1])for(let j=0;j<4;j++)f.b(8+5.6*i,2.9,5+j*7,.58,5.8,.62,C.white)
  f.steps(8,29,12,5,.15,.6)
  for(let i of [-11,-7,-3])f.tree(i,24,1.96,C.pine,1.24)
 }
 {
  const f=new Frame('启明楼',-459,-1423,-.035)
  replace.add(f.n);f.look(.68,.68,115,9);f.clear(0,3,83,52)
  wing(f,0,0,70,28,18,5,C.white,4,true)
  f.b(26,9,14.2,9,18,.82,C.white)
  f.label('启明楼',26,12,14.67,2,7.3)
  f.glass(0,11,15,18,22,3.1,0xa4bcc2)
  for(let i=-4;i<=4;i++)f.b(i*2.22,11,16.74,.34,22,.54,i===0?0xaa483d:C.metal)
  for(let i=0;i<=5;i++)f.b(0,i*4.4,16.72,18,.19,.32,C.edge)
  f.glass(0,2,16.94,14,4,.16,C.blue)
  f.roof(0,4.3,18,17,.26,4)
  f.b(0,.1,22,48,.2,13,C.concrete)
  for(let i of [-20,-13,13,20])f.tree(i,23,3.5)
 }
 teaching();arts();geography();library();gym();concert();moreDetails()
 // Details read from the entrance, rear and side surveys. Local metres.
 function refinements(){
  function planter(f,u,v,w,depth){
   let q=f.move(u,v)
   q.b(0,.32,0,w,.51,depth,C.concrete)
   q.b(0,.56,0,w-.31,.18,depth-.31,0x736450)
   for(let k=0;k<Math.floor(w/1.26);k++){
    const x=-w*.5+.73+k*1.26
    q.tree(x,0,.66+.09*sin(k*37),k%4===1?0x883e42:0x558042,.78,.48)
    for(let j=-1;j<=1;j++)q.b(x+.32*j,1+.12*cos(k+j),depth*.36,.22,.21,.24,k%3?0xc4827a:0xead19a,k)
   }
  }
  function condenser(f,x,y,z){
   const q=f.move(x,z)
   q.b(0,y,0,.94,.65,.51,0xd9d5c8)
   q.b(-.13,y,.26,.52,.48,.04,0x697476)
   for(let j=-1;j<=1;j++)q.b(-.13,y+j*.12,.29,.51,.035,.045,0xbac1bd)
   q.b(.26,y,.28,.105,.33,.06,C.metal)
  }
  const lib=new Frame('敬文图书馆',-359,-96,.35)
  for(let k of [-1,1]){
   // Outboard truss, skylight returns and double shell of reading rooms.
   for(let j=0;j<5;j++){
    const x=72+2*j,y=34.12+(x-26)*.103
    lib.beam(k*x,y+.44,-12.92,k*x,y+.44,12.92,.27,0x737f80)
    for(let z of [-12.9,12.9])lib.beam(k*x,y,z,k*(x+2),y+1.16,z,.15,C.white)
   }
   for(let j=0;j<9;j++){
    const x=k*(44.6+2.96*j)
    lib.b(x,20.1,10.38,.13,20.5,.14,C.stone)
    for(let i=0;i<6;i++){
     const y=10.36+i*3.5
     lib.b(x,y,10.04,2.86,.115,1.65,0xe6e1d6)
     lib.b(x,y+.66,10.84,2.87,.086,.078,C.metal)
     lib.b(x,y+.34,10.84,.073,.64,.075,C.metal)
    }
    lib.beam(x,30.6,9.7,x,32.4,12.9,.13,C.white)
   }
   for(let j=0;j<9;j++){
    const u=k*(33.65+1.24*j)
    lib.b(u,20,13.41,.091,21.04,.21,C.white)
   }
   for(let j=0;j<18;j++)lib.b(38.8*k,10.1+j*1.14,13.48,10.3,.071,.22,0x9ba5a1)
   for(let j=0;j<6;j++)lib.b(k*(8.4+j*2.52),7.42,5.74,.095,7.8,.3,C.edge)
   for(let j=0;j<3;j++){
    const u=k*(9.84+j*6.29)
    lib.b(u,4.86,18,.24,1.63,.28,C.metal)
    lib.glass(u,5.85,18,.44,.55,.44,0xffefcf,0,1.75)
    lib.b(u,6.17,18,.58,.14,.58,C.dark)
   }
   planter(lib,k*30,25.6,12,2.41)
   for(let j=0;j<6;j++)lib.tree(k*(48+j*4.65),16,2.69+.28*sin(j),0x3d664a,1.29)
   for(let z of [21,29]){
    lib.b(10.97*k,z===21?1.77:.56,z,1.12,z===21?3.54:1.12,1.27,C.concrete)
    lib.roof(10.97*k,z===21?3.62:1.19,z,1.42,.16,1.53,C.stone)
   }
  }
  for(let j=-8;j<=8;j++){
   const u=j*3.24
   lib.b(u,17.23,10.7,.116,10.66,.29,C.white)
   lib.b(u,23.12,8.33,.22,.41,5.63,C.concrete)
  }
  for(let y of [12.55,16,19.45])lib.b(0,y,10.84,57,.11,.46,C.cream)
  // Recessed art school entrance, external services and narrow colour strip.
  const art=new Frame('美术学院',-29,-256,.35)
  for(let j=0;j<10;j++)art.b(11.34,.73+j*.88,11.69,.83,.8,.18,[0x7aa69a,0x9f585a,0xb89364,0x667a94][j%4])
  art.b(6,4.95,14.65,9.36,.39,2.21,0xb24b39)
  for(let j=0;j<6;j++)art.b(6,.065+j*.066,18.1-j*.44,8.5,.13+j*.132,.45,0xb5b0a5)
  for(let i of [-9.4,-6.9,-3.6,-1.2])condenser(art,i,4.04,12.26)
  for(let x of [-11.7,-5.7,.3])art.b(x,2.4,12.26,.47,4.76,1.08,C.white)
  art.rail(-12,11.38,11.6,11.38,9.14,.96,C.metal)
  const hall=new Frame('音乐厅',-244,-183,.35)
  for(let i=-9;i<=9;i++){
   const a=.099*i,q=hall.move(-1.9+16.74*sin(a),16.74*cos(a),a)
   q.b(0,7.86,0,.065,3.56,.106,0xdcd8ce)
   q.b(0,6.46,.04,1.74,.108,.19,C.concrete)
   if(i%2===0)q.tree(0,3.69,1.62,0x547441,1.12)
  }
  // Steel lattice below the paired sweeping roof shells.
  const gym=new Frame('西区体育馆',-749,353,1.925-PI)
  for(let k of [-1,1]){
   const H=(x,z)=>26.3+.00082*z*z+.00062*x*x+(k>0?1.34:0)
   for(let j=0;j<13;j++){
    const x=k*(11+j*5.62)
    for(let v=-48;v<48;v+=12)gym.beam(x,H(x,v)+.047,v,x,H(x,v+12)+.047,v+12,.126,0xc0bcb2)
    for(let side of [-1,1]){
     const z=side*43.3
     gym.beam(x,H(x,z)-.52,z,x,22.7,side*34.81,.23,C.white)
     gym.beam(x,H(x,z)-.55,z,x+2.74*k,23.52,side*38.22,.17,C.white)
     gym.beam(x,23.52,side*38.22,x+2.74*k,23.52,side*38.22,.19,C.white)
    }
   }
   for(let i=0;i<17;i++){
    const x=15.7+i*3.03
    gym.beam(x,5.93,35.12*k,x,12.21,43.57*k,.086,0x9e9c98)
    gym.b(x,18.93,43.84*k,.15,1.23,1.17,C.white)
   }
   for(let j=1;j<6;j++){
    gym.b(40,5.92+j*1.05,(35.13+j*1.41)*k,50.7,.102,.096,0xb3aea2)
    gym.b(40,14.23+j*1.18,43.66*k,52,.114,.36,C.cream)
   }
   for(let j of [-1,1])gym.b(13+j*1.78,13.21,40.31*k,.21,22.66,.26,0x656f72)
   for(let j=0;j<8;j++)gym.b(13,3.62+2.76*j,40.32*k,3.4,.19,.18,C.cream)
   if(k===1){
    planter(gym,28,49,16.5,2.73);planter(gym,56,49,15.76,2.73)
    for(let x of [19,24,31,48,53,57,63]){
     const y=6.1+.76*cos(x)
     gym.b(x,y*.5,51,.39,y,.39,0x816349)
     for(let i=0;i<9;i++){
      const a=i*tau/9,r=2.31+.52*cos(i)
      gym.beam(x,y,51,x+sin(a)*r,y+1.24,51+cos(a)*r,.46,0x51783e,.29)
      gym.beam(x+sin(a)*r,y+1.24,51+cos(a)*r,x+sin(a)*r*1.55,y+.31,51+cos(a)*r*1.55,.52,0x45663d,.24)
     }
    }
   }
  }
  const music=new Frame('广乐楼',-185.0,-207.4,1.431)
  for(let j=0;j<6;j++){
   const u=-6.17+j*3.42
   for(let y of [5.4,9.5,13.6])music.b(u,y,1.64,.105,2.52,.106,C.metal)
  }
  // Low hedges and stone borders under the avenue's mature canopy.
  const plaza=new Frame('敬文广场',-359,-96,.35)
  for(let side of [-1,1]){
   for(let j=0;j<5;j++){
    const q=plaza.move(side*37,43+j*12,PI/2)
    planter(q,0,0,9,1.95)
    plaza.lamp(side*35,42+j*12)
   }
   for(let j=0;j<9;j++)plaza.tree(side*(22+2.31*sin(j)),116+j*6.31,2.38+.58*cos(j),0x64834c,1.33)
   for(let j=0;j<5;j++)plaza.tree(side*(3.02+j*3.41),75.2,1.18,0x924b4a,.92,.47)
   for(let j=0;j<7;j++)plaza.b(side*18,.36,125+j*6.74,.61,.39,6.61,C.edge)
  }
 }
 refinements()

 const joists=new G.InstancedMesh(new G.BoxGeometry(),mat('white'),ribs.length)
 ribs.forEach(([m,c],i)=>{joists.setMatrixAt(i,m);joists.setColorAt(i,new G.Color(c))})
 s.add(joists)
 let virtual=new G.OrthographicCamera();const target=new G.WebGLRenderTarget(768,512,{minFilter:G.LinearFilter,magFilter:G.LinearFilter})
 const water=lakeFX[0],mirrorUniforms=water.material.uniforms
 mirrorUniforms.mirror.value=target.texture
 
 const inView=new G.Frustum(),matrix=new G.Matrix4()
 function renderLake(){
  cam.updateMatrixWorld()
  inView.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const on=span<650&&inView.intersectsObject(water)&&tilt<1.23&&!dragging
  mirrorUniforms.reflecting.value=on?1:0
  if(!on)return
  if(virtual.type!==cam.type)virtual=cam.clone();virtual.copy(cam);virtual.position.y=.42-cam.position.y
  // Reflect an off-axis portrait viewport about its own vertical midpoint.
  if(virtual.view?.enabled){virtual.view.offsetY*=-1;virtual.updateProjectionMatrix()}
  virtual.lookAt(X,.42-targetY,Z);virtual.updateMatrixWorld()
  const old=s.background;s.background=null
  for(let o of lakeFX)o.visible=false
  for(let obj of sceneGround.flat)obj.visible=false;plane.visible=false; r.setRenderTarget(target);r.render(s,virtual);r.setRenderTarget(null)
  for(let obj of sceneGround.flat)obj.visible=true;plane.visible=true;for(let o of lakeFX)o.visible=true
  s.background=old
 }
 function lighting(night,season,evening=0){
  const ice=season===3
  mirrorUniforms.dim.value=1-night*.83-evening*.26
  mirrorUniforms.soft.value=ice?1:0
  for(let [j,c,k] of panes){
   let color=new G.Color(c)
   if((night>0||evening>0)&&k>0&&((j*721)%19>8||k>1)){
    color.lerp(new G.Color((j%7===2&&k<1.2)?0xb4e3ff:0xffc274).multiplyScalar(k*(j%4*.94+2.86)),night+evening*.23)
   }
   structures.setColorAt(j,color)
  }
  for(let [j,col] of snow)structures.setColorAt(j,new G.Color(ice?0xf4faff:col))
  for(let [mesh,col] of snowMesh)mesh.material.color.set(ice?0xf5fbff:col)
  for(let [obj,bright] of litSigns)obj.material.color.setScalar(1+night*(bright?.7:-.55))
  structures.invalidate()
 }
 function clear(x,z){
  let [u,v]=local(x,z)
  if(abs(u)<43&&v>15&&v<376||abs(u)<130&&v>188&&v<211)return true
  const [a,b]=newFrameSlope.here(x,z)
  if(b>0&&hypot(a,b)<77)return true
  for(let [f,w,d] of clearings){
   let dx=x-f.x,dz=z-f.z
   if(abs(dx*f.c-dz*f.s)<w&&abs(dx*f.s+dz*f.c)<d)return true
  }
  return false
 }
 const newFrameSlope=new Frame('',...Geo.stage,-1.08)
 return {views,replace,roads,clear,lighting,renderLake,panes,snow,joists,ribsID,painted,litSigns}
}

