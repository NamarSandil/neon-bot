/* gfx.js — PBR texture baking, shared material patches, and the frame pipeline:
   shadow → planar reflection → HDR scene → volumetric light → bloom → colour grading → FXAA */
const Gfx = (() => {
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
  const pass = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
  const NOISE = `
    float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;
  let R;
  function blit(mat, target) { quad.material = mat; R.setRenderTarget(target); R.render(quadScene, quadCam); }

  /* ── PBR textures: a tileable height field per material, baked on the GPU into albedo / normal / (ao, rough, metal) ── */
  const BAKE = `
    precision highp float; varying vec2 vUv;
    float hp(vec2 p, float n){ p = mod(p, n); vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float tn(vec2 u, float n){ vec2 p = u*n, i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hp(i,n),hp(i+vec2(1,0),n),f.x),mix(hp(i+vec2(0,1),n),hp(i+vec2(1,1),n),f.x),f.y); }
    float fb(vec2 u, float n){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*tn(u,n); n*=2.; a*=.5; } return s; }
    vec2 vor(vec2 u, float n){ vec2 p=u*n,i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y); vec2 o=vec2(hp(i+g,n),hp(i+g+37.,n)); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b); }
    float edge(vec2 f, vec2 w){ vec2 d = min(f, 1.-f); vec2 s = smoothstep(vec2(0.), w, d); return s.x*s.y; }
    float H(vec2 u){
      if(uKind==0){ vec2 v=vor(u,46.); vec2 c=vor(u+.03*fb(u,5.),4.); return .55*smoothstep(.55,.1,v.x)+.3*fb(u,8.) - .5*(1.-smoothstep(.0,.045,c.y-c.x))*step(.45,tn(u,4.)); }
      if(uKind==1){ vec2 g=u*vec2(2.,2.); g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g); float p=edge(f,vec2(.022)); vec2 q=min(f,1.-f)-.075; float bolt=smoothstep(.024,.014,length(q)); float v=edge((f-vec2(.3,.42))/vec2(.4,.16),vec2(.06,.1)); float inV=step(.3,f.x)*step(f.x,.7)*step(.42,f.y)*step(f.y,.58)*step(.5,hp(floor(g),2.+0.)); float slat=inV*v*(.5+.5*sin(f.y*6.283*25.)); return p*.7+bolt*.2+.1*fb(u,8.)-slat*.4; }
      if(uKind==2){ float w=abs(fract(u.x*10.)-.5)*2.; float c=smoothstep(.2,.8,w); float seam=smoothstep(0.,.012,min(fract(u.y*2.),1.-fract(u.y*2.))); return c*.75*seam+.06*fb(u,16.); }
      vec2 g=u*vec2(8.,16.); g.x+=.5*mod(floor(g.y),2.); return edge(fract(g),vec2(.05,.1))*(.6+.25*hp(floor(g),16.))+.22*fb(u,16.);
    }
    void main(){
      vec2 u=vUv; float e=1./512.; float h=H(u);
      if(uOut==1){ float s = uKind==0?1.6:uKind==2?5.:3.2; vec3 n=normalize(vec3((H(u-vec2(e,0))-H(u+vec2(e,0)))*s,(H(u-vec2(0,e))-H(u+vec2(0,e)))*s,.25)); gl_FragColor=vec4(n*.5+.5,1.); return; }
      float grime=fb(u+.1*fb(u,3.),4.), streak=fb(vec2(u.x*4.,u.y*.5),4.); vec3 c; float r,m=0.;
      if(uKind==0){ c=mix(vec3(.035,.037,.042),vec3(.1,.1,.105),h)*(.7+.6*grime); r=.92-.25*grime; }
      else if(uKind==1){ vec2 g=u*2.; g.x+=.5*mod(floor(g.y),2.); float t=hp(floor(g),2.); c=vec3(.26,.27,.29)*(.75+.4*t)*(.6+.7*smoothstep(.25,.7,grime)); c=mix(c,vec3(.17,.085,.04),smoothstep(.62,.8,streak)*.55); c*=.35+.65*smoothstep(.1,.6,h); r=.42+.4*grime; m=.75-.6*smoothstep(.6,.8,streak); }
      else if(uKind==2){ float ru=smoothstep(.56,.72,grime*.6+streak*.45); c=mix(vec3(.62),vec3(.2,.085,.035),ru); c*=.6+.5*smoothstep(0.,.5,h); r=mix(.36,.85,ru); m=mix(.55,.1,ru); }
      else { vec2 g=u*vec2(8.,16.); g.x+=.5*mod(floor(g.y),2.); c=mix(vec3(.13,.13,.14),vec3(.3,.27,.26)*(.6+.6*hp(floor(g),16.)),smoothstep(.2,.55,h))*(.55+.8*grime); r=.85-.2*grime; }
      if(uOut==0) gl_FragColor=vec4(c,1.); else gl_FragColor=vec4(.45+.55*smoothstep(0.,.55,h),r,m,1.);
    }`;
  // compile a set of full-screen shaders in the background before first use, so nothing freezes the page
  async function warm(mats, target) { const sc = new THREE.Scene(); mats.forEach(m => { const q = new THREE.Mesh(quad.geometry, m); q.frustumCulled = false; sc.add(q); }); R.setRenderTarget(target); await Promise.race([R.compileAsync(sc, quadCam), new Promise(r => setTimeout(r, 15000))]).catch(() => { }); R.setRenderTarget(null); }
  const nap = () => new Promise(r => setTimeout(r, 12));
  async function bake() {
    const sets = {}, jobs = [], aniso = Math.min(8, R.capabilities.getMaxAnisotropy()), mk = o => new THREE.WebGLRenderTarget(512, 512, { type: o === 0 ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: 1000, wrapT: 1000, anisotropy: aniso, depthBuffer: false });
    ['asphalt', 'panel', 'metal', 'brick'].forEach((n, k) => { const t = [0, 1, 2].map(o => { const r = mk(o); jobs.push([pass(BAKE, {}, { uKind: k, uOut: o }), r]); return r.texture; }); sets[n] = { map: t[0], normalMap: t[1], roughnessMap: t[2], metalnessMap: t[2] }; });
    await warm(jobs.map(j => j[0]), jobs[0][1]); for (const [m, t] of jobs) { blit(m, t); m.dispose(); await nap(); }
    R.setRenderTarget(null); return sets;
  }

  /* ── one uber-material for every instanced box in the city: metric UVs, bevel wear, lit windows, shopfronts, neon rims ── */
  const U = { time: { value: 0 }, warm: { value: new THREE.Color() }, cool: { value: new THREE.Color() } };
  function cityMat(set, tex, extra = {}) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ ...set, roughness: 1, metalness: 1, normalScale: new THREE.Vector2(0.8, 0.8) }, extra));
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: U.time, uWarm: U.warm, uCool: U.cool });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 aGlow; attribute vec4 aInfo; varying vec3 vP, vS, vBN, vGlow; varying vec2 vF; varying vec4 vI;`)
        .replace('#include <uv_vertex>', `
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vP = position * vS; vBN = normal; vGlow = aGlow; vI = aInfo;
        vF = abs(normal.y) > .5 ? vP.xz : abs(normal.x) > .5 ? vP.zy : vP.xy;
        vec2 cuv = (vF + aInfo.y * 9.) * ${tex.toFixed(3)}; vMapUv = cuv; vNormalMapUv = cuv; vRoughnessMapUv = cuv; vMetalnessMapUv = cuv;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        ${NOISE} uniform float uTime; uniform vec3 uWarm, uCool; varying vec3 vP, vS, vBN, vGlow; varying vec2 vF; varying vec4 vI;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 hs = vS*.5; float side = 1. - step(.5, abs(vBN.y)); vec3 eg = hs - abs(vP); vec3 am = abs(vBN);
        float ed = min(min(am.x > .5 ? 9. : eg.x, am.y > .5 ? 9. : eg.y), am.z > .5 ? 9. : eg.z);
        float wear = (1. - smoothstep(.0, .06, ed)); diffuseColor.rgb *= 1. + wear * .9;
        float win = 0., shop = 0.; vec3 winCol = vec3(0.); float up = vP.y + hs.y - (vI.x > 1.5 ? 3. : 0.);
        if (vI.x > .5 && side > .5) {
          float fy = up - (vI.x > 1.5 ? 4.6 : 0.); vec2 cs = vec2(1.7 + floor(vI.y*3.)*.45, 3.2); vec2 c = vec2(vF.x + 40., fy) / cs; vec2 id = floor(c), f = fract(c);
          vec2 aw = fwidth(c); float far = smoothstep(.25, .9, max(aw.x, aw.y));
          vec2 lo = vec2(.13, .26), hi = vec2(.87, .8); vec2 a = smoothstep(lo-aw, lo+aw, f) * (1.-smoothstep(hi-aw, hi+aw, f)); win = mix(a.x*a.y, .4, far) * step(0., fy) * step(1.2, hs.y - vP.y);
          float r = h21(id + vI.y*91.), r2 = h21(id*1.7 + vI.y*37.); float lit = mix(step(1.-vI.z, r), vI.z, far);
          float floorLit = step(.86, h21(vec2(id.y, vI.y*13.)));  lit = max(lit, floorLit * step(.3, r2));
          float blind = smoothstep(.0,.02, f.y - (.8 - .5*fract(r2*7.))) ; vec3 k = mix(uWarm, uCool, step(.62, r2)); 
          winCol = k * lit * (.35 + .65*r2) * mix(mix(1., .35, blind) * (.55 + .45*sin(f.x*9.+r*20.)) , .6, far);
          if (vI.x > 1.5 && up < 3.3 && hs.x + hs.z > 2.) { vec2 g = vec2((vF.x + 40.) / 3.4, up / 3.3); float i2 = floor(g.x); float fx = fract(g.x); float o = smoothstep(.04,.06,fx)*smoothstep(.96,.94,fx)*smoothstep(.1,.13,g.y); float shut = step(.72, h21(vec2(i2, vI.y*50.)));
            float rw = floor(g.y*3.6), it = floor(vF.x*5.5); float shelf = mix(.95, .2 + .25*h21(vec2(it, rw+3.)), step(fract(g.y*3.6), .1 + .62*h21(vec2(it, rw+vI.y*20.))*step(.12, fract(vF.x*5.5)))); vec3 sc = mix(uWarm*1.2, mix(uCool, vGlow, .5), step(.5, h21(vec2(i2*3., vI.y*9.)))); shop = o*(1.-shut); win = max(win, shop); winCol = mix(winCol, sc * shelf * (.4 + .8*g.y) * 1.1, shop); diffuseColor.rgb *= 1. - shut*o*.3*step(.5, fract(up*6.)); }
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02,.025,.03), win);
        }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float wet = (1.-side) * smoothstep(.42, .62, vn((vP.xz + vI.y*50.)*.55)); roughnessFactor = mix(roughnessFactor, .07, max(win*.95, wet*.92)); roughnessFactor = mix(roughnessFactor, .3, wear*.5); diffuseColor.rgb *= 1. - wet*.45;`)
        .replace('#include <normal_fragment_maps>', `vec3 flatN = normal;
        #include <normal_fragment_maps>
        normal = normalize(mix(normal, flatN, max(win, wet*.9)));`)
        .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += winCol * win;
        if (vI.w > 0.) { float dT = hs.y - vP.y; float strip = side * smoothstep(.05,.075,dT) * (1.-smoothstep(.135,.16,dT)); float lip = (1.-side) * (1.-smoothstep(.02,.05, abs(ed-.12)));
          totalEmissiveRadiance += vGlow * vI.w * (strip * 3.2 + lip * 1.5 + side * exp(-max(dT-.1,0.)*2.6) * .16); }`);
    };
    m.customProgramCacheKey = () => 'city' + tex; return m;
  }

  /* ── ground: wet asphalt or canal water, with a true planar reflection blurred by roughness ── */
  function groundMat(set) {
    const m = new THREE.MeshStandardMaterial({ ...set, roughness: 1, metalness: 0, envMapIntensity: 0.25 });
    const u = m.userData.u = { tRefl: { value: null }, uTexM: { value: new THREE.Matrix4() }, uWater: { value: 0 }, uTime: U.time, uRefl: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uTexM; varying vec4 vR; varying vec3 vW;')
        .replace('#include <uv_vertex>', 'vec4 wp4 = modelMatrix * vec4(position, 1.); vW = wp4.xyz; vR = uTexM * wp4; vec2 cuv = wp4.xz * .19; vMapUv = cuv; vNormalMapUv = cuv; vRoughnessMapUv = cuv; vMetalnessMapUv = cuv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        ${NOISE} uniform sampler2D tRefl; uniform float uWater, uTime, uRefl; uniform vec3 uTint; varying vec4 vR; varying vec3 vW; float puddle; vec2 rip;
        vec2 drops(vec2 p, float t){ vec2 s = vec2(0.); for(int k=0;k<2;k++){ vec2 q = p*(1.+float(k)*.63) + float(k)*17.3; vec2 i = floor(q), f = fract(q)-.5; float r = h21(i), tt = fract(t*.9 + r*7.); vec2 o = (vec2(r, h21(i+9.))-.5)*.5; float d = length(f-o); float w = sin((d - tt*.45)*48.) * smoothstep(.07,.0,abs(d - tt*.45)) * (1.-tt); s += (f-o)/(d+.001)*w; } return s; }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        float pn = vn(vW.xz*.16)*.6 + vn(vW.xz*.43+7.)*.4; puddle = max(uWater, smoothstep(.42, .56, pn)); float fade = exp(-length(vW-cameraPosition)*.045);
        rip = drops(vW.xz*1.25, uTime) * .10 * fade;
        if (uWater > .5) { vec2 w = vW.xz; rip += (vec2(vn(w*.7+uTime*vec2(.5,.3)), vn(w*.7+31.-uTime*vec2(.3,.5)))-.5)*.12 + (vec2(vn(w*2.1-uTime*.7), vn(w*2.1+11.+uTime*.6))-.5)*.07*fade; diffuseColor.rgb = vec3(.004,.012,.016); }
        else diffuseColor.rgb *= mix(1., .35, puddle);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor*.8, .06, puddle);')
        .replace('#include <normal_fragment_maps>', `vec3 fn = normal; vec3 mapN2 = texture2D(normalMap, vNormalMapUv).xyz*2.-1.; vec3 nW = normalize(vec3(mapN2.x*.5*(1.-puddle) + rip.x, 1., mapN2.y*.5*(1.-puddle) + rip.y)); normal = normalize((viewMatrix * vec4(nW, 0.)).xyz);`)
        .replace('#include <opaque_fragment>', `
        vec3 Vw = normalize(cameraPosition - vW); float fr = pow(1. - clamp(dot(Vw, nW), 0., 1.), 5.); float F = mix(.035, 1., fr) ; F = mix(F, max(F, .16), puddle);
        vec2 ruv = vR.xy / vR.w + nW.xz * mix(.05, .16, puddle); float lod = mix(4.2, uWater > .5 ? .8 : .35, puddle);
        vec3 rf = textureLod(tRefl, ruv, lod).rgb; if (puddle < .98) rf = mix(rf, (textureLod(tRefl, ruv + vec2(0., .03), 4.6).rgb + textureLod(tRefl, ruv - vec2(0., .03), 4.6).rgb)*.5, .5*(1.-puddle));
        outgoingLight = outgoingLight * (1. - F*uRefl) + min(rf, vec3(12.)) * F * uRefl * mix(.8, 1.15, puddle) * uTint;
        #include <opaque_fragment>`);
    };
    return m;
  }

  /* ── frame pipeline ── */
  const VOL = `
    precision highp float; precision highp sampler2D; varying vec2 vUv;
    #include <packing>
    uniform sampler2D tDepth, tShadow; uniform mat4 uIP, uIV, uSM; uniform vec3 uCam, uSun, uSunC, uHaze; uniform float uTime, uHasSh; uniform vec4 uLP[NL]; uniform vec3 uLC[NL]; uniform vec4 uCP[NC], uCD[NC]; uniform vec3 uCC[NC];
    ${NOISE}
    float bayer(vec2 p){ ivec2 q = ivec2(p) & 3; int b = ((q.x ^ q.y) & 1) << 3 | (q.y & 1) << 2 | ((q.x ^ q.y) & 2) | (q.y & 2) >> 1; return (float(b) + .5) / 16.; }
    void main(){
      float d = texture2D(tDepth, vUv).r; vec4 v = uIP * vec4(vUv*2.-1., d*2.-1., 1.); v /= v.w; vec3 w = (uIV * v).xyz; vec3 rd = w - uCam; float L = length(rd); rd /= L; float tm = min(L, 85.);
      vec3 col = vec3(0.);
      // exact airlight integral for each neon source, cut off by scene depth
      for (int i = 0; i < NL; i++) { vec3 q = uCam - uLP[i].xyz; float b = dot(rd, q), c = dot(q, q); float s = 1. / sqrt(max(c - b*b, .06)); float I = s * (atan((tm + b) * s) - atan(b * s)); col += uLC[i] * I * uLP[i].w * .014; }
      // ray-march: moon shafts through the shadow map + lamp cones, with drifting mist
      float st = tm / float(STEPS), t = st * bayer(gl_FragCoord.xy); float ph = max(dot(rd, uSun), 0.); float phase = .28 + 1.1 * pow(ph, 8.) + .4*ph*ph;
      for (int i = 0; i < STEPS; i++) {
        vec3 p = uCam + rd * t; float mist = .45 + 1.1 * vn(p.xz*.16 + vec2(uTime*.22, p.y*.3)) * vn(p.xy*.23 - uTime*.1 + 9.); float den = mist * (.35 + .9*exp(-max(p.y - uCam.y + 6., 0.)*.07));
        float sh = 1.; if (uHasSh > .5) { vec4 sc = uSM * vec4(p, 1.); vec3 s3 = sc.xyz / sc.w; if (all(greaterThan(s3, vec3(0.))) && all(lessThan(s3, vec3(1.)))) sh = step(s3.z - .002, unpackRGBAToDepth(texture2D(tShadow, s3.xy))); }
        vec3 li = uSunC * sh * phase;
        for (int k = 0; k < NC; k++) { vec3 q = p - uCP[k].xyz; float al = dot(q, uCD[k].xyz); if (al > 0. && al < uCP[k].w) { float ra = length(q - uCD[k].xyz*al), wd = al*uCD[k].w + .12; float e = max(0., 1. - ra/wd); li += uCC[k] * e*e * (1. - al/uCP[k].w) / (.5 + al*.35); } }
        col += li * den * st; t += st;
      }
      gl_FragColor = vec4(min(col, vec3(20.)), 1.);
    }`;
  const BOX4 = 'varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for(int y=0;y<4;y++)for(int x=0;x<4;x++) c += texture2D(t, vUv + (vec2(x,y)-1.5)*px).rgb; gl_FragColor = vec4(c/16., 1.); }';
  const COMP = 'varying vec2 vUv; uniform sampler2D tS, tV; uniform float uV; void main(){ gl_FragColor = vec4(min(texture2D(tS, vUv).rgb, vec3(40.)) + texture2D(tV, vUv).rgb * uV, 1.); }';
  const DOWN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float uFirst; vec3 s(vec2 o){ vec3 c = texture2D(t, vUv + o*px).rgb; if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 1.7, l) / (1. + l*.06); } return c; }
    void main(){ vec3 a = s(vec2(0.))*.125 + (s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125 + (s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625 + (s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125; gl_FragColor = vec4(a, 1.); }`;
  const UP = `varying vec2 vUv; uniform sampler2D t, tB; uniform vec2 px; uniform float uMix; void main(){ vec3 a = vec3(0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ float w = (x==0?2.:1.)*(y==0?2.:1.); a += texture2D(t, vUv + vec2(x,y)*px).rgb*w; } gl_FragColor = vec4(texture2D(tB, vUv).rgb + a/16.*uMix, 1.); }`;
  const FINAL = `precision highp float; varying vec2 vUv; uniform sampler2D t, tB; uniform float uBloom, uCA, uHurt, uTime, uSat, uExp, uFade; uniform vec3 uLift, uGamma, uGain, uShT, uHiT; uniform vec2 uRes; ${NOISE}
    vec3 aces(vec3 v){ v = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.432951)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
    void main(){ vec2 c = vUv - .5; float r2 = dot(c,c); vec2 o = c * r2 * uCA; vec3 h = vec3(texture2D(t, vUv+o).r, texture2D(t, vUv).g, texture2D(t, vUv-o).b); h += texture2D(tB, vUv).rgb * uBloom; h *= uExp;
      h = aces(h); h = pow(h, vec3(1./2.2));
      // colour grade: lift / gamma / gain, split tone, saturation
      h = pow(max(h*uGain + uLift*(1.-h), 0.), 1./uGamma); float l = dot(h, vec3(.2126,.7152,.0722)); h += (uShT-.5)*(1.-smoothstep(0.,.5,l))*.16 + (uHiT-.5)*smoothstep(.45,1.,l)*.14; l = dot(h, vec3(.2126,.7152,.0722)); h = mix(vec3(l), h, uSat);
      float vg = smoothstep(.75, .12, r2); h *= mix(.52, 1., vg); h = mix(h, vec3(.9,.05,.08), uHurt * smoothstep(.08,.5,r2)); h += (h21(gl_FragCoord.xy + fract(uTime)*91.) - .5) * .028; h *= uFade;
      gl_FragColor = vec4(clamp(h,0.,1.), 1.); }`;
  const FXAA = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; float L(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
    void main(){ vec3 m = texture2D(t,vUv).rgb; float nw=L(texture2D(t,vUv+vec2(-1,-1)*px).rgb), ne=L(texture2D(t,vUv+vec2(1,-1)*px).rgb), sw=L(texture2D(t,vUv+vec2(-1,1)*px).rgb), se=L(texture2D(t,vUv+vec2(1,1)*px).rgb), lm=L(m); float mn=min(lm,min(min(nw,ne),min(sw,se))), mx=max(lm,max(max(nw,ne),max(sw,se)));
      if (mx-mn < max(.03, mx*.09)) { gl_FragColor = vec4(m,1.); return; }
      vec2 d = vec2(-((nw+ne)-(sw+se)), (nw+sw)-(ne+se)); float r = max((nw+ne+sw+se)*.03125, 1./128.); float q = 1./(min(abs(d.x),abs(d.y))+r); d = clamp(d*q, -8., 8.)*px;
      vec3 a = .5*(texture2D(t,vUv+d*(1./3.-.5)).rgb+texture2D(t,vUv+d*(2./3.-.5)).rgb), b = a*.5+.25*(texture2D(t,vUv-d*.5).rgb+texture2D(t,vUv+d*.5).rgb); float lb=L(b); gl_FragColor = vec4(lb<mn||lb>mx ? a : b, 1.); }`;

  const TIERS = {
    low: { pr: 0.95, refl: 0.3, msaa: 0, shadow: 1024, vol: 3, steps: 8, nl: 5, nc: 2, pts: 3, bloom: 4, rain: 500, reflEvery: 2 },
    med: { pr: 1, refl: 0.42, msaa: 0, shadow: 1536, vol: 3, steps: 12, nl: 7, nc: 3, pts: 3, bloom: 5, rain: 1100, reflEvery: 2 },
    high: { pr: 1.5, refl: 0.6, msaa: 4, shadow: 2048, vol: 2, steps: 20, nl: 10, nc: 4, pts: 6, bloom: 5, rain: 2200, reflEvery: 1 },
  };
  class Pipeline {
    constructor(canvas) {
      R = this.R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
      R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.NoToneMapping; R.info.autoReset = false;
      this.vcam = new THREE.PerspectiveCamera(); this.texM = new THREE.Matrix4(); this.scale = 1; this.frame = 0; this.f = { hurt: 0, ca: 0, fade: 1 };
      this.grade = { lift: new THREE.Color(0, 0, 0), gamma: new THREE.Color(1, 1, 1), gain: new THREE.Color(1, 1, 1), sh: new THREE.Color(.5, .5, .5), hi: new THREE.Color(.5, .5, .5), sat: 1.1, exp: 1, bloom: .1 };
    }
    setTier(name) {
      const q = this.q = TIERS[name]; this.tier = name; this.dispose(); [this.mVol, this.mBox, this.mComp, this.mDown, this.mUp, this.mFx, this.mFinal].forEach(m => m && m.dispose()); const V = n => Array.from({ length: n }, () => new THREE.Vector4(0, -999, 0, 0)), C = n => Array.from({ length: n }, () => new THREE.Color(0, 0, 0));
      this.mVol = pass(VOL, { tDepth: { value: null }, tShadow: { value: null }, uIP: { value: new THREE.Matrix4() }, uIV: { value: new THREE.Matrix4() }, uSM: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uTime: U.time, uHasSh: { value: 0 }, uLP: { value: V(q.nl) }, uLC: { value: C(q.nl) }, uCP: { value: V(q.nc) }, uCD: { value: V(q.nc) }, uCC: { value: C(q.nc) } }, { NL: q.nl, NC: q.nc, STEPS: q.steps });
      const v2 = () => ({ value: new THREE.Vector2() }), n = () => ({ value: null }), f = x => ({ value: x });
      this.mBox = pass(BOX4, { t: n(), px: v2() }); this.mComp = pass(COMP, { tS: n(), tV: n(), uV: f(1) }); this.mDown = pass(DOWN, { t: n(), px: v2(), uFirst: f(0) }); this.mUp = pass(UP, { t: n(), tB: n(), px: v2(), uMix: f(1) }); this.mFx = pass(FXAA, { t: n(), px: v2() });
      const g = this.grade; this.mFinal = pass(FINAL, { t: n(), tB: n(), uBloom: f(.1), uCA: f(0), uHurt: f(0), uTime: U.time, uSat: f(1), uExp: f(1), uFade: f(1), uLift: { value: g.lift }, uGamma: { value: g.gamma }, uGain: { value: g.gain }, uShT: { value: g.sh }, uHiT: { value: g.hi }, uRes: v2() });
      this.resize();
    }
    async warm() { const l = [this.mVol, this.mBox, this.mComp, this.mDown, this.mUp], last = this.q.msaa ? this.mFinal : this.mFx; if (!this.q.msaa) l.push(this.mFinal); await warm(l, this.hdr); await warm([last], null); }
    dispose() { (this.rts || []).forEach(r => r.dispose()); this.rts = []; }
    resize() {
      const W = innerWidth || 1280, H = innerHeight || 720, q = this.q, pr = Math.min(devicePixelRatio || 1, q.pr) * this.scale; R.setPixelRatio(pr); R.setSize(W, H, false); this.dispose();
      const w = this.w = Math.max(2, Math.floor(W * pr)), h = this.h = Math.max(2, Math.floor(H * pr)), rt = (a, b, o = {}) => { const r = new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, o)); this.rts.push(r); return r; };
      const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.main = rt(w, h, { depthBuffer: true, samples: q.msaa, depthTexture: dt });
      this.refl = rt(w * q.refl, h * q.refl, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      this.vol = rt(w / q.vol, h / q.vol); this.vol2 = rt(w / q.vol, h / q.vol); this.hdr = rt(w, h); this.ldr = rt(w, h, { type: THREE.UnsignedByteType });
      this.dn = []; this.up = []; let a = w, b = h; for (let i = 0; i < q.bloom; i++) { a /= 2; b /= 2; this.dn.push(rt(a, b)); this.up.push(rt(a, b)); }
    }
    mirror(scene, cam, ground) { // planar reflection across y = 0
      const v = this.vcam, cp = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), rot = new THREE.Matrix4().extractRotation(cam.matrixWorld), f = new THREE.Vector3(0, 0, -1).applyMatrix4(rot), up = new THREE.Vector3(0, 1, 0).applyMatrix4(rot);
      v.position.set(cp.x, -cp.y, cp.z); v.up.set(up.x, -up.y, up.z); v.lookAt(cp.x + f.x, -(cp.y + f.y), cp.z + f.z); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
      this.texM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse); ground.material.userData.u.uTexM.value.copy(this.texM);
      const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.02).applyMatrix4(v.matrixWorldInverse), cl = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = v.projectionMatrix, e = P.elements, q = new THREE.Vector4((Math.sign(cl.x) + e[8]) / e[0], (Math.sign(cl.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      cl.multiplyScalar(2 / cl.dot(q)); e[2] = cl.x; e[6] = cl.y; e[10] = cl.z + 1; e[14] = cl.w; v.projectionMatrixInverse.copy(P).invert();
      R.setRenderTarget(this.refl); R.clear(); R.render(scene, v);
    }
    render(W, cam) {
      const { scene, ground, sun } = W, q = this.q, m = this.mVol.uniforms; this.frame++; R.info.reset(); cam.updateMatrixWorld();
      R.shadowMap.needsUpdate = true;
      if (this.frame % q.reflEvery === 0 || this.frame < 4) { ground.visible = false; W.noReflect.forEach(o => { o._v = o.visible; o.visible = false; }); this.mirror(scene, cam, ground); ground.visible = true; W.noReflect.forEach(o => { o.visible = o._v; }); }
      ground.material.userData.u.tRefl.value = this.refl.texture;
      R.setRenderTarget(this.main); R.clear(); R.render(scene, cam);
      m.tDepth.value = this.main.depthTexture; m.tShadow.value = sun.shadow.map ? sun.shadow.map.texture : null; m.uHasSh.value = sun.shadow.map ? 1 : 0; m.uSM.value.copy(sun.shadow.matrix); m.uIP.value.copy(cam.projectionMatrixInverse); m.uIV.value.copy(cam.matrixWorld); m.uCam.value.setFromMatrixPosition(cam.matrixWorld); m.uSun.value.copy(sun.position).sub(sun.target.position).normalize(); m.uSunC.value.copy(W.theme.shaft); W.fillVolume(m, q);
      blit(this.mVol, this.vol); this.mBox.uniforms.t.value = this.vol.texture; this.mBox.uniforms.px.value.set(1 / this.vol.width, 1 / this.vol.height); blit(this.mBox, this.vol2);
      this.mComp.uniforms.tS.value = this.main.texture; this.mComp.uniforms.tV.value = this.vol2.texture; blit(this.mComp, this.hdr);
      let src = this.hdr; this.dn.forEach((d, i) => { this.mDown.uniforms.t.value = src.texture; this.mDown.uniforms.px.value.set(1 / src.width, 1 / src.height); this.mDown.uniforms.uFirst.value = i ? 0 : 1; blit(this.mDown, d); src = d; });
      let b = this.dn[this.dn.length - 1]; for (let i = this.dn.length - 2; i >= 0; i--) { this.mUp.uniforms.t.value = b.texture; this.mUp.uniforms.tB.value = this.dn[i].texture; this.mUp.uniforms.px.value.set(1 / b.width, 1 / b.height); blit(this.mUp, this.up[i]); b = this.up[i]; }
      const F = this.mFinal.uniforms, g = this.grade; F.t.value = this.hdr.texture; F.tB.value = b.texture; F.uBloom.value = g.bloom; F.uSat.value = g.sat; F.uExp.value = g.exp; F.uHurt.value = this.f.hurt; F.uCA.value = .012 + this.f.ca; F.uFade.value = this.f.fade;
      if (q.msaa) blit(this.mFinal, null); else { blit(this.mFinal, this.ldr); this.mFx.uniforms.t.value = this.ldr.texture; this.mFx.uniforms.px.value.set(1 / this.w, 1 / this.h); blit(this.mFx, null); }
    }
  }
  return { Pipeline, warm, bake, cityMat, groundMat, U, NOISE, TIERS };
})();
