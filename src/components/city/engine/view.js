/*
 * The live 3D city: camera, light, water, traffic, gestures. Ported from the city-look prototype.
 * Types are in view.d.ts. Building the shapes is in build.js.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { Builder, C, EXTRA, GREEN, THEMES, buildCity, ngon, rng } from "./build.js";
import { WATER } from "./plans.js";

/* ---------- looks ---------- */
const LOOKS = {
  night: { top: "#070a1c", haze: "#7a3fa0", hazeK: 0.09, bg: "#2c2350", water: "#0b1730", water2: "#1d4478", rip: 0.3, foam: 0.1, sun: "#94aaff", sunI: 2.3, dir: [-0.7, 1, 0.35], sky: "#3c4f96", ground: "#1b1c33", hemi: 1.5, lit: 0.5, win: 1.1, neon: 1.45, tint: 0.4, bloom: 0.36, pool: 0.34, beam: 0.5, clouds: 0, expo: 1.12, env: ["#1a2450", "#3a3563", "#0a0d18"], envI: 0.55 },
  sunset: { top: "#4b4f9c", haze: "#ff8a5c", hazeK: 0.05, bg: "#f08a6a", water: "#5f4270", water2: "#e88f78", rip: 0.16, foam: 0.3, sun: "#ff9348", sunI: 7.0, dir: [-0.75, 0.42, 0.75], sky: "#8f78cf", ground: "#5d3a55", hemi: 1.3, lit: 0.22, win: 1.1, neon: 0.8, tint: 0.5, bloom: 0.25, pool: 0.14, beam: 0.12, clouds: 1, expo: 1.0, env: ["#6a5aa8", "#ffa066", "#4b2c44"], envI: 0.7 },
  day: { top: "#4a9fe0", haze: "#ffffff", hazeK: 0, bg: "#cfeaf2", water: "#2f9fc6", water2: "#8fe3ea", rip: 0.3, foam: 0.85, sun: "#ffedc9", sunI: 4.2, dir: [-0.8, 0.95, 0.5], sky: "#c4e2ff", ground: "#a7a08c", hemi: 1.0, lit: 0, win: 0, neon: 0.12, tint: 0.62, bloom: 0, pool: 0, beam: 0, clouds: 1, expo: 1.0, env: ["#7fb6e6", "#f3fbff", "#8d9a8a"], envI: 0.6 },
};
const COL = ["top", "haze", "bg", "water", "water2", "sun", "sky", "ground"], NUM = ["hazeK", "rip", "foam", "sunI", "hemi", "lit", "win", "neon", "tint", "bloom", "pool", "beam", "clouds", "expo", "envI"];
const parse = (L) => { const o = {}; COL.forEach((k) => (o[k] = C(L[k]))); NUM.forEach((k) => (o[k] = L[k])); o.dir = new THREE.Vector3(...L.dir).normalize(); return o; };

/** How long the whole city, or just a few new buildings, take to rise. */
const RISE_ALL = 2.6, RISE_FEW = 10;

export function createCityView(host, options = {}) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.tabIndex = 0; canvas.setAttribute("role", "img");
  Object.assign(canvas.style, { display: "block", width: "100%", height: "100%", cursor: "grab", opacity: "0", transition: still ? "none" : "opacity .5s" });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.3, 2000);
  const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; renderer.shadowMap.autoUpdate = false; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0004;
  const pm = new THREE.PMREMGenerator(renderer), envs = {};
  for (const [k, { env }] of Object.entries(LOOKS)) {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: C(env[0]) }, b: { value: C(env[1]) }, c: { value: C(env[2]) } }, vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec3 p;uniform vec3 a,b,c;void main(){float h=p.y;vec3 k=h>0.?mix(b,a,smoothstep(0.,.55,h)):mix(b,c,smoothstep(0.,.25,-h));gl_FragColor=vec4(k,1.);}" })));
    envs[k] = pm.fromScene(s, 0.02).texture;
  }

  const U = { uLit: { value: 0 }, uWin: { value: 0 }, uNeon: { value: 0 }, uTint: { value: 0 }, uGrow: { value: 1 }, uTime: { value: 0 }, uHaze: { value: C("#000") }, uHazeK: { value: 0 }, uCool: { value: 0 }, uWarm: { value: 0 }, uMono: { value: 0 } };
  const VERT = "attribute vec4 aWin;attribute vec3 aAccent;attribute vec4 aFx;attribute float aTall;uniform float uGrow;varying vec2 vW;flat varying vec2 vS;varying vec3 vA;varying vec3 vF;varying float vY;\n";
  // Buildings slide up out of the ground at full size. One that hasn't started shrinks to a point, so nothing of it is drawn.
  const GROW = "#include <begin_vertex>\n{float g=clamp((uGrow*1.25-aFx.y)*4.,0.,1.);float e=1.-pow(1.-g,3.);if(aFx.y>0.){if(g<=0.)transformed=vec3(0.,-5.,0.);else transformed.y-=(1.-e)*(aTall+.02);}}";
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  const paintCity = (rising, own) => (s) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = VERT + s.vertexShader.replace("#include <begin_vertex>", GROW + "\nvW=aWin.xy;vS=aWin.zw;vA=aAccent;vF=aFx.xyz;vY=transformed.y-aFx.w;");
    s.fragmentShader = `varying vec2 vW;flat varying vec2 vS;varying vec3 vA;varying vec3 vF;varying float vY;uniform vec3 uHaze;uniform float uHazeK,uCool,uWarm,uMono;uniform float uLit,uWin,uNeon,uTint,uTime;
    float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
    float band(float f,float a,float b,float w){return smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f));}
    ` + s.fragmentShader
      .replace("#include <color_fragment>", `${rising ? "if(vF.y>0.&&vY<0.)discard;" : ""}
  #include <color_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb,vA*1.05,clamp(vF.z*uTint*1.25,0.,1.));
      float glass=0.;vec3 glow=vec3(0.);
      if(vS.x>5.5){float a=sin(vW.x*31.+sin(vW.y*1.3+uTime*5.)*1.4)*.5+.5,q=sin(vW.x*13.-vW.y*2.2-uTime*9.)*.5+.5;diffuseColor.rgb=mix(vec3(.36,.66,.86),vec3(1.),a*.45+q*.35);glow=diffuseColor.rgb*.1;
      }else if(vS.x>4.5){vec2 c=floor(vW*2.)/2.;float a=sin(c.y*.55+uTime*.9+vS.y)+sin(c.x*.8-uTime*.6+vS.y*2.)+sin((c.x+c.y)*.4+uTime*.4);
        a=mix(a,sin(c.y*.35-uTime*1.1+vS.y)*1.6+sin(c.x*1.5+vS.y)*.8,uMono);vec3 q=mix(vA,mix(vA.gbr*.9+.1,vec3(1.,.62,.2),uMono),smoothstep(-1.2,1.6,a));glow=q*(.25+.75*smoothstep(-.6,1.4,a))*uNeon*.8;diffuseColor.rgb=mix(vec3(.04),q,.5*(1.-min(1.,uNeon)));
      }else if(vS.x>3.5){vec2 g=vec2(fract(vW.x)*3.,vW.y*3.),i=floor(g);float row=mod(i.y,4.);float on=step(.42,h1(vec3(i.x,i.y,vS.y)))*step(row,2.5);
        float fz=smoothstep(.5,1.4,max(fwidth(g.x),fwidth(g.y)));on=mix(on,.45,fz);glow=vA*(.16+1.25*on)*uNeon;diffuseColor.rgb=mix(vec3(.05),vA,on*.8);
      }else if(vS.x>-.5){
        vec2 f=fract(vW),c=floor(vW),w=max(fwidth(vW),vec2(.001));vec4 m;
        if(vS.x<.5)m=vec4(.24,.76,.26,.8);else if(vS.x<1.5)m=vec4(.03,.97,.3,.82);else if(vS.x<2.5)m=vec4(.06,.94,.08,.93);else m=vec4(.32,.94,-.2,1.2);
        float sharp=band(f.x,m.x,m.y,w.x*.6)*band(f.y,m.z,m.w,w.y*.6);
        float avg=(m.y-m.x)*(min(m.w,1.)-max(m.z,0.));
        glass=mix(sharp,avg,smoothstep(.45,1.1,max(w.x,w.y)));
        float k=h1(vec3(c,vS.y)),fl=h1(vec3(c.y,vS.y,3.7)),bl=h1(vec3(vS.y,9.1,2.2));
        float want=uLit*mix(.18,1.75,bl*bl)*(.6+.8*fl),far=smoothstep(.5,1.3,max(w.x,w.y));float on=mix(step(k,want),want,far);
        vec3 warm=mix(vec3(1.,.55,.2),vec3(1.,.82,.52),h1(vec3(c.yx,vS.y+4.)));
        warm=mix(warm,mix(vec3(.15,.75,1.),vec3(1.,.22,.62),step(.5,fract(bl*7.))),uCool*step(.25,fl));if(fract(bl*13.)>mix(.45,.9,uWarm))warm=mix(warm,vec3(.62,.82,1.),.75);
        if(h1(vec3(c,vS.y+8.))>.86)warm=mix(vA,vec3(1.),.15);
        glow=warm*on*glass*(.35+.9*h1(vec3(c,vS.y+2.)))*uWin*mix(1.-.35*f.y,.8,far);
        vec3 pane=mix(vec3(.075,.105,.14),vA*.38,.45);
        diffuseColor.rgb=mix(diffuseColor.rgb,pane*(.8+.5*k),glass*.9);
      }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,glass);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.55,glass);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow+vA*vF.x*uNeon+uHaze*uHazeK*exp(-max(vY,0.)*.55);");
  };
  mat.onBeforeCompile = paintCity(false);
  // Hiding the part still underground costs a little on every pixel, so only the build uses it.
  const matRise = mat.clone(); matRise.onBeforeCompile = paintCity(true); matRise.customProgramCacheKey = () => "rise";
  // The building going up during a focus session has its own height, set by the timer.
  const siteU = { uGrow: { value: 0 } };
  const matSite = mat.clone(); matSite.onBeforeCompile = paintCity(true, siteU); matSite.customProgramCacheKey = () => "rise";
  const depthFor = (u) => { const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => { s.uniforms.uGrow = u.uGrow; s.vertexShader = "attribute vec4 aFx;attribute float aTall;uniform float uGrow;\n" + s.vertexShader.replace("#include <begin_vertex>", GROW); }; return depth; };
  const depth = depthFor(U), depthSite = depthFor(siteU);

  const water = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: 448, textureHeight: 448, multisample: 0, clipBias: 0.002, shader: {
    name: "Harbour",
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uA: { value: C("#000") }, uB: { value: C("#000") }, uBg: { value: C("#000") }, uFoam: { value: 0 }, uRip: { value: 0 }, uHalf: { value: 5 }, uTime: { value: 0 }, uCoast: { value: null }, uExt: { value: 1 } },
    vertexShader: "uniform mat4 textureMatrix;varying vec4 vU;varying vec3 p;void main(){vU=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
    fragmentShader: `varying vec4 vU;varying vec3 p;uniform sampler2D tDiffuse;uniform vec3 uA,uB,uBg;uniform float uFoam,uHalf,uTime,uRip,uExt;uniform sampler2D uCoast;
    float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
    float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){vec2 cu=p.xz/(2.*uExt)+.5;float d=(cu.x<0.||cu.y<0.||cu.x>1.||cu.y>1.)?4.:texture2D(uCoast,cu).r*5.-1.;
    float dist=length(cameraPosition-p),fine=exp(-dist*.012);
    float w=n(p.xz*.9+uTime*.18)*.6+n(p.zx*2.6-uTime*.25)*.4;
    vec3 c=mix(uA,uB,smoothstep(.45,.95,w)*uRip*fine);c=mix(uB,c,smoothstep(0.,1.3,d)*.65+.35);
    vec3 v=normalize(cameraPosition-p);float fr=.12+.75*pow(1.-max(v.y,0.),2.);
    vec2 uv=vU.xy/vU.w;float wob=(n(p.xz*4.+uTime*.7)-.5)*.012;vec3 R=vec3(0.);float sum=0.;
    for(int i=0;i<7;i++){float t=float(i)/6.-.5,g=exp(-t*t*5.);R+=min(texture2D(tDiffuse,clamp(uv+vec2(wob+t*.004*sin(float(i)*2.3),t*.075+wob),.001,.999)).rgb,vec3(3.))*g;sum+=g;}
    c=mix(c,R/sum,fr);
    float s=d*3.2-uTime*.35+w*1.6;float foam=smoothstep(.86,.97,sin(s*6.283)*.5+.5)*smoothstep(1.5,.05,d)+smoothstep(.13,.04,d+w*.1);
    c+=clamp(foam,0.,1.)*uFoam*.5*fine;gl_FragColor=vec4(mix(c,uBg,smoothstep(uHalf*1.6,uHalf*9.,length(p.xz))),1.);}` } });
  water.rotation.x = -Math.PI / 2; water.position.y = WATER; scene.add(water); const reflect = water.onBeforeRender; let skipMirror = false; water.onBeforeRender = (...a) => { if (!skipMirror) reflect.apply(water, a); }; const W = water.material.uniforms;
  const skyU = { a: { value: C("#000") }, b: { value: C("#000") }, stars: { value: 0 }, deep: { value: C("#000") }, open: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU, vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec3 p;uniform vec3 a,b,deep;uniform float stars,open;float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
    void main(){vec3 d=normalize(p);vec3 c=mix(b,a,pow(smoothstep(0.,.5,d.y),.6));vec2 g=vec2(atan(d.z,d.x)*260.,d.y*300.);float s=step(.992,h(floor(g)))*.55*smoothstep(.35,.05,length(fract(g)-.5));c+=s*stars*smoothstep(.06,.3,d.y);c=mix(c,deep,open*smoothstep(.02,-.62,d.y));
    gl_FragColor=vec4(c,1.);}` }));
  sky.renderOrder = -1; scene.add(sky);

  const poolU = { k: { value: 0 } }, beamU = { k: { value: 0 } };
  const poolMat = new THREE.ShaderMaterial({ uniforms: poolU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "varying vec2 u;varying vec3 c;void main(){u=uv*2.-1.;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 u;varying vec3 c;uniform float k;void main(){float d=max(0.,1.-length(u));gl_FragColor=vec4(c*d*d*k,1.);}" });
  const beamMat = new THREE.ShaderMaterial({ uniforms: beamU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: "varying float h;varying vec3 nn;void main(){h=uv.y;nn=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying float h;varying vec3 nn;uniform float k;void main(){gl_FragColor=vec4(vec3(.35,.55,1.)*pow(1.-h,2.)*abs(nn.z)*k,1.);}" });

  /* Below a city that has no harbour: a drifting layer of cloud, or a sea floor with light playing over it. */
  const seaU = { uA: W.uA, uB: W.uB, uBg: W.uBg, uHalf: W.uHalf, uTime: W.uTime, uKind: { value: 0 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1700, 1700), new THREE.ShaderMaterial({ uniforms: seaU, vertexShader: "varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}", fragmentShader: `varying vec3 p;uniform vec3 uA,uB,uBg;uniform float uHalf,uTime,uKind;
    float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    float fb(vec2 q){return n(q)*.5+n(q*2.1+3.)*.26+n(q*4.3+7.)*.14+n(q*8.9)*.1;}
    void main(){vec3 c;if(uKind<.5){vec2 q=p.xz*.11+vec2(uTime*.012,0.);float f=fb(q+fb(q*1.4)*.9);float l=fb(q+fb(q*1.4)*.9+vec2(.1,-.12));c=mix(uA,uB,smoothstep(.3,.68,f)*.85+clamp((f-l)*2.2,-.15,.25));}
    else{vec2 q=p.xz*.9;float a=n(q+uTime*.25),b=n(q*1.35-uTime*.2+9.);float k=pow(1.-abs(a-b),14.);c=uA*(.75+.5*fb(p.xz*.5))+uB*k*.28*exp(-length(p.xz)/(uHalf*2.2));}
    gl_FragColor=vec4(mix(c,uBg,smoothstep(uHalf*(uKind<.5?2.5:1.1),uHalf*(uKind<.5?12.:3.4),length(p.xz))),1.);}` }));
  sea.rotation.x = -Math.PI / 2; scene.add(sea);
  /* Glass domes: nearly clear from the front, bright at the edge. */
  const glassU = { c: { value: C("#8feaf0") } };
  const glassMat = new THREE.ShaderMaterial({ uniforms: glassU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "varying vec3 nn,v;varying vec3 o;void main(){vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);nn=normalize(normalMatrix*mat3(instanceMatrix)*normal);v=normalize(-m.xyz);o=position;gl_Position=projectionMatrix*m;}", fragmentShader: "varying vec3 nn,v,o;uniform vec3 c;void main(){float f=pow(1.-abs(dot(normalize(nn),normalize(v))),2.6);float a=atan(o.z,o.x)*2.5465,r=1.-smoothstep(.0,.035,abs(fract(a+.5)-.5))*1.;float s=pow(max(dot(normalize(nn),normalize(vec3(-.45,.75,.5))),0.),60.);gl_FragColor=vec4(c*(f*.55+.035+r*.09)+vec3(s*.7),1.);}" });
  /* Snow, bubbles and smoke. */
  const dotMat = (blend) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: blend, uniforms: { uTime: U.uTime, uH: { value: 800 }, uMove: { value: 1 }, uSpan: { value: 10 }, uSize: { value: 0.05 }, uPuff: { value: 0 }, c: { value: C("#fff") }, k: { value: 1 } },
    vertexShader: "attribute float aSeed;uniform float uTime,uH,uMove,uSpan,uSize,uPuff;varying float a;void main(){vec3 p=position;float t=fract(aSeed+uTime*uMove/uSpan*(.7+.6*fract(aSeed*7.3)));p.y+=t*uSpan;p.x+=sin(uTime*.6+aSeed*40.)*.22+uPuff*t*.9;p.z+=cos(uTime*.5+aSeed*61.)*.22*(1.-uPuff*.6);a=mix(smoothstep(0.,.08,t)*smoothstep(1.,.92,t),smoothstep(0.,.12,t)*(1.-t),uPuff);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(1.,uSize*(1.+uPuff*t*3.)*(.6+.8*fract(aSeed*13.7))*projectionMatrix[1][1]*uH*.5/gl_Position.w);}",
    fragmentShader: "varying float a;uniform vec3 c;uniform float k,uPuff;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(c,a*k*mix(smoothstep(1.,.4,d),(1.-d)*(1.-d),uPuff));}" });
  const flakes = dotMat(THREE.NormalBlending), bubbles = dotMat(THREE.AdditiveBlending), smoke = dotMat(THREE.NormalBlending);
  Object.assign(smoke.uniforms, { uPuff: { value: 1 }, uSpan: { value: 1.9 }, uMove: { value: 0.32 }, uSize: { value: 0.34 }, k: { value: 0.3 } });
  const dots = (m, P) => { const g = new THREE.BufferGeometry(), r = rng(3); g.setAttribute("position", new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute("aSeed", new THREE.Float32BufferAttribute(P.map(() => r()), 1)); const q = new THREE.Points(g, m); q.frustumCulled = false; q.layers.set(1); q.renderOrder = 3; return q; };

  /* cars: one small shape, many copies */
  const carB = new Builder(); carB.at(0, 0, 0, 0, "#fff");
  carB.box(0.075, 0.036, -0.005, 0.035, { color: "#fff" }); carB.box(0.04, 0.031, 0.035, 0.06, { color: "#39414d" }, -0.008);
  for (const z of [-0.022, 0.022]) { carB.box(0.004, 0.009, 0.012, 0.024, { color: "#fff", glow: 1.6, accent: "#ffe9bd" }, 0.077, z); carB.box(0.004, 0.009, 0.012, 0.024, { color: "#c33", glow: 1.2, accent: "#ff2a1c" }, -0.077, z); }
  const carGeo = carB.geometry();
  const cloudB = new Builder(); cloudB.at(0, 0, 0, 0, "#fff");
  [[0, 0, 0, 0.55], [0.55, -0.05, 0.1, 0.42], [-0.5, -0.08, 0, 0.4], [0.15, 0.12, -0.35, 0.4], [-0.1, -0.1, 0.4, 0.36], [1, -0.14, 0, 0.26]].forEach(([x, y, z, r]) => cloudB.blob(x, y, z, r, { color: "#ffffff" }, 0.6));
  const cloudGeo = cloudB.geometry(), clouds = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(cloudGeo, mat); scene.add(m); return m; });

  /** Loose banks of cloud far below a floating city, thicker towards the horizon, with one under each waterfall. */
  const bankGeo = [0, 1, 2].map((v) => { const b = new Builder(), r = rng(40 + v), n = 7 + v; b.at(0, 0, 0, 0, "#fff"); for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1, q = 0.62 * (1 - t * t * 0.62) * (0.8 + r() * 0.4); b.blob(t * 1.75, q * 0.42, (r() - 0.5) * 0.75, q, { color: "#ffffff" }, 0.78); } return b.geometry(); });
  function puffs(P, R) {
    const r = rng(23), g = new THREE.Group(), sets = [[], [], []], put = (x, y, z, k) => sets[Math.floor(r() * 3)].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.283), new THREE.Vector3(k, k * 0.72, k)));
    for (const [x, z] of P.falls ?? []) put(x, P.sea.y - 0.35, z, 0.62 + r() * 0.3);
    for (let i = 0; i < 64; i++) { const t = (i + r()) / 64, a = i * 2.39996 + r() * 0.5, d = R * (0.5 + 3.6 * t); put(Math.cos(a) * d, P.sea.y - 2.5 - r() * 5 - t * 2, Math.sin(a) * d, (0.9 + r() * 1.5) * (0.7 + R * 0.035) * (0.8 + t * 1.5)); }
    sets.forEach((l, i) => { if (!l.length) return; const m = new THREE.InstancedMesh(bankGeo[i], mat, l.length); keep.add(bankGeo[i]); l.forEach((q, k) => m.setMatrixAt(k, q)); m.frustumCulled = false; g.add(m); });
    return g;
  }
  /* boats */
  const hull = (b, L, w, c) => { const A = [[-L, -w], [L * 0.7, -w], [L * 1.15, 0], [L * 0.7, w], [-L, w]]; b.prism(A.map(([x, z]) => [x * 0.9, z * 0.7]), A, -0.03, 0.08, { color: c }); };
  const BOAT = { ferry(b) { b.at(0, 0, 0, 3, "#ffe0a0"); hull(b, 0.34, 0.13, "#e0662c"); b.box(0.26, 0.1, 0.08, 0.17, { color: "#f0ece2", style: 1 }); b.box(0.16, 0.08, 0.17, 0.24, { color: "#f0ece2", style: 1 }); b.box(0.27, 0.105, 0.165, 0.175, { color: "#fff", glow: 0.9 }); },
    junk(b) { b.at(0, 0, 0, 0, "#ff5a36"); hull(b, 0.34, 0.12, "#6b3d26"); b.box(0.08, 0.09, 0.08, 0.17, { color: "#8a5433", glow: 0.15 }, -0.26); for (const [x, h] of [[-0.12, 0.55], [0.14, 0.7]]) { b.beam([x, 0.05, 0], [x, h + 0.08, 0], 0.015, { color: "#4a2d1d" }); const up = new THREE.Vector3(0, 0, 1); for (const s of [1, -1]) b.quad([x - 0.13, 0.13, s * 0.012], [x + 0.1, 0.13, s * 0.012], [x + 0.03, h, s * 0.012], [x - 0.13, h * 0.86, s * 0.012], up.clone().multiplyScalar(s), { color: "#c8382a", glow: 0.45 }); } },
    cruise(b) { b.at(0, 0, 0, 5, "#ffb545"); hull(b, 0.55, 0.16, "#7a2f22"); for (let i = 0; i < 3; i++) { b.box(0.44 - i * 0.1, 0.12 - i * 0.015, 0.08 + i * 0.1, 0.17 + i * 0.1, { color: "#d8b98a", style: 1 }); b.box(0.46 - i * 0.1, 0.13 - i * 0.015, 0.165 + i * 0.1, 0.18 + i * 0.1, { color: "#fff", glow: 1.2 }); } } };
  Object.assign(BOAT, EXTRA.BOAT);
  const shapes = {}; const shape = (k, f) => (shapes[k] ??= (() => { const b = new Builder(); f(b); return b.geometry(); })());
  const train = (b) => { b.at(0, 0, 0, 0, "#ffe9bd"); for (let i = -1; i <= 1; i++) { b.box(0.17, 0.06, 0, 0.13, { color: "#e8e4da", style: 1 }, i * 0.36); b.box(0.172, 0.062, 0.02, 0.035, { color: "#d8322a" }, i * 0.36); } };
  /** Turns a list of points into something you can ask for a place along it. */
  const route = (p) => { const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2])); return { p, at, L: at[at.length - 1] }; };
  const along = (q, d) => { let a = 0, c = q.at.length - 1; while (c - a > 1) { const m = (a + c) >> 1; q.at[m] <= d ? (a = m) : (c = m); } const t = (d - q.at[a]) / (q.at[c] - q.at[a] || 1), A = q.p[a], B = q.p[c]; return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, Math.atan2(B[0] - A[0], B[2] - A[2])]; };
  let cloudbank = null, spinners = [], risers = [], world = null, group = null, movers = [], holo = null, view = 10, growT = 0;
  const keep = new Set([carGeo, cloudGeo]);
  function show(built) {
    const T = THEMES[theme], r = rng(5);
    if (group) { scene.remove(group); group.traverse((o) => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); world.coast.dispose(); }
    world = built; group = new THREE.Group(); movers = [];
    risers = []; for (const geo of world.geometries) { geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, mat); if (geo !== world.geometries[0]) risers.push(m); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; group.add(m); }
    if (world.site) { const m = new THREE.Mesh(world.site, matSite); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depthSite; group.add(m); }
    const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), poolMat, world.pools.length), M = new THREE.Matrix4();
    world.pools.forEach(([x, y, z, q, c], i) => { pools.setMatrixAt(i, M.makeScale(q, 1, q).setPosition(x, y, z)); pools.setColorAt(i, c); }); pools.layers.set(1); group.add(pools);
    for (const [x, y, z] of world.beams) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.03, 7, 20, 1, true), beamMat); k.position.set(x, y + 3.5, z); group.add(k); }
    const add = (geo, items, paint) => { if (!items.length) return; const m = new THREE.InstancedMesh(geo, mat, items.length); m.frustumCulled = false; keep.add(geo); items.forEach((_, i) => m.setColorAt(i, C(paint ? paint[Math.floor(r() * paint.length)] : "#fff"))); group.add(m); movers.push({ m, items }); return m; };
    const cars = []; for (const q of world.paths) { const R = route(q.p), c = Math.min(26, Math.max(1, Math.round(R.L * q.cars * 0.45))); for (let i = 0; i < c; i++) cars.push({ R, o: r(), v: (q.fly ? 1.5 : 0.38) * (0.8 + r() * 0.5), s: q.fly || r() < 0.5 ? 1 : -1, side: q.fly ? (r() - 0.5) * 0.4 : (q.w ?? 0.3) * 0.24, y: q.fly ? (r() - 0.5) * 0.25 : world.R && THEMES[theme] && q.p[0][1] === 0 ? 0.008 : 0.045, k: q.fly ? 1.5 : 1 }); }
    add(carGeo, cars.slice(0, 520), T.cars);
    if (world.rail) { const R = route(world.rail); const c = world.P.trains ?? 2; add(world.P.engine === "steam" ? shape("steam", EXTRA.steam) : shape("train", train), Array.from({ length: c }, (_, i) => ({ R, o: i / c, v: 0.9, s: 1, side: 0, y: 0.0, k: 1 }))); }
    for (const q of world.boats) add(shape(q.kind, BOAT[q.kind]), Array.from({ length: q.n }, (_, i) => ({ R: route(q.p), o: (i + r() * 0.5) / q.n, v: (q.v ?? 0.28) * (0.8 + r() * 0.4), s: 1, side: (r() - 0.5) * (q.side ?? 0.8), y: q.bob ? (r() - 0.5) * 0.9 : 0.01, k: q.k ?? 1.25 })), q.kind === "fish" ? ["#7ff0ff", "#ffb06a", "#ff8ad0", "#fff2a0"] : undefined);
    { const { P } = world, R = world.R, q = rng(17), spots = (n, y) => Array.from({ length: n }, () => { const a = q() * 6.283, d = Math.sqrt(q()) * R * 1.25; return [Math.cos(a) * d, y, Math.sin(a) * d + world.cz]; });
      water.visible = !P.sea; sea.visible = P.sea?.kind === 1; cloudbank = null; if (P.sea?.kind === 0) { cloudbank = puffs(P, R); group.add(cloudbank); } if (P.sea) { sea.position.y = P.sea.y; seaU.uKind.value = P.sea.kind; }
      if (P.domes) { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 40, 18, 0, 6.2832, 0, 1.5708), glassMat, P.domes.length); P.domes.forEach(([x, z, d, h], i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(d, d * h, d).setPosition(x, 0, z))); m.layers.set(1); m.renderOrder = 2; m.frustumCulled = false; group.add(m); }
      if (P.drift === "snow") { Object.assign(flakes.uniforms.uSpan, { value: world.tall + 5 }); flakes.uniforms.uMove.value = -0.55; flakes.uniforms.uSize.value = 0.035 + R * 0.0022; flakes.uniforms.k.value = 0.85; group.add(dots(flakes, spots(Math.min(2600, 500 + R * 130), -0.4))); }
      if (P.drift === "bubbles") { bubbles.uniforms.uSpan.value = world.tall + 6; bubbles.uniforms.uMove.value = 0.5; bubbles.uniforms.uSize.value = 0.05 + R * 0.002; bubbles.uniforms.k.value = 0.5; bubbles.uniforms.c.value = C("#9ff4ff"); group.add(dots(bubbles, spots(Math.min(900, 160 + R * 34), -0.4))); }
      if (world.vents.length) { const v = world.vents.slice().sort((a, b) => b[1] - a[1]).slice(0, 110); group.add(dots(smoke, v.flatMap((p) => Array(5).fill(p)))); }
      spinners = (P.spin ?? []).map((w) => { const b = new Builder(); b.at(0, 0, 0, 0, "#ffb545"); const O = P.cog(w.r, 0.13, 12), I = ngon(16, w.r * 0.5); b.prism(O, O, -0.06, 0.06, { color: "#c08a3e" }); b.prism(I, I, -0.09, 0.09, { color: "#8a5a2c" }); b.prism(ngon(8, 0.12), ngon(8, 0.12), -0.16, 0.16, { color: "#e2b45c" }); const m = new THREE.Mesh(b.geometry(), mat); m.position.set(w.x, w.y, w.z); m.receiveShadow = true; group.add(m); return { m, v: w.v, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(w.a), 0, Math.sin(w.a))) }; });
    }
    holo = null; if (world.hologram && world.n > 60) { holo = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(world.R * 0.1, 1)), new THREE.LineBasicMaterial({ color: C("#22e0ff").multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, opacity: 0.6, depthWrite: false })); holo.position.set(0, world.tall + world.R * 0.17, 0); group.add(holo); }
    scene.add(group); W.uHalf.value = world.half; W.uCoast.value = world.coast; W.uExt.value = world.ext; water.scale.setScalar(1700);
    const s = sun.shadow.camera, R = world.R * 1.25 + 2; s.left = s.bottom = -R; s.right = s.top = R; s.near = 1; s.far = R * 7 + world.tall * 3; s.updateProjectionMatrix(); sun.target.position.set(0, 0, world.cz); sun.target.updateMatrixWorld();
    shadowFor = 4; wake();
  }
  cam.layers.enable(1);

  /* ---------- state ---------- */
  let theme = THEMES[options.theme] ? options.theme : "newyork";
  const bestLook = () => THEMES[theme].best ?? "night";
  let pickedLook = options.look ?? null, look = pickedLook ?? bestLook(), out = false, calm = false, wheelTilts = false, progress = 0, inset = 0;
  let cur = parse({ ...LOOKS[look], ...THEMES[theme][look] });
  let shadowFor = 4, awake = 0, riseLen = RISE_ALL;
  const wake = () => (awake = performance.now());
  const yaw0 = () => THEMES[theme].yaw ?? 0.62, pitch0 = () => THEMES[theme].pitch ?? 0.5;
  // What's shown, and what it's moving towards. x, y and z are the point looked at.
  const V = { yaw: yaw0(), pitch: pitch0(), zoom: 1, x: 0, y: 0, z: 0 }, G = { ...V };
  const clampView = () => { G.pitch = Math.min(1.5, Math.max(0.05, G.pitch)); G.zoom = Math.min(7, Math.max(0.6, G.zoom)); wake(); };
  const middle = () => Object.assign(G, { x: 0, y: 0, z: world?.cz ?? 0, zoom: 1, pitch: pitch0() });
  const home = () => { middle(); G.yaw = yaw0() + Math.round((G.yaw - yaw0()) / 6.2832) * 6.2832; wake(); };

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.55, 0.85);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom); composer.addPass(new OutputPass());
  let sharp = Math.min(devicePixelRatio, 2), wide = 1, high = 1;
  function resize() {
    wide = Math.max(1, host.clientWidth); high = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(sharp); renderer.setSize(wide, high, false); composer.setPixelRatio(sharp); composer.setSize(wide, high); bloom.setSize(wide * sharp * 0.5, high * sharp * 0.5); wake();
  }

  /* ---------- gestures: drag turns, pinch or Ctrl+scroll zooms, scroll tilts when the city fills the screen ---------- */
  const pts = new Map(); let pinch = null;
  const zoomBy = (k) => { G.zoom *= k; clampView(); };
  // Double-click zooms in. Holding the second click and dragging up or down zooms smoothly, for places that swallow pinches.
  let lastTap = 0, tapAt = [0, 0], tapZoom = false, moved = 0;
  const ray = new THREE.Raycaster(), box = new THREE.Box3(), spot = new THREE.Vector3();
  /** The building under a point in the canvas, if any. */
  const buildingAt = (x, y) => {
    if (!world) return null; ray.setFromCamera(new THREE.Vector2((x / wide) * 2 - 1, 1 - (y / high) * 2), cam); let best = null, near = Infinity;
    for (const h of world.hits) { box.min.set(h.x - 0.45, h.y, h.z - 0.45); box.max.set(h.x + 0.45, h.y + h.top, h.z + 0.45); if (!ray.ray.intersectBox(box, spot)) continue; const d = spot.distanceToSquared(ray.ray.origin); if (d < near) { near = d; best = h; } }
    return best;
  };
  const on = (type, f, o) => canvas.addEventListener(type, f, o);
  on("contextmenu", (e) => e.preventDefault());
  on("pointerdown", (e) => {
    const n = performance.now(); tapZoom = e.isPrimary && n - lastTap < 380 && Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) < 28; lastTap = tapZoom ? 0 : n; tapAt = [e.clientX, e.clientY]; moved = 0;
    pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = null; canvas.setPointerCapture(e.pointerId);
  });
  on("pointermove", (e) => {
    const was = pts.get(e.pointerId); if (!was) return; const dx = e.clientX - was[0], dy = e.clientY - was[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1 && tapZoom) { zoomBy(Math.exp(-dy * 0.011)); return; }
    if (pts.size === 1) { G.yaw -= dx * 0.006; clampView(); return; }
    const [a, c] = [...pts.values()], now = { d: Math.hypot(a[0] - c[0], a[1] - c[1]), t: Math.atan2(c[1] - a[1], c[0] - a[0]), y: (a[1] + c[1]) / 2 };
    if (pinch) { let t = now.t - pinch.t; if (Math.abs(t) > Math.PI) t -= Math.sign(t) * 2 * Math.PI; zoomBy(now.d / pinch.d); G.yaw += t; G.pitch += (now.y - pinch.y) * 0.006; clampView(); } pinch = now;
  });
  on("pointerup", (e) => {
    const single = pts.size === 1; pts.delete(e.pointerId); pinch = null;
    if (tapZoom && moved < 6) zoomBy(e.shiftKey ? 1 / 1.6 : 1.6);
    else if (single && !tapZoom && moved < 6) { const r = canvas.getBoundingClientRect(); options.onSelect?.(buildingAt(e.clientX - r.left, e.clientY - r.top)?.id ?? null); }
    tapZoom = false;
  });
  on("pointercancel", (e) => { pts.delete(e.pointerId); pinch = null; tapZoom = false; });
  on("wheel", (e) => {
    const zooming = e.ctrlKey || e.metaKey; if (!zooming && !wheelTilts) return; // Let the page scroll.
    e.preventDefault(); const d = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 16 : 1);
    if (zooming || e.shiftKey || e.altKey) zoomBy(Math.exp(-Math.max(-60, Math.min(60, d)) * 0.01)); else { G.pitch -= Math.max(-120, Math.min(120, d)) * 0.0016; clampView(); }
  }, { passive: false });
  let gesture = 1; on("gesturestart", (e) => { e.preventDefault(); gesture = e.scale; }); on("gesturechange", (e) => { e.preventDefault(); zoomBy(e.scale / gesture); gesture = e.scale; });
  const turn = (d) => { G.yaw += (d * Math.PI) / 8; wake(); }, tilt = (d) => { G.pitch += d; clampView(); };
  on("keydown", (e) => { const k = { ArrowLeft: () => turn(1), ArrowRight: () => turn(-1), ArrowUp: () => tilt(0.1), ArrowDown: () => tilt(-0.1), "+": () => zoomBy(1.4), "=": () => zoomBy(1.4), "-": () => zoomBy(1 / 1.4), 0: home }[e.key]; if (k) { k(); e.preventDefault(); } });

  /* ---------- drawing ---------- */
  let last = performance.now(), first = true, slow = 0, frames = 0, raf = 0, seen = true, dead = false;
  const M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), grey = C("#000"), size = new THREE.Vector3();
  function frame() {
    if (dead) return; raf = requestAnimationFrame(frame); if (!world || !seen) return;
    const now = performance.now(), rising = growT < riseLen, busy = now - awake < 1600 || rising || shadowFor > 0;
    // Nothing but traffic is moving: half the frames is plenty, and fewer still behind a timer.
    if (!busy && now - last < (still ? 500 : calm ? 48 : 30)) return;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (busy && now - awake > 300 && !rising) { if (dt > 0.026) slow++; else slow = Math.max(0, slow - 1); if (slow > 14 && sharp > 1) { sharp = Math.max(1, sharp * 0.82); slow = 0; const a = awake; resize(); awake = a; } }
    const T = (U.uTime.value += still ? 0 : dt), k = first || still ? 1 : 1 - Math.exp(-dt * 2.6), to = parse({ ...LOOKS[look], ...THEMES[theme][look] }), TH = THEMES[theme], night = look === "night";
    if (out) { to.lit = 0; to.neon *= 0.03; to.pool = 0; to.hazeK = 0; to.bg.multiplyScalar(0.35); to.beam = 0; to.bloom = 0; to.tint *= 0.35; to.sunI *= 0.6; to.hemi *= 0.7; }
    COL.forEach((c) => cur[c].lerp(to[c], k)); NUM.forEach((c) => (cur[c] += (to[c] - cur[c]) * k)); cur.dir.lerp(to.dir, k);
    scene.environment = envs[look]; scene.environmentIntensity = cur.envI; skyU.a.value = cur.top; skyU.b.value = cur.bg; skyU.deep.value = cur.water; skyU.open.value = world.P.sea?.kind === 0 ? 1 : 0; skyU.stars.value = night ? TH.stars : 0;
    U.uMono.value = TH.mono ?? 0; U.uWarm.value = night ? TH.warm : 0.8; U.uCool.value = night ? TH.cool ?? 0 : 0; U.uHaze.value = cur.haze; U.uHazeK.value = cur.hazeK; W.uTime.value = T;
    sun.color.copy(cur.sun); sun.intensity = cur.sunI; sun.position.copy(cur.dir).normalize().multiplyScalar(world.R * 3.2 + world.tall + 6); sun.position.z += world.cz;
    hemi.color.copy(cur.sky); hemi.groundColor.copy(cur.ground); hemi.intensity = cur.hemi;
    U.uLit.value = cur.lit; U.uWin.value = cur.win; U.uNeon.value = cur.neon; U.uTint.value = cur.tint;
    W.uA.value = cur.water; W.uB.value = cur.water2; W.uBg.value = cur.bg; W.uFoam.value = cur.foam; W.uRip.value = cur.rip;
    growT += dt; const all = riseLen === RISE_ALL ? Math.min(1, growT / RISE_ALL) : 1; if (growT < riseLen + 0.2) shadowFor = Math.max(shadowFor, 0.3);
    U.uGrow.value = growT >= riseLen ? 1 : riseLen === RISE_ALL ? all : growT / RISE_FEW; const skin = growT < riseLen + 0.1 ? matRise : mat; for (const m of risers) m.material = skin;
    if (world.site) { const want = 0.03 + 0.97 * progress, g = siteAt + (want - siteAt) * (first || still ? 1 : 1 - Math.exp(-dt * 2)); if (Math.abs(g - siteAt) > 1e-4) { siteAt = g; shadowFor = Math.max(shadowFor, dt); } siteU.uGrow.value = ((1 - Math.cbrt(1 - Math.min(1, siteAt))) / 4 + 0.001) / 1.25; }
    poolU.k.value = cur.pool * (0.3 + 0.7 * all); beamU.k.value = cur.beam * all ** 6; bloom.strength = cur.bloom; bloom.enabled = cur.bloom > 0.02; renderer.toneMappingExposure = cur.expo;
    const ease = still ? 1 : 1 - Math.exp(-dt * 9); for (const q in V) V[q] += (G[q] - V[q]) * ease;
    const a = wide / high, free = Math.max(0.4, 1 - inset / high), need = Math.max((world.R * 1.13) / Math.min(a, 1.75 * free), (world.R * 0.78 + world.tall * 0.25) / free) / Math.tan((13 * Math.PI) / 180); view = first ? need : view + (need - view) * Math.min(1, dt * 4);
    // Close zooms narrow the lens instead of moving in, so the camera never ends up inside a tower.
    const want = view / V.zoom, D = Math.max(want, world.R * 1.35 + 1.5), fov = (2 * Math.atan((Math.tan((13 * Math.PI) / 180) * want) / D) * 180) / Math.PI, cy = Math.min(world.tall * 0.36, want * 0.2) * Math.cos(V.pitch) + 0.15, hz = Math.cos(V.pitch) * D;
    cam.fov = fov; cam.aspect = a; cam.near = Math.max(0.05, D * 0.02); cam.position.set(V.x + Math.sin(V.yaw) * hz, V.y + cy + Math.sin(V.pitch) * D, V.z + Math.cos(V.yaw) * hz); cam.lookAt(V.x, V.y + cy, V.z); if (inset) cam.setViewOffset(wide, high, 0, inset / 2, wide, high); else cam.clearViewOffset(); cam.updateProjectionMatrix();
    scene.fog ??= new THREE.Fog(0, 1, 100); scene.fog.color.copy(cur.bg); scene.fog.near = D - world.R * 0.3; scene.fog.far = D + world.R * TH.fog * (look === "day" ? 3 : 1);
    for (const { m, items } of movers) { items.forEach((c, i) => { const u = (((c.o + (T * c.v * c.s) / c.R.L) % 1) + 1) % 1, [x, y, z, h] = along(c.R, u * c.R.L), t = h - Math.PI / 2 + (c.s < 0 ? Math.PI : 0), sx = Math.cos(h) * c.side * c.s, sz = -Math.sin(h) * c.side * c.s; M.makeRotationY(t); M.scale(size.setScalar(c.k)); M.setPosition(x - sx, y + c.y, z - sz); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; }
    if (cloudbank) cloudbank.rotation.y = T * 0.006;
    for (const w of spinners) w.m.quaternion.setFromAxisAngle(Y, T * w.v).premultiply(w.q);
    for (const m of [flakes, bubbles, smoke]) m.uniforms.uH.value = high * sharp; glassU.c.value.copy(cur.water2).lerp(grey.set("#9ff4ff"), 0.5); smoke.uniforms.c.value.copy(cur.bg).lerp(grey.set("#fff"), 0.25); flakes.uniforms.c.value.copy(cur.bg).lerp(grey.set("#fff"), 0.75);
    if (holo) { holo.rotation.y = T * 0.25; holo.visible = !out && look !== "day"; }
    clouds.forEach((m, i) => { const R = world.R * 1.2 + 3, s = cur.clouds * (0.75 + (i % 3) * 0.2) * (0.6 + world.half * 0.06); m.visible = s > 0.02; m.scale.setScalar(Math.max(s, 0.001)); m.position.set((((i * 0.23 + T * 0.006 + 0.1) % 1) - 0.5) * 2 * R, world.tall + 1.3 + (i % 2) * 0.7, (i % 2 ? 1 : -1) * world.half * (0.75 + 0.12 * i)); });
    if (shadowFor > 0) { renderer.shadowMap.needsUpdate = true; shadowFor -= dt; }
    skipMirror = !first && (frames % 2 === 1 || (V.pitch > 1.1 && frames % 8 > 0)); frames++; composer.render();
    if (first) { first = false; canvas.style.opacity = "1"; options.onReady?.(); }
  }

  /* ---------- outside control ---------- */
  let job = 0, siteAt = 0, siteId = null, leaving = 0;
  const face = (o) => { const to = Math.atan2(o.x, o.z - world.cz); G.yaw = to + Math.round((G.yaw - to) / 6.2832) * 6.2832; };
  const aim = (o) => Object.assign(G, { x: o.x * 0.92, y: o.y, z: world.cz + (o.z - world.cz) * 0.92 });
  const closeUp = () => Object.assign(G, { zoom: Math.min(5, Math.max(1, world.R / 3.4)), pitch: Math.max(pitch0(), 0.6) });
  /** Builds in short bursts so the page stays usable. A newer request replaces one still running. */
  async function setCity(city, { theme: nextTheme = theme, risingFrom = 0, site = null } = {}) {
    const mine = ++job, changed = !world || nextTheme !== theme, steps = buildCity(city, nextTheme, { risingFrom, site });
    let step, t = performance.now();
    while (!(step = steps.next()).done) if (performance.now() - t > 10) { await new Promise((r) => setTimeout(r)); if (dead || mine !== job) return; t = performance.now(); }
    if (dead || mine !== job) return;
    theme = nextTheme; if (changed) { look = pickedLook ?? bestLook(); first = true; }
    const newSite = site && site.id !== siteId, hadSite = siteId !== null; if (site?.id !== siteId) { siteId = site?.id ?? null; siteAt = 0; }
    riseLen = step.value.few ? RISE_FEW * 0.45 : RISE_ALL; growT = still || risingFrom >= step.value.n ? 99 : 0;
    show(step.value); if (changed) { home(); Object.assign(V, G); }
    const crane = world.crane; if (crane) clearTimeout(leaving);
    // Turn so the building going up is at the front.
    if (newSite && crane) face(crane);
    // Behind a timer it's the whole point, so move in close, and stay a moment once it's done.
    if (calm && crane) { aim(crane); if (newSite || changed) closeUp(); }
    else if (calm && (hadSite || step.value.few)) { const h = world.hits.at(-1); if (step.value.few && h) { face(h); aim(h); closeUp(); } clearTimeout(leaving); leaving = setTimeout(() => { middle(); wake(); }, 6000); }
    if (changed) Object.assign(V, G); wake();
  }

  host.append(canvas); resize();
  const sized = new ResizeObserver(resize); sized.observe(host);
  const watched = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }); watched.observe(host);
  on("webglcontextlost", () => { if (!dead) options.onLost?.(); });
  raf = requestAnimationFrame(frame);

  return {
    setCity, zoomBy, turn, tilt, home,
    setLook(next) { pickedLook = next; look = next ?? bestLook(); shadowFor = 4; wake(); },
    setDark(next) { if (next !== out) { out = next; shadowFor = 4; wake(); } },
    setProgress(next) { progress = Math.min(1, Math.max(0, next)); },
    setCalm(next) { calm = next; },
    setInset(next) { inset = next; wake(); },
    setWheelTilts(next) { wheelTilts = next; canvas.style.touchAction = next ? "none" : "pan-y"; },
    setLabel(text) { canvas.setAttribute("aria-label", text); },
    dispose() { dead = true; job++; clearTimeout(leaving); cancelAnimationFrame(raf); sized.disconnect(); watched.disconnect(); composer.dispose(); pm.dispose(); water.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); },
  };
}
