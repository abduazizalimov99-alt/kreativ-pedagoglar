import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const material=(color,roughness=.88)=>new THREE.MeshStandardMaterial({color,roughness,flatShading:true});

export function mount3DScene(host,type){
  host.innerHTML='';
  const colors={basketbol:{sky:0x9bdcf5,back:0x68b9e6,floor:0xf7c978,accent:0xff9b55},bouling:{sky:0xb9a5f5,back:0x8976d8,floor:0xf4d5a0,accent:0x58c8dc},futbol:{sky:0x9be4bd,back:0x55b987,floor:0x76c96f,accent:0xffd35b}};
  const p=colors[type]||colors.basketbol;
  const scene=new THREE.Scene();scene.background=new THREE.Color(p.sky);scene.fog=new THREE.Fog(p.sky,19,34);
  const camera=new THREE.PerspectiveCamera(38,1,.1,100);camera.position.set(0,7.4,17);camera.lookAt(0,2.1,-1.2);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.domElement.className='three-scene-canvas';renderer.domElement.setAttribute('aria-label','Multfilm uslubidagi 3D sport animatsiyasi');host.append(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff,0x8a7a65,2.2));const sun=new THREE.DirectionalLight(0xffffff,2.3);sun.position.set(-5,10,8);sun.castShadow=true;sun.shadow.mapSize.set(768,768);scene.add(sun);
  const add=(geo,mat,x,y,z,parent=scene)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m};
  const box=(w,h,d,c,x,y,z,parent=scene)=>add(new THREE.BoxGeometry(w,h,d),material(c),x,y,z,parent);
  const ballGroup=new THREE.Group();scene.add(ballGroup);
  const ground=add(new THREE.PlaneGeometry(25,24),material(p.floor),0,-.12,-1);ground.rotation.x=-Math.PI/2;
  box(25,5,.5,p.back,0,2.4,-9);
  // Rounded toy-like scenery: clouds, candy-coloured stands and flags.
  for(let i=0;i<7;i++){const cloud=new THREE.Group();add(new THREE.SphereGeometry(.65,12,10),material(0xffffff),0,0,0,cloud);add(new THREE.SphereGeometry(.48,12,10),material(0xffffff),.55,-.12,0,cloud);add(new THREE.SphereGeometry(.43,12,10),material(0xffffff),-.5,-.12,0,cloud);cloud.position.set(-8+i*2.65,4.1+(i%2)*.45,-7.9);scene.add(cloud)}
  for(let i=0;i<11;i++){const c=[0xff8b8b,0xffd166,0x63c9b2,0x8d8bea][i%4];box(.58,.34,.35,c,-6.6+i*1.32,1.1,-8.65)}
  // A friendly cartoon mascot, built from simple rounded shapes.
  const mascot=new THREE.Group();scene.add(mascot);const skin=material(0xffd0a6),shirt=material(type==='futbol'?0xffd34f:type==='bouling'?0x8d8bea:0xff8a4c),pants=material(0x435b9b),white=material(0xffffff),black=material(0x26324c);
  add(new THREE.CapsuleGeometry(.38,.72,5,10),shirt,0,1.48,0,mascot);add(new THREE.SphereGeometry(.48,18,14),skin,0,2.55,0,mascot);add(new THREE.SphereGeometry(.5,16,12),material(0x5b3b32),0,2.91,-.02,mascot).scale.set(1,.45,1);
  for(const x of [-.17,.17]){add(new THREE.SphereGeometry(.075,12,10),white,x,2.58,.42,mascot);add(new THREE.SphereGeometry(.035,10,8),black,x,2.57,.49,mascot)}
  add(new THREE.CapsuleGeometry(.13,.62,4,8),skin,-.5,1.55,0,mascot).rotation.z=-.5;add(new THREE.CapsuleGeometry(.13,.62,4,8),skin,.5,1.55,0,mascot).rotation.z=.5;
  for(const x of [-.2,.2]){add(new THREE.CapsuleGeometry(.15,.55,4,8),pants,x,.55,0,mascot);add(new THREE.CapsuleGeometry(.18,.3,4,8),white,x,.12,.12,mascot)}
  mascot.position.set(-4.6,0,-1.1);mascot.scale.setScalar(.88);
  const hoopParts=[];const pins=[];let keeper=null;
  if(type==='basketbol'){
    box(2.7,1.7,.18,0xffffff,2.6,4.2,-5.7);box(.16,2.8,.18,0x7a91ad,2.6,2.35,-6.0);
    const rim=add(new THREE.TorusGeometry(.75,.12,12,32),material(0xff8052),2.6,3.35,-4.9);rim.rotation.x=Math.PI/2;hoopParts.push(rim);
    const net=add(new THREE.CylinderGeometry(.48,.26,.85,12,1,true),new THREE.MeshStandardMaterial({color:0xffffff,wireframe:true}),2.6,2.85,-4.9);hoopParts.push(net);
    const floorMark=add(new THREE.TorusGeometry(2.1,.035,6,40),material(0xffffff),0,.02,2.4);floorMark.rotation.x=Math.PI/2;
  }else if(type==='bouling'){
    box(5.2,.16,13,0xffe5b7,0,0,-1.5);for(let i=-2;i<=2;i++)box(.035,.02,12,0xffffff,i*.9,.1,-1.5);
    for(let row=0;row<4;row++)for(let col=0;col<=row;col++){const pin=new THREE.Group();add(new THREE.CylinderGeometry(.17,.25,.72,12),white,0,.4,0,pin);add(new THREE.SphereGeometry(.19,12,10),white,0,.84,0,pin);add(new THREE.TorusGeometry(.18,.04,6,18),material(0xff6e79),0,.58,0,pin).rotation.x=Math.PI/2;pin.position.set((col-row/2)*.7,.08,-5-row*.62);pin.userData.homeX=pin.position.x;pin.userData.homeZ=pin.position.z;scene.add(pin);pins.push(pin)}
  }else{
    for(let i=0;i<8;i++)box(14,.025,1.5,i%2?0x6cc96d:0x59b95e,0,.01,-7+i*1.8);
    for(const x of [-2.9,2.9])box(.15,2.7,.15,0xffffff,x,1.35,-5.9);box(6,.15,.15,0xffffff,0,2.7,-5.9);
    box(5.8,2.55,.06,0xffffff,0,1.35,-5.95).material.transparent=true;keeper=new THREE.Group();add(new THREE.SphereGeometry(.28,14,12),skin,0,1.9,0,keeper);add(new THREE.CapsuleGeometry(.34,.55,4,8),material(0xffd34f),0,1.15,0,keeper);for(const x of [-.45,.45])add(new THREE.CapsuleGeometry(.12,.5,4,8),skin,x,1.3,0,keeper);keeper.position.set(0,0,-4.9);scene.add(keeper);
  }
  let ball;
  if(type==='basketbol'){ball=add(new THREE.SphereGeometry(.48,18,14),material(0xf47b32),0,0,0,ballGroup);for(let i=0;i<3;i++){const seam=add(new THREE.TorusGeometry(.485,.018,6,28),material(0x713b1c),0,0,0,ballGroup);seam.rotation.set(i*.8,i*1.1,i*.45)}}
  else if(type==='bouling'){ball=add(new THREE.SphereGeometry(.52,18,14),material(0x4776ed),0,0,0,ballGroup);for(let i=0;i<3;i++)add(new THREE.SphereGeometry(.07,10,8),material(0x17264f),-.15+i*.15,.38,i===1?-.28:.16,ballGroup)}
  else{ball=add(new THREE.SphereGeometry(.46,18,14),white,0,0,0,ballGroup);for(let i=0;i<5;i++){const patch=add(new THREE.CircleGeometry(.12,5),black,Math.cos(i*1.256)*.28,Math.sin(i*1.256)*.28,.42,ballGroup);patch.rotation.z=i*.7}}
  ballGroup.position.set(0,.55,3.7);
  const resize=()=>{const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)};const observer=new ResizeObserver(resize);observer.observe(host);resize();
  let frame=0,last=0,shot=null,disposed=false,resolveShot=null;
  function animate(t){if(disposed)return;frame=requestAnimationFrame(animate);const dt=Math.min(.04,(t-last)/1000||.016);last=t;mascot.rotation.z=Math.sin(t*.0018)*.035;ballGroup.rotation.x+=dt*1.7;if(shot){shot.t+=dt*1.15;const v=clamp(shot.t,0,1);ballGroup.position.x=shot.miss?2.9*v: (type==='basketbol'?2.6*v:0);ballGroup.position.z=3.7-9*v;ballGroup.position.y=type==='basketbol'?.55+v*2.8+Math.sin(v*Math.PI)*1.15:type==='futbol'?.55+v*.65+Math.sin(v*Math.PI)*.75:.55+Math.sin(v*Math.PI)*.45;ballGroup.rotation.z+=dt*6;if(v>=1){if(type==='bouling'&&!shot.miss)pins.forEach((pin,i)=>{pin.rotation.z=(i%2?1:-1)*.9;pin.position.x+=(i%2?1:-1)*.45});if(type==='futbol'&&shot.miss&&keeper)keeper.rotation.z=.8;setTimeout(()=>{if(disposed)return;ballGroup.position.set(0,.55,3.7);ballGroup.rotation.set(0,0,0);mascot.rotation.set(0,0,0);pins.forEach(pin=>{pin.rotation.set(0,0,0);pin.position.set(pin.userData.homeX,pin.position.y,pin.userData.homeZ)});if(keeper)keeper.rotation.z=0;if(resolveShot){resolveShot();resolveShot=null}},550);shot=null}}renderer.render(scene,camera)}
  frame=requestAnimationFrame(animate);
  return{dispose(){disposed=true;cancelAnimationFrame(frame);observer.disconnect();if(resolveShot){resolveShot();resolveShot=null}renderer.dispose();scene.traverse(o=>{if(o.isMesh){o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose()}});host.innerHTML=''},playResult(correct){return new Promise(resolve=>{if(disposed){resolve();return}resolveShot=resolve;shot={t:0,miss:correct===false};mascot.rotation.z=correct===false?-.2:.15})}};
}
