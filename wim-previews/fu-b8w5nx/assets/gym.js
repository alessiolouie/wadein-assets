import * as THREE from 'three';
import { RGBELoader } from '../vendor/RGBELoader.js';

const loader = new THREE.TextureLoader();
loader.setPath(new URL('./pbr/', import.meta.url).href);
let __texLeft=0; const __texWaiters=[];
function tex(name, opts={}){
  __texLeft++;
  const t = loader.load(name,()=>{__texLeft--; if(__texLeft<=0) __texWaiters.splice(0).forEach(f=>f());},undefined,()=>{__texLeft--; if(__texLeft<=0) __texWaiters.splice(0).forEach(f=>f());});
  t.colorSpace = opts.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if(opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  t.anisotropy = 8;
  return t;
}
function texturesReady(){
  if(__texLeft<=0) return Promise.resolve();
  return new Promise(r=>__texWaiters.push(r));
}

function bumperProfile(R, T){
  const hole=0.0255, hubR=0.058, lip=R*0.84, ch=0.007;
  const h=T/2, fh=T*0.27, hh=T*0.42;
  const p=[], add=(x,y)=>p.push(new THREE.Vector2(x,y));
  add(hole,-hh); add(hubR,-hh); add(hubR,-fh);
  add(lip,-fh); add(lip,-h+ch*0.4);
  add(R-ch,-h); add(R,-h+ch); add(R, h-ch); add(R-ch,h);
  add(lip,h-ch*0.4); add(lip,fh);
  add(hubR,fh); add(hubR,hh); add(hole,hh);
  return new THREE.LatheGeometry(p, 128);
}

// Chipped / worn lip: occasional inward bites on the outer rim.
function chipLip(geo, R, seed){
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const hash=(a,b)=>{const n=Math.sin(a*127.1+b*311.7+seed*17.3)*43758.5453; return n-Math.floor(n);};
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i);
    const r=Math.hypot(v.y,v.z);
    if(r<R*0.962) continue;
    const ang=Math.atan2(v.z,v.y);
    const sector=Math.floor(((ang+Math.PI)/ (Math.PI*2))*22);
    const n=hash(sector, 1.7);
    if(n<0.78) continue;
    const inward=(n-0.78)*0.028; // up to ~6mm
    const fall=Math.min(1, (r-R*0.962)/(R*0.038));
    const nr=r-inward*fall;
    const s=nr/r;
    pos.setXYZ(i, v.x, v.y*s, v.z*s);
  }
  pos.needsUpdate=true;
  geo.computeVertexNormals();
}

// One continuous shaft; knurl only in the olympic bands so the bar never reads as broken.
function makeShaft(r, len){
  const geo = new THREE.CylinderGeometry(r, r, len, 96, 640, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  const nTh=48, nL=140, half=len/2;
  function inKnurl(y){
    const a=Math.abs(y);
    if(a < 0.028) return false;
    if(a < 0.028+0.22) return true;
    if(a < 0.028+0.22+0.13) return false;
    if(a < half-0.012) return true;
    return false;
  }
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i);
    if(!inKnurl(v.y)) continue;
    const ang = Math.atan2(v.z, v.x);
    const kn = Math.abs(Math.sin(ang*nTh + v.y*nL))*Math.abs(Math.sin(ang*nTh - v.y*nL));
    // uneven wear: some stretches polished almost smooth, some still sharp
    const wear = 0.35 + 0.65*(0.5+0.5*Math.sin(v.y*11.3)*Math.sin(v.y*3.7+0.4));
    const h = Math.sin(ang*3.1 + v.y*19.7)*Math.sin(v.y*7.3+1.1);
    const wornPatch = h>0.72 ? 0.18 : 1.0;
    const d = (kn-0.15)*0.00065*wear*wornPatch;
    n.set(v.x,0,v.z).normalize();
    v.addScaledVector(n,d);
    pos.setXYZ(i,v.x,v.y,v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makePlate(kind, R, T, seed){
  const g = new THREE.Group();
  const geo = bumperProfile(R,T);
  geo.rotateZ(-Math.PI/2);
  chipLip(geo, R, seed);
  const body = new THREE.Mesh(geo, kind.mat.clone());
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const insert = new THREE.Mesh(new THREE.CylinderGeometry(0.026,0.026,T+0.008,48), kind.hub);
  insert.rotation.z = Math.PI/2;
  insert.castShadow = true;
  g.add(insert);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.058,0.058,T*0.86,48), kind.hub);
  hub.rotation.z = Math.PI/2;
  hub.castShadow = true;
  g.add(hub);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.058,0.0055,10,48), kind.hub);
  ring.rotation.y = Math.PI/2;
  ring.position.x = T*0.40;
  g.add(ring);
  const ring2 = ring.clone(); ring2.position.x = -T*0.40; g.add(ring2);
  const faceGeo = new THREE.RingGeometry(0.072, R*0.84, 96);
  const f1 = new THREE.Mesh(faceGeo, kind.face);
  f1.position.x = T*0.27+0.0008; f1.rotation.y = Math.PI/2;
  const f2 = new THREE.Mesh(faceGeo, kind.face);
  f2.position.x = -(T*0.27+0.0008); f2.rotation.y = -Math.PI/2;
  g.add(f1,f2);
  g.userData.radius = R;
  g.userData.T = T;
  g.traverse(o=>{ if(o.isMesh) o.layers.enable(1); });
  return g;
}

function makeDoF(){
  const colorRT = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true
  });
  const depthRT = new THREE.WebGLRenderTarget(4, 4, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: true
  });
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const mat = new THREE.ShaderMaterial({
    uniforms:{
      tDiffuse:{value:null},
      tDepth:{value:null},
      cameraNear:{value:0.05},
      cameraFar:{value:24},
      focus:{value:2.85},
      aperture:{value:3.6},
      maxBlur:{value:5.5},
      texel:{value:new THREE.Vector2(1,1)}
    },
    vertexShader:`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
    fragmentShader:`
      #include <packing>
      uniform sampler2D tDiffuse;
      uniform sampler2D tDepth;
      uniform float cameraNear;
      uniform float cameraFar;
      uniform float focus;
      uniform float aperture;
      uniform float maxBlur;
      uniform vec2 texel;
      varying vec2 vUv;
      float viewZAt(vec2 uv){
        float z = unpackRGBAToDepth(texture2D(tDepth, uv));
        return perspectiveDepthToViewZ(z, cameraNear, cameraFar);
      }
      void main(){
        vec4 col = texture2D(tDiffuse, vUv);
        float dist = -viewZAt(vUv);
        float delta = dist - focus;
        // more blur behind (wall, far plate), less in front so contact stays tight
        float coc = delta>0.0 ? min(delta*aperture, maxBlur) : min((-delta)*aperture*0.35, maxBlur*0.35);
        vec4 acc = col;
        if(coc >= 0.4){
          float wsum = 1.0;
          const int N = 16;
          const float GOLDEN = 2.3999632297;
          for(int i=0;i<N;i++){
            float r = sqrt((float(i)+0.5)/float(N));
            float a = float(i)*GOLDEN;
            vec2 o = vec2(cos(a), sin(a)) * r * coc * texel;
            acc += texture2D(tDiffuse, vUv + o);
            wsum += 1.0;
          }
          acc /= wsum;
        }
        // slight photographic grain, stable per pixel
        vec2 gp = vUv / max(texel, vec2(1e-6));
        float n = fract(sin(dot(gp, vec2(12.9898,78.233))) * 43758.5453);
        acc.rgb += (n-0.5) * 0.026;
        gl_FragColor = acc;
      }
    `,
    toneMapped: false,
    depthTest: false,
    depthWrite: false
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2), mat);
  const sc = new THREE.Scene(); sc.add(quad);
  const cam = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  return {colorRT, depthRT, depthMat, mat, sc, cam};
}

export async function initGym(el, opts={}){
  const w=()=>el.clientWidth||1440, h=()=>el.clientHeight||900;
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:false, powerPreference:'high-performance', preserveDrawingBuffer:true});
  const dpr = Math.min(window.__GYM_DPR || (typeof devicePixelRatio==='number'?devicePixelRatio:1), opts.dpr||2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w(),h());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  el.appendChild(renderer.domElement);
  Object.assign(renderer.domElement.style,{position:'absolute',inset:'0',width:'100%',height:'100%',display:'block'});

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, w()/h(), 0.05, 24);

  const hdr = await new RGBELoader().loadAsync(new URL('./pbr/hdri_gym_2k.hdr', import.meta.url).href);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(hdr).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.30;
  hdr.dispose(); pmrem.dispose();

  const floorMat = new THREE.MeshPhysicalMaterial({
    map:tex('floor_diff.jpg',{clamp:true}),
    normalMap:tex('floor_nor.jpg',{data:true,clamp:true}),
    roughnessMap:tex('floor_rough.jpg',{data:true,clamp:true}),
    roughness:1.0, metalness:0, normalScale:new THREE.Vector2(0.7,0.7)
  });
  const wallMat = new THREE.MeshPhysicalMaterial({
    map:tex('corr_diff.jpg',{repeat:[6,2.2]}),
    normalMap:tex('corr_nor.jpg',{data:true,repeat:[6,2.2]}),
    roughnessMap:tex('corr_rough.jpg',{data:true,repeat:[6,2.2]}),
    roughness:0.72, metalness:0.28, color:0x8c9298,
    envMapIntensity:0.40, normalScale:new THREE.Vector2(1.15,1.15)
  });
  const chrome = new THREE.MeshPhysicalMaterial({
    map:tex('sleeve_diff.jpg',{repeat:[2,1]}),
    roughnessMap:tex('sleeve_rough.jpg',{data:true,repeat:[2,1]}),
    normalMap:tex('sleeve_nor.jpg',{data:true,repeat:[2,1]}),
    color:0xffffff, metalness:1, roughness:0.22,
    envMapIntensity:1.15, clearcoat:0.2, clearcoatRoughness:0.28,
    normalScale:new THREE.Vector2(0.7,0.7)
  });
  const knurled = new THREE.MeshPhysicalMaterial({
    map:tex('knurl_diff.jpg',{repeat:[1,3]}),
    roughnessMap:tex('knurl_rough.jpg',{data:true,repeat:[1,3]}),
    normalMap:tex('knurl_nor.jpg',{data:true,repeat:[1,3]}),
    normalScale:new THREE.Vector2(1.15,1.15),
    color:0xffffff, metalness:1, roughness:0.30,
    envMapIntensity:2.25, clearcoat:0.04, clearcoatRoughness:0.45
  });
  const hubMat = new THREE.MeshPhysicalMaterial({
    map:tex('sleeve_diff.jpg',{repeat:[1,1]}),
    roughnessMap:tex('sleeve_rough.jpg',{data:true,repeat:[1,1]}),
    color:0xffffff, metalness:1, roughness:0.22,
    envMapIntensity:1.1, clearcoat:0.22, clearcoatRoughness:0.3
  });
  // Matte bumper rubber, roughness 0.85–0.95, no clearcoat (clearcoat read as plastic).
  function plateMats(face, bump, nor, diff, rough){
    return {
      mat:new THREE.MeshPhysicalMaterial({
        map:tex(diff),
        roughnessMap:tex('floor_rough.jpg',{data:true,repeat:[2.2,2.2]}),
        roughness:0.91, metalness:0,
        normalMap:tex('floor_nor.jpg',{data:true,repeat:[3,3]}),
        normalScale:new THREE.Vector2(0.85,0.85),
        clearcoat:0.0,
        envMapIntensity:0.16
      }),
      face:new THREE.MeshPhysicalMaterial({
        map:tex(face,{clamp:true}),
        bumpMap:tex(bump,{data:true,clamp:true}), bumpScale:0.042,
        normalMap:tex(nor,{data:true,clamp:true}),
        normalScale:new THREE.Vector2(1.35,1.35),
        roughnessMap:tex(rough,{data:true,clamp:true}),
        roughness:1.0, metalness:0,
        clearcoat:0.0,
        envMapIntensity:0.22
      }),
      hub:hubMat
    };
  }
  const BLUE=plateMats('plate_blue_face.jpg','plate_blue_bump.jpg','plate_blue_nor.jpg','plate_blue_diff.jpg','plate_blue_rough.jpg');
  const BLACK=plateMats('plate_black_face.jpg','plate_black_bump.jpg','plate_black_nor.jpg','plate_black_diff.jpg','plate_black_rough.jpg');
  const IRON=plateMats('plate_iron_face.jpg','plate_iron_bump.jpg','plate_iron_nor.jpg','plate_black_diff.jpg','plate_iron_rough.jpg');

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8,6), floorMat);
  floor.rotation.x = -Math.PI/2; floor.position.set(0,0,0);
  floor.receiveShadow = true; scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(16,5.4), wallMat);
  wall.position.set(0,2.5,-1.35); wall.receiveShadow = true; wall.castShadow = true; scene.add(wall);
  const board = new THREE.Mesh(new THREE.BoxGeometry(16,0.06,0.08), new THREE.MeshPhysicalMaterial({color:0x141516,roughness:1.0,metalness:0.0,envMapIntensity:0.0}));
  board.position.set(0,0.022,-1.325); board.castShadow = true; board.receiveShadow = true; scene.add(board);

  // Sit heavy: 1.5mm into the floor so rubber reads as weight, not a float.
  const BAR_Y = 0.2235;
  const shaftLen=1.31, sleeveLen=0.415, shaftR=0.015, sleeveR=0.025;
  const rig = new THREE.Group(); rig.position.y = BAR_Y; scene.add(rig);

  const shaft = new THREE.Mesh(makeShaft(shaftR, shaftLen), knurled);
  shaft.rotation.z = Math.PI/2; shaft.castShadow = true; rig.add(shaft);
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(shaftR+0.0004,shaftR+0.0004,0.04,48), chrome);
  mid.rotation.z = Math.PI/2; mid.castShadow = true; rig.add(mid);

  function sleeve(sx){
    const s=new THREE.Mesh(new THREE.CylinderGeometry(sleeveR,sleeveR,sleeveLen,48), chrome);
    s.rotation.z=Math.PI/2; s.position.x=sx; s.castShadow=true; rig.add(s);
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(sleeveR-0.001,sleeveR-0.001,0.006,48), chrome);
    cap.rotation.z=Math.PI/2; cap.position.x=sx+(sx>0?sleeveLen/2: -sleeveLen/2); cap.castShadow=true; rig.add(cap);
  }
  sleeve(-(shaftLen/2+sleeveLen/2)); sleeve(shaftLen/2+sleeveLen/2);
  function collar(cx){
    const c=new THREE.Mesh(new THREE.CylinderGeometry(0.038,0.038,0.032,32), chrome);
    c.rotation.z=Math.PI/2; c.position.x=cx; c.castShadow=true; rig.add(c);
  }
  const cL=-(shaftLen/2)+0.01, cR=(shaftLen/2)-0.01;
  collar(cL); collar(cR);

  const PL=[
    {k:BLUE,R:0.225,T:0.072,i:0},
    {k:BLACK,R:0.225,T:0.038,i:1},
    {k:BLUE,R:0.225,T:0.072,i:2},
    {k:BLACK,R:0.225,T:0.038,i:3},
    {k:IRON,R:0.145,T:0.026,i:4}
  ];
  const plates=[];
  let offL=cL-0.02, offR=cR+0.02;
  let seed=11;
  PL.forEach(p=>{
    offL -= p.T/2; offR += p.T/2;
    ['L','R'].forEach(side=>{
      const m=makePlate(p.k,p.R,p.T, seed++);
      m.position.set(side==='L'?offL:offR, 0, 0);
      m.rotation.x = -0.85;
      m.userData.homeX=m.position.x; m.userData.i=p.i; m.userData.side=side; m.userData.R=p.R; m.userData.T=p.T;
      m.visible=false;
      rig.add(m); plates.push(m);
    });
    offL -= p.T/2+0.004; offR += p.T/2+0.004;
  });

  // Tight, dark contact patch at the touch point — sized to the rubber, not the plate diameter.
  const contactTex = tex('contact.png',{clamp:true});
  contactTex.colorSpace = THREE.NoColorSpace;
  const blobs=[];
  plates.forEach(p=>{
    const mat=new THREE.MeshBasicMaterial({map:contactTex,transparent:true,opacity:0.95,depthWrite:false,color:0x000000});
    const cW=Math.max(p.userData.T*1.55+0.018, 0.08);
    const cD=0.088;
    const b=new THREE.Mesh(new THREE.PlaneGeometry(cW, cD), mat);
    b.rotation.x=-Math.PI/2; b.position.y=0.0006; b.position.z=0.018;
    b.renderOrder=2;
    scene.add(b); blobs.push({mesh:b, plate:p});
  });

  // Moody side key + a hot spot with falloff. Low fill so the wall is not even.
  const key = new THREE.DirectionalLight(0xffefd8, 1.95);
  key.position.set(-3.4, 3.2, 2.0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048,2048);
  key.shadow.camera.near=1; key.shadow.camera.far=16;
  key.shadow.camera.left=-2.8; key.shadow.camera.right=2.8;
  key.shadow.camera.top=2.2; key.shadow.camera.bottom=-1.2;
  key.shadow.bias=-0.0002; key.shadow.normalBias=0.016;
  key.shadow.radius=1.6; key.shadow.blurSamples=12;
  scene.add(key);
  const spot = new THREE.SpotLight(0xffe4c2, 48, 16, 0.38, 0.70, 1.15);
  spot.position.set(-1.15, 3.55, 2.2);
  spot.target.position.set(0.55, 0.9, -1.35);
  scene.add(spot, spot.target);
  const fill = new THREE.DirectionalLight(0x9eb6d4, 0.10);
  fill.position.set(2.8, 1.4, 2.2); scene.add(fill);
  const hemi = new THREE.HemisphereLight(0xc9d4e2, 0x2a2a28, 0.08); scene.add(hemi);
  const bounce = new THREE.DirectionalLight(0xffe6cc, 0.16);
  bounce.position.set(0.2, 0.10, -0.8); scene.add(bounce);
  const floorFill = new THREE.DirectionalLight(0xe7d8c0, 0.32);
  floorFill.position.set(0.35, 1.15, 3.4); scene.add(floorFill);
  const lamp = new THREE.SpotLight(0xffe6b8, 0.0, 10, 0.55, 0.45, 1);
  lamp.position.set(0, 3.2, 1.1); lamp.target.position.set(0,0,0); scene.add(lamp,lamp.target);
  // Plate-only fill + rim (layer 1). Does not light the wall or floor.
  const plateFill = new THREE.DirectionalLight(0xe8eef8, 1.35);
  plateFill.position.set(2.4, 1.55, 3.2);
  plateFill.layers.set(1);
  scene.add(plateFill);
  const plateRim = new THREE.DirectionalLight(0xffe2bf, 0.95);
  plateRim.position.set(-3.6, 1.6, -1.35);
  plateRim.layers.set(1);
  scene.add(plateRim);
  camera.layers.enable(1);
  // v3h: strong 3/4 overhead key on the barbell only — floor pool + hot speculars.
  // Tight cone so the wall stays moody.
  const barKey = new THREE.SpotLight(0xfff3e0, 170, 12, 0.36, 0.40, 1.15);
  barKey.position.set(0.30, 4.15, 0.90);
  barKey.target.position.set(0.05, 0.20, 0.02);
  barKey.castShadow = true;
  barKey.shadow.mapSize.set(2048,2048);
  barKey.shadow.bias = -0.0002;
  barKey.shadow.normalBias = 0.018;
  barKey.shadow.camera.near = 0.8;
  barKey.shadow.camera.far = 10;
  scene.add(barKey, barKey.target);
  // v3i: lift the camera-facing shaft so knurl reads as steel at 1x. Layer 2 = bar only.
  const shaftFill = new THREE.DirectionalLight(0xfff2e6, 0.95);
  shaftFill.position.set(0.22, 0.58, 2.7);
  shaftFill.layers.set(2);
  scene.add(shaftFill);
  camera.layers.enable(2);
  rig.traverse(o=>{ if(o.isMesh && !o.layers.test(1)) o.layers.enable(2); });

  const focusTarget = new THREE.Vector3();
  const dof = makeDoF();
  let useDoF = true;

  const sm=t=>t*t*(3-2*t);
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  function setProgress(s){
    plates.forEach(o=>{
      const t=sm(clamp((s-(o.userData.i-0.55))/0.4));
      const dir=o.userData.side==='L'?-1:1;
      o.visible = t>0.02;
      o.position.x = o.userData.homeX + dir*(1-t)*1.15;
    });
    blobs.forEach(({mesh,plate})=>{
      const on=plate.visible;
      mesh.visible=on;
      mesh.position.x=plate.position.x;
      mesh.position.z=rig.position.z+0.018;
      mesh.material.opacity = on?0.92:0;
    });
  }
  function setNight(amt){
    scene.environmentIntensity = 0.30*(1-amt*0.75);
    key.intensity = 1.95*(1-amt*0.65);
    spot.intensity = 48*(1-amt*0.50);
    renderer.toneMappingExposure = 1.02-amt*0.38;
    lamp.intensity = amt*4.2;
    fill.intensity = 0.10*(1-amt*0.4);
    hemi.intensity = 0.08*(1-amt*0.5);
    bounce.intensity = 0.16*(1-amt*0.35);
    if(typeof floorFill!=='undefined') floorFill.intensity = 0.32*(1-amt*0.45);
    if(typeof plateFill!=='undefined') plateFill.intensity = 1.35*(1-amt*0.35);
    if(typeof plateRim!=='undefined') plateRim.intensity = 0.95*(1-amt*0.25);
    if(typeof barKey!=='undefined') barKey.intensity = 170*(1-amt*0.30);
    if(typeof shaftFill!=='undefined') shaftFill.intensity = 0.95*(1-amt*0.35);
  }
  function placeCam(){
    const W=w(),H=h();
    camera.aspect=W/H;
    if(opts.mode==='post'){
      camera.fov=36;
      camera.position.set(0.40, 0.38, 3.40); camera.lookAt(0.0, 0.58, 0);
      focusTarget.set(0.62, 0.22, 0);
    } else if(W<700){
      camera.fov=40;
      camera.position.set(-0.06, 0.40, 1.85); camera.lookAt(-0.48, 0.50, 0);
      focusTarget.set(-0.48, 0.22, 0);
    } else {
      camera.fov=28;
      camera.position.set(0.42, 0.36, 2.82); camera.lookAt(0.0, 0.46, 0);
      focusTarget.set(0.72, 0.22, 0);
    }
    camera.updateProjectionMatrix();
  }
  setProgress(0); setNight(0); placeCam();
  await texturesReady();

  function frame(){
    const W=w(),H=h();
    renderer.setSize(W,H);
    placeCam();
    if(useDoF){
      try{
        const pr=renderer.getPixelRatio();
        const rw=Math.max(1, Math.floor(W*pr)), rh=Math.max(1, Math.floor(H*pr));
        if(dof.colorRT.width!==rw || dof.colorRT.height!==rh){
          dof.colorRT.setSize(rw, rh);
          dof.depthRT.setSize(rw, rh);
        }
        dof.mat.uniforms.texel.value.set(1/rw, 1/rh);
        dof.mat.uniforms.cameraNear.value=camera.near;
        dof.mat.uniforms.cameraFar.value=camera.far;
        dof.mat.uniforms.focus.value=camera.position.distanceTo(focusTarget);
        const hidden=[];
        scene.traverse(o=>{ if(o.material && o.material.depthWrite===false){ hidden.push(o); o.visible=false; } });
        scene.overrideMaterial=dof.depthMat;
        renderer.setRenderTarget(dof.depthRT);
        renderer.render(scene,camera);
        scene.overrideMaterial=null;
        hidden.forEach(o=>o.visible=true);
        renderer.setRenderTarget(dof.colorRT);
        renderer.render(scene,camera);
        renderer.setRenderTarget(null);
        dof.mat.uniforms.tDiffuse.value=dof.colorRT.texture;
        dof.mat.uniforms.tDepth.value=dof.depthRT.texture;
        renderer.render(dof.sc, dof.cam);
        return;
      }catch(err){
        useDoF=false;
        scene.overrideMaterial=null;
        renderer.setRenderTarget(null);
        console.warn('DoF disabled', err);
      }
    }
    renderer.render(scene,camera);
  }
  function loop(){ frame(); requestAnimationFrame(loop); }
  loop();

  const api={setProgress,setNight,render:frame,renderer,scene,camera,placeCam};
  window.__gym = api;
  window.__gymReady = true;
  return api;
}
