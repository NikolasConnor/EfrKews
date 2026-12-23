import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const $ = id => document.getElementById(id);
const root = $('game');
const keys = Object.create(null);
const touch = { left:false, right:false, gas:false, brake:false };
const clock = new THREE.Clock();
const world = { trees:[], rocks:[], obstacles:[], ramps:[], ground:null, road:null, grass:null, marks:[] };
const state = { started:false, paused:false, speed:0, distance:0, heading:0, lean:0, suspension:0, verticalVelocity:0, airborne:false, rpm:1800, gear:1, rampLock:0, sound:false, health:100, collisionLock:0, wrecked:false, tricks:0, trickName:'', trickTimer:0, trickValue:0, trickSpin:0, crashPose:0, crashFlash:0 };
let scene, camera, renderer, bike, chassis, frontWheel, rearWheel, frontFork, rearSwing, riderModel, engineOsc, engineGain, audioContext;
const mat = (color, roughness=.78, metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
const M = {
  red:mat(0xe84a2b,.52), redDark:mat(0x9f2e1e,.65), white:mat(0xe9e7dc,.5),
  black:mat(0x20231f,.8), rubber:mat(0x171916,.94), metal:mat(0x969b96,.32,.72),
  chrome:mat(0xb8bdb5,.22,.85), glass:mat(0x9cc6c6,.18,.25), orange:mat(0xf15a32,.45),
  dirt:mat(0x69543d,1), grass:mat(0x526a3e,1), bark:mat(0x554638,1),
  leaf:mat(0x344b31,1), leaf2:mat(0x526b40,1), yellow:mat(0xd8c94e,.55)
};
function add(geo, material, parent, x=0, y=0, z=0) {
  const o = new THREE.Mesh(geo, material); o.position.set(x,y,z);
  o.castShadow = false; o.receiveShadow = false; parent.add(o); return o;
}
function box(parent,w,h,d,material,x,y,z) { return add(new THREE.BoxGeometry(w,h,d),material,parent,x,y,z); }
function rod(parent,a,b,r,material,r2=r) {
  const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), v=B.clone().sub(A);
  const o=add(new THREE.CylinderGeometry(r2,r,v.length(),8),material,parent);
  o.position.copy(A.add(B).multiplyScalar(.5));
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()); return o;
}
function makeRider(parent) {
  const rider=new THREE.Group(); parent.add(rider);
  const suit=mat(0x292e2a,.76), fabric=mat(0x3a4039,.9), pants=mat(0x252a26,.88);
  const red=mat(0xd9472a,.48), white=mat(0xe9e7dc,.52), boot=mat(0x242722,.62);
  const rubber=mat(0x171b18,.82), helmet=mat(0xe7e5da,.3), visor=mat(0x202a29,.2,.22), metal=mat(0x9da39b,.32,.65);
  const capsuleBetween=(a,b,r,material,radial=12)=>{
    const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A);
    const mesh=add(new THREE.CapsuleGeometry(r,Math.max(.01,v.length()-r*2),5,radial),material,rider);
    mesh.position.copy(A.add(B).multiplyScalar(.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()); return mesh;
  };
  // Seated motocross posture: hips back, chest forward, elbows bent toward the grips.
  const pelvis=add(new THREE.SphereGeometry(.19,20,16),pants,rider,0,1.43,.29); pelvis.scale.set(1,.72,1.12);
  const torso=add(new THREE.CapsuleGeometry(.205,.40,8,18),suit,rider,0,1.68,-.025);
  torso.rotation.x=-.43; torso.rotation.z=.025;
  const chest=add(new THREE.SphereGeometry(.225,20,16),red,rider,0,1.76,-.105);
  chest.scale.set(1.02,.78,.74); chest.rotation.x=-.38;
  const chestPanel=add(new THREE.BoxGeometry(.22,.22,.035),white,rider,0,1.77,-.27); chestPanel.rotation.x=-.38;
  const back=add(new THREE.SphereGeometry(.19,16,12),fabric,rider,0,1.82,.10); back.scale.set(1,.9,.65);
  const collar=add(new THREE.TorusGeometry(.145,.045,10,24),rubber,rider,0,1.91,-.13); collar.rotation.x=Math.PI/2;
  // Shoulder caps, articulated forearms, gloves and visible elbow protection.
  for(const side of [-1,1]) {
    add(new THREE.SphereGeometry(.125,16,12),red,rider,side*.225,1.77,-.08).scale.set(1,.8,1.05);
    capsuleBetween([side*.22,1.76,-.08],[side*.34,1.58,-.34],.073,suit);
    add(new THREE.SphereGeometry(.082,12,10),white,rider,side*.34,1.59,-.32);
    capsuleBetween([side*.34,1.58,-.34],[side*.405,1.45,-.55],.052,fabric);
    const gloveMesh=add(new THREE.CapsuleGeometry(.055,.085,4,10),rubber,rider,side*.405,1.435,-.565);
    gloveMesh.rotation.x=Math.PI/2; gloveMesh.rotation.z=side*.12;
    box(rider,.10,.045,.09,red,side*.405,1.47,-.56);
    // Thighs clamp the tank; knees and tall reinforced boots sit at the footpegs.
    capsuleBetween([side*.12,1.43,.30],[side*.245,1.12,.02],.105,pants);
    add(new THREE.SphereGeometry(.105,14,12),white,rider,side*.245,1.12,.02);
    capsuleBetween([side*.245,1.12,.02],[side*.19,.84,.22],.078,boot);
    const shin=box(rider,.13,.22,.065,white,side*.19,.99,.075); shin.rotation.x=-.18;
    const bootShaft=add(new THREE.CapsuleGeometry(.085,.20,5,12),boot,rider,side*.19,.84,.18);
    bootShaft.rotation.x=Math.PI/2.7;
    const toe=add(new THREE.BoxGeometry(.17,.12,.25),boot,rider,side*.19,.76,.06); toe.rotation.x=-.12;
    box(rider,.18,.035,.20,metal,side*.19,.715,.08);
    box(rider,.12,.12,.045,red,side*.19,.86,.115);
  }
  // Full motocross helmet with angular chin, peak, goggle lens and vents.
  const helmetShell=add(new THREE.SphereGeometry(.205,28,20),helmet,rider,0,2.075,-.235);
  helmetShell.scale.set(.98,1.12,1.10);
  const chinGuard=add(new THREE.SphereGeometry(.145,20,14),white,rider,0,1.985,-.365);
  chinGuard.scale.set(.82,.55,.85);
  const jaw=add(new THREE.BoxGeometry(.19,.09,.13),helmet,rider,0,1.99,-.40); jaw.rotation.x=-.18;
  const peak=add(new THREE.BoxGeometry(.43,.045,.27),red,rider,0,2.19,-.405); peak.rotation.x=-.12;
  const peakEdge=box(rider,.39,.018,.035,white,0,2.17,-.53);
  const goggles=add(new THREE.BoxGeometry(.325,.09,.055),visor,rider,0,2.105,-.423);
  const goggleFrame=add(new THREE.BoxGeometry(.35,.115,.025),rubber,rider,0,2.105,-.414);
  const lens=add(new THREE.BoxGeometry(.285,.065,.012),visor,rider,0,2.105,-.433);
  box(rider,.055,.12,.025,red,0,2.02,-.435);
  for(const side of [-1,1]) {
    const vent=add(new THREE.SphereGeometry(.025,8,8),rubber,rider,side*.13,2.18,-.31);
    vent.scale.set(1,.6,.7);
    box(rider,.035,.16,.025,red,side*.17,2.075,-.33);
  }
  return rider;
}
function makeNumberTexture() {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=320;
  const c=canvas.getContext('2d'); c.fillStyle='#e9e7dc'; c.fillRect(0,0,512,320);
  c.strokeStyle='#ef4e2c'; c.lineWidth=24; c.strokeRect(12,12,488,296);
  c.fillStyle='#18201d'; c.font='900 236px Arial'; c.textAlign='center'; c.textBaseline='middle'; c.fillText('28',256,169);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; return texture;
}
function makeWheel(parent,z,isFront=false) {
  const group=new THREE.Group(); parent.add(group); group.position.z=z;
  const wheel=new THREE.Group(); group.add(wheel);
  // Proper motocross tyre: rounded carcass, sidewalls and individually modelled tread blocks.
  const tire=add(new THREE.TorusGeometry(.365,.105,18,72),M.rubber,wheel); tire.rotation.y=Math.PI/2;
  const sidewallMat=mat(0x252823,.98);
  for(const side of [-1,1]) {
    const sidewall=add(new THREE.TorusGeometry(.365,.012,8,64),sidewallMat,wheel,side*.094,0,0);
    sidewall.rotation.y=Math.PI/2;
    const bead=add(new THREE.TorusGeometry(.315,.009,6,64),M.chrome,wheel,side*.102,0,0); bead.rotation.y=Math.PI/2;
  }
  // Alternating shoulder and centre knobs follow the circumference instead of floating around the tyre.
  const knobMat=mat(0x111410,1);
  for(let i=0;i<36;i++) {
    const a=i*Math.PI*2/36;
    for(const lane of [-.052,0,.052]) {
      const shoulder=Math.abs(lane)>.04;
      const knob=add(new THREE.BoxGeometry(shoulder?.052:.046,.074,.052),knobMat,wheel,lane,Math.sin(a)*.447,Math.cos(a)*.447);
      knob.rotation.x=Math.PI/2-a; knob.rotation.y=lane*5;
    }
  }
  // Aluminium rim, hub, 36 crossed spokes on both sides and proper axle hardware.
  const rim=add(new THREE.TorusGeometry(.286,.018,8,64),M.chrome,wheel); rim.rotation.y=Math.PI/2;
  const hub=add(new THREE.CylinderGeometry(.067,.067,.19,24),M.metal,wheel); hub.rotation.z=Math.PI/2;
  const axle=add(new THREE.CylinderGeometry(.032,.032,.24,16),M.chrome,wheel); axle.rotation.z=Math.PI/2;
  for(let i=0;i<18;i++) {
    const a=i*Math.PI*2/18;
    for(const side of [-1,1]) {
      const x=side*.078, offset=(i%2?1:-1)*.035;
      rod(wheel,[x,.0+Math.sin(a)*.282,Math.cos(a)*.282],[x+offset,Math.sin(a+Math.PI/18)*.065,Math.cos(a+Math.PI/18)*.065],.0045,M.chrome);
    }
  }
  // Ventilated brake rotor and caliper on the left side.
  const disc=add(new THREE.CylinderGeometry(.225,.225,.012,48),M.chrome,wheel,-.105,0,0); disc.rotation.z=Math.PI/2;
  const inner=add(new THREE.TorusGeometry(.145,.009,6,48),M.metal,wheel,-.115,0,0); inner.rotation.y=Math.PI/2;
  for(let i=0;i<16;i++) {
    const a=i*Math.PI/8;
    add(new THREE.SphereGeometry(.009,6,6),M.black,wheel,-.114,Math.sin(a)*.185,Math.cos(a)*.185);
  }
  box(wheel,.055,.12,.08,M.black,-.17,.13,.15);
  return group;
}
function makeBike() {
  bike=new THREE.Group(); scene.add(bike);
  chassis=new THREE.Group(); bike.add(chassis);
  // Slim motocross frame and sculpted tank/seat instead of block-shaped body parts.
  box(chassis,.23,.13,.66,M.black,0,.83,.02);
  rod(chassis,[-.11,.88,-.35],[-.20,.69,.34],.035,M.metal);
  rod(chassis,[.11,.88,-.35],[.20,.69,.34],.035,M.metal);
  box(chassis,.34,.14,.31,M.white,0,1.02,.15);
  const tank=add(new THREE.SphereGeometry(1,32,24),M.white,chassis,0,1.19,-.17);
  tank.scale.set(.235,.17,.34); tank.rotation.x=-.12;
  const tankTop=add(new THREE.SphereGeometry(1,24,16),M.red,chassis,0,1.315,-.22);
  tankTop.scale.set(.17,.035,.23);
  for(const side of [-1,1]) {
    const shroud=add(new THREE.SphereGeometry(1,24,16),M.red,chassis,side*.205,1.13,-.39);
    shroud.scale.set(.075,.135,.29); shroud.rotation.x=-.22;
    const rearPanel=add(new THREE.SphereGeometry(1,20,14),M.white,chassis,side*.18,1.12,.34);
    rearPanel.scale.set(.065,.105,.25); rearPanel.rotation.x=.12;
  }
  const seat=add(new THREE.CapsuleGeometry(.105,.38,5,16),M.black,chassis,0,1.31,.39);
  seat.rotation.x=Math.PI/2;
  const seatTrim=add(new THREE.CapsuleGeometry(.075,.35,4,12),M.redDark,chassis,0,1.365,.39);
  seatTrim.rotation.x=Math.PI/2;
  // Front number plate with real 28 lettering texture.
  const plateShape=new THREE.Shape();
  plateShape.moveTo(-.19,-.17); plateShape.lineTo(.19,-.17); plateShape.lineTo(.17,.14); plateShape.lineTo(.10,.19); plateShape.lineTo(-.10,.19); plateShape.lineTo(-.17,.14); plateShape.closePath();
  add(new THREE.ShapeGeometry(plateShape),M.red,chassis,0,1.49,-.66);
  const numberTexture=makeNumberTexture();
  const number=box(chassis,.335,.265,.012,new THREE.MeshStandardMaterial({map:numberTexture,roughness:.6}),0,1.50,-.704);
  number.rotation.x=-.08;
  // Side number plates make the bike's #28 identity visible from the chase camera.
  for(const side of [-1,1]) {
    box(chassis,.055,.27,.48,M.white,side*.205,1.12,.03);
    const sideDecal=add(new THREE.PlaneGeometry(.42,.235),new THREE.MeshStandardMaterial({map:numberTexture,roughness:.62,side:THREE.DoubleSide}),chassis,side*.236,1.12,.03);
    sideDecal.rotation.y=side*Math.PI/2;
  }
  // Engine block, cooling fins, clutch cover, exhaust and chain.
  const engine=add(new THREE.CylinderGeometry(.235,.255,.34,20),M.metal,chassis,0,.72,.09); engine.rotation.z=Math.PI/2;
  add(new THREE.CylinderGeometry(.16,.16,.035,20),M.chrome,chassis,.19,.72,.09).rotation.z=Math.PI/2;
  for(let i=0;i<9;i++) box(chassis,.37,.014,.035,M.black,0,.54+i*.043,.07);
  const clutch=add(new THREE.CylinderGeometry(.145,.145,.045,24),M.chrome,chassis,-.205,.72,.09); clutch.rotation.z=Math.PI/2;
  const clutchCap=add(new THREE.CylinderGeometry(.09,.09,.052,20),M.black,chassis,-.235,.72,.09); clutchCap.rotation.z=Math.PI/2;
  for(let i=0;i<8;i++){ const fin=box(chassis,.26,.012,.045,M.chrome,0,.66+i*.022,.23); fin.rotation.x=-.12; }
  rod(chassis,[.12,.58,.15],[.28,.48,.53],.035,M.metal);
  // Front fork and rear swingarm.
  frontFork=new THREE.Group(); chassis.add(frontFork);
  rod(frontFork,[-.16,.42,-.72],[-.16,1.31,-.55],.047,M.chrome);
  rod(frontFork,[.16,.42,-.72],[.16,1.31,-.55],.047,M.chrome);
  box(frontFork,.47,.12,.25,M.red,0,1.28,-.56);
  box(frontFork,.34,.055,.16,M.metal,0,1.37,-.55);
  for(const side of [-1,1]) { const guard=box(frontFork,.105,.64,.12,M.white,side*.16,.78,-.67); guard.rotation.x=-.16; }
  rearSwing=new THREE.Group(); chassis.add(rearSwing);
  rod(rearSwing,[0,.76,.20],[0,.42,.72],.045,M.metal);
  rod(rearSwing,[-.13,.75,.18],[.13,.75,.18],.025,M.black);
  rod(rearSwing,[0,.78,.25],[0,.49,.62],.045,M.orange);
  // Exhaust silencer on the right side.
  rod(chassis,[.20,.72,.10],[.32,.85,.54],.055,M.metal,.075);
  const silencer=add(new THREE.CylinderGeometry(.075,.09,.43,12),M.black,chassis,.31,.87,.66); silencer.rotation.x=Math.PI/2.8;
  // Handlebar, grips, levers, headlight and fenders.
  rod(chassis,[-.48,1.42,-.55],[.48,1.42,-.55],.035,M.black);
  for(const s of [-1,1]) {
    rod(chassis,[s*.39,1.42,-.55],[s*.48,1.43,-.66],.043,M.rubber);
    rod(chassis,[s*.15,.67,.13],[s*.25,.61,.32],.026,M.metal);
    box(chassis,.08,.08,.26,M.red,s*.22,1.15,-.42);
  }
  box(chassis,.26,.20,.045,M.glass,0,1.36,-.755);
  const frontFender=box(chassis,.38,.07,.70,M.red,0,.91,-.86); frontFender.rotation.x=-.16;
  const rearFender=box(chassis,.37,.07,.67,M.white,0,1.16,.79); rearFender.rotation.x=.08;
  frontWheel=makeWheel(chassis,-.73,true); rearWheel=makeWheel(chassis,.72,false);
  riderModel=makeRider(chassis);
  bike.traverse(o=>{if(o.isMesh && o.geometry){o.geometry.computeBoundingSphere();o.castShadow=o.geometry.boundingSphere.radius>.13;}});
  bike.position.set(0,0,0);
}
function makeTree(x,z,scale=1) {
  const group=new THREE.Group(); scene.add(group); group.position.set(x,0,z); group.scale.setScalar(scale);
  add(new THREE.CylinderGeometry(.19,.29,3.15,10),M.bark,group,0,1.57,0);
  for(let tier=0;tier<4;tier++) {
    const y=2.35+tier*.67, radius=1.42-tier*.22;
    const crown=add(new THREE.ConeGeometry(radius,2.05-tier*.12,9,3),tier%2?M.leaf:M.leaf2,group,0,y,0);
    crown.rotation.y=tier*.43; crown.castShadow=true;
    for(let j=0;j<5;j++){const ang=j*Math.PI*2/5+tier*.47;rod(group,[Math.cos(ang)*.12,y-.22,Math.sin(ang)*.12],[Math.cos(ang)*radius*.78,y-.52,Math.sin(ang)*radius*.78],.07,M.leaf);}
  }
  for(let j=0;j<4;j++){const ang=j*Math.PI/2+.4;rod(group,[Math.cos(ang)*.12,.16,Math.sin(ang)*.12],[Math.cos(ang)*.62,.055,Math.sin(ang)*.62],.075,M.bark);}
  world.trees.push(group); world.obstacles.push({object:group,radius:.52*scale,type:'tree'});
}
function makeSurfaceTexture(base, count, seed, isRoad=false) {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=512;
  const ctx=canvas.getContext('2d'); ctx.fillStyle=base; ctx.fillRect(0,0,512,512);
  let n=seed;
  const rand=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};
  for(let i=0;i<count;i++) {
    const x=rand()*512,y=rand()*512,r=isRoad?rand()*2.6+.35:rand()*4+.5;
    const shade=Math.floor(rand()*48);
    ctx.fillStyle=isRoad?`rgba(${shade+75},${shade+55},${shade+35},${rand()*.24})`:`rgba(${shade+55},${shade+75},${shade+40},${rand()*.2})`;
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
  }
  if(isRoad) {
    for(const x of [145,365]) {
      ctx.strokeStyle='rgba(35,29,22,.14)'; ctx.lineWidth=9; ctx.beginPath(); ctx.moveTo(x,0); ctx.bezierCurveTo(x-22,150,x+18,350,x,512); ctx.stroke();
    }
  }
  const texture=new THREE.CanvasTexture(canvas); texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(isRoad?2:18,isRoad?24:18); texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=8; return texture;
}
function makeTerrainGeometry(width,depth,segmentsX,segmentsZ) {
  const geometry=new THREE.PlaneGeometry(width,depth,segmentsX,segmentsZ);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), z=p.getY(i);
    const r=Math.sin(x*.31+z*.045)*.10+Math.sin(z*.17-x*.13)*.055;
    p.setZ(i,r);
  }
  geometry.computeVertexNormals(); return geometry;
}

function makeRamp(z,x=0) {
  // A compact packed-earth kicker: a real wedge mesh, not a floating box.
  const w=2.55, length=7.2, h=.78;
  const vertices=[
    -w,0,length/2,  w,0,length/2,
    -w,h,-length/2, w,h,-length/2,
    -w,0,-length/2, w,0,-length/2
  ];
  const indices=[0,2,1,1,2,3,0,4,2,1,3,5,0,1,5,0,5,4,2,4,5,2,5,3];
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const material=mat(0x806345,1);
  const mesh=add(geometry,material,scene,x,-.08,z);
  mesh.castShadow=true; mesh.receiveShadow=true;
  world.ramps.push({mesh,z,x,triggered:false});
}

function makeWorld() {
  scene.background=new THREE.Color(0xaebba8); scene.fog=new THREE.Fog(0xaebba8,42,175);
  scene.add(new THREE.HemisphereLight(0xdce7ee,0x514536,1.12));
  const fill=new THREE.DirectionalLight(0xc5d7d0,.38); fill.position.set(18,10,14); scene.add(fill);
  const sun=new THREE.DirectionalLight(0xffe8c9,2.35); sun.position.set(-16,24,-12); sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024); sun.shadow.bias=-0.00012; sun.shadow.normalBias=0.035; sun.shadow.radius=3; sun.shadow.camera.left=-22; sun.shadow.camera.right=22; sun.shadow.camera.top=22; sun.shadow.camera.bottom=-22; scene.add(sun);
  const groundMat=new THREE.MeshStandardMaterial({map:makeSurfaceTexture('#596a49',18000,17,false),roughness:1});
  const roadMat=new THREE.MeshStandardMaterial({map:makeSurfaceTexture('#765d42',14500,29,true),roughness:1});
  world.ground=add(makeTerrainGeometry(180,300,90,150),groundMat,scene,0,-.14,-110); world.ground.rotation.x=-Math.PI/2; world.ground.receiveShadow=true;
  world.road=add(makeTerrainGeometry(7.2,300,28,180),roadMat,scene,0,-.09,-110); world.road.rotation.x=-Math.PI/2; world.road.receiveShadow=true;
  // Instanced ground cover: rich forest floor with only one additional draw call.
  const grassGeo=new THREE.ConeGeometry(.026,.19,3,1);
  const grassMat=new THREE.MeshStandardMaterial({color:0x82956a,roughness:1});
  world.grass=new THREE.InstancedMesh(grassGeo,grassMat,2600);
  world.grass.frustumCulled=false;
  const grassDummy=new THREE.Object3D();
  let grassSeed=93271;
  const grassRand=()=>{grassSeed=(grassSeed*1664525+1013904223)>>>0;return grassSeed/4294967296;};
  for(let i=0;i<2600;i++){
    let x=(grassRand()-.5)*145;
    if(Math.abs(x)<5.2)x+=(x<0?-1:1)*6.2;
    const z=(grassRand()-.5)*285;
    grassDummy.position.set(x,-.055,z);
    grassDummy.rotation.set((grassRand()-.5)*.16,grassRand()*Math.PI*2,(grassRand()-.5)*.16);
    const scale=.45+grassRand()*1.35;
    grassDummy.scale.set(scale,scale,scale); grassDummy.updateMatrix();
    world.grass.setMatrixAt(i,grassDummy.matrix);
    world.grass.setColorAt(i,new THREE.Color(0x82966a).multiplyScalar(.72+grassRand()*.5));
  }
  world.grass.instanceMatrix.needsUpdate=true;
  world.grass.position.set(0,-.10,-110);
  scene.add(world.grass);
  // Five spaced kickers give the free-ride route a readable rhythm and real airtime.
  [-34,-82,-132,-188,-246].forEach((z,i)=>makeRamp(z,(i%2===0?-.45:.45)));
  for(let i=0;i<76;i++) { const z=18-i*4.1, side=i%2?1:-1; makeTree(side*(6+Math.random()*11),z,.75+Math.random()*.65); }
  for(let i=0;i<70;i++) {
    const x=(Math.random()-.5)*34,z=14-Math.random()*285;
    if(Math.abs(x)>4.8) { const size=.22+Math.random()*.48; const rock=add(new THREE.DodecahedronGeometry(size,1),M.dirt,scene,x,size*.62,z); rock.castShadow=true; rock.receiveShadow=true; rock.scale.set(1.05,.78,.92); rock.rotation.set(Math.random(),Math.random(),Math.random()); world.rocks.push(rock); world.obstacles.push({object:rock,radius:size*.92+.38,type:'rock'}); }
  }
  const skyCanvas=document.createElement('canvas'); skyCanvas.width=32; skyCanvas.height=512;
  const skyCtx=skyCanvas.getContext('2d'), skyGrad=skyCtx.createLinearGradient(0,0,0,512);
  skyGrad.addColorStop(0,'#8299a0'); skyGrad.addColorStop(.42,'#b8c4b1'); skyGrad.addColorStop(.78,'#d4d0b2'); skyGrad.addColorStop(1,'#a4ad88');
  skyCtx.fillStyle=skyGrad; skyCtx.fillRect(0,0,32,512);
  const skyTexture=new THREE.CanvasTexture(skyCanvas); skyTexture.colorSpace=THREE.SRGBColorSpace;
  const sky=add(new THREE.SphereGeometry(180,32,20),new THREE.MeshBasicMaterial({map:skyTexture,side:THREE.BackSide,depthWrite:false}),scene,0,0,0); sky.renderOrder=-1;
  // Distant layered forest silhouettes soften the horizon and add depth.
  for(let i=0;i<46;i++) {
    const x=(i-23)*7.5, z=-125-(i%5)*8, h=13+(i%7)*1.8;
    const trunk=add(new THREE.CylinderGeometry(.22,.42,h*.48,7),M.bark,scene,x,h*.24,z);
    const crown=add(new THREE.ConeGeometry(4.8,h*.68,8),i%3?M.leaf:M.leaf2,scene,x,h*.70,z);
    crown.rotation.y=i*.61;
  }
}
function initAudio() {
  if(audioContext) return;
  const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
  audioContext=new AC(); engineOsc=audioContext.createOscillator(); engineGain=audioContext.createGain();
  const filter=audioContext.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=420;
  engineOsc.type='sawtooth'; engineOsc.frequency.value=48; engineGain.gain.value=0;
  engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(audioContext.destination); engineOsc.start();
}
function updateAudio() {
  if(!audioContext||!engineOsc) return;
  const now=audioContext.currentTime, active=state.started&&!state.paused&&state.sound;
  engineOsc.frequency.setTargetAtTime(32+state.rpm/60*2.25,now,.055);
  engineGain.gain.setTargetAtTime(active ? 0.022+state.rpm/110000 : 0,now,.09);
}
function bind() {
  addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
  $('startBtn').onclick=()=>{state.started=true;initAudio();audioContext?.resume();$('intro').classList.add('out');$('pauseBtn').classList.remove('hidden');updateAudio();};
  $('pauseBtn').onclick=togglePause; $('resumeBtn').onclick=togglePause;
  $('fullscreenBtn').onclick=()=>{if(!document.fullscreenElement)document.documentElement.requestFullscreen?.();else document.exitFullscreen?.();};
  const soundButton=$('soundBtn'); if(soundButton) soundButton.onclick=()=>{state.sound=!state.sound;initAudio();audioContext?.resume();soundButton.classList.toggle('active',state.sound);updateAudio();};
  addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();if(k==='escape'&&state.started)togglePause();keys[k]=true;});
  addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
  document.querySelectorAll('[data-trick]').forEach(button=>{const code=button.dataset.trick;const down=e=>{e.preventDefault();keys[code]=true;};const up=e=>{e.preventDefault();keys[code]=false;};button.addEventListener('pointerdown',down);button.addEventListener('pointerup',up);button.addEventListener('pointercancel',up);button.addEventListener('lostpointercapture',up);});
  document.querySelectorAll('[data-control]').forEach(button=>{
    const key=button.dataset.control;
    const down=e=>{e.preventDefault();touch[key]=true;button.setPointerCapture?.(e.pointerId);};
    const up=e=>{e.preventDefault();touch[key]=false;};
    button.addEventListener('pointerdown',down); button.addEventListener('pointerup',up); button.addEventListener('pointercancel',up); button.addEventListener('lostpointercapture',up);
  });
}
function togglePause() {
  if(!state.started) return;
  state.paused=!state.paused; $('pause').classList.toggle('hidden',!state.paused);
  $('pauseBtn').classList.toggle('hidden',state.paused); if(!state.paused) clock.getDelta(); updateAudio();
}
function update(dt) {
  state.collisionLock=Math.max(0,state.collisionLock-dt); state.trickTimer=Math.max(0,state.trickTimer-dt);
  const gas=keys.w||keys.arrowup||touch.gas, stop=keys.s||keys.arrowdown||touch.brake;
  const left=keys.a||keys.arrowleft||touch.left, right=keys.d||keys.arrowright||touch.right;
  const steer=(right?1:0)-(left?1:0);
  const kmh=state.speed*3.6;
  // Close-ratio automatic gearbox with engine braking and a believable enduro speed ceiling.
  const limits=[0,18,34,51,69,88];
  let nextGear=1;
  for(let i=1;i<limits.length;i++) if(kmh>limits[i]) nextGear=Math.min(i+1,5);
  state.gear=nextGear;
  const gearTop=[0,18,34,51,69,96][state.gear];
  const load=THREE.MathUtils.clamp(1-kmh/Math.max(gearTop,1),.12,1);
  const acceleration=gas&&!state.wrecked?8.6*load:0;
  const drag=gas?.62:1.05;
  const braking=stop?23:0;
  state.speed=THREE.MathUtils.clamp(state.speed+(acceleration-drag-braking)*dt,0,29.5);
  const rpmTarget=gas?Math.min(10800,1850+(state.speed/Math.max(gearTop/3.6,1))*7600):Math.max(1650,1850+state.speed*42);
  state.rpm=THREE.MathUtils.damp(state.rpm,rpmTarget,gas?5.5:3.2,dt);
  const steerStrength=.30+state.speed*.019;
  state.heading+=steer*steerStrength*dt;
  if(state.airborne&&(keys.q||keys.e)) state.trickSpin=THREE.MathUtils.clamp(state.trickSpin+(keys.q?-1:1)*dt*4,-Math.PI*2,Math.PI*2);
  state.lean=THREE.MathUtils.damp(state.lean,-steer*(.20+state.speed*.0065),5.2,dt);
  state.distance+=state.speed*dt/1000;
  bike.rotation.y=state.heading;
  bike.rotation.z=state.lean; bike.rotation.x=state.airborne?state.trickSpin:THREE.MathUtils.damp(bike.rotation.x,0,8,dt);
  const previousX=bike.position.x, previousZ=bike.position.z;
  const travelX=Math.sin(state.heading)*state.speed*dt*.52;
  const travelZ=-Math.cos(state.heading)*state.speed*dt;
  const nextX=THREE.MathUtils.clamp(previousX+travelX,-17,17), nextZ=previousZ+travelZ;
  // Swept-circle collision: test the entire frame movement, not only the final point.
  // This prevents tunnelling through tree trunks at high speed.
  let impact=null, impactT=1, impactPoint=null;
  if(state.collisionLock<=0 && !state.wrecked) {
    const sx=previousX, sz=previousZ, dx=nextX-sx, dz=nextZ-sz, len2=dx*dx+dz*dz;
    for(const obstacle of world.obstacles) {
      const o=obstacle.object, ox=o.position.x, oz=o.position.z-bike.position.y*0;
      const t=len2>1e-8?THREE.MathUtils.clamp(((ox-sx)*dx+(oz-sz)*dz)/len2,0,1):0;
      const px=sx+dx*t, pz=sz+dz*t, minDist=obstacle.radius+.64;
      const ddx=px-ox, ddz=pz-oz;
      if(ddx*ddx+ddz*ddz<minDist*minDist && t<impactT) { impact=obstacle; impactT=t; impactPoint={x:ox,z:oz,r:minDist,px,pz}; }
    }
  }
  if(impact) {
    const impactSpeed=state.speed, impactKmh=impactSpeed*3.6;
    const damage=impactKmh>4?THREE.MathUtils.clamp(Math.round(Math.pow(impactKmh/24,1.42)*9),1,82):0;
    state.health=Math.max(0,state.health-damage);
    const normal=new THREE.Vector3(impactPoint.px-impactPoint.x,0,impactPoint.pz-impactPoint.z);
    if(normal.lengthSq()<1e-5) normal.set(-travelX,0,-travelZ);
    if(normal.lengthSq()<1e-5) normal.set(0,0,1);
    normal.normalize();
    bike.position.x=impactPoint.x+normal.x*(impactPoint.r+.035);
    bike.position.z=impactPoint.z+normal.z*(impactPoint.r+.035);
    // Retain a small tangential slide at low impact; high-speed hits nearly stop the bike.
    const severity=THREE.MathUtils.clamp(impactKmh/75,0,1);
    state.speed*=1-severity*.94;
    state.heading+=THREE.MathUtils.clamp(normal.x*.22,-.22,.22)*severity;
    state.lean=normal.x*.55;
    state.collisionLock=.32+severity*.48;
    state.crashFlash=.3+severity*.3;
    if(impactKmh>34) { state.verticalVelocity=Math.min(3.2,impactSpeed*.07); state.airborne=true; state.crashPose=1; }
    if(state.health<=0) { state.wrecked=true; state.speed=0; state.crashPose=1; }
  } else {
    bike.position.x=nextX; bike.position.z=nextZ;
  }
  bike.position.x=THREE.MathUtils.clamp(bike.position.x,-17,17);

  // Hit the face of each dirt kicker once per pass; speed determines the launch arc.
  for(const ramp of world.ramps) {
    const relativeZ=ramp.z-bike.position.z;
    if(!ramp.triggered && relativeZ<-.9 && relativeZ>-3.9 &&
       Math.abs(bike.position.x-ramp.x)<2.05 && state.speed>7.5) {
      ramp.triggered=true;
      state.verticalVelocity=Math.max(state.verticalVelocity,Math.min(8.2,state.speed*.30));
      state.airborne=true;
    }
    if(relativeZ>18) ramp.triggered=false;
    if(relativeZ>28) ramp.z-=288;
    ramp.mesh.position.z=ramp.z;
  }


  if(state.airborne && state.trickTimer<=0 && !state.crashPose){let t=keys['1']?'WHIP':keys['2']?'SUPERMAN':keys['3']?'BACKFLIP':'';if(t){state.trickName=t;state.trickTimer=1.25;state.trickValue=t==='BACKFLIP'?500:t==='SUPERMAN'?350:250;state.tricks+=state.trickValue;if(t==='BACKFLIP')state.trickSpin=0;if(t==='WHIP')state.lean=.72;}}
  if(state.trickTimer>0&&state.airborne&&state.trickName==='SUPERMAN')chassis.rotation.x=THREE.MathUtils.damp(chassis.rotation.x,-.48,7,dt);
  if(state.trickTimer>0&&state.airborne&&state.trickName==='BACKFLIP')state.trickSpin=Math.min(Math.PI*2,state.trickSpin+dt*Math.PI*2/0.82);
  if(!state.airborne&&state.trickTimer<=0){state.trickName='';state.trickSpin=0;state.crashPose=0;}
  if(state.wrecked){state.speed=0;if(keys.r){bike.position.set(0,0,0);state.heading=0;state.health=100;state.wrecked=false;state.verticalVelocity=0;state.airborne=false;state.crashPose=0;state.collisionLock=1.2;keys.r=false;}}
  // Independent sprung chassis with gravity, rebound and terrain chatter.
  const bump=Math.sin(state.distance*42)*.014+Math.sin(state.distance*13)*.022+Math.sin(state.distance*4.2)*.028;
  if(state.airborne || bike.position.y>0) {
    state.verticalVelocity-=18.5*dt;
    bike.position.y+=state.verticalVelocity*dt;
    if(bike.position.y<=0) {
      bike.position.y=0; state.verticalVelocity=0; state.airborne=false;
      state.suspension=THREE.MathUtils.clamp(-.085+state.speed*.001,.0,.035);
    }
  } else {
    state.suspension=THREE.MathUtils.damp(state.suspension,bump+(stop?-.025:0),13,dt);
  }
  const suspensionTravel=state.airborne?0:state.suspension;
  chassis.position.y=suspensionTravel;
  chassis.rotation.x=THREE.MathUtils.damp(chassis.rotation.x,state.airborne?-.10:(gas?-.025:0),4.5,dt);
  if(riderModel){riderModel.rotation.z=THREE.MathUtils.damp(riderModel.rotation.z,state.crashPose?-.72:0, state.crashPose?2.2:5,dt);riderModel.rotation.x=THREE.MathUtils.damp(riderModel.rotation.x,state.crashPose?.38:0,3.2,dt);}
  frontFork.position.y=suspensionTravel*.55;
  frontWheel.position.y=.405+suspensionTravel*.55;
  rearWheel.position.y=.405+suspensionTravel*.22;
  const wheelSpin=state.speed*dt/.47;
  frontWheel.rotation.x+=wheelSpin; rearWheel.rotation.x+=wheelSpin;

  $('speed').textContent=Math.round(state.speed*3.6);
  $('distance').innerHTML=state.distance.toFixed(2)+' <small>КМ</small>';
  const gearNode=$('gear'); if(gearNode) gearNode.textContent=state.gear;
  const rpmNode=$('rpm'); if(rpmNode) rpmNode.textContent=Math.round(state.rpm/100)*100;
  const rpmFill=$('rpmFill'); if(rpmFill) rpmFill.style.width=(state.rpm/11000*100)+'%';
  const airNode=$('airStatus'); if(airNode) airNode.textContent=state.wrecked?'WRECKED':state.airborne?'AIRBORNE':'GROUND'; const healthNode=$('health'); if(healthNode) healthNode.textContent=Math.round(state.health)+'%'; const healthFill=$('healthFill'); if(healthFill) healthFill.style.width=state.health+'%'; const trickNode=$('trickStatus'); if(trickNode) trickNode.textContent=state.wrecked?'РАЗБИТО · R — РЕМОНТ':state.trickTimer>0?state.trickName+' +'+state.trickValue:'Q/E — ВРАЩЕНИЕ · 1/2/3 — ТРЮКИ';

  world.ground.position.z=bike.position.z-110; world.road.position.z=bike.position.z-110; if(world.grass) world.grass.position.z=world.ground.position.z;
  for(const tree of world.trees) if(tree.position.z-bike.position.z>24) tree.position.z-=315;
  for(const rock of world.rocks) if(rock.position.z-bike.position.z>24) { rock.position.z-=300; rock.position.x=(Math.random()-.5)*34; if(Math.abs(rock.position.x)<4.8)rock.position.x+=Math.sign(rock.position.x||1)*6; }
  const speedBlend=THREE.MathUtils.clamp(state.speed/29.5,0,1);
  const desired=new THREE.Vector3(bike.position.x+Math.sin(state.heading)*1.6,3.55+speedBlend*.45+bike.position.y,bike.position.z+7.4+speedBlend*.9);
  camera.position.lerp(desired,1-Math.exp(-3.5*dt));
  const targetFov=62+speedBlend*5; const oldFov=camera.fov; camera.fov=THREE.MathUtils.damp(camera.fov,targetFov,2.4,dt); if(Math.abs(camera.fov-oldFov)>.015) camera.updateProjectionMatrix();
  camera.lookAt(bike.position.x,1.18+bike.position.y,bike.position.z-3.8);
  updateAudio();
}
function animate() {
  requestAnimationFrame(animate); const dt=Math.min(clock.getDelta(),.04);
  if(state.started&&!state.paused) update(dt);
  renderer.render(scene,camera);
}
function init() {
  try {
    scene=new THREE.Scene(); camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,350);
    camera.position.set(0,4.2,7.8);
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)); renderer.setSize(innerWidth,innerHeight);
    renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.02;
    root.appendChild(renderer.domElement); makeWorld(); makeBike(); bind(); camera.lookAt(0,1,0);
    $('loading').classList.add('done'); setTimeout(()=>$('loading')?.remove(),450); animate();
  } catch(error) { console.error(error); $('loading')?.classList.add('done'); $('error')?.classList.remove('hidden'); }
}
init();
if('serviceWorker' in navigator) addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.warn));
