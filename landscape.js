// Spatial batches keep closeups cheap. Local instance IDs map back to the original records.
function cityBatch(items,geo,m,size=155){
 const cells=new Map(),slot=[],pieces=[],obj=new THREE.Object3D()
 for(let i=0;i<items.length;i++){
  const [x,,z]=items[i],id=Math.floor(x/size)+'|'+Math.floor(z/size)
  if(!cells.has(id))cells.set(id,[])
  cells.get(id).push(i)
 }
 const group=new THREE.Group()
 for(let ids of cells.values()){
  const piece=new THREE.InstancedMesh(geo,m,ids.length)
  ids.forEach((id,j)=>{
   const [x,y,z,w,h,d,angle,c]=items[id]
   obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.y=angle;obj.updateMatrix()
   piece.setMatrixAt(j,obj.matrix);piece.setColorAt(j,new THREE.Color(c))
   slot[id]=[piece,j]
  })
  piece.userData.instanceIDs=ids;piece.computeBoundingSphere();group.add(piece);pieces.push(piece)
 }
 s.add(group)
 return {group,pieces,material:m,
  setColorAt(i,c){let [piece,j]=slot[i];piece.setColorAt(j,c)},
  setVisibleAt(i,show){
   const [piece,j]=slot[i]
   // Translate only the instance in question. The original bounds stay valid.
   piece.instanceMatrix.array[16*j+13]=show?items[i][1]:-110
   piece.instanceMatrix.needsUpdate=true
  },
  invalidate(){for(let p of pieces)p.instanceColor.needsUpdate=true},
  region(x,z,radius){return pieces.filter(p=>Math.hypot(x-p.boundingSphere.center.x,z-p.boundingSphere.center.z)<p.boundingSphere.radius+radius)}
 }
}
function forestGeometry(){
 const pts=[],rgb=[]
 function crown(x,y,z,a,b,c,turn,tone){
  let g=new G.IcosahedronGeometry(1,y===.17?1:0)
  g.rotateY(turn);g.rotateZ(turn*.27);g.scale(a,b,c);g.translate(x,y,z)
  const p=g.attributes.position
  for(let j=0;j<p.count;j++){
   let Y=p.getY(j)
   const rough=1+.11*Math.sin(16*p.getX(j)+5*Y)*Math.cos(11*p.getZ(j)-Y)
   p.setX(j,p.getX(j)*rough);p.setZ(j,p.getZ(j)*rough)
   pts.push(p.getX(j),Y,p.getZ(j))
   let v=tone*(.82+.25*Y)
   rgb.push(v,v*1.018,v*(1-Y*.09))
  }
 }
 crown(.06,.17,-.08,.79,.82,.78,.4,1.08)
 crown(-.37,.44,.18,.5,.54,.49,-1.41,1.09)
 crown(.41,.37,-.22,.49,.54,.54,2.23,1.05)
 crown(-.39,-.12,.29,.62,.61,.63,1.33,.97)
 crown(.43,-.2,.19,.58,.59,.66,-1.12,.94)
 crown(.01,-.2,-.44,.65,.62,.59,1.7,.89)
 const g=new G.BufferGeometry()
 g.setAttribute('position',new G.Float32BufferAttribute(pts,3))
 g.setAttribute('color',new G.Float32BufferAttribute(rgb,3))
 g.computeVertexNormals()
 const n=g.attributes.normal,point=g.attributes.position
 for(let j=0;j<n.count;j++){
  const dir=new G.Vector3().fromBufferAttribute(n,j).multiplyScalar(.27).add(new G.Vector3().fromBufferAttribute(point,j)).normalize()
  n.setXYZ(j,dir.x,dir.y,dir.z)
 }
 return g
}
function landscape(){
 const paths=[],roadPaint=[],winter={value:0},autumn={value:0}
 // Grass only is dyed. Water, paved plazas and buildings retain their own palette.
 const randomMap=new Uint8Array(256*256)
 let noiseState=302
 for(let i=0;i<randomMap.length;i++){noiseState=(noiseState*16807)%2147483647;randomMap[i]=noiseState%256}
 const grain=new G.DataTexture(randomMap,256,256,G.RedFormat)
 grain.wrapS=grain.wrapT=G.RepeatWrapping;grain.magFilter=G.LinearFilter;grain.minFilter=G.LinearMipmapLinearFilter
 grain.generateMipmaps=true;grain.needsUpdate=true
 plane.material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{grain:{value:grain},ice:winter,fall:autumn})
  shader.fragmentShader='uniform sampler2D grain;uniform float ice;uniform float fall;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float shrub=smoothstep(.035,.16,diffuseColor.g-diffuseColor.b);
   float grains=texture2D(grain,vMapUv*31.).r-.5;
   float var1=texture2D(grain,vMapUv*.74).r-.5;
   float var2=texture2D(grain,vMapUv*.235).r-.5;
   diffuseColor.rgb*=mix(vec3(1.),vec3(.82,.86,.79),shrub);
   diffuseColor.rgb*=1.+grains*.17+(var1*.24+var2*.32)*shrub;
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.2,.86,.83),fall*shrub);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.884,.92)+grains*.043+var2*.10,ice*(.2+.76*shrub));
  `)
 }
 // Individual steps follow the surveyed relief behind Jingwen Library. Rise varies
 // with the slope, while every tread stays level across its width.
 function summitWalk(){
  const name='逐日塔登山步道',height=v=>landY(...axis(2.6,v))
  const stone=(u,v,top,w,h,d,color)=>{
   const [x,z]=axis(u,v)
   namesByBox[boxes.length]=name
   box(x,top-h*.5,z,w,h,d,.35,color)
  }
  let start=-114,i=0
  while(start< -45){
   const y=height(start)
   let end=start+.29
   while(end-start<1.12&&y-height(end)<.16)end+=.04
   end=Math.min(end,-45)
   const middle=(start+end)/2,depth=end-start
   const upper=Math.max(y,height(middle),height(end))+.17,deep=Math.max(1,upper-height(end)+.45)
   stone(2.6,middle,upper,3.3,deep,depth+.017,i%2?0xc1b9aa:0xddd6c8)
   for(const k of [-1,1])stone(2.6+k*1.63,middle,upper+.095,.21,deep+.1,depth+.035,0xb7ad9e)
   start=end;i++
  }
  for(let k of [-1,1])for(let j=-112;j<=-51;j+=15.1){
   const u=2.6+2.16*k,h=landY(...axis(u,j))
   stone(u,j,h+.62,.21,.79,.21,0x62665e)
   stone(u,j,h+.71,.26,.11,.26,0xffe3aa)
  }
 }
 summitWalk()
 const groups=new Map()
 // Joined ribbon meshes remove the staircase pixels from close-up road edges.
 function band(points,w,y,color){
  if(!groups.has(color))groups.set(color,{points:[],indices:[]})
  let {points:v,indices}=groups.get(color)
  const steps=[points[0]]
  for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[X,Z]=points[i],n=Math.ceil(Math.hypot(X-x,Z-z)/4)
   for(let j=1;j<=n;j++)steps.push([x+(X-x)*j/n,z+(Z-z)*j/n])
  }
  points=steps
  const d=points.map(([x,z],i)=>{
   let [X,Z]=points[(i+1)%points.length],h=Math.hypot(X-x,Z-z)||1
   return [(Z-z)/h,(x-X)/h]
  })
  let previous
  for(let j=0;j<points.length;j++){
   let [x,z]=points[j],p=d[j?j-1:0],q=d[j===points.length-1?j-1:j]
   let m=Math.max(.61,1+p[0]*q[0]+p[1]*q[1]),dx=(p[0]+q[0])*w*.5/m,dz=(p[1]+q[1])*w*.5/m
   const i=v.length/3
   v.push(x-dx,y,z-dz,x+dx,y,z+dz)
   if(j)indices.push(previous,i,previous+1,previous+1,i,i+1)
   previous=i
   if(!j||j===points.length-1){
    const k=v.length/3
    v.push(x,y,z)
    for(let a=0;a<=14;a++){
     v.push(x+w*.5*Math.sin(a*Math.PI/7),y,z+w*.5*Math.cos(a*Math.PI/7))
     if(a)indices.push(k,k+a,k+a+1)
    }
   }
  }
 }
 for(let [size,pts] of site.roads){
  let a=pts.filter(([x,z],j)=>!j||x!==pts[j-1][0]||z!==pts[j-1][1])
  if(a.length<2)continue
  if(size===3||a[0][0]===-410.3&&a[0][1]===-208.1){band(a,3.8,.019,0xe4d9bb);continue}
  const divided=size===17&&a.every(([x,z])=>z< -865&&z> -951&&x<50)&&Math.abs(a[0][0]-a[a.length-1][0])>50
  const width=divided?11.2:size
  band(a,width+(divided?1.7:3),.032,0xeae5cd)
  band(a,width,.056,0xafb0a6)
  if(size===17){
   if(!divided)band(a,.16,.075,0xffedb0)
   for(let j=1;j<a.length;j++){
    const [x,z]=a[j-1],[X,Z]=a[j]
    let h=Math.hypot(x-X,z-Z)
    if(h<10)continue
    const dx=(X-x)/h,dz=(Z-z)/h
    for(let u=3;u<h-3;u+=8)for(let k of divided?[-1.85,1.85]:[-4,4]){
     let i=roadPaint.length
     roadPaint.push([x+dx*u+dz*k,.079,z+dz*u-dx*k,3.4,.012,.12,-Math.atan2(dz,dx),0xf8efd5])
    }
   }
  }
 }
 // Central reservation and street trees along the two lanes of Xuelin Road.
 band([[-229,-918.4],[-109,-905],[16,-892.9]],2.3,.12,0x809758)
 for(let k=-14;k<=14;k++)roadPaint.push([11-k*.092,.085,-893.5+k*.925,4.1,.022,.43,-.098,0xfffae5])
 for(let [color,{points,indices}] of groups){
  for(let k=0;k<points.length;k+=3)points[k+1]+=landY(points[k],points[k+2])+.095
  const g=new G.BufferGeometry()
  g.setAttribute('position',new G.Float32BufferAttribute(points,3));g.setIndex(indices)
  const norm=new Float32Array(points.length)
  for(let i=1;i<norm.length;i+=3)norm[i]=1
  g.setAttribute('normal',new G.BufferAttribute(norm,3))
  let m=mat(color);m.shadowSide=G.FrontSide
  const o=new G.Mesh(g,m);o.userData.color=color;o.receiveShadow=true;paths.push(o);s.add(o)
 }
 for(let b of roadPaint)b[1]+=landY(b[0],b[2])+.12
 const striping=cityBatch(roadPaint,new G.BoxGeometry(),mat(0xffffff),420)
 const outside=new G.Mesh(new G.PlaneGeometry(24000,24000),mat(0xdfe6da))
 outside.rotation.x=-Math.PI/2;outside.position.y=-20;s.add(outside)
 // Dimensional trees on individual paths plus woodland. Seeded for repeatable layout.
 const colors=[
  [0x456844,0x73935a,0xa6ac68,0x365e4c,0x919953,0x829759,0x618267,0xa3b469,0x749150,0x496e45],
  [0x9d5c30,0xd98432,0xecaf39,0x497350,0xb64e31,0xe0a02f,0x648254,0xbc7b32,0xbd993a,0xd49e4e],
  [0xa4bf67,0x76ac58,0xb9c87d,0x487c64,0xf4c5c4,0x90c074,0x639350,0xacc661,0xe89b9a,0x7f9e55],
  [0xbfd3cf,0xcbdcdc,0xabc5c3,0x467366,0xdce7e7,0xd3ddda,0x719789,0xb5c9c6,0xd7e2e0,0x7e9c94]]
 const baseCount=leaves.length
 function addTree(x,z,q,avenue){
  if(site.clear(x,z))return
  let h=q*(avenue?1.24:.81+rand()*.32),w=q*(avenue?1.04:.74+rand()*.27)
  const wooded=(z< -135&&x< -477||z< -686&&z> -1000)
  if(!wooded&&!avenue){h*=.78;w*=.99}
  if(h>4.65&&!wooded){h*=.84;w*=1.03}
  const angle=rand()*6.28
  if(angle<.94){w*=.79;h*=1.19}
  const tint=colors[0][Math.floor(rand()*10)]
  box(x,h*.61,z,w*.162,h*1.19,w*.156,angle,0x765842)
  leaves.push([x,h*1.51,z,w,h*.92,w*.88,angle,tint])
 }
 for(let x=-187;x<=11;x+=8.3)for(let side of [-1,1]){
  const z=-899+(x+46)*.098+side*17.7
  addTree(x,z,3.41+.4*Math.cos(x),true)
 }
 // Dense groves frame the long stair, with a clearing at the top of the hill.
 for(let u=-93;u<95;u+=5.8)for(let v=-195;v< -53;v+=6.2){
  const dx=u+rand()*4.6,dz=v+rand()*4.9
  if(Math.hypot(dx-4,dz+151)<19||Math.abs(dx-2.6)<4.2||Math.abs(dz+123)<6||Math.abs(dx+10)<3.4)continue
  if(Math.abs(dx)>56&&dz> -89)continue
  const [x,z]=axis(dx,dz)
  if(x>-327&&z>-275)continue
  addTree(x,z,3.56+rand()*2.75,false)
 }
 for(let q of T){
  addTree(...q,false)
  const [x,z,radius]=q
  if(radius>3.2&&z< -145&&x< -465&&x> -940&&z> -820){
   const a=x*2.31+z
   addTree(x+4.25*Math.cos(a),z+4.25*Math.sin(a),radius*.76,false)
  }
 }
 for(let q of Geo.avenueTrees)addTree(...q,true)
 for(let i=baseCount;i<leaves.length;i++){
  const t=leaves[i],h=landY(t[0],t[2]);t[1]+=h;boxes[boxes.length-leaves.length+i][1]+=h
 }
 const trees=cityBatch(leaves,forestGeometry(),new G.MeshLambertMaterial({vertexColors:true}),182)
 // Read the actual view corridor. Only foreground foliage between the lens and
 // the subject can be suppressed. Map views, background canopy and shrubs stay.
 const trunkID=new Map()
 boxes.forEach(([x,,z,,,,,color],i)=>{
  if([0x765842,0x806047,0x826245,0x83664c].includes(color))trunkID.set(x+'|'+z,i)
 })
 const stems=leaves.map(([x,,z])=>trunkID.get(x+'|'+z))
 let skipped=new Set(),dirty=false
 function sightline(distance,visibleWidth){
  const close=cam.isPerspectiveCamera&&tilt<.32&&distance<260
  if(!close&&!skipped.size&&!dirty)return
  const masked=new Set()
  if(close){
   const a=Math.sin(angle),c=Math.cos(angle),length=distance*Math.cos(tilt)
   for(let j=0;j<leaves.length;j++){
    const [x,y,z,w,h]=leaves[j],dx=x-X,dz=z-Z
    const towards=dx*a+dz*c,near=length-towards
    if(towards<Math.max(.6,length*.068)||near< -w||w<1.42&&near>7)continue
    const off=Math.abs(dx*c-dz*a)
    if(off>w+Math.min(24,.36*visibleWidth)*Math.max(.04,near/length))continue
    const sight=targetY+towards*Math.tan(tilt)
    if(y+h*1.09<sight-Math.max(.8,Math.min(10,.21*visibleWidth)*near/length))continue
    masked.add(j)
   }
  }
  const update=(j,visible)=>{
   trees.setVisibleAt(j,visible)
   if(stems[j]!==undefined)structures.setVisibleAt(stems[j],visible)
   dirty=true
  }
  for(let j of skipped)if(!masked.has(j))update(j,true)
  for(let j of masked)if(!skipped.has(j))update(j,false)
  skipped=masked
  if(dirty&&!dragging){dirty=false;r.shadowMap.needsUpdate=true}
 }
 function seasonChange(k){
  winter.value=+(k===3);autumn.value=+(k===1)
  for(let [j,tree] of leaves.entries()){
   let primary=tree[7],i=Math.abs(Math.floor(tree[0]*16.7+tree[2]*4.61))%10
   let c=k===0?primary:colors[k][i]
   if(j<baseCount&&tree[3]<2&&k!==3)c=primary
   if(k===3&&tree[3]<2)c=0x79988a
   trees.setColorAt(j,new G.Color(c))
  }
  for(let o of paths)o.material.color.set(o.userData.color).lerp(new G.Color(0xeef5f5),winter.value*.28)
  trees.invalidate()
 }
 const flat=[outside,...paths,...striping.pieces]
 return {seasonChange,sightline,trees,flat,paths}
}

