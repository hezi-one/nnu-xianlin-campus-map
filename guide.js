// Interaction is event-driven. A still miniature uses no requestAnimationFrame loop.
const points=['敬文图书馆','采月湖','1号主校门','逐日塔','西区体育馆','北区田径场','新北食堂','德风园书房','东区运动场','学正楼','西区食堂','学明楼','起霞坡','行远楼','原美楼','广乐楼','学海楼','东区食堂','厚生楼','行建楼','行敏楼','东区球场','音乐厅','仙林宾馆','西区田径场','天工楼','北区食堂','南区食堂','校医院','音乐台','喷泉','世纪广场','敬文鼎','格物楼','敬文广场','化成楼','美术学院','学思楼','西区球场','学林恒力桥','逐日塔登山步道','西区大活','16栋','植物园']
const nicknames={'学正楼':'学政楼','1号主校门':'1号门 一号门 正门 南门 主校门','2号门':'二号门','4号门':'四号门','8号门':'八号门','南师大老北门（6号门）':'六号门 北门','16栋':'西苑16栋 西区16栋','西区体育馆':'体育中心 体育馆','逐日塔（阳光塔）':'逐日塔 阳光塔','敬文图书馆':'图书馆 敬图','采月湖(情人湖)':'采月湖 情人湖 湖畔','起霞坡（情人坡）':'起霞坡 情人坡 大草坪','音乐台':'水上舞台','人物石刻':'校训石','喷泉':'世纪广场喷泉','东区运动场':'东区田径场 东操 足球场','西区田径场':'西操 蓝色跑道','西区球场':'西苑球场 西区篮球场 西区网球场','学林恒力桥':'三江北路 学林路 恒力桥','东区球场':'东区网球场 东区篮球场 东区球场','西区大活':'大学生活动中心','行远楼 地理科学学院':'地科院 行远楼','美术学院':'美术与设计实验教学示范中心','德风园书房':'湖畔书店 德风书房 书店 咖啡','新北区大礼堂':'礼堂 大礼堂 新北礼堂','生地图书馆（南师大档案馆）':'档案馆 生地图书馆 新北图书馆'}
const pretty=n=>n.replace('西区体育馆','体育中心').replace('行远楼 地理科学学院','行远楼').replace('1号主校门','1号门').replace('采月湖(情人湖)','采月湖').replace('起霞坡（情人坡）','起霞坡').replace('逐日塔（阳光塔）','逐日塔').replace('16栋','西苑16栋')
function rank([n]){const i=points.findIndex(k=>n.startsWith(k));return i<0?200:i}
P.sort((a,b)=>rank(a)-rank(b))
const byName=new Map(P.map(p=>[p[0],p]))
const pins=[],nav=[],pointers=new Map()
let X=-335,Z=35,angle=.29,tilt=.77,span=520,camOffset=0,chosen='',labels=true,night=false,season=0
let active='',back=null,previous=null,startState=null,pose=0,photoIndex=0,photoMode=false,aligned=false,photoState=null
let scheduled=0,selection=-1,matches=[],travel=0,manual=false,mediaQuery=matchMedia('(max-width:760px) and (min-height:541px)')
let fov=42,targetY=0
const ambience=makeAmbience()
function button(parent,text,fn,classes='',title=''){
 let b=document.createElement('button');b.type='button';b.textContent=text;b.className=classes;b.onclick=fn
 if(title){b.title=title;b.setAttribute('aria-label',title)}
 $(parent).appendChild(b);return b
}
function rect(){return {x:X,z:Z,a:angle,t:tilt,span,y:camOffset,lens:cam.isPerspectiveCamera,active,pose,manual,fov,w:innerWidth,h:innerHeight}}
function restoreCamera(state){
 if(!state)return
 X=state.x;Z=state.z;angle=state.a;tilt=state.t;span=state.span;camOffset=state.y
 cam=state.lens?perspective:ortho;active=state.active;pose=state.pose;manual=state.manual;fov=state.fov
 if(state.w!==innerWidth||state.h!==innerHeight){
  if(!manual&&chosen)arrangePose()
  else if(!manual&&startState&&active===startState.name){
   const {h,minW}=startState
   span=Math.max(h,(active==='主区'?(innerWidth<680?455:730):minW)*innerHeight/innerWidth)
  }else span*=Math.max(1,innerHeight/innerWidth*state.w/state.h)
 }
}
function margins(){
 if(!photoMode||document.body.classList.contains('clean'))return {dx:0,dy:0,w:innerWidth,h:innerHeight}
 const b=$('compare').getBoundingClientRect(),info=$('info').getBoundingClientRect()
 const portrait=mediaQuery.matches
 const left=portrait?14:b.right+12,right=portrait?14:65
 const top=portrait?b.bottom+8:(innerHeight<541?25:56)
 const bottom=info.height?innerHeight-info.top+8:106
 return {dx:(left-right)/2,dy:(top-bottom)/2,w:innerWidth-left-right,h:innerHeight-top-bottom}
}
function fit(width,heightFactor=.73){
 const m=margins()
 return Math.max(width*heightFactor*innerHeight/Math.max(120,m.h),width*1.13*innerHeight/Math.max(110,m.w))
}
function resetBounds(){
 X=Math.max(-1790,Math.min(365,X));Z=Math.max(-1810,Math.min(700,Z))
 span=Math.min(7300,Math.max(6,span));tilt=Math.max(cam.isPerspectiveCamera?-.88:.105,Math.min(1.569,tilt))
}
// CampusFocus drives an independent camera so render, picking and the compass
// all use the same map state, including the two projection modes.
const rig=new G.OrthographicCamera(-.5,.5,.5,-.5,1,7000)
rig.position.z=3100
const pilot=new CampusFocus({camera:rig})
const reduceFlight=matchMedia('(prefers-reduced-motion: reduce)')
let lastFrame=null,flightFrame=0
function stopFlight(){
 if(!flightFrame)return
 cancelAnimationFrame(flightFrame);flightFrame=0;pilot.cancel()
 manual=true
}
for(const type of ['pointerdown','wheel'])canvas.addEventListener(type,stopFlight,true)
reduceFlight.addEventListener('change',stopFlight)
function fitWings(){
 const wings=B.filter(([n])=>n===chosen)
 if(!wings.length||photoMode||!cam.isOrthographicCamera)return
 const m=margins(),aspect=m.w/m.h
 // Include every wing at the location. Keep the authored framing as a minimum.
 let w=0,h=0
 for(const [,poly,height] of wings)for(const [x,z] of poly){
  const dx=x-X,dz=z-Z,depth=dx*Math.sin(angle)+dz*Math.cos(angle)
  w=Math.max(w,Math.abs(dx*Math.cos(angle)-dz*Math.sin(angle)))
  for(const y of [0,height])h=Math.max(h,Math.abs((y-camOffset)*Math.cos(tilt)-depth*Math.sin(tilt)))
 }
 span=Math.max(span,2.33*w/aspect,2.65*h)
}
function moveCamera(){
 const from=lastFrame,to=rect()
 stopFlight();manual=to.manual
 if(!from||reduceFlight.matches||from.w!==innerWidth||from.h!==innerHeight){draw();return}
 const endY=camOffset+(chosen?altitude(chosen,X,Z):landY(X,Z))
 const short=Math.min(1,innerWidth/innerHeight)
 pilot.target.set(from.x,from.height,from.z)
 rig.zoom=1/(from.span*short)
 rig.position.setFromSphericalCoords(3100,Math.PI/2-from.t,from.a).add(pilot.target)
 pilot.flyTo({target:[X,endY,Z],yaw:angle,pitch:tilt,view:span*short})
 if(!pilot.moving){draw();return}
 const {time,duration}=pilot.flight
 const lens=s=>s.lens?Math.tan(s.fov*Math.PI/360):s.span/6200
 function tick(now){
  pilot.update(now)
  if(!pilot.moving){
   flightFrame=0
   X=to.x;Z=to.z;angle=to.a;tilt=to.t;span=to.span;camOffset=to.y
   cam=to.lens?perspective:ortho;fov=to.fov
   draw();return
  }
  const p=pilot.pose(),u=Math.max(0,(now-time)/duration),t=u*u*(3-2*u)
  X=p.target.x;Z=p.target.z;angle=p.yaw;tilt=p.pitch;span=p.view/short
  camOffset=p.target.y-(chosen?altitude(chosen,X,Z):landY(X,Z))
  cam=from.lens||to.lens?perspective:ortho
  fov=cam===ortho?42:Math.atan(lens(from)*(1-t)+lens(to)*t)*360/Math.PI
  draw()
  flightFrame=requestAnimationFrame(tick)
 }
 flightFrame=requestAnimationFrame(tick)
}
function oppositeSide(){
 if(!chosen)return
 aligned=false;manual=true;angle+=Math.PI
 if(tilt<.21)tilt=.28
 moveCamera()
}

// A shared repeatable noise field gives foliage, stonework and panes a common scale.
function campusMaterials(){
 let seed=9151
 const pixels=new Uint8Array(256*256)
 for(let i=0;i<pixels.length;i++){seed=seed*16807%2147483647;pixels[i]=seed%256}
 const grain=new G.DataTexture(pixels,256,256,G.RedFormat)
 grain.wrapS=grain.wrapT=G.RepeatWrapping;grain.minFilter=G.LinearMipMapLinearFilter
 grain.magFilter=G.LinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true
 function finish(material,kind){
  material.customProgramCacheKey=()=>kind
  material.onBeforeCompile=sh=>{
   sh.uniforms.detailField={value:grain}
   const vary='varying vec3 vSite,vFace,vDims,vRaw; varying float vSeed;\n'
   sh.vertexShader=vary+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vSite=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    vDims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vRaw=position;vFace=normal;
    vSeed=fract(dot(instanceMatrix[3].xyz,vec3(.163,.779,.371)));`)
   sh.fragmentShader=vary+`uniform sampler2D detailField;
    float paper(vec2 p){return texture2D(detailField,p/256.).r-.5;}
    float seam(float x,float t){
      float w=max(fwidth(x),.0001);
      return (1.-smoothstep(t,t+w,abs(fract(x+.5)-.5)))*(1.-smoothstep(.22,.67,w));
    }\n`+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 loc=vSite.xz+vSite.y*vec2(.47,1.23);
    float patina=.13*paper(loc*.53)+.09*paper(loc*2.8)+.06*paper(loc*13.);
    `+(kind==='leaf'?`
     vec2 leafUV=vSite.xy+vec2(vSite.z*.84,-vSite.z*.62);
     float tufts=.71*paper(leafUV*1.7)+.49*paper(loc*4.)+.53*paper(leafUV*10.)+.32*paper(loc*24.);
     float rim=abs(dot(normalize(vNormal),normalize(vViewPosition)));
     if(rim<.12+tufts*.47)discard;
     diffuseColor.rgb*=max(.38,1.+tufts*1.28+vRaw.y*.23);
     diffuseColor.rgb+=vec3(.038,.045,.012)*max(0.,tufts+.13+vRaw.y*.27);
    `:`
     vec2 q=(abs(vFace.z)>.5?vRaw.xy*vDims.xy:vRaw.zy*vDims.zy);
     float wide=abs(vFace.z)>.5?vDims.x:vDims.z;
     vec3 col=diffuseColor.rgb;
     float top=step(.6,vFace.y);
     if(abs(vFace.y)<.5 && wide>1.12&&vDims.y>1.05&&${kind==='windows'?'true':'col.b>col.r*1.12&&col.g>col.r*1.06&&col.b<.78'}){
      float bays=max(1.,floor(wide/1.25+.45));
      vec2 pane=vec2((q.x/wide+.5)*bays,(q.y/vDims.y+.5)*max(1.,floor(vDims.y/3.+.46)));
      float bar=max(seam(pane.x,.019),max(seam(pane.y,.022),seam(pane.y-.71,.016)));
      float edge=min((wide*.5-abs(q.x)),vDims.y*.5-abs(q.y));
      float val=fract(vSeed+floor(pane.x)*.373+floor(pane.y)*.51);
      col*=.55+.27*fract(pane.y)+.23*val;
      col+=vec3(.046,.065,.073)*smoothstep(.69,.96,fract(pane.y));
      col=mix(col,vec3(.67,.7,.68),bar*.79);
      col*=.69+.31*smoothstep(.02,.15,edge);
     }else if(top>.5&&min(vDims.x,vDims.z)>2.8){
      vec2 roof=vRaw.xz*vDims.xz;
      col*=.955+patina-.108*max(seam(roof.x/1.14,.009),seam(roof.y/3.2,.003));
     }else if(wide>1.4&&vDims.y>1.2){
      col*=.99+patina*.55-.085*max(seam(q.x/1.2,.006),seam(q.y/.6,.01));
     }
     diffuseColor.rgb=col;
    `))
  }
 }
 finish(sceneGround.trees.material,'leaf');finish(structures.material,'facade');finish(win.material,'windows')
}
campusMaterials()

// One depth-aware composite, only on still frames. Keep interactive movement direct.
function miniature(){
 const scene=new G.Scene(),camera=new G.OrthographicCamera(-1,1,1,-1,0,2)
 const canDepth=r.capabilities.isWebGL2
 const rt=new G.WebGLRenderTarget(4,4,{depthTexture:new G.DepthTexture(4,4),samples:canDepth?Math.min(4,r.capabilities.maxSamples):0})
 const uniforms={picture:{value:rt.texture},zMap:{value:rt.depthTexture},pixel:{value:new G.Vector2()},range:{value:new G.Vector2()},focus:{value:0},scale:{value:1},persp:{value:0},soft:{value:0}}
 const matFX=new G.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 st;
 uniform sampler2D picture,zMap;
 uniform vec2 pixel,range;
 uniform float focus,scale,persp,soft;
 float depth(vec2 p){
  float d=texture2D(zMap,p).r;
  return persp>.5?range.x*range.y/(range.y-d*(range.y-range.x)):mix(range.x,range.y,d);
 }
 void main(){
  vec3 color=texture2D(picture,st).rgb;
  float z=depth(st);
  float defocus=soft*smoothstep(.18,.61,abs(st.y-.52));
  float radius=clamp(3.3/scale,3.,17.);
  float occ=0.;
  vec3 blurred=vec3(0.);
  for(int i=0;i<12;i++){
   float t=(float(i)+.5)/12.;
   vec2 delta=vec2(cos(float(i)*2.4),sin(float(i)*2.4))*sqrt(t)*pixel;
   float dz=z-depth(st+delta*radius);
   float k=dz/max(.03,scale*radius*sqrt(t));
   if(persp<.5)k*=1.-smoothstep(140.,570.,z-3100.);
   occ+=smoothstep(.38,1.43,k)*(1.-smoothstep(2.,6.,k));
   blurred+=texture2D(picture,st+delta*(defocus*3.9)).rgb;
  }
  color=mix(color,blurred/12.,smoothstep(.03,.43,defocus)*.94);
  color*=1.-min(.42,occ*.072);
  vec2 q=st-.5;
  color*=1.-.36*dot(q,q);
  color=pow(max(color,vec3(0.)),vec3(1.092))*vec3(.986,1.004,1.032)+vec3(.004,.006,.009);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.54)-.5)*.017;
 }`})
 scene.add(new G.Mesh(new G.PlaneGeometry(2,2),matFX))
 const size=new G.Vector2()
 return ()=>{
  if(!canDepth||dragging||flightFrame||!artEnabled){r.render(s,cam);return}
  r.getDrawingBufferSize(size)
  if(size.x!==rt.width||size.y!==rt.height)rt.setSize(size.x,size.y)
  uniforms.pixel.value.set(1/size.x,1/size.y);uniforms.range.value.set(cam.near,cam.far)
  uniforms.scale.value=span/size.y;uniforms.persp.value=+!!cam.isPerspectiveCamera
  uniforms.soft.value=photoMode||tilt>1.36?0:chosen?.31:.94
  r.setRenderTarget(rt);r.render(s,cam);r.setRenderTarget(null);r.render(scene,camera)
 }
}
let artEnabled=true
const paintCampus=miniature()

function draw(){
 if(scheduled){cancelAnimationFrame(scheduled);scheduled=0}
 resetBounds()
 const w=innerWidth,h=innerHeight,a=w/h,{dx,dy,w:available}=margins()
 targetY=camOffset+(chosen?altitude(chosen,X,Z):landY(X,Z))
 let dist=3100
 if(cam.isPerspectiveCamera){
  cam.aspect=a;cam.fov=fov;dist=span/(2*Math.tan(fov*Math.PI/360))
  if(targetY+dist*Math.sin(tilt)<landY(X+dist*Math.sin(angle)*Math.cos(tilt),Z+dist*Math.cos(angle)*Math.cos(tilt))+1.55)tilt=Math.asin(Math.min(.98,(1.55+landY(X+dist*Math.sin(angle)*Math.cos(tilt),Z+dist*Math.cos(angle)*Math.cos(tilt))-targetY)/dist))
  cam.far=Math.max(5000,dist+4000);cam.near=.3
 }else Object.assign(cam,{left:-span*a/2,right:span*a/2,top:span/2,bottom:-span/2})
 cam.clearViewOffset()
 if(dx||dy)cam.setViewOffset(w,h,-dx,-dy,w,h)
 cam.position.set(X+dist*Math.sin(angle)*Math.cos(tilt),targetY+dist*Math.sin(tilt),Z+dist*Math.cos(angle)*Math.cos(tilt))
 cam.lookAt(X,targetY,Z);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 sceneGround.sightline(dist,span*available/h)
 ambience.cameraLight()
 site.renderLake()
 paintCampus()
 lastFrame={...rect(),height:targetY}
 $('north').style.transform='rotate('+(-angle)+'rad)'
 $('flat').setAttribute('aria-pressed',tilt>1.48?'true':'false')
 $('tag').setAttribute('aria-pressed',labels?'true':'false')
 for(const [tag,b] of nav)b.classList.toggle('on',tag===active)
 let used=[]
 const limits=[document.querySelector('header'),$('moods'),$('tools'),document.querySelector('aside'),$('bar'),$('info')].map(el=>el.getBoundingClientRect())
 for(let i=0;i<pins.length;i++){
  let b=pins[i],[n,x,z]=P[i];b.hidden=true
  if(!labels||flightFrame||photoMode||n===chosen||chosen&&span<425||cam.isPerspectiveCamera)continue
  if(i>(span>1200?6:span>685?9:span>380?14:55))continue
  const y=n.includes('塔')?55:n=='敬文图书馆'?34:/湖|场|坡|门|台|鼎|石刻|喷泉/.test(n)?6:n=='德风园书房'?13:24
  v.set(x,y+altitude(n,x,z),z).project(cam)
  const u=(1+v.x)*w/2,q=(1-v.y)*h/2-11
  const size=(pretty(n).length*(w<640?11:12)+21)/2
  if(u<size+6||u>w-size-6||q<35||q>h-39)continue
  if(limits.some(t=>t.width>0&&u+size>t.left-9&&u-size<t.right+9&&q>t.top-18&&q<t.bottom+32))continue
  if(used.some(([a,b,r])=>Math.abs(u-a)<size+r+(span>400?25:12)&&Math.abs(q-b)<(w<640?49:56)))continue
  used.push([u,q,size]);b.hidden=false;b.style.left=Math.round(u)+'px';b.style.top=Math.round(q)+'px'
 }
}
function requestDraw(){if(!scheduled)scheduled=requestAnimationFrame(draw)}
function bareName(n){return pretty(n).split(/[（(]/)[0]}
function stamp(){
 const info=$('info');info.replaceChildren()
 if(!chosen)return
 let name=document.createElement('strong');name.textContent=pretty(chosen);name.title=chosen;info.append(name)
 if(gallery[chosen]){
  button('info',photoMode?'收起导览':'建筑导览',()=>photoMode?closePhotos():openPhotos(),'solid')
 }
 button('info','对侧',oppositeSide,'soft','转到建筑另一侧')
 button('info','换视角',alternate,'soft','切换地面、俯视与斜视')
 button('info','×',clearPlace,'close','返回上一视图')
}
function selectView(n){
 let p=byName.get(n);if(!p)return
 let spec=site.views[n]
 X=p[1];Z=p[2];angle=.35;tilt=.64;camOffset=9;span=fit(190);cam=ortho;fov=42
 if(spec){
  X=spec.x;Z=spec.z;angle=spec.a;tilt=spec.tilt;camOffset=spec.y;span=fit(spec.width)
 }else if(site.framing?.has(n)){
  const view=site.framing.get(n)
  X=view.x;Z=view.z;angle=view.a;tilt=.54;span=fit(view.width);camOffset=view.y
 }else if(vistas[n]){
  const [d,t,h]=vistas[n];angle=d?.35:.68;tilt=t;camOffset=d?3:10;span=fit(h,1)
 }else if(n.includes('门')||n.includes('球场')||n.includes('栋')){camOffset=6;span=fit(126)}
}
function focusPlace(p,render=true){
 if(!p)return
 hideMenus()
 if(!chosen)back=rect()
 if(photoMode)closePhotos(false)
 chosen=p[0];active=chosen;pose=0;manual=false
 if(!byName.has(chosen))byName.set(chosen,p)
 selectView(chosen);fitWings();stamp();if(render)moveCamera()
}
function clearPlace(){
 if(photoMode)closePhotos(false)
 chosen=''
 if(back)restoreCamera(back)
 else {camOffset=0;cam=ortho}
 back=null;stamp();moveCamera()
}
function region(name,x,z,a,t,h,minW){
 hideMenus()
 if(photoMode)closePhotos(false)
 chosen='';back=null;active=name;cam=ortho;camOffset=0
 X=x;Z=z;angle=a;tilt=t;span=Math.max(h,minW*innerHeight/innerWidth)
 manual=false;pose=0;fov=42;startState={name,x,z,a,t,h,minW}
 stamp();moveCamera()
}
function homeView(){region('主区',-345,33,.038,.708,510,innerWidth<680?455:730)}
function arrangePose(){
 selectView(chosen);fitWings()
 if(pose===1){
  const shots=gallery[chosen]?.[1],ground=shots?.find(item=>item[5]<.37)
  if(ground)frameShot(ground)
  else {cam=perspective;tilt=.21}
 }else if(pose===2){tilt=1.568;angle=chosen.includes('北')?0:.35;camOffset=0;span*=1.23}
}
function alternate(){
 if(!chosen)return
 aligned=false;manual=false;pose=(pose+1)%3;arrangePose()
 moveCamera()
}
function zoom(factor){stopFlight();manual=true;span*=factor;requestDraw()}
function orbit(delta){stopFlight();manual=true;angle+=delta;requestDraw()}
function hideMenus(){
 $('choices').hidden=true
 for(let id of ['seasonButton','lightButton'])$(id).setAttribute('aria-expanded','false')
 $('hits').replaceChildren();$('query').setAttribute('aria-expanded','false');$('query').value='';$('query').blur()
 $('erase').hidden=true;selection=-1
}
function showSettings(which){
 const panel=$('choices'),control=$(which+'Button')
 let opening=panel.hidden||panel.dataset.kind!==which
 hideMenus()
 if(!opening)return
 control.setAttribute('aria-expanded','true')
 panel.dataset.kind=which;panel.hidden=false;panel.replaceChildren()
 const options=which==='season'?ambience.zones:ambience.hours
 const current=ambience.labels()[which==='season'?'season':'mode']
 options.forEach((text,i)=>{
  button('choices',text,()=>{ambience.set(which,i);if(photoMode)photoState=ambience.labels();hideMenus();draw()},i===current?'on':'')
 })
}
// The public gallery keeps the camera parameters but strips all local paths.
const flightRoute=Object.entries(gallery).flatMap(([name,[,shots]])=>shots.flatMap((shot,i)=>
 (shot.length>10||shot[1].startsWith('航拍 · '))?[[name,i]]:[]))
const stops=['世纪广场','敬文广场','学正楼','敬文图书馆','逐日塔登山步道','逐日塔（阳光塔）','广乐楼','东区运动场','起霞坡（情人坡）','音乐台','采月湖(情人湖)','仙林宾馆','学林恒力桥','北区田径场','8号门','生地图书馆（南师大档案馆）','新北区大礼堂','西区食堂','16栋','西区球场','西区田径场','西区体育馆']
flightRoute.sort(([a],[b])=>stops.indexOf(a)-stops.indexOf(b))
const routeMenu=$('routeMenu')
flightRoute.forEach(([n,i],j)=>routeMenu.add(new Option((j+1)+' · '+pretty(n)+' / '+gallery[n][1][i][1].replace(/^航拍 · /,''),j)))
routeMenu.onchange=()=>flyTo(Number(routeMenu.value))
let flightPosition=-1
function flyTo(k){
 const index=(k+flightRoute.length)%flightRoute.length
 const [name,shot]=flightRoute[index]
 focusPlace(byName.get(name),false)
 flightPosition=index
 openPhotos(shot)
}
function openPhotos(first=0){
 if(!chosen||!gallery[chosen])return
 hideMenus()
 previous=rect();photoIndex=first;photoState=ambience.labels()
 photoMode=true;aligned=false
 routeMenu.hidden=flightPosition<0;routeMenu.value=flightPosition
 $('compare').hidden=false;document.body.classList.add('comparing')
 $('photoPlace').textContent=pretty(chosen)
 $('summary').textContent=gallery[chosen][0]
 stamp();showShot(0);matchPicture()
}
function closePhotos(render=true){
 if(!photoMode)return
 flightPosition=-1;photoMode=false;aligned=false;$('compare').hidden=true;document.body.classList.remove('comparing')

 if(photoState)ambience.restore(photoState)
 restoreCamera(previous);previous=null;photoState=null
 stamp();if(render)moveCamera()
}
function showShot(step){
 if(flightPosition>=0&&step)return flyTo(flightPosition+step)
 const shots=gallery[chosen][1]
 photoIndex=(photoIndex+step+shots.length)%shots.length
 const [path,desc,source,url]=shots[photoIndex]
 $('shot').textContent=desc
 $('sourceLine').textContent=(photoIndex+1)+' / '+shots.length
 $('prevPhoto').disabled=$('nextPhoto').disabled=shots.length===1
 if(flightPosition>=0){
  $('photoPlace').textContent=pretty(chosen)+' · '+(flightPosition+1)+' / '+flightRoute.length
  $('prevPhoto').disabled=$('nextPhoto').disabled=false
 }
 if(aligned)matchPicture()
}
// Ground shots can be aimed at an entrance or wing, independently of the map pin.
// The same physical camera distance is used across aspect ratios whenever possible.
function frameShot(shot){
 const [,,,,a,t,width,y,,target]=shot
 const [u=0,v=0,rotation=.35,distance=0,height=width*(t>1?.87:.54)]=target||[]
 if(rotation===null){X=u;Z=v}
 else {X+=u*Math.cos(rotation)+v*Math.sin(rotation);Z+=v*Math.cos(rotation)-u*Math.sin(rotation)}
 const m=margins(),availH=photoMode?m.h:m.h-Math.min(170,m.h*.22)
 span=Math.max(width*innerHeight/Math.max(110,m.w),height*innerHeight/Math.max(125,availH))
 angle=a;tilt=t;camOffset=y
 cam=t<.37||distance?perspective:ortho
 fov=distance?Math.max(12,Math.min(116,Math.atan(span/(distance*2))*360/Math.PI)):42
}
function matchPicture(animate=true){
 const shot=gallery[chosen][1][photoIndex],mood=shot[8]
 aligned=true;manual=false;pose=0;selectView(chosen);frameShot(shot)
 if(photoState)ambience.restore(photoState)
 if(mood)ambience.match(mood)
 if(animate)moveCamera();else draw()
}
$('prevPhoto').onclick=()=>showShot(-1);$('nextPhoto').onclick=()=>showShot(1)
$('match').onclick=matchPicture
$('seasonButton').onclick=()=>showSettings('season')
$('lightButton').onclick=()=>showSettings('light')
$('compass').onclick=()=>{manual=true;angle=0;moveCamera()}
$('flat').onclick=()=>{manual=true;cam=ortho;tilt=tilt>1.48?.72:1.568;moveCamera()}
$('tag').onclick=()=>{labels=!labels;draw()}
for(let p of P){
 const b=button('pins',bareName(p[0]),()=>focusPlace(p),'pin'+(p[0]==='敬文图书馆'?' main':''),p[0])
 b.hidden=true;pins.push(b)
}
for(let [name,target] of [
 ['全校',()=>region('全校',-718,-546,0,.99,2220,2130)],
 ['主区',homeView],['中轴线',()=>region('中轴线',...axis(0,132),.35,.54,291,344)],
 ['航拍',()=>flyTo(0)],['敬文','敬文图书馆'],['采月湖','采月湖(情人湖)'],['德风园','德风园书房'],['体育中心','西区体育馆'],
 ['新北区',()=>region('新北区',-540,-1300,-.84,.77,354,391)],['北区',()=>region('北区',-205,-1303,.28,.88,873,1090)]
]){
 let b=button('bar',name,()=>{if(typeof target==='function')target();else focusPlace(byName.get(target))})
 nav.push([typeof target==='function'?name:target,b])
}
const norm=n=>n.toLowerCase().normalize('NFKC').replace(/[()（）\s·-]/g,'')
function score(n,q){
 if(!q)return 1
 const raw=norm(n),a=norm(pretty(n)),aliases=(nicknames[n]||'').split(' ').map(norm)
 if([a,raw,...aliases].includes(q))return 8
 if(a.startsWith(q)||raw.startsWith(q))return 5
 if(raw.includes(q)||a.includes(q))return 4
 if(aliases.some(x=>x.includes(q)))return 3
 if(/^[0-9]栋$/.test(q)&&n==='0'+q)return 6
 return 0
}
function search(){
 $('choices').hidden=true
 for(let id of ['seasonButton','lightButton'])$(id).setAttribute('aria-expanded','false')
 const q=norm($('query').value),hits=$('hits')
 hits.replaceChildren();selection=-1;$('erase').hidden=!q
 matches=P.map(p=>[p,score(p[0],q)]).filter(r=>r[1]>0).sort((a,b)=>b[1]-a[1]).map(r=>r[0])
 $('query').setAttribute('aria-expanded','true')
 if(!matches.length){const p=document.createElement('p');p.textContent='没有找到匹配地点，试试楼名或校门编号。';hits.appendChild(p)}
 for(let p of matches){
  let b=button('hits',pretty(p[0]),()=>focusPlace(p))
  if(gallery[p[0]]){let tag=document.createElement('span');tag.textContent='有导览';b.appendChild(tag)}
 }
}
$('query').oninput=$('query').onfocus=search
$('erase').onclick=()=>{$('query').value='';$('query').focus();search()}
$('query').onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing){e.preventDefault();focusPlace(matches[Math.max(0,selection)])}
 if(e.key==='Escape'){e.stopPropagation();hideMenus()}
 if((e.key==='ArrowDown'||e.key==='ArrowUp')&&matches.length){
  e.preventDefault()
  if(selection<0)selection=e.key==='ArrowDown'?0:matches.length-1
  else selection=(selection+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length
  for(let [i,b] of [...$('hits').children].entries())b.classList.toggle('hot',i===selection)
  $('hits').children[selection].scrollIntoView({block:'nearest'})
 }
}
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('header,#moods')&&($('hits').children.length||!$('choices').hidden))hideMenus()
})
document.addEventListener('keydown',e=>{
 if($('contact').open||e.target instanceof HTMLInputElement)return
 if(e.key==='Escape'&&document.body.classList.contains('clean')){cleanView(false);return}
 if(e.key==='Escape'){
  if(!$('choices').hidden)hideMenus()
  else if(photoMode)closePhotos()
  else if(chosen)clearPlace()
 }
 if(e.target===routeMenu)return
 if(photoMode&&e.key==='ArrowLeft')showShot(-1)
 if(photoMode&&e.key==='ArrowRight')showShot(1)
 if(e.key==='+'||e.key==='=')zoom(.8)
 if(e.key==='-')zoom(1.25)
 if(e.key==='/'&&!photoMode){e.preventDefault();$('query').focus()}
})
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onwheel=e=>{
 e.preventDefault()
 let scale=Math.exp(Math.max(-.45,Math.min(.45,e.deltaY*(e.deltaMode===1?.035:.0012))))
 if(!chosen&&cam===ortho){
  const k=span*(1-scale)/innerHeight,dx=e.clientX-innerWidth/2,dy=(e.clientY-innerHeight/2)/Math.sin(tilt)
  X+=k*(dx*Math.cos(angle)+dy*Math.sin(angle));Z+=k*(dy*Math.cos(angle)-dx*Math.sin(angle))
 }
 zoom(scale)
}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
 travel=pointers.size>1?99:0
}
canvas.onpointermove=e=>{
 const old=pointers.get(e.pointerId);if(!old)return
 let dx=e.clientX-old.clientX,dy=e.clientY-old.clientY
 travel+=Math.hypot(dx,dy);pointers.set(e.pointerId,e)
 if(travel<4)return
 dragging=true;manual=true
 if(pointers.size===2){
  const b=[...pointers.values()].find(t=>t.pointerId!==e.pointerId)
  const dist=t=>Math.max(2,Math.hypot(t.clientX-b.clientX,t.clientY-b.clientY))
  const dir=t=>Math.atan2(t.clientY-b.clientY,t.clientX-b.clientX)
  const diff=dir(e)-dir(old)
  if(Math.abs(diff)<.22&&dist(e)>35)angle-=diff
  zoom(dist(old)/dist(e));return
 }
 if(e.buttons===2||e.shiftKey){
  angle-=dx*.007;tilt+=dy*.005
 }else{
  let k=span/innerHeight;dy/=Math.max(.19,Math.sin(tilt))
  X-=k*(dx*Math.cos(angle)+dy*Math.sin(angle));Z-=k*(dy*Math.cos(angle)-dx*Math.sin(angle))
 }
 requestDraw()
}
function cancelPointer(e){
 pointers.delete(e.pointerId)
 if(!pointers.size&&dragging){dragging=false;requestDraw()}
}
canvas.onpointercancel=cancelPointer
canvas.onlostpointercapture=cancelPointer
canvas.onpointerup=e=>{
 cancelPointer(e)
 if(travel>=4||e.button!==0||pointers.size||photoMode)return
 let ray=new G.Raycaster()
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
 const hits=ray.intersectObjects([...targets,...structures.pieces,site.joists],false)
 for(const hit of hits){
  let n=hit.object.name||(hit.object===site.joists?site.ribsID[hit.instanceId]:namesByBox[hit.object.userData.instanceIDs?.[hit.instanceId]])
  if(n&&byName.has(n)){focusPlace(byName.get(n));return}
 }
 if(chosen)clearPlace()
}
onresize=()=>{
 stopFlight()
 r.setSize(innerWidth,innerHeight)
 if(photoMode&&aligned)matchPicture(false)
 else if(chosen&&!manual){arrangePose();draw()}
 else if(startState&&!manual){
  const {name,x,z,a,t,h,minW}=startState
  if(name==='主区')homeView()
  else region(name,x,z,a,t,h,minW)
 }else draw()
}
r.setSize(innerWidth,innerHeight)
homeView()
$('status').hidden=true
$('signature').onclick=()=>{
 hideMenus();$('copyID').textContent='复制微信号';$('contact').showModal()
}
$('contact').onclick=e=>{
 if(e.target===$('contact')){
  const b=e.target.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close()
 }
}
$('copyID').onclick=async()=>{
 const id=$('wechatID')
 try{await navigator.clipboard.writeText(id.textContent);$('copyID').textContent='已复制微信号'}
 catch{
  const range=document.createRange();range.selectNodeContents(id)
  const sel=getSelection();sel.removeAllRanges();sel.addRange(range)
  $('copyID').textContent=document.execCommand('copy')?'已复制微信号':'请长按或手动复制'
 }
}


// Quiet viewing and export use the same camera as the interactive map.
function cleanView(on){
 document.body.classList.toggle('clean',on)
 $('unhide').hidden=!on
 draw()
}
function saveScene(){
 draw()
 canvas.toBlob(blob=>{
  if(!blob)return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob);link.download='仙林漫游-'+(chosen||active||'全校')+'.png'
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 })
}
const fxSwitch=button('tools','微缩',()=>{
 artEnabled=!artEnabled;fxSwitch.setAttribute('aria-pressed',String(artEnabled));draw()
},'','切换微缩景深和光影')
fxSwitch.setAttribute('aria-pressed','true')
button('tools','隐藏',()=>cleanView(true),'','隐藏界面 H')
button('tools','存图',saveScene,'','保存无界面地图 P')
$('unhide').onclick=()=>cleanView(false)
document.addEventListener('keydown',e=>{
 if(e.target.closest('input,select,dialog')||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
 const key=e.key.toLowerCase()
 if(key==='h')cleanView(!document.body.classList.contains('clean'))
 if(key==='p'&&!e.repeat)saveScene()
 if(key==='l')$('tag').click()
 if(key==='n')$('compass').click()
 if(key==='q'||key==='e')orbit(key==='q'?-.26:.26)
 if(key==='0')homeView()
})
