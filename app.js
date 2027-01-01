/* Little Kerala — client application.
   Add your Firebase Web App config below to activate Google sign-in and live presence. */
const FIREBASE_CONFIG = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT.kerala-chat-tmt4.onrender.com",
  databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT",
  appId: "YOUR_FIREBASE_APP_ID"
};
const firebaseReady = !!(FIREBASE_CONFIG.apiKey && !FIREBASE_CONFIG.apiKey.startsWith("YOUR_"));
let auth = null, db = null, user = null, playerRef = null;
let scene, camera, renderer, avatar, ground, water, clock, worldReady = false;
let moveX = 0, moveZ = 0, yaw = 0, vehicle = "walk", speed = 0, currentCategory = "All";
let player = { name: "Kerala Explorer", outfit: "casual", color: "#e2a64b" };
let voiceStream = null;
const peers = new Map();
const places = [
  ["Kasaragod","Bekal Fort","🏰","Heritage",0.1,0.87],["Kannur","St. Angelo Fort","⚓","Heritage",0.2,0.76],
  ["Wayanad","Edakkal Caves","⛰️","Nature",0.31,0.65],["Kozhikode","Kozhikode Beach","🌊","Water",0.4,0.58],
  ["Malappuram","Kottakkunnu","🌳","Nature",0.46,0.5],["Palakkad","Palakkad Fort","🏰","Heritage",0.52,0.43],
  ["Thrissur","Vadakkunnathan Temple","🛕","Heritage",0.59,0.36],["Ernakulam","Fort Kochi & Marine Drive","⛵","Water",0.64,0.3],
  ["Idukki","Munnar Tea Gardens","🍃","Nature",0.69,0.43],["Kottayam","Kumarakom","🛶","Water",0.72,0.51],
  ["Alappuzha","Alappuzha Backwaters","🚣","Water",0.76,0.59],["Pathanamthitta","Gavi Forest","🌲","Nature",0.82,0.68],
  ["Kollam","Jatayu Earth's Center","🦅","Nature",0.88,0.76],["Thiruvananthapuram","Kovalam Beach","🏖️","Water",0.91,0.87]
];

const $ = id => document.getElementById(id);
function toast(message) { const el=$("toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove("show"),2200); }
function showPanel(id) { closePanels(); $(id).classList.remove("hidden"); $("panelBackdrop").classList.remove("hidden"); }
function closePanels() { ["placesPanel","profilePanel","friendsPanel","vehiclePanel","emotePanel"].forEach(id=>$(id).classList.add("hidden")); $("panelBackdrop").classList.add("hidden"); }
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>{closePanels();$("mapOverlay").classList.add("hidden")}));
$("panelBackdrop").addEventListener("click",closePanels);
$("guestLogin").onclick=()=>enterWorld({uid:"guest-"+Math.random().toString(36).slice(2,9),displayName:"Kerala Explorer"});
$("googleLogin").onclick=async()=>{
  if(!firebaseReady){toast("Add Firebase config to enable Google login.");return;}
  try { const provider=new firebase.auth.GoogleAuthProvider(); const result=await auth.signInWithPopup(provider); enterWorld(result.user); }
  catch(e){toast(e.message||"Google sign-in could not start.");}
};
if(firebaseReady){try{firebase.initializeApp(FIREBASE_CONFIG);auth=firebase.auth();db=firebase.database();}catch(e){console.warn("Firebase setup:",e);}}

async function enterWorld(identity) {
  user=identity; player.name=identity.displayName||"Kerala Explorer";
  $("landing").classList.add("hidden");$("game").classList.remove("hidden");
  $("playerName").value=player.name; initWorld(); renderPlaces(); renderDistricts(); updateAvatar();
  if(firebaseReady && db && !String(identity.uid).startsWith("guest-")) setupPresence();
  toast("Welcome to Kerala, "+player.name+"!");
}
function setupPresence(){
  playerRef=db.ref("players/"+user.uid);
  const record={name:player.name,place:"Kerala",outfit:player.outfit,color:player.color,online:true,lastSeen:firebase.database.ServerValue.TIMESTAMP};
  playerRef.set(record); playerRef.onDisconnect().update({online:false,lastSeen:firebase.database.ServerValue.TIMESTAMP});
  db.ref("players").on("value",snap=>{const data=snap.val()||{};const others=Object.entries(data).filter(([id,p])=>id!==user.uid&&p.online);$("friendCount").textContent=others.length;$("friendsList").innerHTML=others.length?others.map(([id,p])=>`<div class="friend-row"><span>🙂</span><b>${escapeHtml(p.name||"Explorer")}</b><span class="friend-dot"></span></div>`).join(""):'<div class="empty-state">No other explorers online yet.</div>';});
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function initWorld(){
  if(worldReady)return; worldReady=true;
  const host=$("world"); scene=new THREE.Scene(); scene.background=new THREE.Color(0x9bd3b0); scene.fog=new THREE.Fog(0x9bd3b0,38,110);
  camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,300); camera.position.set(0,8,12);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xdff6ff,0x52633d,2.0));
  const sun=new THREE.DirectionalLight(0xfff2d1,2.2);sun.position.set(-20,35,15);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
  const landMat=new THREE.MeshStandardMaterial({color:0x6eaa62,roughness:.95});
  ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180,1,1),landMat);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  // A broad backwater ribbon with layered, gently animated ripples.
  water=new THREE.Mesh(new THREE.PlaneGeometry(100,18,1,1),new THREE.MeshStandardMaterial({color:0x4aa9a0,roughness:.22,metalness:.08,transparent:true,opacity:.92}));water.rotation.x=-Math.PI/2;water.position.set(0,.035,-23);scene.add(water);
  for(let i=0;i<9;i++){const line=new THREE.Mesh(new THREE.TorusGeometry(1.2+i*.55,.018,4,64),new THREE.MeshBasicMaterial({color:0xc5f0df,transparent:true,opacity:.23}));line.rotation.x=Math.PI/2;line.position.set(-24+i*6,.07,-22+(i%3)*2);line.userData.phase=i;scene.add(line);}
  // Distant rounded hills.
  for(let i=0;i<16;i++){const h=3+Math.random()*7;const hill=new THREE.Mesh(new THREE.SphereGeometry(1,12,9),new THREE.MeshStandardMaterial({color:[0x477d4c,0x5e9250,0x789c58][i%3],roughness:1}));hill.scale.set(9+Math.random()*7,h,7);hill.position.set(-70+i*9,h*.35,-58-Math.random()*15);scene.add(hill);}
  // Curving village road.
  const road=new THREE.Mesh(new THREE.PlaneGeometry(7,120),new THREE.MeshStandardMaterial({color:0x777b68,roughness:.9}));road.rotation.x=-Math.PI/2;road.rotation.z=.16;road.position.set(0,.04,0);scene.add(road);
  for(let i=0;i<24;i++){const dash=new THREE.Mesh(new THREE.BoxGeometry(.13,.025,2),new THREE.MeshBasicMaterial({color:0xf3e6a6}));dash.position.set(Math.sin(i*.13)*.6,.07,45-i*4);scene.add(dash);}
  for(let i=0;i<42;i++)makePalm((Math.random()-.5)*100,(Math.random()-.5)*95);
  for(let i=0;i<10;i++)makeHouse((Math.random()-.5)*60,Math.random()*55-5);
  avatar=makeAvatar();avatar.position.set(0,0,8);scene.add(avatar);
  clock=new THREE.Clock();animate();
  addLookControls();window.addEventListener("resize",resizeWorld);
}
function makePalm(x,z){
  const g=new THREE.Group();const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.32,5,7),new THREE.MeshStandardMaterial({color:0x806044,roughness:.95}));trunk.position.y=2.5;trunk.rotation.z=.08;trunk.castShadow=true;g.add(trunk);
  const leavesMat=new THREE.MeshStandardMaterial({color:0x247747,roughness:.85,side:THREE.DoubleSide});
  for(let i=0;i<7;i++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.36,4,5),leavesMat);leaf.position.set(Math.sin(i*Math.PI/3.5)*1.2,5.1,Math.cos(i*Math.PI/3.5)*1.2);leaf.rotation.z=Math.cos(i*Math.PI/3.5)*1.15;leaf.rotation.x=Math.sin(i*Math.PI/3.5)*1.15;leaf.scale.set(.65,1,.65);g.add(leaf);}
  g.position.set(x,0,z);g.rotation.y=Math.random()*6;scene.add(g);
}
function makeHouse(x,z){
  const g=new THREE.Group();const wall=new THREE.Mesh(new THREE.BoxGeometry(4,2.2,3.4),new THREE.MeshStandardMaterial({color:[0xe8d8b7,0xd5e3c5,0xf0e9d7][Math.floor(Math.random()*3)],roughness:.9}));wall.position.y=1.1;g.add(wall);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(3.1,1.7,4),new THREE.MeshStandardMaterial({color:0x934d37,roughness:.9}));roof.position.y=3;roof.rotation.y=Math.PI/4;roof.scale.z=.8;g.add(roof);
  const door=new THREE.Mesh(new THREE.BoxGeometry(.75,1.45,.08),new THREE.MeshStandardMaterial({color:0x65422d}));door.position.set(0,.73,1.75);g.add(door);g.position.set(x,0,z);scene.add(g);
}
function makeAvatar(){
  const g=new THREE.Group();const skin=new THREE.MeshStandardMaterial({color:0xc98e69,roughness:.72});const cloth=new THREE.MeshStandardMaterial({color:player.color,roughness:.88});
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.48,.75,5,10),cloth);body.position.y=1.35;body.castShadow=true;g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.52,18,14),skin);head.position.y=2.35;head.scale.set(1,.94,.9);head.castShadow=true;g.add(head);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(.54,16,10,0,Math.PI*2,0,Math.PI*.55),new THREE.MeshStandardMaterial({color:0x30231d,roughness:1}));hair.position.set(0,2.52,-.04);g.add(hair);
  const eyeMat=new THREE.MeshStandardMaterial({color:0x201b18});for(const x of [-.18,.18]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.045,8,8),eyeMat);eye.position.set(x,2.39,.455);g.add(eye);}
  const smile=new THREE.Mesh(new THREE.TorusGeometry(.09,.018,5,16,Math.PI),new THREE.MeshBasicMaterial({color:0x7d3d38}));smile.position.set(0,2.22,.48);smile.rotation.z=Math.PI;g.add(smile);
  const legMat=new THREE.MeshStandardMaterial({color:0x4c5544});for(const x of [-.19,.19]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.5,4,8),legMat);leg.position.set(x,.42,0);g.add(leg);}
  g.userData.body=body;return g;
}
function updateAvatar(){if(!avatar)return;avatar.userData.body.material.color.set(player.color);$("avatarPreview").textContent=player.outfit==="farmer"?"👨🏽‍🌾":player.outfit==="traditional"?"🧑🏽":player.outfit==="traveller"?"🧑🏻‍🎒":"🙂";}
function animate(){
  requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04),t=clock.elapsedTime;
  if(avatar){const moving=Math.abs(moveX)+Math.abs(moveZ)>.02;const v=vehicle==="walk"?4.2:vehicle==="cycle"?8:vehicle==="bike"?12:14;speed+=(moving?v:0-speed)*Math.min(1,dt*5);avatar.position.x+=moveX*speed*dt;avatar.position.z+=moveZ*speed*dt;avatar.position.x=THREE.MathUtils.clamp(avatar.position.x,-75,75);avatar.position.z=THREE.MathUtils.clamp(avatar.position.z,-75,75);if(moving){avatar.rotation.y=Math.atan2(moveX,moveZ);avatar.position.y=Math.abs(Math.sin(t*10))*.055;}else avatar.position.y=0;
    const targetYaw=vehicle==="walk"?avatar.rotation.y:yaw;const offset=new THREE.Vector3(Math.sin(targetYaw)*9,vehicle==="walk"?5.4:4.5,Math.cos(targetYaw)*9);const desired=avatar.position.clone().add(offset);camera.position.lerp(desired,.09);camera.lookAt(avatar.position.x,1.5,avatar.position.z);
  }
  scene.children.forEach(o=>{if(o.userData.phase!==undefined)o.material.opacity=.13+.12*(.5+.5*Math.sin(t*2+o.userData.phase));});
  renderer.render(scene,camera);
}
function resizeWorld(){if(!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
function addLookControls(){
  let down=false,lastX=0;renderer.domElement.addEventListener("pointerdown",e=>{down=true;lastX=e.clientX;renderer.domElement.setPointerCapture(e.pointerId);});renderer.domElement.addEventListener("pointerup",()=>down=false);renderer.domElement.addEventListener("pointercancel",()=>down=false);
  renderer.domElement.addEventListener("pointermove",e=>{if(!down)return;const dx=e.clientX-lastX;lastX=e.clientX;if(vehicle!=="walk")yaw+=dx*.008;else avatar.rotation.y-=dx*.003;});
}
function bindPadButton(selector,x,z){const el=document.querySelector(selector);const start=e=>{e.preventDefault();moveX=x;moveZ=z;};const end=e=>{e.preventDefault();if(moveX===x&&moveZ===z){moveX=0;moveZ=0;}};el.addEventListener("pointerdown",start);["pointerup","pointerleave","pointercancel"].forEach(ev=>el.addEventListener(ev,end));}
bindPadButton(".pad-up",0,-1);bindPadButton(".pad-down",0,1);bindPadButton(".pad-left",-1,0);bindPadButton(".pad-right",1,0);
$("movePad").addEventListener("pointerdown",e=>{if(e.target.classList.contains("move-pad")){const r=e.currentTarget.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dz=e.clientY-r.top-r.height/2;moveX=Math.max(-1,Math.min(1,dx/35));moveZ=Math.max(-1,Math.min(1,dz/35));}});
$("movePad").addEventListener("pointerup",()=>{moveX=0;moveZ=0;});$("movePad").addEventListener("pointerleave",()=>{moveX=0;moveZ=0;});

function renderPlaces(){
  $("placeList").innerHTML=places.filter(p=>(currentCategory==="All"||p[3]===currentCategory)&&(`${p[0]} ${p[1]}`).toLowerCase().includes($("placeSearch").value.toLowerCase())).map(p=>`<button class="place-item" data-place="${p[1]}"><span class="place-emoji">${p[2]}</span><span><b>${p[1]}</b><small>${p[0]} District · ${p[3]}</small></span><span style="margin-left:auto">›</span></button>`).join("");
  document.querySelectorAll("[data-place]").forEach(b=>b.onclick=()=>teleport(b.dataset.place));
}
function renderDistricts(){$("mapDistricts").innerHTML=places.map(p=>`<button class="district-chip" data-place="${p[1]}"><b>${p[0]}</b><small>${p[1]}</small></button>`).join("");$("mapDistricts").querySelectorAll("[data-place]").forEach(b=>b.onclick=()=>{$("mapOverlay").classList.add("hidden");teleport(b.dataset.place);});}
function teleport(name){const p=places.find(x=>x[1]===name);if(!p)return;closePanels();$("mapOverlay").classList.add("hidden");$("currentPlace").textContent=p[0]+" • "+p[1];const targetX=(p[4]-.5)*90,targetZ=(p[5]-.5)*90;avatar.position.set(targetX,0,targetZ);toast("✨ Travelling to "+p[1]);if(playerRef)playerRef.update({place:p[1]});}
$("placeSearch").addEventListener("input",renderPlaces);document.querySelectorAll("[data-category]").forEach(b=>b.onclick=()=>{currentCategory=b.dataset.category;document.querySelectorAll(".cat").forEach(c=>c.classList.toggle("active",c===b));renderPlaces();});
$("compassBtn").onclick=()=>showPanel("placesPanel");$("profileBtn").onclick=()=>showPanel("profilePanel");$("friendsBtn").onclick=()=>showPanel("friendsPanel");$("vehicleBtn").onclick=()=>showPanel("vehiclePanel");$("emoteBtn").onclick=()=>showPanel("emotePanel");$("mapBtn").onclick=()=>$("mapOverlay").classList.remove("hidden");
$("saveProfile").onclick=()=>{player.name=$("playerName").value.trim()||"Kerala Explorer";player.outfit=$("outfitSelect").value;player.color=$("outfitColor").value;updateAvatar();if(playerRef)playerRef.update({name:player.name,outfit:player.outfit,color:player.color});closePanels();toast("Profile updated!");};
document.querySelectorAll("[data-vehicle]").forEach(b=>b.onclick=()=>{vehicle=b.dataset.vehicle;closePanels();toast(vehicle==="walk"?"Walking mode":"Riding: "+vehicle);});
document.querySelectorAll("[data-emote]").forEach(b=>b.onclick=()=>{closePanels();toast(b.dataset.emote+"  "+player.name);avatar.rotation.y+=Math.PI*.4;});
$("voiceBtn").onclick=toggleVoice;
async function toggleVoice(){
  if(voiceStream){voiceStream.getTracks().forEach(t=>t.stop());voiceStream=null;$("voiceStatus").textContent="🎙️ Voice is off";$("voiceStatus").classList.add("hidden");toast("Microphone turned off.");return;}
  try{voiceStream=await navigator.mediaDevices.getUserMedia({audio:true});$("voiceStatus").textContent="🎙️ Microphone enabled · voice room prototype";$("voiceStatus").classList.remove("hidden");toast("Microphone permission granted.");}
  catch(e){toast("Microphone unavailable. Allow access in browser settings.");}
}
window.addEventListener("beforeunload",()=>{if(voiceStream)voiceStream.getTracks().forEach(t=>t.stop());});
