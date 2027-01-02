// CampusFocus · extracted from 南宁二中凤岭校区地图 V6
(function(){
'use strict';
const {sin,cos,atan2,PI,min,max,abs}=Math;
const clamp=(v,a=0,b=1)=>min(b,max(a,v));
class CampusFocus {
  constructor({THREE=globalThis.THREE,camera,controls,element=controls?.domElement,
               target=controls?.target??[0,0,0],unit=1,reducedMotion}){
    if(!THREE || !(camera?.isOrthographicCamera || camera?.isPerspectiveCamera) || !(unit>0))
      throw Error('CampusFocus requires THREE, a camera and positive unit');
    Object.assign(this,{T:THREE,camera,controls,element,unit,reducedMotion});
    this.target=controls?.target??new THREE.Vector3();
    this.target.copy(this.vector(target));
    this.stop=()=>this.cancel();
    for(const event of ['pointerdown','wheel']) element?.addEventListener(event,this.stop,true);
    controls?.addEventListener('start',this.stop);
    this.saveHome();
  }
  vector(v){return v.isVector3?v.clone():new this.T.Vector3().fromArray(v)}
  // view = world span of shorter viewport side at target depth.
  scale(){
    const c=this.camera;
    if(c.isOrthographicCamera)return [c.right-c.left,c.top-c.bottom];
    const h=2*Math.tan(c.getEffectiveFOV()*PI/360);
    return [h*c.aspect,h];
  }
  pose(){
    const c=this.camera,d=c.position.clone().sub(this.target),distance=d.length();
    if(!distance)throw Error('Camera must be away from target');
    return {target:this.target.clone(),yaw:atan2(d.x,d.z),pitch:atan2(d.y,Math.hypot(d.x,d.z)),
      distance,view:min(...this.scale())*(c.isOrthographicCamera?1/c.zoom:distance)};
  }
  saveHome(){this.home=this.pose()}
  reset(options={}){this.flyTo({...this.home,...options})}
  get moving(){return !!this.flight}
  cancel(){this.flight=null}
  dispose(){
    this.cancel();
    for(const event of ['pointerdown','wheel'])this.element?.removeEventListener(event,this.stop,true);
    this.controls?.removeEventListener('start',this.stop);
  }
  focus(object,options={}){
    const T=this.T,points=[],u=this.unit;
    let center,defaults=[-.3,.61,0];
    if(object.p){
      // V6 building footprint and absolute roof elevation.
      const base=options.groundY??0;
      for(const [x,z] of object.p)for(const y of [base,object.h])points.push(new T.Vector3(x,y,z));
      const box=new T.Box3().setFromPoints(points),size=box.getSize(new T.Vector3());
      center=box.getCenter(new T.Vector3());
      if(object.c)center.set(object.c[0],base+.49*(object.h-base),object.c[1]);
      defaults=object.viewpoint??[-.3,.61,max(54*u,size.x,size.z)];
    }else{
      if(object.isObject3D)object.updateWorldMatrix(true,true);
      const box=object.isBox3?object:new T.Box3().setFromObject(object);
      if(box.isEmpty())throw Error('Empty building bounds');
      center=box.getCenter(new T.Vector3());
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])
        for(const z of [box.min.z,box.max.z])points.push(new T.Vector3(x,y,z));
    }
    const yaw=(options.yaw??defaults[0])+(options.opposite?PI:0),pitch=options.pitch??defaults[1];
    const [w,h]=this.scale(),short=min(w,h);
    let view=options.minView??(object.p?max(33*u,defaults[2]??0):u);
    // Fit both axes, including near corners in perspective mode.
    for(const p of points){
      const {x,y,z}=p.sub(center),depth=x*sin(yaw)+z*cos(yaw);
      const right=x*cos(yaw)-z*sin(yaw),up=y*cos(pitch)-depth*sin(pitch);
      const near=this.camera.isPerspectiveCamera?depth*cos(pitch)+y*sin(pitch):0;
      view=max(view,short*(near+max(2*abs(right)*(options.paddingX??1.24)/w,
                                      2*abs(up)*(options.paddingY??1.41)/h)));
    }
    this.flyTo({target:center,yaw,pitch,view:options.view??view,duration:options.duration});
  }
  flyTo(options){
    const start=this.pose(),end={...start,...options,target:this.vector(options.target??start.target)};
    const diff=end.yaw-start.yaw,delta=atan2(sin(diff),cos(diff));
    const travel=start.target.distanceTo(end.target)/this.unit;
    const duration=options.duration??clamp(405+travel*.66+abs(delta)*112,420,1060);
    if(!(end.view>0)||!(duration>=0)||![end.view,end.yaw,end.pitch,duration,travel].every(Number.isFinite))
      throw Error('Invalid destination');
    const lift=clamp(travel*.32-(end.view+start.view)*.142/this.unit,0,116)*this.unit;
    this.flight={start,end,delta,lift,duration,time:performance.now()};
    if(!duration||(this.reducedMotion??globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches))
      this.update(this.flight.time+duration+1);
  }
  update(now=performance.now()){
    if(!this.flight)return false;
    const {start:a,end:b,delta,lift,duration,time}=this.flight;
    const u=duration?clamp((now-time)/duration):1,t=u*u*(3-2*u);
    const yaw=a.yaw+delta*t,pitch=a.pitch+(b.pitch-a.pitch)*t;
    const view=a.view+(b.view-a.view)*t+sin(t*PI)*lift;
    this.target.lerpVectors(a.target,b.target,t);
    const c=this.camera,short=min(...this.scale());
    const distance=c.isOrthographicCamera?a.distance+(b.distance-a.distance)*t:view/short;
    if(c.isOrthographicCamera)c.zoom=short/view;
    c.position.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch))
      .multiplyScalar(distance).add(this.target);
    c.lookAt(this.target);
    c.updateProjectionMatrix();
    if(u===1)this.cancel();
    return true;
  }
}
globalThis.CampusFocus=CampusFocus;
})();
