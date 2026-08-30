/* ===================== GRAND THEFT ZID ===================== */
/* Low-poly open world driving/action game. Original assets & code. */

let scene, camera, renderer, clock;
let world = { blocks: [], roads: [], buildings: [], cars: [], peds: [], cops: [], props: [] };
let player = {
  mesh: null, mode: 'foot', // 'foot' | 'car'
  pos: new THREE.Vector3(0, 0, 0),
  vel: new THREE.Vector3(0,0,0),
  heading: 0,
  speed: 0,
  inCar: null,
  health: 100,
  cash: 0,
  jumpVel: 0,
  grounded: true
};
let camYaw = 0, camPitch = 0.35, camDist = 9;
let input = { moveX:0, moveY:0, gas:0, brake:0, lookX:0, fire:false, jump:false };
let gameState = { wanted:0, wantedTimer:0, running:false, mission:null, busted:false };
let CITY_SIZE = 6; // blocks per side
let BLOCK = 40;

const NEON_COLORS = [0xff4d6d, 0xffd23c, 0x4dc9ff, 0x7dff4d, 0xff8c4d, 0xc44dff];

/* ---------------- INIT ---------------- */
function init3D() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0e0e1a);
  scene.fog = new THREE.Fog(0x0e0e1a, 60, 220);

  camera = new THREE.PerspectiveCamera(65, window.innerWidth/window.innerHeight, 0.1, 500);

  renderer = new THREE.WebGLRenderer({ antialias:true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('canvas-container').appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0x8899cc, 0x221133, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe8c0, 1.1);
  sun.position.set(60, 90, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.camera.left = -100; sun.shadow.camera.right = 100;
  sun.shadow.camera.top = 100; sun.shadow.camera.bottom = -100;
  sun.shadow.camera.far = 250;
  scene.add(sun);

  clock = new THREE.Clock();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth/window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

/* ---------------- LOW POLY HELPERS ---------------- */
function box(w,h,d,color,metal=false) {
  const geo = new THREE.BoxGeometry(w,h,d);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: metal?0.4:0.85, metalness: metal?0.6:0.05, flatShading:true });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(r1,r2,h,color,seg=6) {
  const geo = new THREE.CylinderGeometry(r1,r2,h,seg);
  const mat = new THREE.MeshStandardMaterial({ color, flatShading:true, roughness:0.8 });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/* ---------------- CITY GENERATION ---------------- */
function buildCity() {
  const groundGeo = new THREE.PlaneGeometry(CITY_SIZE*BLOCK+80, CITY_SIZE*BLOCK+80);
  const groundMat = new THREE.MeshStandardMaterial({ color:0x2a2a2a, roughness:1 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI/2;
  ground.receiveShadow = true;
  scene.add(ground);

  const roadMat = new THREE.MeshStandardMaterial({ color:0x1c1c22, roughness:0.9 });
  const half = CITY_SIZE*BLOCK/2;
  for (let i=0;i<=CITY_SIZE;i++) {
    const zPos = i*BLOCK - half;
    const rH = box(CITY_SIZE*BLOCK+10, 0.15, 7, 0x1c1c22);
    rH.position.set(0, 0.08, zPos);
    rH.receiveShadow = true;
    scene.add(rH);
    const rV = box(7, 0.15, CITY_SIZE*BLOCK+10, 0x1c1c22);
    rV.position.set(zPos, 0.08, 0);
    rV.receiveShadow = true;
    scene.add(rV);
  }

  // buildings per block
  for (let bx=0; bx<CITY_SIZE; bx++) {
    for (let bz=0; bz<CITY_SIZE; bz++) {
      const cx = bx*BLOCK - half + BLOCK/2;
      const cz = bz*BLOCK - half + BLOCK/2;
      if (Math.random() < 0.15) { buildPark(cx,cz); continue; }
      buildBlockBuildings(cx, cz);
    }
  }

  buildDistantSkyline();
}

function buildBlockBuildings(cx, cz) {
  const count = 1 + Math.floor(Math.random()*3);
  const usedSpots = [];
  for (let i=0;i<count;i++) {
    const w = 8 + Math.random()*10;
    const d = 8 + Math.random()*10;
    const h = 6 + Math.random()*38;
    const ox = (Math.random()-0.5)*(BLOCK-w-6);
    const oz = (Math.random()-0.5)*(BLOCK-d-6);
    const colorSet = [0x555560, 0x6b5d55, 0x4a5560, 0x5a5050, 0x50605a];
    const color = colorSet[Math.floor(Math.random()*colorSet.length)];
    const b = box(w,h,d,color);
    b.position.set(cx+ox, h/2, cz+oz);
    scene.add(b);
    world.buildings.push({ mesh:b, x:cx+ox, z:cz+oz, w, d });

    // windows glow strip
    if (Math.random()<0.6) {
      const stripMat = new THREE.MeshStandardMaterial({ color:NEON_COLORS[Math.floor(Math.random()*NEON_COLORS.length)], emissive:0x222222, emissiveIntensity:0.5 });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w+0.2, 0.6, d+0.2), stripMat);
      strip.position.set(cx+ox, h*0.7, cz+oz);
      scene.add(strip);
    }
    // rooftop block for variety
    if (Math.random()<0.4) {
      const rf = box(w*0.4, 2+Math.random()*3, d*0.4, 0x333333);
      rf.position.set(cx+ox, h+ (rf.geometry.parameters.height/2), cz+oz);
      scene.add(rf);
    }
  }
}

function buildPark(cx, cz) {
  const grass = box(BLOCK-8, 0.2, BLOCK-8, 0x2f7d32);
  grass.position.set(cx, 0.1, cz);
  grass.receiveShadow = true;
  scene.add(grass);
  for (let i=0;i<5;i++) {
    const tx = cx + (Math.random()-0.5)*(BLOCK-14);
    const tz = cz + (Math.random()-0.5)*(BLOCK-14);
    const trunk = cyl(0.4,0.5,3,0x5a3d2b);
    trunk.position.set(tx, 1.5, tz);
    scene.add(trunk);
    const leaves = cyl(0,3,4,0x2e8b3d,6);
    leaves.position.set(tx, 4.5, tz);
    scene.add(leaves);
  }
}

function buildDistantSkyline() {
  const half = CITY_SIZE*BLOCK/2 + 60;
  for (let i=0;i<24;i++) {
    const angle = (i/24)*Math.PI*2;
    const dist = half + Math.random()*40;
    const x = Math.cos(angle)*dist;
    const z = Math.sin(angle)*dist;
    const h = 20+Math.random()*60;
    const b = box(10+Math.random()*10, h, 10+Math.random()*10, 0x33333f);
    b.position.set(x, h/2, z);
    scene.add(b);
  }
}

/* ---------------- CARS ---------------- */
function makeCar(color) {
  const group = new THREE.Group();
  const body = box(2.1, 0.9, 4.4, color);
  body.position.y = 0.85;
  group.add(body);
  const cabin = box(1.7, 0.7, 2.2, 0x111111, true);
  cabin.position.set(0, 1.5, -0.2);
  group.add(cabin);
  const wheelPositions = [[-1.05,0.45,1.5],[1.05,0.45,1.5],[-1.05,0.45,-1.5],[1.05,0.45,-1.5]];
  const wheels = [];
  wheelPositions.forEach(p => {
    const w = cyl(0.45,0.45,0.4,0x141414,10);
    w.rotation.z = Math.PI/2;
    w.position.set(p[0],p[1],p[2]);
    group.add(w);
    wheels.push(w);
  });
  const lightMatF = new THREE.MeshStandardMaterial({ color:0xffffcc, emissive:0xffffaa, emissiveIntensity:1 });
  const lightMatB = new THREE.MeshStandardMaterial({ color:0xff2222, emissive:0xff0000, emissiveIntensity:1 });
  [-0.8,0.8].forEach(x=>{
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.3,0.2,0.1), lightMatF);
    fl.position.set(x, 0.9, 2.25);
    group.add(fl);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.3,0.2,0.1), lightMatB);
    bl.position.set(x, 0.9, -2.25);
    group.add(bl);
  });
  group.userData.wheels = wheels;
  group.userData.color = color;
  group.castShadow = true;
  return group;
}

function spawnCars() {
  const half = CITY_SIZE*BLOCK/2;
  for (let i=0;i<16;i++) {
    const color = NEON_COLORS[Math.floor(Math.random()*NEON_COLORS.length)] & 0xdddddd | 0x333333;
    const car = makeCar(color);
    const gx = Math.floor(Math.random()*(CITY_SIZE+1));
    const alongRoad = (Math.random()-0.5)*(CITY_SIZE*BLOCK*0.8);
    let x,z,rot;
    if (Math.random()<0.5) {
      z = gx*BLOCK-half + (Math.random()<0.5?2.2:-2.2);
      x = alongRoad;
      rot = Math.random()<0.5?0:Math.PI;
    } else {
      x = gx*BLOCK-half + (Math.random()<0.5?2.2:-2.2);
      z = alongRoad;
      rot = Math.random()<0.5?Math.PI/2:-Math.PI/2;
    }
    car.position.set(x,0,z);
    car.rotation.y = rot;
    scene.add(car);
    world.cars.push({ mesh:car, occupied:false, speed:0, driver:'parked', x, z, heading:rot, isCop:false });
  }
}

/* ---------------- COPS ---------------- */
function makeCopCar() {
  const car = makeCar(0x1a1a2e);
  const bar = box(1.6,0.3,0.6,0x222222);
  bar.position.set(0, 2.0, -0.2);
  car.add(bar);
  const redLight = new THREE.Mesh(new THREE.BoxGeometry(0.6,0.25,0.5), new THREE.MeshStandardMaterial({color:0xff0000, emissive:0xff0000, emissiveIntensity:2}));
  redLight.position.set(-0.4, 2.05, -0.2);
  car.add(redLight);
  const blueLight = new THREE.Mesh(new THREE.BoxGeometry(0.6,0.25,0.5), new THREE.MeshStandardMaterial({color:0x0033ff, emissive:0x0033ff, emissiveIntensity:2}));
  blueLight.position.set(0.4, 2.05, -0.2);
  car.add(blueLight);
  car.userData.redLight = redLight;
  car.userData.blueLight = blueLight;
  return car;
}

function spawnCop(x,z) {
  const mesh = makeCopCar();
  mesh.position.set(x, 0, z);
  scene.add(mesh);
  const cop = { mesh, x, z, heading:0, speed:0, state:'chase' };
  world.cops.push(cop);
  return cop;
}

function updateCops(dt) {
  const target = player.pos;
  // spawn cops based on wanted level
  const desiredCops = gameState.wanted * 2;
  if (world.cops.length < desiredCops && Math.random() < dt*0.5) {
    const ang = Math.random()*Math.PI*2;
    const dist = 30+Math.random()*20;
    spawnCop(target.x+Math.cos(ang)*dist, target.z+Math.sin(ang)*dist);
  }
  // despawn excess if wanted dropped
  while (world.cops.length > desiredCops && world.cops.length>0) {
    const c = world.cops.pop();
    scene.remove(c.mesh);
  }

  world.cops.forEach(cop => {
    const dx = target.x - cop.x;
    const dz = target.z - cop.z;
    const dist = Math.sqrt(dx*dx+dz*dz);
    const targetHeading = Math.atan2(dx,dz);
    let diff = targetHeading - cop.heading;
    while (diff > Math.PI) diff -= Math.PI*2;
    while (diff < -Math.PI) diff += Math.PI*2;
    cop.heading += diff * Math.min(1, dt*2.5);
    const topSpeed = gameState.wanted >= 4 ? 15 : 11;
    cop.speed = THREE.MathUtils.lerp(cop.speed, dist>3?topSpeed:0, dt*2);
    cop.x += Math.sin(cop.heading)*cop.speed*dt;
    cop.z += Math.cos(cop.heading)*cop.speed*dt;
    cop.mesh.position.set(cop.x, 0, cop.z);
    cop.mesh.rotation.y = cop.heading;
    // lights flash
    const t = Date.now()*0.01;
    cop.mesh.userData.redLight.material.emissiveIntensity = Math.sin(t)>0?2:0.1;
    cop.mesh.userData.blueLight.material.emissiveIntensity = Math.sin(t)>0?0.1:2;

    if (dist < 2.6) {
      if (player.mode === 'car') {
        gameState.wanted = Math.min(5, gameState.wanted); // contact doesn't auto-increase, just bump player
      } else {
        bustPlayer();
      }
    }
  });
}

function bustPlayer() {
  if (gameState.busted) return;
  gameState.busted = true;
  document.getElementById('busted-screen').style.display = 'flex';
  setTimeout(() => {
    gameState.wanted = 0;
    gameState.wantedTimer = 0;
    player.cash = Math.max(0, player.cash - 50);
    exitCarIfIn();
    player.pos.set(0,0,0);
    document.getElementById('busted-screen').style.display = 'none';
    gameState.busted = false;
    updateHUD();
  }, 2200);
}

/* ---------------- PEDS (simple wandering low-poly people) ---------------- */
function makePed() {
  const g = new THREE.Group();
  const bodyColor = NEON_COLORS[Math.floor(Math.random()*NEON_COLORS.length)];
  const torso = box(0.5,0.7,0.3,bodyColor);
  torso.position.y = 1.05;
  g.add(torso);
  const head = box(0.35,0.35,0.35,0xf0c090);
  head.position.y = 1.6;
  g.add(head);
  const legL = box(0.2,0.7,0.25,0x333366);
  legL.position.set(-0.13,0.35,0);
  g.add(legL);
  const legR = box(0.2,0.7,0.25,0x333366);
  legR.position.set(0.13,0.35,0);
  g.add(legR);
  return g;
}

function spawnPeds() {
  const half = CITY_SIZE*BLOCK/2;
  for (let i=0;i<20;i++) {
    const p = makePed();
    const x = (Math.random()-0.5)*half*1.8;
    const z = (Math.random()-0.5)*half*1.8;
    p.position.set(x,0,z);
    scene.add(p);
    world.peds.push({ mesh:p, x, z, dir:Math.random()*Math.PI*2, timer:0 });
  }
}

function updatePeds(dt) {
  world.peds.forEach(ped => {
    ped.timer -= dt;
    if (ped.timer <= 0) {
      ped.dir += (Math.random()-0.5)*2;
      ped.timer = 2+Math.random()*3;
    }
    const dx = Math.sin(ped.dir)*1.2*dt;
    const dz = Math.cos(ped.dir)*1.2*dt;
    ped.x += dx; ped.z += dz;
    ped.mesh.position.set(ped.x,0,ped.z);
    ped.mesh.rotation.y = ped.dir;

    // flee if player in car nearby and fast
    const pdx = player.pos.x-ped.x, pdz = player.pos.z-ped.z;
    const d = Math.sqrt(pdx*pdx+pdz*pdz);
    if (player.mode==='car' && d < 6 && player.speed > 3) {
      ped.dir = Math.atan2(-pdx,-pdz);
      ped.timer = 1;
    }
  });
}

/* ---------------- PLAYER MESH (on foot) ---------------- */
function makePlayerMesh() {
  const g = new THREE.Group();
  const torso = box(0.55,0.75,0.35,0xff6a3c);
  torso.position.y=1.1;
  g.add(torso);
  const head = box(0.38,0.38,0.38,0xf0c090);
  head.position.y=1.68;
  g.add(head);
  const legL = box(0.22,0.75,0.28,0x2a2a3a);
  legL.position.set(-0.14,0.35,0);
  g.add(legL);
  const legR = box(0.22,0.75,0.28,0x2a2a3a);
  legR.position.set(0.14,0.35,0);
  g.add(legR);
  g.castShadow = true;
  return g;
}

/* ---------------- INPUT: Joystick + touch zones ---------------- */
function setupInput() {
  const joyzone = document.getElementById('joyzone');
  const joynub = document.getElementById('joynub');
  let joyActive = false, joyId = null, joyOrigin = {x:0,y:0};

  function joyStart(e) {
    joyActive = true;
    const t = e.changedTouches ? e.changedTouches[0] : e;
    joyId = t.identifier ?? 'mouse';
    const rect = joyzone.getBoundingClientRect();
    joyOrigin = { x: rect.left+rect.width/2, y: rect.top+rect.height/2 };
  }
  function joyMove(e) {
    if (!joyActive) return;
    let t = e.changedTouches ? [...e.changedTouches].find(t=>t.identifier===joyId) : e;
    if (!t) return;
    let dx = t.clientX - joyOrigin.x;
    let dy = t.clientY - joyOrigin.y;
    const max = 45;
    const dist = Math.min(max, Math.sqrt(dx*dx+dy*dy));
    const ang = Math.atan2(dy,dx);
    dx = Math.cos(ang)*dist; dy = Math.sin(ang)*dist;
    joynub.style.transform = `translate(${dx-26}px, ${dy-26}px)`;
    input.moveX = dx/max;
    input.moveY = dy/max;
  }
  function joyEnd(e) {
    joyActive = false;
    joynub.style.transform = `translate(-50%,-50%)`;
    input.moveX = 0; input.moveY = 0;
  }
  joyzone.addEventListener('touchstart', joyStart, {passive:true});
  joyzone.addEventListener('touchmove', joyMove, {passive:true});
  joyzone.addEventListener('touchend', joyEnd, {passive:true});
  joyzone.addEventListener('mousedown', joyStart);
  window.addEventListener('mousemove', joyMove);
  window.addEventListener('mouseup', joyEnd);

  // Steering zone (left half bottom) used for car: horizontal drag = steer
  const steerZone = document.getElementById('steer-zone');
  let steerId = null, steerOriginX = 0;
  steerZone.addEventListener('touchstart', e => {
    const t = e.changedTouches[0];
    steerId = t.identifier;
    steerOriginX = t.clientX;
  }, {passive:true});
  steerZone.addEventListener('touchmove', e => {
    const t = [...e.changedTouches].find(t=>t.identifier===steerId);
    if (!t) return;
    const dx = t.clientX - steerOriginX;
    input.lookX = Math.max(-1, Math.min(1, dx/80));
  }, {passive:true});
  steerZone.addEventListener('touchend', () => { input.lookX = 0; steerId=null; }, {passive:true});

  // camera look zone (right half) - swipe to orbit camera when on foot
  const gasZone = document.getElementById('gas-zone');
  let lookId=null, lastX=0, lastY=0;
  gasZone.addEventListener('touchstart', e => {
    const t = e.changedTouches[0];
    lookId = t.identifier; lastX=t.clientX; lastY=t.clientY;
  }, {passive:true});
  gasZone.addEventListener('touchmove', e => {
    const t = [...e.changedTouches].find(t=>t.identifier===lookId);
    if (!t) return;
    const dx = t.clientX-lastX, dy = t.clientY-lastY;
    lastX=t.clientX; lastY=t.clientY;
    camYaw -= dx*0.006;
    camPitch = Math.max(0.1, Math.min(0.9, camPitch - dy*0.004));
  }, {passive:true});
  gasZone.addEventListener('touchend', () => { lookId=null; }, {passive:true});

  function pressHold(id, onDown, onUp) {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', e=>{ e.stopPropagation(); onDown(); }, {passive:true});
    el.addEventListener('touchend', e=>{ e.stopPropagation(); onUp(); }, {passive:true});
    el.addEventListener('mousedown', e=>{ e.stopPropagation(); onDown(); });
    el.addEventListener('mouseup', e=>{ e.stopPropagation(); onUp(); });
  }
  pressHold('btn-gas', ()=>input.gas=1, ()=>input.gas=0);
  pressHold('btn-brake', ()=>input.brake=1, ()=>input.brake=0);
  pressHold('btn-jump', ()=>input.jump=true, ()=>input.jump=false);
  pressHold('btn-fire', ()=>input.fire=true, ()=>input.fire=false);

  document.getElementById('btn-enter').addEventListener('touchstart', e=>{ e.stopPropagation(); toggleEnterExit(); }, {passive:true});
  document.getElementById('btn-enter').addEventListener('click', toggleEnterExit);
}

/* ---------------- ENTER / EXIT CAR ---------------- */
function toggleEnterExit() {
  if (player.mode === 'foot') {
    // find nearest car within range
    let best = null, bestDist = 4.5;
    world.cars.forEach(c => {
      if (c.occupied) return;
      const dx = c.x-player.pos.x, dz = c.z-player.pos.z;
      const d = Math.sqrt(dx*dx+dz*dz);
      if (d < bestDist) { bestDist = d; best = c; }
    });
    if (best) {
      best.occupied = true;
      player.mode = 'car';
      player.inCar = best;
      player.mesh.visible = false;
      showBanner('', '');
    }
  } else {
    exitCarIfIn();
  }
}
function exitCarIfIn() {
  if (player.mode !== 'car' || !player.inCar) return;
  player.inCar.occupied = false;
  player.pos.set(player.inCar.x + Math.sin(player.inCar.heading+1.6)*2.5, 0, player.inCar.z + Math.cos(player.inCar.heading+1.6)*2.5);
  player.mesh.position.copy(player.pos);
  player.mesh.visible = true;
  player.mode = 'foot';
  player.inCar = null;
  player.speed = 0;
}

/* ---------------- UPDATE LOOP ---------------- */
function updatePlayer(dt) {
  if (gameState.busted) return;

  if (player.mode === 'foot') {
    const speed = 5.5;
    const mx = input.moveX, my = input.moveY;
    const mag = Math.sqrt(mx*mx+my*my);
    if (mag > 0.15) {
      const moveAng = Math.atan2(mx,-my) + camYaw;
      player.heading = moveAng;
      player.pos.x += Math.sin(moveAng)*speed*Math.min(1,mag)*dt;
      player.pos.z += Math.cos(moveAng)*speed*Math.min(1,mag)*dt;
      player.mesh.rotation.y = moveAng;
    }
    // jump
    if (input.jump && player.grounded) { player.jumpVel = 5; player.grounded = false; input.jump=false; }
    player.jumpVel -= 14*dt;
    player.pos.y += player.jumpVel*dt;
    if (player.pos.y <= 0) { player.pos.y = 0; player.jumpVel = 0; player.grounded = true; }
    player.mesh.position.copy(player.pos);
    clampToWorld(player.pos);
  } else if (player.mode === 'car' && player.inCar) {
    const car = player.inCar;
    const accel = 14, maxSpeed = 26, reverseMax = 10, friction = 6, brakePower=18;
    let throttle = input.gas - input.brake*0.3;
    if (input.brake && car.speed > 0.5) throttle = -1; // braking while moving forward
    if (throttle > 0) car.speed += accel*dt*throttle;
    else if (throttle < 0) car.speed += (car.speed>0?-brakePower:-accel*0.6)*dt;
    else car.speed -= Math.sign(car.speed)*friction*dt;
    car.speed = Math.max(-reverseMax, Math.min(maxSpeed, car.speed));
    if (Math.abs(car.speed) < 0.05) car.speed = 0;

    const steerAmt = input.lookX * (car.speed>=0?1:-1);
    car.heading += steerAmt * dt * 2.2 * Math.min(1, Math.abs(car.speed)/6+0.3);

    car.x += Math.sin(car.heading)*car.speed*dt;
    car.z += Math.cos(car.heading)*car.speed*dt;
    car.mesh.position.set(car.x, 0, car.z);
    car.mesh.rotation.y = car.heading;
    car.mesh.userData.wheels.forEach(w => w.rotation.x -= car.speed*dt*2);

    player.pos.set(car.x, 0, car.z);
    player.speed = car.speed;
    clampToWorld(car);
    car.mesh.position.set(car.x,0,car.z);

    document.getElementById('speed').textContent = Math.round(Math.abs(car.speed)*3.6);
  }

  if (player.mode==='foot') document.getElementById('speed').textContent = 0;
}

function clampToWorld(obj) {
  const lim = CITY_SIZE*BLOCK/2 + 15;
  obj.x = Math.max(-lim, Math.min(lim, obj.x));
  obj.z = Math.max(-lim, Math.min(lim, obj.z));
}

function updateCamera(dt) {
  let targetPos = player.pos;
  let desiredYaw = camYaw;
  if (player.mode === 'car' && player.inCar) {
    desiredYaw = -player.inCar.heading + Math.PI;
    camYaw = THREE.MathUtils.lerp(camYaw, desiredYaw, dt*3);
  }
  const dist = player.mode==='car'? camDist+2 : camDist-2.5;
  const ox = Math.sin(camYaw)*dist*Math.cos(camPitch);
  const oz = Math.cos(camYaw)*dist*Math.cos(camPitch);
  const oy = 3 + camPitch*dist;
  camera.position.set(targetPos.x+ox, targetPos.y+oy, targetPos.z+oz);
  camera.lookAt(targetPos.x, targetPos.y+1.3, targetPos.z);
}

/* ---------------- WANTED SYSTEM ---------------- */
function addWanted(amount) {
  gameState.wanted = Math.min(5, gameState.wanted + amount);
  gameState.wantedTimer = 12;
  updateHUD();
}
function updateWanted(dt) {
  if (gameState.wanted > 0) {
    gameState.wantedTimer -= dt;
    if (gameState.wantedTimer <= 0) {
      gameState.wanted = Math.max(0, gameState.wanted-1);
      gameState.wantedTimer = 8;
      updateHUD();
    }
  }
}

/* ---------------- MISSIONS ---------------- */
let missionTarget = null;
function newMission() {
  const half = CITY_SIZE*BLOCK/2 - 10;
  const type = Math.random()<0.5 ? 'delivery' : 'race_checkpoint';
  const x = (Math.random()-0.5)*half*2;
  const z = (Math.random()-0.5)*half*2;
  gameState.mission = { type, x, z, reward: 150 + Math.floor(Math.random()*250) };
  if (missionTarget) scene.remove(missionTarget);
  const geo = new THREE.CylinderGeometry(1.2,1.2,6,8);
  const mat = new THREE.MeshStandardMaterial({ color:0x4dff7d, emissive:0x1a5a2a, transparent:true, opacity:0.55 });
  missionTarget = new THREE.Mesh(geo, mat);
  missionTarget.position.set(x, 3, z);
  scene.add(missionTarget);
  document.getElementById('obj-text').textContent = `Drive to the green marker — $${gameState.mission.reward}`;
}
function checkMission(dt) {
  if (!gameState.mission || !missionTarget) return;
  missionTarget.rotation.y += dt*1.5;
  const dx = player.pos.x - gameState.mission.x;
  const dz = player.pos.z - gameState.mission.z;
  const dist = Math.sqrt(dx*dx+dz*dz);
  if (dist < 4) {
    player.cash += gameState.mission.reward;
    showBanner(`+$${gameState.mission.reward}`, 'Job complete');
    scene.remove(missionTarget);
    missionTarget = null;
    gameState.mission = null;
    updateHUD();
    setTimeout(newMission, 1800);
  }
}

/* ---------------- FIRE ACTION (simple: scare peds / minor wanted if near cops) ---------------- */
function handleFire() {
  if (!input.fire) return;
  input.fire = false;
  // simple punch/shove effect: nearby peds flee, chance to bump wanted if cop close
  world.cops.forEach(c => {
    const dx = c.x-player.pos.x, dz = c.z-player.pos.z;
    if (Math.sqrt(dx*dx+dz*dz) < 5) addWanted(1);
  });
}

/* ---------------- HUD ---------------- */
function updateHUD() {
  document.getElementById('cash').textContent = player.cash;
  for (let i=1;i<=5;i++) {
    document.getElementById('s'+i).classList.toggle('on', i<=gameState.wanted);
  }
}
function showBanner(main, sub) {
  const b = document.getElementById('msg-banner');
  const s = document.getElementById('sub-banner');
  b.textContent = main; s.textContent = sub;
  if (main) { b.classList.add('show'); s.classList.add('show'); }
  else { b.classList.remove('show'); s.classList.remove('show'); }
  if (main) setTimeout(()=>{ b.classList.remove('show'); s.classList.remove('show'); }, 2200);
}

/* ---------------- MINIMAP ---------------- */
function drawMinimap() {
  const cvs = document.getElementById('minimap');
  const ctx = cvs.getContext('2d');
  const W = cvs.width, H = cvs.height;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle = '#16241a';
  ctx.fillRect(0,0,W,H);
  const scale = 1.6;
  const cx = W/2, cy = H/2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx,cy,W/2,0,Math.PI*2);
  ctx.clip();

  const half = CITY_SIZE*BLOCK/2;
  // grid relative to player
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  for (let i=0;i<=CITY_SIZE;i++) {
    const gz = i*BLOCK-half;
    const y = cy + (gz-player.pos.z)*scale;
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke();
    const x = cx + (gz-player.pos.x)*scale;
    ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke();
  }

  // mission marker
  if (gameState.mission) {
    const mx = cx + (gameState.mission.x-player.pos.x)*scale;
    const my = cy + (gameState.mission.z-player.pos.z)*scale;
    ctx.fillStyle = '#4dff7d';
    ctx.beginPath(); ctx.arc(mx,my,5,0,Math.PI*2); ctx.fill();
  }
  // cops
  ctx.fillStyle = '#ff4040';
  world.cops.forEach(c => {
    const mx = cx + (c.x-player.pos.x)*scale;
    const my = cy + (c.z-player.pos.z)*scale;
    ctx.beginPath(); ctx.arc(mx,my,3,0,Math.PI*2); ctx.fill();
  });

  ctx.restore();

  // player arrow (center, fixed)
  ctx.save();
  ctx.translate(cx,cy);
  const heading = player.mode==='car' && player.inCar ? player.inCar.heading : player.heading;
  ctx.rotate(heading);
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.moveTo(0,-7); ctx.lineTo(5,6); ctx.lineTo(-5,6); ctx.closePath(); ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx,cy,W/2-1,0,Math.PI*2); ctx.stroke();
}

/* ---------------- MAIN LOOP ---------------- */
function animate() {
  requestAnimationFrame(animate);
  if (!gameState.running) return;
  const dt = Math.min(0.05, clock.getDelta());

  updatePlayer(dt);
  updateCamera(dt);
  updatePeds(dt);
  updateCops(dt);
  updateWanted(dt);
  checkMission(dt);
  handleFire();
  drawMinimap();
  updateHUD();

  renderer.render(scene, camera);
}

/* ---------------- START ---------------- */
function startGame() {
  document.getElementById('startscreen').style.display = 'none';
  document.getElementById('hud').style.display = 'block';
  gameState.running = true;
  newMission();
  animate();
}

window.addEventListener('load', () => {
  init3D();
  buildCity();
  spawnCars();
  spawnPeds();
  player.mesh = makePlayerMesh();
  player.mesh.position.set(0,0,0);
  scene.add(player.mesh);
  setupInput();

  document.getElementById('startbtn').addEventListener('click', startGame);
});
