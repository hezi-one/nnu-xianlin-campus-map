// Heights in metres relative to Caiyue Lake. Grade developed terraces separately.
function makeRelief(){
 const N=400,step=2600/N,g=new G.PlaneGeometry(2600,2600,N,N),p=g.attributes.position
 const clamp=(x,n)=>Math.max(0,Math.min(n,x))
 function sample(arr,n,x,z){
  x=clamp(x,n-.0001);z=clamp(z,n-.0001)
  let i=Math.floor(x),j=Math.floor(z),k=i+j*(n+1),u=x-i,v=z-j
  return (arr[k]*(1-u)+arr[k+1]*u)*(1-v)+(arr[k+n+1]*(1-u)+arr[k+n+2]*u)*v
 }
 let data=new Float32Array(p.count)
 for(let i=0;i<p.count;i++)data[i]=sample(heights,100,i%401/4,Math.floor(i/401)/4)/10
 const base=(x,z)=>sample(data,N,(x+2000)/step,(z+1860)/step)
 function grade(x,z,a,w,d,h,fade=24){
  let r=Math.hypot(w,d)/2+fade,c=Math.cos(a),s=Math.sin(a)
  for(let j=clamp(Math.floor((z+1860-r)/step),N);j<=clamp((z+1860+r)/step,N);j++)
  for(let i=clamp(Math.floor((x+2000-r)/step),N);i<=clamp((x+2000+r)/step,N);i++){
   let dx=i*step-2000-x,dz=j*step-1860-z
   let t=clamp(Math.max(Math.abs(dx*c-dz*s)-w/2,Math.abs(dx*s+dz*c)-d/2)/fade,1)
   let k=j*401+i;data[k]=h+(data[k]-h)*t*t*(3-2*t)
  }
 }
 const pads=B.filter(([n])=>!site.replace.has(n)).map(([n,poly])=>{
  let xx=poly.map(q=>q[0]),zz=poly.map(q=>q[1]),x=(Math.min(...xx)+Math.max(...xx))/2,z=(Math.min(...zz)+Math.max(...zz))/2
  return [x,z,0,Math.max(...xx)-Math.min(...xx)+8,Math.max(...zz)-Math.min(...zz)+8,base(x,z),17]
 })
 for(let pad of pads)grade(...pad)
 for(let [n,,poly] of Geo.pitches){
  let [a,b,c]=poly,x=(a[0]+c[0])/2,z=(a[1]+c[1])/2
  const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  grade(x,z,Math.atan2(a[1]-b[1],b[0]-a[0]),len(a,b)+15,len(b,c)+15,base(x,z))
 }
 for(let [x,z,a,w,d,h] of [
 [-617,-1248,-.99,54,96,-1],[-566,-1281,-.99,49,118,-1],[-509,-1236,-.592,62,77,-1],[-469,-1347,-.99,99,89,-1],
 [-61,154,.35,54,63,-4],[-459,-1423,0,82,57,-1],[-749,353,.35,120,184,-5],[-807,114,.35,84,65,-3],[-60,-165,.35,118,95,-5],[6,10,.334,110,166,-7.3],
 [-713,69,.35,79,59,-3],[-207,-236,-.25,106,112,4],[-170,-122,.69,103,96,1],[-244,-183,.35,56,54,5],[-168,-209,0,51,54,4],
 [-184,-538,-1.08,199,273,0],[-234,-599,.555,144,130,0],[-109,-659,-.5,67,54,0],[-331,-473,-1.08,146,104,0],
 [-187,110,.35,83,99,-3],[-380,181,.35,83,99,-3],[-88,77,.35,98,107,-4],[-134,186,.35,92,65,-6],[-380,275,.35,113,63,-6],
 [-643,330,.344,111,192,-5],[-812,220,.35,101,117,-3],[-100,-903,-.1,285,57,-2],[-46,-899,0,74,187,-2],
 [-407,-239,.35,47,49,22],[-359,-96,.35,181,78,1],
 [...axis(0,110),.35,269,174,1],[...axis(0,269),.35,88,109,-5],[-229,285,.35,90,109,-7]
 ])grade(x,z,a,w,d,h)
 for(const [name,,p] of Geo.pitches){
  let [a,b,c]=p,x=(a[0]+c[0])/2,z=(a[1]+c[1])/2
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  grade(x,z,Math.atan2(a[1]-b[1],b[0]-a[0]),dist(a,b)+11,dist(b,c)+11,base(x,z),8)
 }
 for(let i=0;i<p.count;i++)p.setZ(i,data[i])
 g.computeVertexNormals()
 // One shared vertex buffer, independent bounds for camera and shadow culling.
 const tile=40
 for(let row=0;row<N;row+=tile)for(let col=0;col<N;col+=tile){
  const part=new G.BufferGeometry(),bounds=new G.Box3(),indices=[],pt=new G.Vector3()
  for(const [key,attr] of Object.entries(g.attributes))part.setAttribute(key,attr)
  for(let j=0;j<=tile;j++)for(let i=0;i<=tile;i++){
   const k=(row+j)*(N+1)+col+i
   bounds.expandByPoint(pt.fromBufferAttribute(p,k))
   if(i<tile&&j<tile)indices.push(k,k+N+1,k+1,k+N+1,k+N+2,k+1)
  }
  part.setIndex(indices);part.boundingBox=bounds;part.boundingSphere=bounds.getBoundingSphere(new G.Sphere())
  const mesh=new G.Mesh(part,plane.material);mesh.receiveShadow=true;plane.add(mesh)
 }
 return (x,z)=>{
  const u=clamp((x+2000)/step,N-.0001),v=clamp((z+1860)/step,N-.0001)
  const i=Math.floor(u),j=Math.floor(v),k=i*1+j*401,a=u-i,b=v-j
  return a+b<=1?data[k]*(1-a-b)+data[k+1]*a+data[k+401]*b:
    data[k+402]*(a+b-1)+data[k+1]*(1-b)+data[k+401]*(1-a)
 }
}
const terraceNames=new Set(['学正楼','学明楼'])
function altitude(n,x,z){
 if(terraceNames.has(n))return 4.2
 if(['仙林宾馆','采月湖(情人湖)','音乐台','德风园书房','起霞坡（情人坡）'].includes(n))return 0
 if(['世纪广场','喷泉'].includes(n))return -5
 if(['敬文图书馆','敬文广场','人物石刻','敬文鼎'].includes(n))return 1
 const spec=site.views[n]
 return spec?landY(spec.x,spec.z):landY(x,z)
}
function settle(){
 for(const [i,b] of boxes.entries())b[1]+=fixed.get(b)??altitude(namesByBox[i],b[0],b[2])
 for(const b of windows)b[1]+=fixed.get(b)??landY(b[0],b[2])
 for(const b of leaves)b[1]+=fixed.get(b)??landY(b[0],b[2])
 for(let o of s.children){
  if(!o.isMesh||o===plane||o===site.joists)continue
  const {x,z}=o.position
  o.position.y+=fixed.get(o)??altitude(o.name||'喷泉',x,z)
 }
 let matrix=new G.Matrix4()
 site.ribsID.forEach((n,i)=>{
  site.joists.getMatrixAt(i,matrix)
  const a=matrix.elements;a[13]+=altitude(n,a[12],a[14]);site.joists.setMatrixAt(i,matrix)
 })
}
