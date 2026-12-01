/* Celina Nail and Spa: code-built polish bottle studio (three.js). No images used. */
(function(){
const T=THREE;
function roundedRect(w,d,r){const s=new T.Shape();const x=-w/2,y=-d/2;
 s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);
 s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s}
function block(w,d,h,r,bev){const g=new T.ExtrudeGeometry(roundedRect(w,d,r),{depth:h,bevelEnabled:true,bevelThickness:bev,bevelSize:bev,bevelSegments:12,curveSegments:32});
 g.rotateX(-Math.PI/2);g.translate(0,bev,0);return smooth(g)}
function smooth(g){const pos=g.attributes.position,map=new Map(),P=[],idx=[];
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),k=Math.round(x*1e4)+','+Math.round(y*1e4)+','+Math.round(z*1e4);let j=map.get(k);if(j===undefined){j=P.length/3;map.set(k,j);P.push(x,y,z)}idx.push(j)}
 const n=new T.BufferGeometry();n.setAttribute('position',new T.Float32BufferAttribute(P,3));n.setIndex(idx);n.computeVertexNormals();return n}
function labelTex(){const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d');
 x.fillStyle='rgba(255,255,255,0)';x.fillRect(0,0,1024,512);
 x.fillStyle='rgba(250,244,236,.96)';x.textAlign='center';
 x.font='italic 600 210px "Bodoni Moda"';x.fillText('Celina',512,300);
 x.font='600 66px Jost';x.letterSpacing='16px';x.fillText('NAIL AND SPA',520,410);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
function makeBottle(env,shade,label){
 const g=new T.Group();
 const W=1.62,D=1.02,H=1.32,R=.34,B=.12;
 const glass=new T.MeshPhysicalMaterial({color:0xffffff,metalness:0,roughness:.025,transmission:1,thickness:1.1,ior:1.52,attenuationColor:new T.Color(0xdfeee8),attenuationDistance:2.2,clearcoat:.6,clearcoatRoughness:.02,envMapIntensity:.9,specularIntensity:1,dispersion:.15});
 const body=new T.Mesh(block(W,D,H,R,B),glass);g.add(body);
 const liqMat=new T.MeshPhysicalMaterial({color:new T.Color(shade).multiplyScalar(.72),roughness:.16,metalness:0,clearcoat:.5,clearcoatRoughness:.08,envMapIntensity:.35});liqMat.userData.liquid=true;
 const liq=new T.Mesh(block(W-.44,D-.40,H-.50,R-.16,.06),liqMat);liq.position.y=.36;g.add(liq);
 // neck
 const neckPts=[[0,0],[.40,0],[.40,.06],[.31,.12],[.30,.30],[0,.30]].map(p=>new T.Vector2(p[0],p[1]));
 const neck=new T.Mesh(new T.LatheGeometry(neckPts,64),glass);neck.position.y=H+2*B-.02;g.add(neck);
 // cap: tall glossy black column with rounded top
 const cp=[];const cr=.40,ch=1.48;cp.push(new T.Vector2(0,0),new T.Vector2(cr+.02,0),new T.Vector2(cr+.02,.04),new T.Vector2(cr,.08));
 for(let i=0;i<=10;i++){const a=i/10*Math.PI/2;cp.push(new T.Vector2(cr-.06+.06*Math.cos(a),ch-.06+.06*Math.sin(a)))}cp.push(new T.Vector2(0,ch));
 const capMat=new T.MeshPhysicalMaterial({color:0x0a0a0c,roughness:.12,metalness:.1,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.4});
 const cap=new T.Mesh(new T.LatheGeometry(cp,96),capMat);cap.position.y=H+2*B+.10;g.add(cap);
 // wordmark on front face
 if(label){const lm=new T.MeshBasicMaterial({map:label,transparent:true,depthWrite:false,toneMapped:false,opacity:.95});
  const pl=new T.Mesh(new T.PlaneGeometry(1.16,.58),lm);pl.position.set(0,.80,D/2+B+.004);g.add(pl);}
 g.userData={liq:liqMat,glass,body};
 return g}
window.CelinaStudio=function(canvas,opts){
 opts=opts||{};
 const r=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
 r.setPixelRatio(Math.min(2,window.devicePixelRatio||1));r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.05;r.outputColorSpace=T.SRGBColorSpace;
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene();
 const pm=new T.PMREMGenerator(r);const es=new T.RoomEnvironment();
 // studio softboxes baked into the reflections: two tall strips and a top panel
 const sb=new T.MeshBasicMaterial({color:new T.Color(9,9,9)});
 [[-1.25,2,8.6,.55,8,.15,.15],[1.7,2,8.6,.25,8,.15,-.2],[-3.4,1.8,8.5,.8,8,.2,.4],[3.0,1.8,8.5,.45,8,.2,-.4],[-8,2,0,.2,8,1.2,1.57],[8,2,0,.2,8,1.2,-1.57],[0,9,1,7,.2,3,0]].forEach(p=>{const m=new T.Mesh(new T.BoxGeometry(p[3],p[4],p[5]),sb);m.position.set(p[0],p[1],p[2]);m.rotation.y=p[6];es.add(m)});
 const env=pm.fromScene(es,.075).texture;scene.environment=env;
 const cam=new T.PerspectiveCamera(26,1,.1,100);
 const key=new T.SpotLight(0xffffff,70,30,.42,.7,1.5);key.position.set(.8,8.5,4.2);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.radius=6;scene.add(key);
 const rimL=new T.PointLight(0xff3355,18,9,1.6);rimL.position.set(-2.6,3.6,-2.2);scene.add(rimL);
 const rimR=new T.PointLight(0xff3355,18,9,1.6);rimR.position.set(2.6,3.6,-2.2);scene.add(rimR);
 const fill=new T.PointLight(0xffffff,6,20,1.5);fill.position.set(2.5,1.5,5);scene.add(fill);
 const label=labelTex();
 const SH=opts.shades||['#B0102E'];
 const bottles=[];const N=opts.count||1;
 for(let i=0;i<N;i++){const b=makeBottle(env,SH[i%SH.length],label);b.traverse(o=>{if(o.isMesh){o.castShadow=true}});scene.add(b);bottles.push(b)}
 // floor: catches shadow, glossy reflection via mirrored clones
 // studio sweep backdrop + headline plane (refracted by the glass)
 const bc=document.createElement('canvas');bc.width=1024;bc.height=1024;const bx=bc.getContext('2d');const bt=new T.CanvasTexture(bc);bt.colorSpace=T.SRGBColorSpace;
 const back=new T.Mesh(new T.PlaneGeometry(40,26),new T.MeshBasicMaterial({map:bt,toneMapped:false}));back.position.set(0,3,-9);scene.add(back);
 const tc=document.createElement('canvas');tc.width=2048;tc.height=2048;const tx=tc.getContext('2d');const tt=new T.CanvasTexture(tc);tt.colorSpace=T.SRGBColorSpace;tt.anisotropy=8;
 const text=new T.Mesh(new T.PlaneGeometry(10,10),new T.MeshBasicMaterial({map:tt,transparent:true,toneMapped:false,depthWrite:false}));text.position.set(0,2.6,-3.2);scene.add(text);
 const textHard=new T.Mesh(text.geometry,new T.MeshBasicMaterial({map:tt,alphaTest:.5,toneMapped:false}));textHard.position.z=-.01;text.add(textHard); // opaque twin: seen by the glass transmission pass
 const ac=document.createElement('canvas');ac.width=4;ac.height=256;const ax=ac.getContext('2d');const ag=ax.createLinearGradient(0,0,0,256);
 ag.addColorStop(0,'#000');ag.addColorStop(.35,'#000');ag.addColorStop(.62,'#9a9a9a');ag.addColorStop(1,'#d8d8d8');ax.fillStyle=ag;ax.fillRect(0,0,4,256);
 const floorMat=new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:1,alphaMap:new T.CanvasTexture(ac),depthWrite:false});const floor=new T.Mesh(new T.PlaneGeometry(80,40),floorMat);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;floor.position.z=-4;scene.add(floor);
 const sh=new T.Mesh(new T.PlaneGeometry(80,40),new T.ShadowMaterial({opacity:.5}));sh.rotation.x=-Math.PI/2;sh.position.set(0,.002,-4);sh.receiveShadow=true;scene.add(sh);
 const refl=[];bottles.forEach(b=>{const c=b.clone(true);c.scale.y=-1;c.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.22;o.castShadow=false}});scene.add(c);refl.push(c)});
 function size(){const w=canvas.clientWidth,h=canvas.clientHeight;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
 function mix(a,b,t){return new T.Color(a).lerp(new T.Color(b),t)}
 function paintBack(col){const c=new T.Color(col);const g=bx.createRadialGradient(512,470,20,512,470,560);
  g.addColorStop(0,'#'+mix(c,'#000000',.1).getHexString());g.addColorStop(.32,'#'+mix(c,'#000000',.55).getHexString());g.addColorStop(1,'#'+mix(c,'#000000',.94).getHexString());
  bx.fillStyle=g;bx.fillRect(0,0,1024,1024);bt.needsUpdate=true;floorMat.color.copy(mix(c,'#000000',.9))}
 function paintText(lines,col,fontPx,gap,maxHalf,lead){gap=gap||0;maxHalf=maxHalf||1000;lead=lead||.86;
  tx.font=`italic 900 ${fontPx}px "Bodoni Moda"`;let w=0;lines.forEach(l=>{if(Array.isArray(l))w=Math.max(w,tx.measureText(l[0]).width+gap/2,tx.measureText(l[1]).width+gap/2);else w=Math.max(w,tx.measureText(l).width/2)});if(w>maxHalf)fontPx=Math.floor(fontPx*maxHalf/w);tx.clearRect(0,0,2048,2048);const c=new T.Color(col);tx.fillStyle='#'+mix(c,'#ffffff',.62).getHexString();
  tx.textAlign='center';tx.textBaseline='alphabetic';tx.font=`italic 900 ${fontPx}px "Bodoni Moda"`;
  const lh=fontPx*lead,top=1024-(lines.length*lh)/2+lh*.78;tx.strokeStyle=tx.fillStyle;tx.lineWidth=fontPx*.014;tx.lineJoin='round';const F=(t,x,y)=>{tx.fillText(t,x,y);tx.strokeText(t,x,y)};
  lines.forEach((l,i)=>{const y=top+i*lh;if(Array.isArray(l)){tx.textAlign='right';F(l[0],1024-gap/2,y);tx.textAlign='left';F(l[1],1024+gap/2,y);tx.textAlign='center'}else F(l,1024,y)});tt.needsUpdate=true}
 function paintSplit(L,Rt,col,fontPx,gap){const c=new T.Color(col);tx.clearRect(0,0,2048,2048);tx.fillStyle='#'+mix(c,'#ffffff',.62).getHexString();tx.strokeStyle=tx.fillStyle;
  tx.font=`italic 900 ${fontPx}px "Bodoni Moda"`;tx.lineWidth=fontPx*.014;tx.lineJoin='round';const lw=tx.measureText(L).width,rw=tx.measureText(Rt).width;const y=1024+fontPx*.30;
  tx.textAlign='right';tx.fillText(L,1024-gap/2,y);tx.strokeText(L,1024-gap/2,y);tx.textAlign='left';tx.fillText(Rt,1024+gap/2,y);tx.strokeText(Rt,1024+gap/2,y);tt.needsUpdate=true;
  return {lw:lw/204.8,rw:rw/204.8,gap:gap/204.8}}
 const api={r,scene,cam,paintSplit,bottles,refl,rimL,rimR,key,size,back,text,paintBack,paintText,
  setShade(i,col){const c=new T.Color(col);bottles[i].userData.liq.color.copy(c).multiplyScalar(.72);refl[i].traverse(o=>{if(o.isMesh&&o.material.userData.liquid)o.material.color.copy(c)})},
  setRim(col){rimL.color.set(col);rimR.color.set(col)},
  place(i,x,y,z,ry,s){const b=bottles[i],c=refl[i];b.position.set(x,y,z);b.rotation.y=ry;b.scale.setScalar(s);c.position.set(x,-y,z);c.rotation.y=ry;c.scale.set(s,-s,s)},
  render(){r.render(scene,cam)}};
 size();addEventListener('resize',()=>{size();api.render()});
 return api};
})();
