import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
const $=id=>document.getElementById(id),root=$('game');
let scene,camera,renderer,bike,frontWheel,rearWheel,clock,started=false,paused=false,speed=0,distance=0,heading=0,lean=0,throttle=0,brake=0;
const input={left:false,right:false,gas:false,brake:false},trees=[];
const mat=(c,r=.8)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
const M={red:mat(0xe84a2b),white:mat(0xe9e7dc),black:mat(0x20231f),rubber:mat(0x171916),metal:mat(0x969b96,.32),green:mat(0x405638),leaf:mat(0x344b31),leaf2:mat(0x526b40),bark:mat(0x554638),dirt:mat(0x69543d),grass:mat(0x526a3e),orange:mat(0xf15a32)};
function add(g,m,p,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o}
function box(p,w,h,d,m,x,y,z){return add(new THREE.BoxGeometry(w,h,d),m,p,x,y,z)}
function rod(p,a,b,r,m){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A),o=add(new THREE.CylinderGeometry(r,r,v.length(),8),m,p);o.position.copy(A.add(B).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return o}
function wheel(p,z){const g=new THREE.Group();p.add(g);const tire=add(new THREE.TorusGeometry(.39,.095,10,20),M.rubber,g,0,.39,z);tire.rotation.y=Math.PI/2;const hub=add(new THREE.CylinderGeometry(.105,.105,.12,12),M.metal,g,0,.39,z);hub.rotation.z=Math.PI/2;for(let i=0;i<10;i++){const a=i*Math.PI/5;rod(g,[0,.39+Math.sin(a)*.32,z+Math.cos(a)*.32],[0,.39-Math.sin(a)*.32,z-Math.cos(a)*.32],.012,M.metal)}return g}
function makeBike(){bike=new THREE.Group();scene.add(bike);const f=new THREE.Group();bike.add(f);
box(f,.23,.13,.65,M.black,0,.83,0);box(f,.32,.13,.3,M.white,0,1.02,.13);box(f,.4,.1,.34,M.red,0,1.13,-.4);box(f,.34,.1,.34,M.white,0,1.13,.42);
const tank=box(f,.38,.27,.42,M.white,0,1.2,-.12);tank.rotation.x=-.1;box(f,.43,.39,.09,M.red,0,1.48,-.63);box(f,.34,.27,.035,M.white,0,1.49,-.687);
const num=box(f,.27,.16,.012,M.black,0,1.5,-.71);num.material=mat(0x202b37); // bold number plate accent
box(f,.29,.09,.64,M.black,0,1.27,.24);box(f,.3,.09,.72,M.white,0,1.32,.48);
const engine=add(new THREE.CylinderGeometry(.22,.25,.32,12),M.metal,f,0,.72,.08);engine.rotation.z=Math.PI/2;
box(f,.08,.35,.11,M.black,0,.77,-.3);box(f,.08,.28,.1,M.black,0,.7,.38);
frontWheel=wheel(f,-.73);rearWheel=wheel(f,.72);
rod(f,[0,.39,-.73],[0,1.24,-.48],.045,M.metal);rod(f,[0,.39,-.73],[0,1.18,-.12],.035,M.metal);rod(f,[0,.39,.72],[0,.9,.12],.045,M.metal);
rod(f,[-.5,1.38,-.54],[.5,1.38,-.54],.035,M.black);rod(f,[-.42,1.39,-.54],[-.42,1.39,-.72],.04,M.metal);rod(f,[.42,1.39,-.54],[.42,1.39,-.72],.04,M.metal);
box(f,.12,.09,.18,M.orange,0,1.43,-.75);box(f,.12,.09,.17,M.black,0,1.53,.7);
for(const s of [-1,1]){box(f,.08,.06,.27,M.red,s*.22,1.16,-.42);rod(f,[s*.13,.68,.15],[s*.25,.62,.32],.025,M.metal)}
bike.position.set(0,0,0);return bike}
function makeTree(x,z,scale=1){const g=new THREE.Group();scene.add(g);g.position.set(x,0,z);g.scale.setScalar(scale);add(new THREE.CylinderGeometry(.17,.25,2.8,7),M.bark,g,0,1.4,0);for(let i=0;i<3;i++){const crown=add(new THREE.ConeGeometry(1.25-i*.2,2.4,7),i%2?M.leaf:M.leaf2,g,0,3+i*.85,0);crown.rotation.y=i*.8}trees.push(g)}
function makeWorld(){scene.background=new THREE.Color(0x9eae91);scene.fog=new THREE.Fog(0x9eae91,28,115);const hemi=new THREE.HemisphereLight(0xdde8d0,0x574a37,2.1);scene.add(hemi);const sun=new THREE.DirectionalLight(0xffe0b3,3);sun.position.set(-12,22,-8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun);
const ground=add(new THREE.PlaneGeometry(240,260),M.grass,scene,0,-.12,-90);ground.rotation.x=-Math.PI/2;
const path=add(new THREE.PlaneGeometry(7,260),M.dirt,scene,0,-.08,-90);path.rotation.x=-Math.PI/2;
for(let i=0;i<90;i++){const z=12-(i*3.5);const side=i%2?1:-1;makeTree(side*(6+Math.random()*12),z,.7+Math.random()*.7)}
for(let i=0;i<65;i++){const x=(Math.random()-.5)*36,z=10-Math.random()*240;if(Math.abs(x)>4.4)add(new THREE.DodecahedronGeometry(.25+Math.random()*.5,0),M.dirt,scene,x,.18,z)}
// sunlit clearing and distant tree line
const sky=add(new THREE.SphereGeometry(180,16,12),new THREE.MeshBasicMaterial({color:0x9eae91,side:THREE.BackSide}),scene,0,0,0);sky.renderOrder=-1}
function init(){try{scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,300);camera.position.set(0,4.1,7.7);renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;root.appendChild(renderer.domElement);clock=new THREE.Clock();makeWorld();makeBike();camera.lookAt(0,1,0);bind();$('loading').classList.add('done');setTimeout(()=>$('loading').remove(),500);animate()}catch(e){console.error(e);$('loading').classList.add('done');$('error').classList.remove('hidden')}}
function bind(){addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
$('startBtn').onclick=()=>{started=true;$('intro').classList.add('out');$('pauseBtn').classList.remove('hidden')};$('pauseBtn').onclick=togglePause;$('resumeBtn').onclick=togglePause;
$('fullscreenBtn').onclick=()=>{if(!document.fullscreenElement)document.documentElement.requestFullscreen?.();else document.exitFullscreen?.()};
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(e.key==='Escape'&&started)togglePause();keys[e.key.toLowerCase()]=true});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
document.querySelectorAll('[data-control]').forEach(b=>{const k=b.dataset.control;const down=e=>{e.preventDefault();input[k]=true};const up=e=>{e.preventDefault();input[k]=false};b.addEventListener('pointerdown',down);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('pointerleave',up)})}
function togglePause(){if(!started)return;paused=!paused;$('pause').classList.toggle('hidden',!paused);$('pauseBtn').classList.toggle('hidden',paused);if(!paused)$('pauseBtn').classList.remove('hidden');clock.getDelta()}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);if(started&&!paused)update(dt);renderer.render(scene,camera)}
function update(dt){const gas=keys.w||keys.arrowup||input.gas,stop=keys.s||keys.arrowdown||input.brake,left=keys.a||keys.arrowleft||input.left,right=keys.d||keys.arrowright||input.right;const target=gas?1:0;speed=THREE.MathUtils.damp(speed,target?Math.min(34,speed+0.1):speed,1,dt);if(gas)speed=Math.min(34,speed+dt*10);else speed=Math.max(0,speed-dt*1.1);if(stop)speed=Math.max(0,speed-dt*24);const steer=(right?1:0)-(left?1:0);heading+=steer*dt*(.65+speed*.035);lean=THREE.MathUtils.damp(lean,-steer*.28,5,dt);bike.rotation.y=heading;bike.rotation.z=lean;bike.position.x+=Math.sin(heading)*speed*dt*.22;bike.position.z-=Math.cos(heading)*speed*dt*.22;bike.position.x=THREE.MathUtils.clamp(bike.position.x,-13,13);bike.position.y=Math.sin(distance*1.7)*.025*Math.min(1,speed/8);frontWheel.rotation.x-=speed*dt*1.5;rearWheel.rotation.x-=speed*dt*1.5;distance+=speed*dt/3600*3.6;$('speed').textContent=Math.round(speed*3.1);$('distance').innerHTML=distance.toFixed(2)+' <small>КМ</small>';
// Recycle forest props around the rider to create an endless route.
for(const t of trees){if(t.position.z-bike.position.z>22)t.position.z-=280}
const desired=new THREE.Vector3(bike.position.x+Math.sin(heading)*1.5,3.7+speed*.012,bike.position.z+7.5);camera.position.lerp(desired,1-Math.exp(-3*dt));const look=new THREE.Vector3(bike.position.x,1.05,bike.position.z-4);camera.lookAt(look)}
init();
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.warn));