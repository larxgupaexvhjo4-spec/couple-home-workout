/* 升级版50肌群人体模型 WebGL 引擎(engine-only 抽取, 疲劳红黄绿调色);
   由 scripts/build-muscle50.py 从 .work50 男模型_升级版.html 生成, 勿手改。
   API: window.__MM_ENGINE__.createEngine(canvas, regions, {male|female: model}) */
/* Flagship WebGL2 PBR Anatomy Renderer (supports hot-swapping Male/Female, 64x2 state texture, Fiber/Atlas/Sculpt/Heat modes) */
(function (global) {
  "use strict";

  function decB64(s) {
    var b = atob(s), n = b.length, a = new Uint8Array(n);
    for (var i = 0; i < n; i++) a[i] = b.charCodeAt(i);
    return a;
  }
  function hexRgb(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  function mat4Persp(fovy, asp, near, far) {
    var f = 1 / Math.tan(fovy * 0.5), nf = 1 / (near - far), m = new Float32Array(16);
    m[0] = f / asp; m[5] = f; m[10] = (far + near) * nf; m[11] = -1; m[14] = 2 * far * near * nf;
    return m;
  }
  function mat4Mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) {
      var b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      o[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return o;
  }

  function createEngine(canvas, regions, modelMap) {
    var gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: false });
    var isGL2 = !!gl;
    if (!gl) gl = canvas.getContext("webgl", { antialias: true, alpha: true }) || canvas.getContext("experimental-webgl");
    if (!gl) return null;
    if (!isGL2) gl.getExtension("OES_standard_derivatives");

    // Precompute atlas colors and 64x1 anatomical fiber tint texture (1..50)
    var atlasPal = regions.map(function (r) { return hexRgb(r.color); });
    var fiberData = new Uint8Array(64 * 4);
    for (var fi = 0; fi < 64; fi++) {
      fiberData[fi * 4] = 179; fiberData[fi * 4 + 1] = 56; fiberData[fi * 4 + 2] = 56; fiberData[fi * 4 + 3] = 255;
    }
    regions.forEach(function (r) {
      var ft = r.fiberTint || [0.70, 0.22, 0.22];
      var o = r.id * 4;
      fiberData[o]     = Math.max(0, Math.min(255, Math.round(ft[0] * 255)));
      fiberData[o + 1] = Math.max(0, Math.min(255, Math.round(ft[1] * 255)));
      fiberData[o + 2] = Math.max(0, Math.min(255, Math.round(ft[2] * 255)));
      fiberData[o + 3] = 255;
    });

    // ---- Main PBR Muscle Shader (8 attribute slots, WebGL2 + WebGL1 compatible) ----
    var vsMain =
      "#version 300 es\n" +
      "layout(location=0) in vec3 aPos;\n" +
      "layout(location=1) in vec3 aNrm;\n" +
      "layout(location=2) in vec3 aCol;\n" +
      "layout(location=3) in vec3 aFib;\n" +
      "layout(location=4) in vec4 aMeta;\n" + // x=id/255, y=side/255, z=ao, w=edgeDist
      "layout(location=5) in vec3 aBary;\n" +
      "layout(location=6) in vec3 aEdge;\n" +
      "layout(location=7) in vec3 aFiberUV;\n" + // x=phi (m across fiber), y=psi (0..1 along), z=shade
      "uniform mat4 uMVP;\n" +
      "uniform mat4 uMV;\n" +
      "uniform float uTime;\n" +
      "uniform float uBreathe;\n" +
      "uniform float uChestY;\n" +
      "out vec3 vN;\n" +
      "out vec3 vV;\n" +
      "out vec3 vCol;\n" +
      "out vec3 vFib;\n" +
      "out vec4 vMeta;\n" +
      "out vec3 vBary;\n" +
      "out vec3 vEdge;\n" +
      "out vec3 vFUV;\n" +
      "void main(){\n" +
      "  vec3 p=aPos;\n" +
      "  if(uBreathe>0.5){\n" +
      "    float chest=exp(-pow((p.y-uChestY)/0.155,2.0))*smoothstep(0.22,0.09,abs(p.x));\n" +
      "    p+=aNrm*(sin(uTime*1.45)*0.0018*chest);\n" +
      "  }\n" +
      "  vec4 mv=uMV*vec4(p,1.0);\n" +
      "  vV=-mv.xyz;\n" +
      "  vN=normalize(mat3(uMV)*aNrm);\n" +
      "  vFib=normalize(mat3(uMV)*aFib);\n" +
      "  vCol=aCol; vMeta=aMeta; vBary=aBary; vEdge=aEdge; vFUV=aFiberUV;\n" +
      "  gl_Position=uMVP*vec4(p,1.0);\n" +
      "}\n";

    var fsMain =
      "#version 300 es\n" +
      "precision highp float;\n" +
      "in vec3 vN; in vec3 vV; in vec3 vCol; in vec3 vFib;\n" +
      "in vec4 vMeta; in vec3 vBary; in vec3 vEdge; in vec3 vFUV;\n" +
      "uniform sampler2D uStateTex;\n" +
      "uniform sampler2D uFiberTex;\n" +
      "uniform float uHasSel;\n" +
      "uniform float uPick;\n" +
      "uniform float uMode;\n" +   // 0=fiber, 1=atlas, 2=sculpt, 3=heat
      "uniform float uLines;\n" +
      "uniform float uDark;\n" +
      "uniform float uTime;\n" +
      "out vec4 o;\n" +
      "vec3 aces(vec3 x){\n" +
      "  return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);\n" +
      "}\n" +
      "void main(){\n" +
      "  float idf=floor(vMeta.x*255.0+0.5);\n" +
      "  float sidef=floor(vMeta.y*255.0+0.5);\n" +
      "  if(uPick>0.5){\n" +
      "    o=vec4(idf/255.0, sidef/255.0, 0.0, 1.0);\n" +
      "    return;\n" +
      "  }\n" +
      "  bool isMuscle=(idf>0.5);\n" +
      "  float ao=vMeta.z;\n" +
      "  float ed=vMeta.w;\n" +
      "  float phi=vFUV.x;\n" +
      "  float psi=vFUV.y;\n" +
      "  float vShade=vFUV.z;\n" +
      "  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;\n" +
      "  vec3 V=normalize(vV);\n" +
      "  // Lookup 64x2 state texture (row0=LEFT side=1, row1=RIGHT side=2)\n" +
      "  vec4 st=vec4(0.0);\n" +
      "  if(isMuscle){\n" +
      "    float su=(idf+0.5)/64.0;\n" +
      "    float sv=(sidef<1.5)?0.25:0.75;\n" +
      "    st=texture(uStateTex,vec2(su,sv));\n" +
      "  }\n" +
      "  float selAmt=st.r;\n" +
      "  float hovAmt=st.g;\n" +
      "  float heatLv=st.b;\n" +
      "  // POISSON DISTORTION-FREE ANATOMICAL MUSCLE CORDS (one-by-one visible bundles!)\n" +
      "  vec3 F=normalize(vFib);\n" +
      "  vec3 T=normalize(cross(N,F)+vec3(1e-5,0.0,0.0));\n" +
      "  float cord=0.65;\n" +
      "  float endTendon=0.0;\n" +
      "  float fine=0.5;\n" +
      "  float aa1_safe=0.0;\n" +
      "  if(isMuscle){\n" +
      "    // Primary fine anatomical fascicles (~4.2mm pitch, 2.3x finer than thick ropes!)\n" +
      "    float p1=phi*1480.0 + sin(psi*14.0 + phi*180.0)*0.34;\n" +
      "    float w1=fwidth(p1);\n" +
      "    float aa1=clamp(1.0 - smoothstep(1.4, 5.2, w1), 0.16, 1.0);\n" +
      "    aa1_safe=aa1;\n" +
      "    float rawCord=pow(abs(sin(p1*0.5)), 0.36);\n" +
      "    cord=mix(0.74, rawCord, aa1);\n" +
      "    // Secondary silky myofibril striations (~1.7mm pitch, emerge clearly on zoom)\n" +
      "    float p2=phi*3600.0 + sin(psi*28.0 + phi*360.0)*0.26;\n" +
      "    float w2=fwidth(p2);\n" +
      "    float aa2=clamp(1.0 - smoothstep(1.2, 4.4, w2), 0.0, 1.0);\n" +
      "    float rawFine=sin(p2)*0.5+0.5;\n" +
      "    fine=mix(0.5, rawFine, aa2);\n" +
      "    // Natural organic fascicle-group tonal variation (breaks mechanical regularity)\n" +
      "    float grpVar=0.88 + 0.14*sin(phi*340.0 + sin(psi*8.0)*1.1);\n" +
      "    fine*=mix(0.92, 1.08, grpVar);\n" +
      "    // Subtle cylindrical micro-normal relief (realistic fleshy ridges, never harsh plastic!)\n" +
      "    float slope=sin(p1)*aa1*0.18 + sin(p2)*aa2*0.06;\n" +
      "    float bumpMask=smoothstep(0.02, 0.22, ed) * (1.0 - 0.65*smoothstep(0.86, 1.0, psi));\n" +
      "    float bumpScale=(uMode<0.5)?1.0:(uMode>2.5?0.18:0.22);\n" +
      "    N=normalize(N + T*(slope*bumpMask*bumpScale));\n" +
      "    // Feathered musculotendinous junction (fibers taper individually into silvery-white tendon!)\n" +
      "    float feather=(cord - 0.5)*0.085;\n" +
      "    endTendon=(smoothstep(0.16, 0.0, psi + feather) + smoothstep(0.84, 1.0, psi - feather))*0.56;\n" +
      "    // Rectus Abdominis (23/24) horizontal tendinous inscriptions\n" +
      "    if(abs(idf-23.0)<0.5){\n" +
      "      float insc=exp(-pow((psi-0.36)/0.044,2.0)) + exp(-pow((psi-0.72)/0.044,2.0));\n" +
      "      endTendon=max(endTendon, clamp(insc*0.50,0.0,0.56));\n" +
      "    }else if(abs(idf-24.0)<0.5){\n" +
      "      float insc2=exp(-pow((psi-0.14)/0.046,2.0));\n" +
      "      endTendon=max(endTendon, clamp(insc2*0.40,0.0,0.50));\n" +
      "    }\n" +
      "    endTendon=clamp(endTendon, 0.0, 0.66);\n" +
      "  }\n" +
      "  // Base albedo per render mode\n" +
      "  vec3 skinBase=(uDark>0.5)?vec3(0.32,0.35,0.42):vec3(0.86,0.87,0.89);\n" +
      "  vec3 base=skinBase;\n" +
      "  float fascia=0.0;\n" +
      "  if(isMuscle){\n" +
      "    vec3 fTint=texture(uFiberTex,vec2((idf+0.5)/64.0,0.5)).rgb;\n" +
      "    if(uMode<0.5){\n" +
      "      // Mode 0: Authentic Fine Anatomical Fascicles (soft fleshy grooves + fine perimysium sheen)\n" +
      "      vec3 grooveCol=fTint*vec3(0.58, 0.38, 0.40);\n" +
      "      vec3 bellyCol=mix(grooveCol, fTint*1.08, smoothstep(0.06, 0.82, cord));\n" +
      "      float perimysium=pow(clamp(1.0 - cord, 0.0, 1.0), 6.0)*0.11*aa1_safe;\n" +
      "      bellyCol=mix(bellyCol, vec3(0.88, 0.78, 0.76), perimysium);\n" +
      "      bellyCol=bellyCol*(0.76+0.30*vShade)*mix(0.92,1.08,fine);\n" +
      "      float rimFascia=(1.0-smoothstep(0.0,0.16,ed))*0.18;\n" +
      "      fascia=clamp(max(endTendon, rimFascia), 0.0, 0.66);\n" +
      "      vec3 tendonCol=(uDark>0.5)?vec3(0.68,0.62,0.60):vec3(0.90,0.85,0.83);\n" +
      "      // Subtle striations continue gently through tendons\n" +
      "      tendonCol*=mix(0.84, 1.06, cord);\n" +
      "      base=mix(bellyCol, tendonCol, fascia);\n" +
      "    }else if(uMode<1.5){\n" +
      "      // Mode 1: Medical Atlas (50 distinct colors + subtle cord texture)\n" +
      "      base=vCol*mix(0.82, 1.08, cord)*(0.86+0.18*vShade);\n" +
      "    }else if(uMode<2.5){\n" +
      "      // Mode 2: Sculptural Mannequin\n" +
      "      vec3 sCol=(uDark>0.5)?vec3(0.28,0.32,0.40):vec3(0.82,0.84,0.88);\n" +
      "      base=sCol*(0.90+0.10*vShade)*mix(0.90, 1.05, cord);\n" +
      "    }else{\n" +
      "      // Mode 3: Heat Map base (API only)\n" +
      "      vec3 hCol=(uDark>0.5)?vec3(0.18,0.21,0.28):vec3(0.72,0.76,0.82);\n" +
      "      base=hCol*(0.90+0.10*vShade);\n" +
      "    }\n" +
      "  }else{\n" +
      "    // Matte ceramic/plaster head, hands, feet, patella\n" +
      "    base=skinBase*(0.88+0.14*vShade);\n" +
      "    if(uMode>2.5){\n" +
      "      base*=(uDark>0.5)?0.52:0.84;\n" +
      "    }else if(uHasSel>0.5){\n" +
      "      base*=(uDark>0.5)?0.58:0.89;\n" +
      "    }\n" +
      "  }\n" +
      "  // Heat colors: mode4 exercise 10 tiers (100 reddest -> 10 pale yellow); mode3 fatigue red/yellow/green\n" +
      "  vec3 heatCol=vec3(0.98,0.24,0.18);\n" +
      "  if(uMode>3.5){\n" +
      "    if(heatLv>=0.995) heatCol=vec3(0.72,0.00,0.05);\n" +
      "    else if(heatLv>=0.895) heatCol=vec3(0.88,0.02,0.00);\n" +
      "    else if(heatLv>=0.795) heatCol=vec3(0.96,0.24,0.00);\n" +
      "    else if(heatLv>=0.695) heatCol=vec3(1.00,0.42,0.00);\n" +
      "    else if(heatLv>=0.595) heatCol=vec3(1.00,0.54,0.00);\n" +
      "    else if(heatLv>=0.495) heatCol=vec3(1.00,0.65,0.12);\n" +
      "    else if(heatLv>=0.395) heatCol=vec3(1.00,0.75,0.24);\n" +
      "    else if(heatLv>=0.295) heatCol=vec3(1.00,0.83,0.36);\n" +
      "    else if(heatLv>=0.195) heatCol=vec3(1.00,0.90,0.54);\n" +
      "    else if(heatLv>0.02) heatCol=vec3(1.00,0.94,0.65);\n" +
      "  }else if(heatLv>0.18 && heatLv<0.50) heatCol=vec3(0.95,0.11,0.14);\n" +
      "  else if(heatLv>=0.50 && heatLv<0.82) heatCol=vec3(0.96,0.72,0.06);\n" +
      "  else if(heatLv>=0.82) heatCol=vec3(0.12,0.72,0.34);\n" +
      "  if(isMuscle && uHasSel>0.5){\n" +
      "    if(selAmt>0.05){\n" +
      "      float pulse=(uMode>2.5)?1.0:(1.0+0.045*sin(uTime*3.8));\n" +
      "      if(uMode<0.5){\n" +
      "        vec3 hi=(heatLv>0.18)?heatCol:mix(vec3(0.98,0.24,0.18),vCol,0.22);\n" +
      "        base=mix(base, hi*mix(0.68, 1.18, cord), 0.78)*pulse;\n" +
      "      }else if(uMode<1.5){\n" +
      "        vec3 hi=(heatLv>0.18)?heatCol:vCol;\n" +
      "        base=mix(base, hi, 0.42)*pulse*1.06;\n" +
      "      }else{\n" +
      "        base=mix(base, heatCol*mix(0.76, 1.12, cord), 0.90)*pulse;\n" +
      "      }\n" +
      "    }else{\n" +
      "      float g=dot(base,vec3(0.299,0.587,0.114));\n" +
      "      float desat=(uMode<1.5)?0.82:0.70;\n" +
      "      float dim=(uDark>0.5)?0.42:0.72;\n" +
      "      base=mix(base,vec3(g),desat)*dim;\n" +
      "    }\n" +
      "  }else if(isMuscle && hovAmt>0.05){\n" +
      "    base=base*1.15+vec3(0.05,0.03,0.03);\n" +
      "  }\n" +
      "  // 3-point studio PBR lighting + SSS wrap + dual specular + fascia clearcoat\n" +
      "  vec3 L1=normalize(vec3(0.42,0.74,0.68));\n" +
      "  vec3 L2=normalize(vec3(-0.78,0.22,0.46));\n" +
      "  vec3 L3=normalize(vec3(-0.18,0.54,-0.82));\n" +
      "  float wrap1=max((dot(N,L1)+0.30)/1.30,0.0);\n" +
      "  float sss=(isMuscle && uMode<0.5)?pow(clamp(dot(V,-L1)+0.38,0.0,1.0),2.2)*0.15*(1.0-fascia):0.0;\n" +
      "  float d2=max(dot(N,L2),0.0);\n" +
      "  float d3=max(dot(N,L3),0.0);\n" +
      "  vec3 hemiTop=(uDark>0.5)?vec3(0.38,0.42,0.52):vec3(0.57,0.60,0.65);\n" +
      "  vec3 hemiBot=(uDark>0.5)?vec3(0.15,0.17,0.23):vec3(0.35,0.37,0.42);\n" +
      "  vec3 hemi=mix(hemiBot,hemiTop,N.y*0.5+0.5);\n" +
      "  float aoMix=mix(0.42,1.04,ao);\n" +
      "  vec3 keyCol=(uDark>0.5)?vec3(1.12,1.05,0.98):vec3(1.04,1.01,0.97);\n" +
      "  vec3 fillCol=(uDark>0.5)?vec3(0.62,0.78,1.06):vec3(0.76,0.85,1.0);\n" +
      "  vec3 rimCol=(uDark>0.5)?vec3(0.80,0.90,1.10):vec3(0.86,0.91,1.0);\n" +
      "  vec3 light=hemi*(0.62+0.38*ao)+keyCol*wrap1*0.88+fillCol*d2*0.30+rimCol*d3*0.36;\n" +
      "  // Dual-layer specular: broad cord sheen + crisp moist fascia clearcoat\n" +
      "  vec3 H1=normalize(L1+V);\n" +
      "  float ndh=max(dot(N,H1),0.0);\n" +
      "  float specBroad=(isMuscle && uMode<0.5)?pow(ndh,26.0)*(0.18+0.14*cord):pow(ndh,24.0)*(uMode>1.5&&uMode<2.5?0.09:0.14);\n" +
      "  float clearcoat=(isMuscle && uMode<0.5)?pow(ndh,96.0)*(0.24*smoothstep(0.35,0.95,cord)+0.10*fascia):0.0;\n" +
      "  float fres=pow(1.0-max(dot(N,V),0.0),3.2);\n" +
      "  float fresAmt=(uDark>0.5)?0.32:0.15;\n" +
      "  vec3 c=base*light*aoMix + vec3(0.95,0.22,0.18)*sss*base + vec3(1.0,0.97,0.94)*(specBroad+clearcoat)*aoMix + rimCol*fres*fresAmt;\n" +
      "  // Active selection Fresnel rim glow\n" +
      "  if(isMuscle && selAmt>0.05 && (uMode<2.5 || hovAmt>0.05)){\n" +
      "    vec3 glowC=(heatLv>0.18)?heatCol:vec3(1.0,0.40,0.32);\n" +
      "    float gMul=(heatLv>0.50)?0.22:0.46;\n" +
      "    c+=glowC*(fres*gMul+0.04);\n" +
      "  }\n" +
      "  // Anti-aliased boundary seams\n" +
      "  if(uLines>0.5){\n" +
      "    vec3 fw=max(fwidth(vBary),vec3(0.00045));\n" +
      "    vec3 a3=smoothstep(vec3(0.0),fw*1.28,vBary);\n" +
      "    float e0=mix(1.0,a3.x,step(0.5,vEdge.x));\n" +
      "    float e1=mix(1.0,a3.y,step(0.5,vEdge.y));\n" +
      "    float e2=mix(1.0,a3.z,step(0.5,vEdge.z));\n" +
      "    float seam=min(e0,min(e1,e2));\n" +
      "    float lineStrength=(uMode<0.5)?0.30:(uMode<1.5?0.58:0.20);\n" +
      "    if(selAmt>0.05 && (uMode<2.5 || hovAmt>0.05)) lineStrength=0.70;\n" +
      "    vec3 lineCol=(uMode<0.5)?vec3(0.18,0.04,0.05):((uDark>0.5)?vec3(0.03,0.04,0.07):vec3(0.08,0.12,0.19));\n" +
      "    if(selAmt>0.05 && (uMode<2.5 || hovAmt>0.05)) lineCol=vec3(1.0,0.96,0.92);\n" +
      "    c=mix(c,lineCol,(1.0-seam)*lineStrength*(isMuscle?1.0:0.40));\n" +
      "  }\n" +
      "  c=aces(c*0.92);\n" +
      "  o=vec4(c,1.0);\n" +
      "}\n";

    // ---- Studio Pedestal Disc Shader (contact shadow + subtle degree ring) ----
    var vsPed =
      "#version 300 es\n" +
      "layout(location=0) in vec2 aXZ;\n" +
      "uniform mat4 uMVP;\n" +
      "out vec2 vXZ;\n" +
      "void main(){vXZ=aXZ; gl_Position=uMVP*vec4(aXZ.x,-0.002,aXZ.y,1.0);}\n";
    var fsPed =
      "#version 300 es\n" +
      "precision highp float;\n" +
      "in vec2 vXZ;\n" +
      "uniform float uDark;\n" +
      "out vec4 o;\n" +
      "void main(){\n" +
      "  float r=length(vXZ);\n" +
      "  if(r>0.68) discard;\n" +
      "  // Grounded foot contact shadows near left/right soles\n" +
      "  float shL=exp(-dot(vXZ-vec2(0.14,0.0),vXZ-vec2(0.14,0.0))/0.013);\n" +
      "  float shR=exp(-dot(vXZ-vec2(-0.14,0.0),vXZ-vec2(-0.14,0.0))/0.013);\n" +
      "  float sh=clamp((shL+shR)*0.78 + exp(-r*r/0.095)*0.26, 0.0, 1.0);\n" +
      "  float ring1=smoothstep(0.013,0.0,abs(r-0.52));\n" +
      "  float ring2=smoothstep(0.008,0.0,abs(r-0.62));\n" +
      "  float ang=atan(vXZ.x,vXZ.y);\n" +
      "  float ticks=smoothstep(0.95,0.995,abs(cos(ang*12.0)))*smoothstep(0.53,0.55,r)*smoothstep(0.61,0.59,r);\n" +
      "  vec3 base=(uDark>0.5)?vec3(0.62,0.72,0.90):vec3(0.15,0.22,0.36);\n" +
      "  vec3 shCol=(uDark>0.5)?vec3(0.0,0.0,0.0):vec3(0.06,0.12,0.22);\n" +
      "  float alpha=sh*((uDark>0.5)?0.56:0.38) + (ring1*0.42+ring2*0.26+ticks*0.34)*((uDark>0.5)?0.58:0.46);\n" +
      "  vec3 col=mix(base,shCol,sh*0.86);\n" +
      "  o=vec4(col,clamp(alpha,0.0,0.80));\n" +
      "}\n";

    function compile(type, src) {
      if (!isGL2) {
        src = src.replace("#version 300 es\n", "");
        if (type === gl.VERTEX_SHADER) {
          src = src.replace(/layout\(location=\d+\) in /g, "attribute ").replace(/\bout /g, "varying ");
        } else {
          src = "#extension GL_OES_standard_derivatives : enable\n" +
            src.replace(/texture\(/g, "texture2D(").replace(/\bin /g, "varying ")
               .replace("out vec4 o;\n", "").replace(/\bo=/g, "gl_FragColor=");
        }
      }
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error("Shader compile error:", gl.getShaderInfoLog(s));
      }
      return s;
    }

    function mkProgram(vs, fs, attribs) {
      var p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      if (attribs) attribs.forEach(function (name, loc) { gl.bindAttribLocation(p, loc, name); });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.error("Program link error:", gl.getProgramInfoLog(p));
      }
      return p;
    }

    var prog = mkProgram(vsMain, fsMain, ["aPos","aNrm","aCol","aFib","aMeta","aBary","aEdge","aFiberUV"]);
    var pedProg = mkProgram(vsPed, fsPed, ["aXZ"]);

    gl.useProgram(prog);
    var U = {
      MVP: gl.getUniformLocation(prog, "uMVP"),
      MV: gl.getUniformLocation(prog, "uMV"),
      StateTex: gl.getUniformLocation(prog, "uStateTex"),
      FiberTex: gl.getUniformLocation(prog, "uFiberTex"),
      HasSel: gl.getUniformLocation(prog, "uHasSel"),
      Pick: gl.getUniformLocation(prog, "uPick"),
      Mode: gl.getUniformLocation(prog, "uMode"),
      Lines: gl.getUniformLocation(prog, "uLines"),
      Dark: gl.getUniformLocation(prog, "uDark"),
      Time: gl.getUniformLocation(prog, "uTime"),
      Breathe: gl.getUniformLocation(prog, "uBreathe"),
      ChestY: gl.getUniformLocation(prog, "uChestY"),
    };
    gl.uniform1i(U.StateTex, 0);
    gl.uniform1i(U.FiberTex, 1);

    // 64x1 RGBA8 texture storing anatomical fiberTint colors for all 50 muscles
    var fiberTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, fiberTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, fiberData);

    var pedU = {
      MVP: gl.getUniformLocation(pedProg, "uMVP"),
      Dark: gl.getUniformLocation(pedProg, "uDark"),
    };

    // Pedestal quad buffer
    var pedBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pedBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -0.72, -0.72,  0.72, -0.72,  0.72,  0.72,
      -0.72, -0.72,  0.72,  0.72, -0.72,  0.72,
    ]), gl.STATIC_DRAW);

    // 64x2 RGBA8 dynamic selection/hover/heat state texture
    var stateData = new Uint8Array(64 * 2 * 4);
    var stateTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, stateTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, stateData);

    function uploadStateTexture(selectedList, hoverItem) {
      stateData.fill(0);
      var hasSel = selectedList.length > 0;
      for (var i = 0; i < selectedList.length; i++) {
        var it = selectedList[i];
        var id = it.id;
        if (id < 1 || id > 50) continue;
        var lvByte = (it.pct !== undefined && it.pct !== null) ? Math.max(0, Math.min(255, Math.round(it.pct * 2.55))) : (it.level === 1 ? 85 : (it.level === 2 ? 170 : (it.level === 3 ? 255 : 0)));
        var rows = it.side === 1 ? [0] : (it.side === 2 ? [1] : [0, 1]);
        for (var r = 0; r < rows.length; r++) {
          var off = (rows[r] * 64 + id) * 4;
          stateData[off]     = 255;
          stateData[off + 2] = Math.max(stateData[off + 2], lvByte);
        }
      }
      if (hoverItem && hoverItem.id >= 1 && hoverItem.id <= 50) {
        var hRows = hoverItem.side === 1 ? [0] : (hoverItem.side === 2 ? [1] : [0, 1]);
        for (var hr = 0; hr < hRows.length; hr++) {
          var hoff = (hRows[hr] * 64 + hoverItem.id) * 4;
          stateData[hoff + 1] = 255;
        }
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, stateTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 2, gl.RGBA, gl.UNSIGNED_BYTE, stateData);
      return hasSel;
    }

    // Build GPU buffers for each embedded model (lazy or eager so switching is 0ms!)
    function uploadModel(raw) {
      var pos16 = new Int16Array(decB64(raw.pos).buffer);
      var nrm8  = new Int8Array(decB64(raw.nrm).buffer);
      var ao8   = decB64(raw.ao);
      var ed8   = decB64(raw.ed);
      var shd8  = decB64(raw.shd);
      var fib8  = new Int8Array(decB64(raw.fib).buffer);
      var phi16 = raw.phi ? new Int16Array(decB64(raw.phi).buffer) : null;
      var psi8  = raw.psi ? decB64(raw.psi) : null;
      var idx16 = new Uint16Array(decB64(raw.idx).buffer);
      var lab8  = decB64(raw.lab);
      var side8 = decB64(raw.side);
      var nt = lab8.length;

      // Detect boundary edges between distinct muscle labels (or distinct sides at midline)
      var edgeMap = new Map();
      function eKey(a, b) { return a < b ? (a * 65536 + b) : (b * 65536 + a); }
      for (var f = 0; f < nt; f++) {
        var i0 = idx16[f * 3], i1 = idx16[f * 3 + 1], i2 = idx16[f * 3 + 2];
        var tag = lab8[f] * 4 + side8[f];
        var ks = [eKey(i1, i2), eKey(i2, i0), eKey(i0, i1)];
        for (var e = 0; e < 3; e++) {
          var k = ks[e], prev = edgeMap.get(k);
          if (prev === undefined) edgeMap.set(k, tag);
          else if (prev !== tag) edgeMap.set(k, -1);
        }
      }

      var pos  = new Float32Array(nt * 9);
      var nrm  = new Float32Array(nt * 9);
      var col  = new Uint8Array(nt * 9);
      var fib  = new Int8Array(nt * 9);
      var meta = new Uint8Array(nt * 12);
      var bary = new Uint8Array(nt * 9);
      var eflg = new Uint8Array(nt * 9);
      var fuv  = new Float32Array(nt * 9);

      var invS = 1 / raw.scale, inv127 = 1 / 127, inv255 = 1 / 255;
      for (var f = 0; f < nt; f++) {
        var i0 = idx16[f * 3], i1 = idx16[f * 3 + 1], i2 = idx16[f * 3 + 2];
        var L = lab8[f], S = side8[f];
        var c = L > 0 ? atlasPal[L - 1] : [206, 212, 224];
        var b0 = edgeMap.get(eKey(i1, i2)) === -1 ? 255 : 0;
        var b1 = edgeMap.get(eKey(i2, i0)) === -1 ? 255 : 0;
        var b2 = edgeMap.get(eKey(i0, i1)) === -1 ? 255 : 0;
        var fx = fib8[f * 3], fy = fib8[f * 3 + 1], fz = fib8[f * 3 + 2];
        var vis = [i0, i1, i2];
        for (var k = 0; k < 3; k++) {
          var vi = vis[k], o1 = f * 3 + k, o3 = o1 * 3, o4 = o1 * 4;
          pos[o3]     = pos16[vi * 3] * invS;
          pos[o3 + 1] = pos16[vi * 3 + 1] * invS;
          pos[o3 + 2] = pos16[vi * 3 + 2] * invS;
          nrm[o3]     = nrm8[vi * 3] * inv127;
          nrm[o3 + 1] = nrm8[vi * 3 + 1] * inv127;
          nrm[o3 + 2] = nrm8[vi * 3 + 2] * inv127;
          col[o3] = c[0]; col[o3 + 1] = c[1]; col[o3 + 2] = c[2];
          fib[o3] = fx; fib[o3 + 1] = fy; fib[o3 + 2] = fz;
          meta[o4]     = L;
          meta[o4 + 1] = S;
          meta[o4 + 2] = ao8[vi];
          meta[o4 + 3] = ed8[vi];
          bary[o3]     = k === 0 ? 255 : 0;
          bary[o3 + 1] = k === 1 ? 255 : 0;
          bary[o3 + 2] = k === 2 ? 255 : 0;
          eflg[o3] = b0; eflg[o3 + 1] = b1; eflg[o3 + 2] = b2;
          fuv[o3]     = phi16 ? phi16[o1] * invS : 0;
          fuv[o3 + 1] = psi8 ? psi8[o1] * inv255 : 0.5;
          fuv[o3 + 2] = shd8[vi] * inv255;
        }
      }
      edgeMap.clear();

      function mkBuf(data) {
        var b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        return b;
      }

      var metaById = {};
      raw.meta.forEach(function (m) { metaById[m.id] = m; });

      return {
        nt: nt,
        height: raw.height,
        centerY: raw.centerY,
        chestY: raw.height * 0.72,
        meta: raw.meta,
        metaById: metaById,
        bPos: mkBuf(pos),
        bNrm: mkBuf(nrm),
        bCol: mkBuf(col),
        bFib: mkBuf(fib),
        bMeta: mkBuf(meta),
        bBary: mkBuf(bary),
        bEflg: mkBuf(eflg),
        bFuv: mkBuf(fuv),
      };
    }

    var gpuModels = {};
    Object.keys(modelMap).forEach(function (k) {
      gpuModels[k] = uploadModel(modelMap[k]);
    });

    function bindModelAttrs(m) {
      function ba(loc, buf, sz, type, norm) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, sz, type, norm, 0, 0);
      }
      ba(0, m.bPos, 3, gl.FLOAT, false);
      ba(1, m.bNrm, 3, gl.FLOAT, false);
      ba(2, m.bCol, 3, gl.UNSIGNED_BYTE, true);
      ba(3, m.bFib, 3, gl.BYTE, true);
      ba(4, m.bMeta, 4, gl.UNSIGNED_BYTE, true);
      ba(5, m.bBary, 3, gl.UNSIGNED_BYTE, true);
      ba(6, m.bEflg, 3, gl.UNSIGNED_BYTE, true);
      ba(7, m.bFuv, 3, gl.FLOAT, false);
    }

    // Offscreen dual-channel FBO for ID + Left/Right side picking
    var pickFBO = gl.createFramebuffer(), pickTex = gl.createTexture(), pickDepth = gl.createRenderbuffer();
    var pickW = 0, pickH = 0;
    function ensurePickFBO() {
      var pw = Math.max(1, Math.round(canvas.width * 0.5));
      var ph = Math.max(1, Math.round(canvas.height * 0.5));
      if (pw === pickW && ph === pickH) return;
      pickW = pw; pickH = ph;
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, pickTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pw, ph, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, pickDepth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, pw, ph);
      gl.bindFramebuffer(gl.FRAMEBUFFER, pickFBO);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pickTex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pickDepth);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    function buildMatrices(m, cam) {
      var w = Math.max(1, canvas.width), h = Math.max(1, canvas.height), asp = w / h;
      // Calibrated so previous 110% is now 100%!
      var baseDist = m.height * 2.036;
      var camDist = baseDist / cam.zoom;
      var proj = mat4Persp(33 * Math.PI / 180, asp, 0.08, 25.0);
      var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
      var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      var pivY = (cam.pivotY !== undefined && cam.pivotY !== null) ? cam.pivotY : m.centerY;
      // MV = T(panX, panY, -camDist) * Rx(pitch) * Ry(yaw) * T(0, -pivY, 0)
      var mv = new Float32Array(16);
      mv[0] = cy;      mv[1] = sp * sy;  mv[2] = -cp * sy;  mv[3] = 0;
      mv[4] = 0;       mv[5] = cp;       mv[6] = sp;        mv[7] = 0;
      mv[8] = sy;      mv[9] = -sp * cy; mv[10] = cp * cy;  mv[11] = 0;
      mv[12] = cam.panX;
      mv[13] = cam.panY - pivY * cp;
      mv[14] = -camDist - pivY * sp;
      mv[15] = 1;
      return { mv: mv, mvp: mat4Mul(proj, mv) };
    }

    function projectPoint(pt, mvp, rectW, rectH) {
      var x = pt[0], y = pt[1], z = pt[2];
      var cx = mvp[0] * x + mvp[4] * y + mvp[8]  * z + mvp[12];
      var cy = mvp[1] * x + mvp[5] * y + mvp[9]  * z + mvp[13];
      var cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
      if (cw <= 0.001) return null;
      return {
        x: (cx / cw * 0.5 + 0.5) * rectW,
        y: (1.0 - (cy / cw * 0.5 + 0.5)) * rectH,
      };
    }

    var pickDirty = true, lastPickKey = "";
    function renderMain(modelKey, cam, state) {
      var m = gpuModels[modelKey];
      if (!m) return null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);

      var mats = buildMatrices(m, cam);

      // 1) Draw studio pedestal & contact shadow first (blended)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(pedProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, pedBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(pedU.MVP, false, mats.mvp);
      gl.uniform1f(pedU.Dark, state.dark ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.depthMask(true);
      gl.disable(gl.BLEND);

      // 2) Draw muscle body mesh
      gl.useProgram(prog);
      bindModelAttrs(m);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, stateTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, fiberTex);
      gl.uniformMatrix4fv(U.MVP, false, mats.mvp);
      gl.uniformMatrix4fv(U.MV, false, mats.mv);
      gl.uniform1f(U.HasSel, state.hasSel ? 1 : 0);
      gl.uniform1f(U.Pick, 0);
      gl.uniform1f(U.Mode, state.modeIdx);
      gl.uniform1f(U.Lines, state.showLines ? 1 : 0);
      gl.uniform1f(U.Dark, state.dark ? 1 : 0);
      gl.uniform1f(U.Time, state.time);
      gl.uniform1f(U.Breathe, 1);
      gl.uniform1f(U.ChestY, m.chestY);
      gl.drawArrays(gl.TRIANGLES, 0, m.nt * 3);
      return mats;
    }

    function pickAt(modelKey, cam, clientX, clientY) {
      var m = gpuModels[modelKey];
      if (!m) return { id: 0, side: 0 };
      var rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return { id: 0, side: 0 };
      ensurePickFBO();
      var camKey = modelKey + "|" + cam.yaw.toFixed(4) + "|" + cam.pitch.toFixed(4) + "|" + cam.zoom.toFixed(4) + "|" + cam.panX.toFixed(4) + "|" + cam.panY.toFixed(4) + "|" + (cam.pivotY || 0).toFixed(4) + "|" + pickW + "x" + pickH;
      if (pickDirty || camKey !== lastPickKey) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, pickFBO);
        gl.viewport(0, 0, pickW, pickH);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        var mats = buildMatrices(m, cam);
        gl.useProgram(prog);
        bindModelAttrs(m);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, stateTex);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, fiberTex);
        gl.uniformMatrix4fv(U.MVP, false, mats.mvp);
        gl.uniformMatrix4fv(U.MV, false, mats.mv);
        gl.uniform1f(U.Pick, 1);
        gl.uniform1f(U.Breathe, 0);
        gl.drawArrays(gl.TRIANGLES, 0, m.nt * 3);
        pickDirty = false;
        lastPickKey = camKey;
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, pickFBO);
      }
      var x = Math.max(0, Math.min(pickW - 1, Math.round((clientX - rect.left) / rect.width * pickW)));
      var y = Math.max(0, Math.min(pickH - 1, Math.round(pickH - 1 - (clientY - rect.top) / rect.height * pickH)));
      var px = new Uint8Array(4);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      var id = (px[0] >= 1 && px[0] <= 50) ? px[0] : 0;
      var side = (px[1] === 1 || px[1] === 2) ? px[1] : 0;
      return { id: id, side: id > 0 ? side : 0 };
    }

    return {
      isGL2: isGL2,
      models: gpuModels,
      uploadStateTexture: uploadStateTexture,
      renderMain: renderMain,
      pickAt: pickAt,
      projectPoint: projectPoint,
      markPickDirty: function () { pickDirty = true; },
      dispose: function () {
        gl.deleteProgram(prog);
        gl.deleteProgram(pedProg);
        gl.deleteTexture(stateTex);
        gl.deleteTexture(fiberTex);
        gl.deleteTexture(pickTex);
        gl.deleteFramebuffer(pickFBO);
        gl.deleteRenderbuffer(pickDepth);
        gl.deleteBuffer(pedBuf);
        Object.keys(gpuModels).forEach(function (k) {
          var m = gpuModels[k];
          ["bPos","bNrm","bCol","bFib","bMeta","bBary","bEflg","bFuv"].forEach(function (b) {
            if (m[b]) gl.deleteBuffer(m[b]);
          });
        });
      },
    };
  }

  global.__MM_ENGINE__ = { createEngine: createEngine };
})(window);
