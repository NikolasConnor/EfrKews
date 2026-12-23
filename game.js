import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const $ = id => document.getElementById(id);
const root = $('game');
const keys = Object.create(null);
const touch = { left:false, right:false, gas:false, brake:false };
const clock = new THREE.Clock();
const world = { trees:[], rocks:[], obstacles:[], ramps:[], buildings:[], traffic:[], streetlights:[], cityStatics:[], sidewalks:[], laneDashes:null, dashPositions:[], intersections:[], cityZ:0, police:null, ground:null, road:null, grass:null, marks:[] };
const state = { started:false, paused:false, speed:0, distance:0, heading:0, lean:0, suspension:0, verticalVelocity:0, airborne:false, rpm:1800, gear:1, rampLock:0, sound:false, health:100, collisionLock:0, wrecked:false, tricks:0, trickName:'', trickTimer:0, trickValue:0, trickSpin:0, crashPose:0, crashFlash:0 };
let scene, camera, rearCamera, renderer, cityFacadeTextures=[], sedanBodyGeometry, sedanCabinGeometry, bike, bikeShadow, rearMirrorNode, compactDevice=false, chassis, frontWheel, rearWheel, frontFork, rearSwing, riderModel, engineOsc, engineGain, audioContext;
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
  const tireRadius=isFront?.325:.305, tireTube=isFront?.067:.065, treadRadius=tireRadius+tireTube*.72, rimRadius=tireRadius-.085;
  const tire=add(new THREE.TorusGeometry(tireRadius,tireTube,18,72),M.rubber,wheel); tire.rotation.y=Math.PI/2;
  const sidewallMat=mat(0x252823,.98);
  for(const side of [-1,1]) {
    const sidewall=add(new THREE.TorusGeometry(tireRadius,.012,8,64),sidewallMat,wheel,side*.094,0,0);
    sidewall.rotation.y=Math.PI/2;
    const bead=add(new THREE.TorusGeometry(rimRadius+.02,.009,6,64),M.chrome,wheel,side*.102,0,0); bead.rotation.y=Math.PI/2;
  }
  // Shallow, moulded tread lugs: aligned to the tyre surface, not tall spikes.
  const knobMat=mat(0x171a16,1);
  const knobGeo=new THREE.BoxGeometry(.046,.012,.026);
  const knobs=new THREE.InstancedMesh(knobGeo,knobMat,108);
  const knobDummy=new THREE.Object3D(); const radial=new THREE.Vector3(), tangentX=new THREE.Vector3(1,0,0), tangentZ=new THREE.Vector3();
  const basis=new THREE.Matrix4(); let knobIndex=0;
  for(let i=0;i<36;i++) {
    const a=i*Math.PI*2/36;
    radial.set(0,Math.sin(a),Math.cos(a));
    tangentZ.crossVectors(tangentX,radial).normalize();
    basis.makeBasis(tangentX,radial,tangentZ);
    for(const lane of [-.052,0,.052]) {
      knobDummy.position.set(lane,radial.y*(tireRadius+tireTube*.78),radial.z*(tireRadius+tireTube*.78));
      knobDummy.quaternion.setFromRotationMatrix(basis);
      knobDummy.updateMatrix(); knobs.setMatrixAt(knobIndex++,knobDummy.matrix);
    }
  }
  knobs.instanceMatrix.needsUpdate=true; wheel.add(knobs);
  // Aluminium rim, hub and crossed spokes. Instancing keeps the wheel detailed without hundreds of draw calls.
  const rim=add(new THREE.TorusGeometry(rimRadius,.018,8,64),M.chrome,wheel); rim.rotation.y=Math.PI/2;
  const hub=add(new THREE.CylinderGeometry(.067,.067,.19,24),M.metal,wheel); hub.rotation.z=Math.PI/2;
  const axle=add(new THREE.CylinderGeometry(.032,.032,.24,16),M.chrome,wheel); axle.rotation.z=Math.PI/2;
  const spokeGeo=new THREE.CylinderGeometry(.0045,.0045,.31,5);
  const spokes=new THREE.InstancedMesh(spokeGeo,M.chrome,36);
  const spokeDummy=new THREE.Object3D(); let spokeIndex=0;
  for(let i=0;i<18;i++) {
    const a=i*Math.PI*2/18;
    for(const side of [-1,1]) {
      const x=side*.078, offset=(i%2?1:-1)*.035;
      const A=new THREE.Vector3(x,Math.sin(a)*(rimRadius-.004),Math.cos(a)*(rimRadius-.004));
      const B=new THREE.Vector3(x+offset,Math.sin(a+Math.PI/18)*.065,Math.cos(a+Math.PI/18)*.065);
      const delta=B.clone().sub(A);
      spokeDummy.position.copy(A.add(B).multiplyScalar(.5));
      spokeDummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
      spokeDummy.scale.y=delta.length()/.31;
      spokeDummy.updateMatrix(); spokes.setMatrixAt(spokeIndex++,spokeDummy.matrix);
    }
  }
  spokes.instanceMatrix.needsUpdate=true; wheel.add(spokes);
  // Ventilated brake rotor and caliper on the left side.
  const disc=add(new THREE.CylinderGeometry(tireRadius*.62,tireRadius*.62,.012,48),M.chrome,wheel,-.105,0,0); disc.rotation.z=Math.PI/2;
  const inner=add(new THREE.TorusGeometry(tireRadius*.40,.009,6,48),M.metal,wheel,-.115,0,0); inner.rotation.y=Math.PI/2;
  for(let i=0;i<16;i++) {
    const a=i*Math.PI/8;
    add(new THREE.SphereGeometry(.009,6,6),M.black,wheel,-.114,Math.sin(a)*tireRadius*.51,Math.cos(a)*tireRadius*.51);
  }
  box(wheel,.055,.12,.08,M.black,-.17,.11,.13);
  return group;
}
function makeBikeLiveryTexture() {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#e8e6dc';ctx.fillRect(0,0,512,256);
  ctx.fillStyle='#d94329';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(190,0);ctx.lineTo(110,256);ctx.lineTo(0,256);ctx.closePath();ctx.fill();
  ctx.fillStyle='#202722';ctx.beginPath();ctx.moveTo(190,0);ctx.lineTo(260,0);ctx.lineTo(180,256);ctx.lineTo(110,256);ctx.closePath();ctx.fill();
  ctx.fillStyle='#b7b8ae';ctx.fillRect(270,0,8,256);
  ctx.fillStyle='#202722';ctx.font='900 112px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('28',390,124);
  ctx.fillStyle='#d94329';ctx.font='900 22px Arial';ctx.fillText('EFRKEWS',390,214);
  ctx.fillStyle='rgba(255,255,255,.5)';ctx.fillRect(290,24,175,4);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=2;return texture;
}
function makeBike() {
  bike=new THREE.Group(); scene.add(bike);
  bikeShadow=add(new THREE.CircleGeometry(1,24),new THREE.MeshBasicMaterial({color:0x101512,transparent:true,opacity:.25,depthWrite:false}),scene,0,-.095,0);
  bikeShadow.rotation.x=-Math.PI/2; bikeShadow.scale.set(.62,1.25,1);
  chassis=new THREE.Group(); bike.add(chassis);
  const liveryMaterial=new THREE.MeshStandardMaterial({map:makeBikeLiveryTexture(),roughness:.58,metalness:.04});
  // Slim motocross frame and sculpted tank/seat instead of block-shaped body parts.
  box(chassis,.23,.13,.66,M.black,0,.83,.02);
  rod(chassis,[-.11,.88,-.35],[-.20,.69,.34],.035,M.metal);
  rod(chassis,[.11,.88,-.35],[.20,.69,.34],.035,M.metal);
  box(chassis,.34,.14,.31,M.white,0,1.02,.15);
  const tank=add(new THREE.SphereGeometry(1,32,24),liveryMaterial,chassis,0,1.19,-.17);
  tank.scale.set(.235,.17,.34); tank.rotation.x=-.12;
  const tankTop=add(new THREE.SphereGeometry(1,24,16),M.red,chassis,0,1.315,-.22);
  tankTop.scale.set(.17,.035,.23);
  for(const side of [-1,1]) {
    const shroud=add(new THREE.SphereGeometry(1,24,16),liveryMaterial,chassis,side*.205,1.13,-.39);
    shroud.scale.set(.075,.135,.29); shroud.rotation.x=-.22;
    const rearPanel=add(new THREE.SphereGeometry(1,20,14),liveryMaterial,chassis,side*.18,1.12,.34);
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
  rod(frontFork,[-.16,.29,-.72],[-.16,1.31,-.55],.047,M.chrome);
  rod(frontFork,[.16,.29,-.72],[.16,1.31,-.55],.047,M.chrome);
  box(frontFork,.47,.12,.25,M.red,0,1.28,-.56);
  box(frontFork,.34,.055,.16,M.metal,0,1.37,-.55);
  for(const side of [-1,1]) { const guard=box(frontFork,.105,.64,.12,M.white,side*.16,.78,-.67); guard.rotation.x=-.16; }
  rearSwing=new THREE.Group(); chassis.add(rearSwing);
  rod(rearSwing,[0,.76,.20],[0,.265,.72],.045,M.metal);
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
  const frontFender=box(chassis,.38,.07,.70,liveryMaterial,0,.82,-.86); frontFender.rotation.x=-.16;
  const rearFender=box(chassis,.37,.07,.67,liveryMaterial,0,.77,.79); rearFender.rotation.x=.08;
  frontWheel=makeWheel(chassis,-.73,true); rearWheel=makeWheel(chassis,.72,false);
  frontWheel.position.y=.285; rearWheel.position.y=.265;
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
  texture.anisotropy=2; return texture;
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
  const material=mat(0x555b59,.96);
  const mesh=add(geometry,material,scene,x,-.08,z);
  mesh.castShadow=false; mesh.receiveShadow=false;
  box(mesh,w*.82,.025,.22,mat(0xd2c6a4,.85),0,.11,length*.18);
  world.ramps.push({mesh,z,x,triggered:false});
}

function makeCar(color=0x9ca5a5, police=false) {
  const car=new THREE.Group(); car.userData.wheels=[];
  const carShadow=add(new THREE.CircleGeometry(1,16),new THREE.MeshBasicMaterial({color:0x101512,transparent:true,opacity:.22,depthWrite:false}),car,0,.015,0); carShadow.position.y=.05; carShadow.rotation.x=-Math.PI/2; carShadow.scale.set(1.02,1.75,1);
  const bodyMat=mat(color,.42,.12), dark=mat(0x202522,.78), glass=mat(0x263b42,.22,.12);
  const rubber=mat(0x151816,.95);
  if(!sedanBodyGeometry) {
    const shape=new THREE.Shape();
    shape.moveTo(-1.78,.16); shape.lineTo(-1.64,.58); shape.lineTo(-1.12,.78);
    shape.lineTo(.98,.78); shape.lineTo(1.58,.62); shape.lineTo(1.78,.20);
    shape.lineTo(1.48,.08); shape.lineTo(-1.48,.08); shape.closePath();
    sedanBodyGeometry=new THREE.ExtrudeGeometry(shape,{depth:1.82,steps:1,bevelEnabled:true,bevelSegments:2,bevelSize:.035,bevelThickness:.035});
    sedanBodyGeometry.translate(0,0,-.91); sedanBodyGeometry.rotateY(Math.PI/2); sedanBodyGeometry.computeVertexNormals();
  }
  if(!sedanCabinGeometry) {
    const cabinShape=new THREE.Shape();
    cabinShape.moveTo(-.94,.76); cabinShape.lineTo(-.59,1.48); cabinShape.lineTo(.43,1.48);
    cabinShape.lineTo(.94,.76); cabinShape.closePath();
    sedanCabinGeometry=new THREE.ExtrudeGeometry(cabinShape,{depth:1.38,steps:1,bevelEnabled:true,bevelSegments:2,bevelSize:.025,bevelThickness:.025});
    sedanCabinGeometry.translate(0,0,-.69); sedanCabinGeometry.rotateY(Math.PI/2); sedanCabinGeometry.computeVertexNormals();
  }
  add(sedanBodyGeometry,bodyMat,car);
  add(sedanCabinGeometry,bodyMat,car);
  // Separate glass panes follow the sloping roofline instead of a solid glass-coloured block.
  for(const side of [-1,1]) {
    const pane=box(car,.035,.42,1.15,glass,side*.704,1.16,-.02);
    pane.rotation.z=side*.015;
  }
  const windshield=box(car,1.20,.43,.035,glass,0,1.16,-.63); windshield.rotation.x=-.12;
  const rearGlass=box(car,1.16,.39,.035,glass,0,1.14,.61); rearGlass.rotation.x=.12;
  box(car,1.62,.12,.11,dark,0,.20,-1.78);
  box(car,1.62,.12,.11,dark,0,.20,1.78);
  box(car,.82,.10,.035,dark,0,.57,-1.80);
  // Front grille, paired headlights and rear lamps.
  box(car,.72,.20,.035,dark,0,.48,-1.81);
  for(const x of [-.64,.64]) {
    box(car,.27,.14,.04,mat(0xd9d6c8,.28),x,.59,-1.80);
    box(car,.25,.13,.04,mat(0xa52e25,.3),x,.56,1.80);
  }
  for(const x of [-.94,.94]) for(const z of [-1.12,1.12]) {
    const wheel=add(new THREE.CylinderGeometry(.34,.34,.19,18),rubber,car,x,.39,z);
    wheel.rotation.z=Math.PI/2; car.userData.wheels.push(wheel);
  }
  if(police) {
    box(car,.82,.11,.24,mat(0x181d1e,.25,.2),0,1.55,-.08);
    car.userData.redLight=add(new THREE.BoxGeometry(.32,.13,.16),mat(0xe3342d,.22,.2),car,-.23,1.66,-.08);
    car.userData.blueLight=add(new THREE.BoxGeometry(.32,.13,.16),mat(0x277de0,.22,.2),car,.23,1.66,-.08);
    car.userData.redLight.material.emissive=new THREE.Color(0x9d0808);
    car.userData.blueLight.material.emissive=new THREE.Color(0x092e9d);
    box(car,.12,.38,.018,mat(0xf1eee2,.6),-.92,.72,0);
    box(car,.12,.38,.018,mat(0xf1eee2,.6),.92,.72,0);
  }
  return car;
}
function makeFacadeTexture(seed=1) {
  const canvas=document.createElement('canvas'); canvas.width=256; canvas.height=512;
  const ctx=canvas.getContext('2d');
  let n=seed>>>0; const rand=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};
  const walls=['#aaa99f','#9b9d98','#b3aa9a','#858d8b'];
  ctx.fillStyle=walls[(seed-1)%walls.length]; ctx.fillRect(0,0,256,512);
  for(let y=0;y<512;y+=64){ctx.fillStyle='rgba(34,39,37,.15)';ctx.fillRect(0,y,256,2);}
  for(let x=0;x<256;x+=64){ctx.fillStyle='rgba(255,255,245,.10)';ctx.fillRect(x,0,2,512);}
  for(let i=0;i<260;i++){const x=rand()*256,y=rand()*512;ctx.fillStyle=rand()>.5?'rgba(35,40,37,.035)':'rgba(255,255,245,.045)';ctx.fillRect(x,y,rand()*18+2,rand()*7+1);}
  const cols=[18,65,112,159,206];
  for(let row=0;row<8;row++) for(const x of cols){
    const y=18+row*60, lit=rand()>.79;
    ctx.fillStyle='#555e5b';ctx.fillRect(x-3,y-3,34,43);
    ctx.fillStyle=lit?'#b8a783':'#35464a';ctx.fillRect(x,y,28,35);
    ctx.fillStyle=lit?'rgba(242,209,145,.55)':'rgba(171,201,204,.30)';ctx.fillRect(x+3,y+3,8,29);
    ctx.fillStyle='rgba(12,20,22,.65)';ctx.fillRect(x+13,y,2,35);ctx.fillRect(x,y+33,28,2);
    ctx.fillStyle='rgba(230,230,216,.42)';ctx.fillRect(x-4,y+38,36,3);
  }
  ctx.fillStyle='#555b58';ctx.fillRect(0,462,256,50);
  for(let x=8;x<250;x+=48){ctx.fillStyle='#273b3e';ctx.fillRect(x,470,38,34);ctx.fillStyle='rgba(202,216,206,.26)';ctx.fillRect(x+3,473,5,27);}
  ctx.fillStyle=seed%2?'#9d543b':'#657b78';ctx.fillRect(0,452,256,7);
  ctx.fillStyle=walls[(seed-1)%walls.length];ctx.fillRect(248,462,8,50);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping; texture.anisotropy=2; return texture;
}
function makeBuilding(x,z,width,height,depth,index) {
  const palette=[0xaaa79c,0x8e9997,0xb7ad9a,0x777f7c,0xc0b9a9,0x777b79];
  const material=new THREE.MeshStandardMaterial({color:palette[index%palette.length],map:cityFacadeTextures[index%cityFacadeTextures.length],roughness:.94});
  const geometry=new THREE.BoxGeometry(width,height,depth); geometry.clearGroups();
  const uv=geometry.attributes.uv;
  for(let face=0;face<6;face++) if(face!==4&&face!==5) for(let v=0;v<4;v++) uv.setXY(face*4+v,.985,.985);
  uv.needsUpdate=true;
  const mesh=add(geometry,material,scene,x,height/2-.17,z);
  world.buildings.push(mesh);
}
function makeWorld() {
  scene.background=new THREE.Color(0xb6c1c2); scene.fog=new THREE.Fog(0xb6c1c2,85,260);
  scene.add(new THREE.HemisphereLight(0xdce7ed,0x55514b,1.35));
  const sun=new THREE.DirectionalLight(0xffe6c8,1.65); sun.position.set(-28,42,-20); sun.castShadow=false;
  sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-38; sun.shadow.camera.right=38; sun.shadow.camera.top=42; sun.shadow.camera.bottom=-42; sun.shadow.normalBias=.035; scene.add(sun);
  cityFacadeTextures=[1,2,3,4].map((_,i)=>makeFacadeTexture(i+1));
  const roadTexture=makeSurfaceTexture('#343a3b',2600,42,true);
  const asphalt=new THREE.MeshStandardMaterial({color:0xffffff,map:roadTexture,roughness:1});
  const sidewalk=mat(0x9b9b91,1), concrete=mat(0x777d7b,.95);
  world.ground=add(new THREE.PlaneGeometry(220,520),mat(0x777b78,1),scene,0,-.17,-150); world.ground.rotation.x=-Math.PI/2;
  world.road=add(new THREE.PlaneGeometry(20,520),asphalt,scene,0,-.105,-150); world.road.rotation.x=-Math.PI/2;
  // A clearly readable urban avenue: neutral concrete, asphalt and broad sidewalks.
  // Broad avenue, sidewalks, curbs and broken lane markings.
  for(const x of [-11.2,11.2]) {
    const walk=add(new THREE.PlaneGeometry(4.2,520),sidewalk,scene,x,-.07,-150); walk.rotation.x=-Math.PI/2; world.sidewalks.push(walk);
    world.sidewalks.push(box(scene,.28,.22,520,concrete,x<0?-9.05:9.05,-.06,-150));
  }
  const lineMat=mat(0xd8d4bf,.85);
  const dashGeo=new THREE.BoxGeometry(.12,.018,5.6);
  const dashes=new THREE.InstancedMesh(dashGeo,lineMat,66);
  const dummy=new THREE.Object3D(); let dashIndex=0;
  for(const x of [-3.35,3.35]) for(let z=-5;z>-495;z-=15) {
    world.dashPositions.push({x,z});
    dummy.position.set(x,-.095,z); dummy.updateMatrix(); dashes.setMatrixAt(dashIndex++,dummy.matrix);
  }
  dashes.count=dashIndex; dashes.instanceMatrix.needsUpdate=true;
  scene.add(dashes); world.laneDashes=dashes;
  const centerLine=add(new THREE.BoxGeometry(.045,.02,520),mat(0x8d8a70,.9),scene,0,-.095,-150);
  world.sidewalks.push(centerLine);
  // Two signalised cross streets make the route read as a city, not a closed test road.
  for(const z of [-130,-300]) {
    const junction=new THREE.Group(); junction.position.z=z; scene.add(junction);
    const crossRoad=add(new THREE.PlaneGeometry(58,9),asphalt,junction,0,-.102,0); crossRoad.rotation.x=-Math.PI/2;
    const zebra=new THREE.InstancedMesh(new THREE.BoxGeometry(18,.02,.34),lineMat,12);
    for(let i=0;i<12;i++){dummy.position.set(0,-.095,-2.2+i*.4);dummy.updateMatrix();zebra.setMatrixAt(i,dummy.matrix);}
    zebra.instanceMatrix.needsUpdate=true; junction.add(zebra);
    for(const side of [-1,1]) {
      const signal=new THREE.Group(); junction.add(signal); signal.position.set(side*10.7,-.07,side*2.4);
      rod(signal,[0,0,0],[0,4.6,0],.075,mat(0x414846,.7));
      box(signal,.42,.92,.28,mat(0x242b29,.65),0,4.15,0);
      for(let i=0;i<3;i++){
        const lens=add(new THREE.SphereGeometry(.105,10,8),mat([0xb43a2e,0xb68a3e,0x648b60][i],.35),signal,0,4.43-i*.28,.16);
        lens.material.emissive=new THREE.Color([0x48100c,0x3b2a08,0x142d18][i]);
      }
    }
    world.intersections.push(junction);
  }
  // Street furniture and a dense, varied block of mid-rise buildings.
  for(let i=0;i<28;i++) {
    const z=42-i*17.5;
    for(const side of [-1,1]) {
      const width=9+((i*7+side*3)%5)*1.8, height=13+((i*11+side*7)%8)*2.4, depth=11+((i*5)%5)*1.9;
      makeBuilding(side*(14+width/2),z,width,height,depth,i+(side>0?3:0));
      if(i%4===0) {
        const pole=new THREE.Group(); scene.add(pole); pole.position.set(side*8.15,-.07,z-4);
        rod(pole,[0,0,0],[0,5.3,0],.075,mat(0x444b49,.65));
        rod(pole,[0,5.3,0],[-side*.9,5.3,0],.06,mat(0x444b49,.65));
        const lamp=add(new THREE.SphereGeometry(.19,10,8),mat(0xe6d6a5,.3),pole,-side*.9,5.22,0);
        lamp.material.emissive=new THREE.Color(0x5b4822); world.streetlights.push(pole); world.obstacles.push({object:pole,radius:.28,type:'streetlight'});
      }
    }
  }
  // Traffic flows toward the rider in the opposite lane; each car is recycled ahead.
  const trafficColors=[0x9aacae,0x5c6669,0xb5b0a1,0x334b50,0x7d3f32,0xc2c3bd,0x4b514d];
  for(let i=0;i<6;i++) {
    const car=makeCar(trafficColors[i%trafficColors.length]);
    car.position.set(i%2===0?-5.7:5.7,-.155,-24-i*27);
    car.rotation.y=Math.PI; // front faces toward the approaching player
    scene.add(car);
    car.userData.speed=5.5+(i%5)*1.35;
    car.userData.lane=car.position.x;
    world.traffic.push(car);
    world.obstacles.push({object:car,radius:1.55,type:'traffic'});
  }
  for(const [z,x] of [[-55,-1.5],[-155,1.5],[-255,0],[-355,-1.5]]) makeRamp(z,x);
  const police=makeCar(0xe5e5df,true); scene.add(police); police.position.set(0,-.155,30); world.police=police;
  // Low-contrast distant skyline gives the avenue a readable urban horizon.
  for(let i=0;i<22;i++) {
    const x=(i-11)*15, h=22+(i*17%7)*4;
    const b=box(scene,10,h,12,mat(i%2?0x899394:0x9b9f98,1),x,h/2-.17,-285-(i%3)*12);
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
let deferredInstallPrompt=null;
addEventListener('beforeinstallprompt',event=>{
  event.preventDefault(); deferredInstallPrompt=event;
  const button=$('installBtn'); if(button) button.hidden=false;
});
addEventListener('appinstalled',()=>{
  deferredInstallPrompt=null;
  const button=$('installBtn'); if(button) button.hidden=true;
});
function bind() {
  addEventListener('resize',()=>{compactDevice=matchMedia('(pointer:coarse)').matches||innerWidth<900;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();rearCamera.aspect=2.6;rearCamera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
  $('startBtn').onclick=()=>{state.started=true;initAudio();audioContext?.resume();$('intro').classList.add('out');$('pauseBtn').classList.remove('hidden');updateAudio();};
  $('pauseBtn').onclick=togglePause; $('resumeBtn').onclick=togglePause;
  const installButton=$('installBtn');
  const installHelp=$('installHelp');
  const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!window.MSStream;
  if(installButton){
    if(isIOS) installButton.hidden=false;
    installButton.onclick=async()=>{
      if(deferredInstallPrompt){
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt=null; installButton.hidden=true;
      }else{
        $('installHelpText').textContent=isIOS
          ? 'В Safari нажми «Поделиться», затем «На экран Домой» и подтверди добавление. После этого EfrKews Moto будет запускаться отдельно, как приложение.'
          : 'Открой меню браузера (⋮) и выбери «Установить приложение» или «Добавить на главный экран». Название пункта зависит от браузера.';
        installHelp.classList.remove('hidden');
      }
    };
  }
  $('installHelpClose').onclick=()=>installHelp.classList.add('hidden');
  $('repairBtn')?.addEventListener('click',repairBike);
  $('fullscreenBtn').onclick=()=>{if(!document.fullscreenElement)document.documentElement.requestFullscreen?.();else document.exitFullscreen?.();};
  const soundButton=$('soundBtn'); if(soundButton) soundButton.onclick=()=>{state.sound=!state.sound;initAudio();audioContext?.resume();soundButton.classList.toggle('active',state.sound);updateAudio();};
  addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();if(k==='escape'&&state.started)togglePause();keys[k]=true;});
  addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
  addEventListener('blur',()=>{for(const key of Object.keys(touch))touch[key]=false;for(const key of Object.keys(keys))keys[key]=false;});
  document.querySelectorAll('[data-trick]').forEach(button=>{const code=button.dataset.trick;const down=e=>{e.preventDefault();button.setPointerCapture?.(e.pointerId);keys[code]=true;};const up=e=>{e.preventDefault();keys[code]=false;};button.addEventListener('pointerdown',down);button.addEventListener('pointerup',up);button.addEventListener('pointercancel',up);button.addEventListener('lostpointercapture',up);});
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
function repairBike() {
  if(!state.wrecked) return;
  bike.position.set(0,0,0); state.heading=0; state.health=100; state.wrecked=false;
  state.verticalVelocity=0; state.airborne=false; state.crashPose=0; state.trickSpin=0;
  state.collisionLock=1.2; state.speed=0;
}
function update(dt) {
  state.collisionLock=Math.max(0,state.collisionLock-dt); state.trickTimer=Math.max(0,state.trickTimer-dt);
  const gas=keys.w||keys.arrowup||touch.gas, stop=keys.s||keys.arrowdown||touch.brake;
  const left=keys.a||keys.arrowleft||touch.left, right=keys.d||keys.arrowright||touch.right;
  const steer=(right?1:0)-(left?1:0);
  const kmh=state.speed*3.6;
  // Close-ratio automatic gearbox with engine braking and a believable enduro speed ceiling.
  // Faster, torquey enduro gearing with a useful top end; no sluggish 100 km/h ceiling.
  const limits=[0,28,52,78,106,136];
  let nextGear=1;
  for(let i=1;i<limits.length;i++) if(kmh>limits[i]) nextGear=Math.min(i+1,5);
  state.gear=nextGear;
  const gearTop=[0,30,55,82,112,158][state.gear];
  const load=THREE.MathUtils.clamp(1-kmh/Math.max(gearTop,1),.24,1);
  const acceleration=gas&&!state.wrecked?15.5*load:0;
  const drag=gas?.24:1.15;
  const braking=stop?28:0;
  state.speed=THREE.MathUtils.clamp(state.speed+(acceleration-drag-braking)*dt,0,43.5);
  const rpmTarget=gas?Math.min(11800,2200+(state.speed/Math.max(gearTop/3.6,1))*8200):Math.max(1650,1850+state.speed*42);
  state.rpm=THREE.MathUtils.damp(state.rpm,rpmTarget,gas?5.5:3.2,dt);
  const steerStrength=.30+state.speed*.019;
  state.heading+=steer*steerStrength*dt;
  if(state.airborne&&(keys.q||keys.e)) state.trickSpin=THREE.MathUtils.clamp(state.trickSpin+(keys.q?-1:1)*dt*4,-Math.PI*2,Math.PI*2);
  state.lean=THREE.MathUtils.damp(state.lean,-steer*(.20+state.speed*.0065),5.2,dt);
  state.distance+=state.speed*dt/1000;
  bike.rotation.y=state.heading;
  if(bikeShadow){bikeShadow.position.x=bike.position.x;bikeShadow.position.z=bike.position.z;bikeShadow.material.opacity=state.airborne?Math.max(.06,.25-bike.position.y*.035):.25;bikeShadow.scale.set(.62+bike.position.y*.08,1.25+bike.position.y*.12,1);}
  const whipRoll=state.airborne&&state.trickName==='WHIP'&&state.trickTimer>0?Math.sin((1.25-state.trickTimer)/1.25*Math.PI)*.72:0;
  bike.rotation.z=state.lean+whipRoll; bike.rotation.x=state.airborne?state.trickSpin:THREE.MathUtils.damp(bike.rotation.x,0,8,dt);
  chassis.rotation.y=THREE.MathUtils.damp(chassis.rotation.y,state.airborne&&state.trickName==='WHIP'&&state.trickTimer>0 ? .28 : 0,7,dt);
  // Update oncoming traffic and the pursuing police interceptor in world space.
  for(const car of world.traffic) {
    car.position.z+=car.userData.speed*dt;
    for(const wheel of car.userData.wheels||[]) wheel.rotation.x+=car.userData.speed*dt/.34;
    if(car.position.z-bike.position.z>20) {
      car.position.z=bike.position.z-190-Math.random()*70;
      car.position.x=car.userData.lane;
    }
  }
  if(world.police) {
    const cop=world.police, gap=cop.position.z-bike.position.z;
    const chaseSpeed=THREE.MathUtils.clamp(state.speed+12,16,48);
    cop.position.z-=chaseSpeed*dt;
    cop.position.x=THREE.MathUtils.damp(cop.position.x,THREE.MathUtils.clamp(bike.position.x*.72,-4.8,4.8),2.6,dt);
    for(const wheel of cop.userData.wheels||[]) wheel.rotation.x+=chaseSpeed*dt/.34;
    if(gap<8) {
      const hitSpeed=Math.max(0,chaseSpeed-state.speed);
      if(state.collisionLock<=0 && hitSpeed>2) {
        state.health=Math.max(0,state.health-Math.min(5,Math.round(1+hitSpeed*.35)));
        state.speed*=.68; state.collisionLock=.9; state.crashFlash=.35;
        cop.position.z=bike.position.z+28;
      }
    }
    if(gap>42) cop.position.z=bike.position.z+30;
    const flash=Math.sin(performance.now()*.018)>0;
    if(cop.userData.redLight) cop.userData.redLight.visible=flash;
    if(cop.userData.blueLight) cop.userData.blueLight.visible=!flash;
  }
  const previousX=bike.position.x, previousZ=bike.position.z;
  const travelX=Math.sin(state.heading)*state.speed*dt*.52;
  const travelZ=-Math.cos(state.heading)*state.speed*dt;
  let nextX=THREE.MathUtils.clamp(previousX+travelX,-8.25,8.25); const nextZ=previousZ+travelZ;
  if(Math.abs(previousX+travelX)>8.25 && state.collisionLock<=0 && !state.wrecked){state.health=Math.max(0,state.health-2);state.speed*=.72;state.collisionLock=.65;state.crashFlash=.2;if(state.health<=0){state.wrecked=true;state.speed=0;state.crashPose=1;}}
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
  bike.position.x=THREE.MathUtils.clamp(bike.position.x,-8.25,8.25);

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
  if(state.wrecked){state.speed=0;if(keys.r){repairBike();keys.r=false;}}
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
  frontWheel.position.y=.285+suspensionTravel*.55;
  rearWheel.position.y=.265+suspensionTravel*.22;
  frontWheel.rotation.x+=state.speed*dt/.39; rearWheel.rotation.x+=state.speed*dt/.37;

  hudAccumulator+=dt;
  if(hudAccumulator>=.1){hudAccumulator%=.1;
    $('speed').textContent=Math.round(state.speed*3.6);
    $('distance').innerHTML=state.distance.toFixed(2)+' <small>КМ</small>';
    const gearNode=$('gear'); if(gearNode) gearNode.textContent=state.gear;
    const rpmNode=$('rpm'); if(rpmNode) rpmNode.textContent=Math.round(state.rpm/100)*100;
    const rpmFill=$('rpmFill'); if(rpmFill) rpmFill.style.width=(state.rpm/11000*100)+'%';
    const airNode=$('airStatus'); if(airNode) airNode.textContent=state.wrecked?'WRECKED':state.airborne?'AIRBORNE':'GROUND'; const healthNode=$('health'); if(healthNode) healthNode.textContent=Math.round(state.health)+'%'; const healthFill=$('healthFill'); if(healthFill) healthFill.style.width=state.health+'%'; const trickNode=$('trickStatus'); if(trickNode) trickNode.textContent=state.wrecked?'РАЗБИТО · R — РЕМОНТ':state.trickTimer>0?state.trickName+' +'+state.trickValue:'ГОРОД · ТРАФИК · ПОЛИЦИЯ';
  const repairButton=$('repairBtn'); if(repairButton) repairButton.hidden=!state.wrecked;
  }

  world.ground.position.z=bike.position.z-150; world.road.position.z=bike.position.z-150;
  for(const tree of world.trees) if(tree.position.z-bike.position.z>24) tree.position.z-=315;
  for(const rock of world.rocks) if(rock.position.z-bike.position.z>24) { rock.position.z-=300; rock.position.x=(Math.random()-.5)*34; if(Math.abs(rock.position.x)<4.8)rock.position.x+=Math.sign(rock.position.x||1)*6; }
  // Recycle the city block around the rider so the avenue is genuinely endless.
  for(const building of world.buildings) if(building.position.z-bike.position.z>75) building.position.z-=493;
  for(const pole of world.streetlights) if(pole.position.z-bike.position.z>75) pole.position.z-=493;
  for(const item of world.sidewalks) item.position.z=bike.position.z-150;
  let dashChanged=false;
  for(let i=0;i<world.dashPositions.length;i++){
    const dash=world.dashPositions[i];
    if(dash.z-bike.position.z>12){
      dash.z-=495; dummyForDash.position.set(dash.x,-.095,dash.z); dummyForDash.updateMatrix();
      world.laneDashes.setMatrixAt(i,dummyForDash.matrix); dashChanged=true;
    }
  }
  if(dashChanged) world.laneDashes.instanceMatrix.needsUpdate=true;
  for(const junction of world.intersections) if(junction.position.z-bike.position.z>75) junction.position.z-=493;
  const speedBlend=THREE.MathUtils.clamp(state.speed/29.5,0,1);
  const desired=new THREE.Vector3(bike.position.x+Math.sin(state.heading)*1.0,2.72+speedBlend*.30+bike.position.y,bike.position.z+5.35+speedBlend*.55);
  camera.position.lerp(desired,1-Math.exp(-3.5*dt));
  const targetFov=62+speedBlend*5; const oldFov=camera.fov; camera.fov=THREE.MathUtils.damp(camera.fov,targetFov,2.4,dt); if(Math.abs(camera.fov-oldFov)>.015) camera.updateProjectionMatrix();
  camera.lookAt(bike.position.x,1.12+bike.position.y,bike.position.z-2.65);
  rearCamera.position.set(bike.position.x,3.05+bike.position.y,bike.position.z-1.0);
  rearCamera.lookAt(bike.position.x,1.05+bike.position.y,bike.position.z+30);
  updateAudio();
}
let frameCounter=0, qualitySampleTime=0, qualityFrames=0, hudAccumulator=0;
const dummyForDash=new THREE.Object3D();
function animate() {
  requestAnimationFrame(animate); const rawDelta=clock.getDelta(), dt=Math.min(rawDelta,.04);
  if(state.started&&!state.paused) update(dt);
  renderer.render(scene,camera);
  frameCounter++; qualitySampleTime+=rawDelta; qualityFrames++;
  if(qualitySampleTime>=2.0) {
    const fps=qualityFrames/qualitySampleTime;
    const compact=compactDevice;
    const minRatio=compact ? .55 : .75, maxRatio=compact ? .85 : 1.15;
    const current=renderer.getPixelRatio(); let next=current;
    if(fps<38) next=Math.max(minRatio,current-.10);
    else if(fps>56) next=Math.min(maxRatio,current+.05);
    if(Math.abs(next-current)>.01){renderer.setPixelRatio(next);renderer.setSize(innerWidth,innerHeight,false);}
    qualitySampleTime=0; qualityFrames=0;
  }
  if(rearMirrorNode) rearMirrorNode.style.display=state.started?'block':'none';
  const compact=compactDevice;
  if(state.started && frameCounter%(compact ? 6 : 3)===0) {
    const w=innerWidth,h=innerHeight,mw=Math.min(compact ? 154 : 236,w*(compact ? .27 : .30)),mh=mw*.39,top=compact ? 72 : 92,x=w-mw-18,y=h-top-mh;
    renderer.autoClear=false; renderer.clearDepth(); renderer.setScissorTest(true);
    renderer.setViewport(x,y,mw,mh); renderer.setScissor(x,y,mw,mh); renderer.render(scene,rearCamera);
    renderer.setScissorTest(false); renderer.setViewport(0,0,w,h); renderer.autoClear=true;
  }
}
function init() {
  try {
    scene=new THREE.Scene(); camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,350); rearCamera=new THREE.PerspectiveCamera(76,2.6,.1,100);
    camera.position.set(0,4.2,7.8);
    compactDevice=matchMedia('(pointer:coarse)').matches||innerWidth<900;
    const compact=compactDevice;
    renderer=new THREE.WebGLRenderer({antialias:!compact,alpha:false,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,compact ? .85 : 1.15)); renderer.setSize(innerWidth,innerHeight);
    renderer.shadowMap.enabled=false; renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.02;
    root.appendChild(renderer.domElement);
    rearMirrorNode=document.createElement('div'); rearMirrorNode.className='rear-mirror';
    rearMirrorNode.innerHTML='<span>REAR VIEW / PATROL</span>'; root.appendChild(rearMirrorNode);
    makeWorld(); makeBike(); bind(); camera.lookAt(0,1,0);
    $('loading').classList.add('done'); setTimeout(()=>$('loading')?.remove(),450); animate();
  } catch(error) { console.error(error); $('loading')?.classList.add('done'); $('error')?.classList.remove('hidden'); }
}
init();
if('serviceWorker' in navigator) addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.warn));
