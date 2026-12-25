// Light, surfaces and lens for the miniature. Everything in town is drawn with one paint shader.
import * as THREE from 'three';
export { THREE };
const X0 = -46, Z0 = -36, SX = 92, SZ = 66, AREA = `vec2 mp(vec2 p){return vec2((p.x-(${X0}.))/${SX}.,1.-(p.y-(${Z0}.))/${SZ}.);}`;
const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3+1.7)*.08;}
float bx(vec2 f,vec2 a,vec2 b,vec2 w){vec2 l=smoothstep(a-w,a+w,f),h=smoothstep(b+w,b-w,f);return l.x*l.y*h.x*h.y;}`;
export const U = { t: { value: 0 }, sun: { value: new THREE.Vector3(-.5, .75, .45).normalize() }, sunC: { value: new THREE.Color() }, skyT: { value: new THREE.Color() }, skyH: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, box: { value: new THREE.Color() }, night: { value: 0 }, neon: { value: 1 }, sh: { value: null }, shM: { value: new THREE.Matrix4() }, hm: { value: null }, h0: { value: null }, lm: { value: null }, signs: { value: null }, haze: { value: new THREE.Color() }, wet: { value: 0 }, party: { value: 0 } };
const VERT = `attribute vec4 col,dat;varying vec3 P,N,O;varying vec4 C,D;uniform vec4 lot;uniform float bend;
void main(){vec3 p=position;vec3 nn=normal;
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#else
mat4 M=modelMatrix;
#endif
O=p;p.y*=lot.x;vec4 w=M*vec4(p,1.);P=w.xyz;N=normalize(mat3(M)*nn);C=col;
#ifdef USE_INSTANCING_COLOR
if(dat.x<.5&&dat.w<.5)C.rgb*=instanceColor;
#endif
D=dat;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp float;precision highp sampler2DShadow;varying vec3 P,N,O;varying vec4 C,D;uniform float t,night,neon,wet,party;uniform vec3 sun,sunC,skyT,skyH,gnd,box,haze;uniform sampler2DShadow sh;uniform sampler2D hm,h0,lm,signs;uniform mat4 shM;uniform vec4 lot;uniform vec4 glow;
${AREA}${NOISE}
vec3 env(vec3 r,float ro){vec3 c=mix(skyH,skyT,smoothstep(-.05,.85,r.y));c=mix(gnd,c,smoothstep(-.25-ro*.3,.12+ro*.3,r.y));float s=smoothstep(.62-ro*.35,.9,dot(r,normalize(vec3(-.55,.62,.55))));float s2=smoothstep(.8-ro*.4,.95,dot(r,normalize(vec3(.75,.45,.3))));return c+box*(s+.35*s2)*(1.-.6*ro);}
float shade(vec3 p,vec3 g){vec4 q=shM*vec4(p+g*.06,1.);vec3 s=q.xyz;if(min(s.x,s.y)<0.||max(s.x,s.y)>1.)return 1.;float a=h1(gl_FragCoord.xy)*6.283,v=0.;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
vec2 k[8];k[0]=vec2(.1,.3);k[1]=vec2(-.5,.2);k[2]=vec2(.45,-.35);k[3]=vec2(-.2,-.6);k[4]=vec2(.75,.4);k[5]=vec2(-.75,-.4);k[6]=vec2(.1,.95);k[7]=vec2(.35,-.9);for(int i=0;i<8;i++)v+=texture(sh,vec3(s.xy+R*k[i]*.0016,s.z-.0012));return v*.125;}
void main(){
vec3 g=normalize(N),n=g,al=C.rgb*C.rgb*(C.rgb*.35+.65),em=vec3(0.);float ro=C.a,me=0.,clear=0.;int k=int(D.x+.5);vec2 uv=D.yz;float ex=D.w,on=lot.y*neon;
vec2 fw=max(fwidth(uv),vec2(1e-4));float grain=vn(P.xz*31.+P.y*17.)*.6+vn(P.zy*67.+P.x*41.)*.4;
if(k==0||k==11){al*=.9+.2*grain;ro=clamp(ro+(grain-.5)*.16,.06,1.);if(k==11){me=1.;al=C.rgb*sqrt(C.rgb);ro=clamp(ro*(.7+.6*vn(P.xy*9.+P.z*7.)),.07,1.);}}
else if(k==1){ // painted wall with windows
vec2 c=floor(uv),f=fract(uv);float st=floor(ex+.004),sd=floor(fract(ex+.004)*100.)*.917;vec2 a=clamp(fw*.8,.0,.3);float far=smoothstep(.35,.85,max(fw.x,fw.y)),w,ar=.4;
if(st<.5){w=bx(f,vec2(.2,.22),vec2(.8,.8),a);ar=.35;}else if(st<1.5){w=bx(f,vec2(.03,.34),vec2(.97,.88),a);ar=.5;}else if(st<2.5){w=bx(f,vec2(.22,-.5),vec2(.78,1.5),a)*(1.-.8*bx(f,vec2(-1.,.86),vec2(2.,1.),a));ar=.45;}else{vec2 q=f-vec2(.5,.52);float d=q.y>0.?length(q*vec2(1.,.9))-.27:max(abs(q.x)-.27,-q.y-.36);w=smoothstep(a.x+.01,-a.x-.01,d);ar=.36;}
w=mix(w,ar,far);float r=h1(c+sd),r2=h1(c*1.7+sd+5.3),r3=h1(c*.9+sd+11.1);
al*=.9+.2*grain;if(st>.5&&st<1.5)al=mix(al,al*1.25+.03,bx(f,vec2(-1.,.06),vec2(2.,.26),a)*(1.-far));al*=1.-.4*bx(f,vec2(.1,.8),vec2(.9,.95),vec2(.05))*(1.-far);
float lit=step(r,.56)*smoothstep(r2*.7,r2*.7+.12,night);lit=mix(lit,.5*smoothstep(.1,.7,night),far);vec3 wc=mix(vec3(1.,.5,.16),vec3(1.,.78,.46),r3);if(r2>.9)wc=vec3(.45,.7,1.);if(r2<.05)wc=vec3(1.,.35,.6);wc=mix(wc,vec3(1.,.64,.3),far);
float cur=mix(1.,.45,step(f.x,.2+r3*.5)*step(.45,r2));em+=wc*lit*w*lot.y*(1.1+.9*r3)*mix(cur*(.75+.4*f.y),.8,far);al=mix(al,vec3(.022,.028,.036),w);ro=mix(clamp(ro+(grain-.5)*.1,.2,1.),.07,w);clear=w*.5;}
else if(k==2){ // glass tower skin
vec2 c=floor(uv),f=fract(uv);vec2 a=clamp(fw*.8,0.,.3);float far=smoothstep(.35,.85,max(fw.x,fw.y));float m=mix(bx(f,vec2(.05,.05),vec2(.95,.93),a),.8,far),sp=bx(f,vec2(-1.,-1.),vec2(2.,.24),a)*(1.-far);float sd=floor(fract(ex+.004)*100.)*.771,r=h1(c+sd),r2=h1(c*1.3+sd+4.4),r3=h1(c*.8+sd+9.2);vec3 tint=C.rgb*C.rgb;
al=mix(vec3(.4,.41,.42)*.5,tint*mix(.16,.32,sp),m);me=m*.55;al=mix(al,tint*.6,m*.4);ro=mix(.4,.06,m);clear=m*.8;n=normalize(g+(vec3(h1(c+sd+1.),h1(c+sd+2.),h1(c+sd+3.))-.5)*.05*(1.-far));
float lit=step(r,.42)*smoothstep(r2*.7,r2*.7+.12,night);lit=mix(lit,.38*smoothstep(.1,.7,night),far);em+=mix(vec3(1.,.56,.22),vec3(1.,.82,.55),r3)*lit*m*(1.-sp*.8)*lot.y*(.5+.8*r3)*(.6+.4*f.y);}
else if(k==3){float s=vn(P.xz*58.),b=fb(P.xz*1.3);al=vec3(.058,.06,.066)*(.62+.5*s+.4*b)*(C.rgb*1.6);ro=mix(.82-.2*b,.34,wet);}
else if(k==4){vec2 q=P.xz*1.6,f=fract(q),e=min(f,1.-f);float j=1.-smoothstep(.015,.05,min(e.x,e.y))*1.;al*=(.82+.16*h1(floor(q))+.16*grain)*(1.-.35*j);ro=.8;}
else if(k==5){float a=vn(P.xz*44.),b=vn(P.xz*19.+4.),c=fb(P.xz*.7);al=mix(vec3(.05,.115,.022),vec3(.15,.24,.045),a*.6+b*.4)*(.65+.7*c)*C.rgb*1.5;n=normalize(g+vec3(a-.5,0.,b-.5)*.9);ro=1.;}
else if(k==6){float a=vn(P.xz*52.),b=fb(P.xz*1.1),c=vn(P.xz*vec2(3.,9.)+b*4.);al*=(.72+.22*a+.34*b)*(.93+.12*c);n=normalize(g+vec3(a-.5,0.,vn(P.xz*52.+9.)-.5)*.35);ro=.97;}
else if(k==7){vec2 q=P.xz;float a=sin(q.x*2.1+t*1.1+sin(q.y*1.7+t*.6)*1.4),b=sin(q.y*2.6-t*.9+sin(q.x*2.3-t*.7)*1.3),c=sin((q.x+q.y)*7.+t*2.1)*sin((q.x-q.y)*6.1-t*1.7);n=normalize(g+vec3(a*.05+c*.045,0.,b*.05-c*.045));al*=.5+.35*fb(q*.8+t*.02);ro=.04;clear=1.;}
else if(k==8){vec2 q=P.xz;float y=floor(q.y/4.6),x=q.x+h1(vec2(y,3.))*40.;float r=fb(vec2(x*.25,q.y*3.1+fb(vec2(x*.09,y))*6.)),f=vn(vec2(x*2.,q.y*42.));vec3 a=mix(vec3(.045,.02,.011),vec3(.15,.07,.032),r);al=a*(.75+.4*f);float j=smoothstep(.06,.0,abs(fract(q.y/4.6)-.0)*4.6);al*=1.-.7*j;ro=.3+.18*f;clear=.35;}
else if(k==9){float a=1.;if(ex>=2.5){vec3 h=C.rgb*C.rgb;em=h*(.12+.95*night)*on;al=h*.7;ro=.4;}else{if(ex>=2.)a=.35+.65*step(.5,fract(uv.x*1.1-t*1.7));else if(ex>=1.)a=step(.035,h1(vec2(floor(t*13.),floor(P.x+P.z))))*.75+.25;vec3 h=C.rgb*C.rgb;em=h*(.35+3.1*night)*a*on+vec3(1.)*dot(h,vec3(.3))*.35*night*a*on;al=mix(vec3(.62),h,.55);ro=.25;}}
else if(k==10){vec2 c=floor(uv),f=fract(uv)-.5;float far=smoothstep(.3,.8,max(fw.x,fw.y)),d=length(f),b=mix(smoothstep(.36,.26,d),.35,far),a=mix(.35+.65*step(1.5,mod(c.x+c.y-floor(t*7.),3.)),.7,far);al=mix(al*.5,vec3(.9,.85,.7),b);em=C.rgb*C.rgb*b*a*(.5+3.2*night)*on;ro=.4;}
else if(k==12){float a=vn(P.xz*70.),b=vn(P.zx*33.+a);al*=.7+.35*a+.25*b;n=normalize(g+vec3(a-.5,0.,b-.5)*.5);ro=1.;}
else if(k==13){vec2 q=vec2(uv.x*5.,uv.y*9.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);vec2 a=clamp(fwidth(q),0.,.5);float far=smoothstep(.4,.9,max(a.x,a.y)),m=mix(bx(f,vec2(.06,.12),vec2(.94,.88),a*.7),.8,far);al=mix(vec3(.26,.24,.21),al*(.75+.5*h1(floor(q))),m);ro=.9;}
else if(k==14){vec2 q=vec2(uv.x*4.,uv.y*5.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);al*=(.65+.45*f.y)*(.8+.4*h1(floor(q)));ro=.75;}
else if(k==15){vec2 q=vec2(uv.x*2.6,uv.y*4.2);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q),a=clamp(fwidth(q),0.,.5);float far=smoothstep(.4,.9,max(a.x,a.y)),m=mix(bx(f,vec2(.04,.07),vec2(.96,.93),a*.7),.85,far);al*=(.55+.5*m)*(.7+.35*h1(floor(q))+.35*grain);ro=.9;}
else if(k==16){float a=fb(P.xy*2.1+P.z*1.7),b=vn(P.xz*15.+P.y*9.);al=mix(vec3(.42,.68,.8),vec3(.86,.95,.98),a*.75+b*.3);em=vec3(.1,.45,.75)*(1.-a)*night*.55*on+vec3(.03,.08,.1)*(1.-a);ro=.16+.3*b;clear=.6;}
else if(k==17){vec4 s=texture2D(signs,uv);if(s.a<.35)discard;vec3 h=s.rgb*s.rgb;al=h*.85;float a=ex>=3.?step(.05,h1(vec2(floor(t*11.),floor(P.x))))*.8+.2:1.;float e=fract(ex);em=h*(e*2.*(.2+1.35*night))*a*on;ro=.35;}
else if(k==18){float a=vn(P.xz*26.),b=vn(P.xz*49.+3.);al*=.84+.1*fb(P.xz*2.);al=mix(al,al*1.5+.05,smoothstep(.72,.8,a));al=mix(al,al*.45,smoothstep(.76,.84,b));ro=.3+.2*a;clear=.25;}
else if(k==19){vec2 c=floor(uv),f=fract(uv)-.5;float far=smoothstep(.3,.8,max(fw.x,fw.y)),d=mix(smoothstep(.5,.3,length(f)),.6,far);float s=fract(ex)*50.;vec2 q=c*.13;float a=sin(q.x*2.+t*1.3+s)+sin(q.y*3.-t*1.1+s*2.)+sin((q.x+q.y)*1.7+t*.8);vec3 h=.5+.5*cos(vec3(0.,2.1,4.2)+a*1.4+s);h=mix(h,C.rgb,.45);al=vec3(.02);em=h*h*d*(.5+1.7*night)*on;ro=.3;}
else if(k==20){float a=vn(P.xz*23.+P.y*29.);al*=.55+.8*a;n=normalize(g+vec3(a-.5,.2,vn(P.zx*27.+P.y*31.)-.5)*.6);ro=.8;}
if(party>0.&&k==9)em*=.6+.4*sin(t*9.+P.x);
em*=1.-lot.w*.97;
vec3 V=normalize(cameraPosition-P);vec2 o1=mp(P.xz+g.xz*.5),o2=mp(P.xz+g.xz*1.7);vec4 H1=texture2D(hm,o1),H2=texture2D(hm,o2);float gy=texture2D(h0,mp(P.xz+g.xz*.34)).r;
float oa=clamp((H1.r-P.y-max(g.y,0.)*.05)/.75,0.,1.),ob=clamp((H2.g-P.y)/3.2,0.,1.),ct=exp(-max(P.y-gy,0.)*4.5)*(1.-abs(g.y))*.5;float ao=(1.-.62*oa)*(1.-.6*ob)*(1.-ct);
float nl=max(dot(n,sun),0.),s=nl>0.?shade(P,g):0.;vec3 F0=mix(vec3(.04),al,me),df=al*(1.-me);vec3 H=normalize(sun+V);float nv=max(dot(n,V),.02),nh=max(dot(n,H),0.),a2=max(ro*ro,.02);a2*=a2;float Dg=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));vec3 Fr=F0+(max(vec3(1.-ro*.8),F0)-F0)*pow(1.-nv,5.);
vec4 L=texture2D(lm,o1);float lu=max(dot(L.rgb,vec3(.3333)),1e-4),ly=L.a/lu,lf=exp(-abs(P.y-ly*.75)*.55)*(.62+.38*max(g.y,0.));L.rgb/=1.+max(L.r,max(L.g,L.b))*.55;vec3 loc=L.rgb*lf*night*1.05;
vec3 E=mix(gnd,skyT*.75+skyH*.45,n.y*.5+.5)*ao;vec3 c=df*(sunC*nl*s+E+loc*(.55+.45*ao));c+=min(Dg,me>.5?5.:16.)*Fr*nl*s*sunC*.25/max(.35,nv+nl);
vec3 R=reflect(-V,n);float so=clamp(ao*1.1-.1,0.,1.);vec3 ev=env(R,ro);if(me>.9)ev=mix(ev,vec3(dot(ev,vec3(.33)))*vec3(1.2,1.,.8),.85)*1.45;c+=ev*Fr*so*(1.-ro*.45);
vec4 L2=texture2D(lm,mp(P.xz+R.xz*(.5+1.2*(1.-ro))));L2.rgb/=1.+max(L2.r,max(L2.g,L2.b))*.7;c+=L2.rgb*Fr*night*(1.-ro)*2.6*exp(-max(P.y-1.5,0.)*.5);
c+=em+glow.rgb*glow.a*(.35+.65*pow(1.-nv,2.));if(lot.z>0.){vec3 K=normalize(vec3(-.5,.72,.62));float kn=max(dot(n,K),0.),kh=max(dot(n,normalize(K+V)),0.);c+=lot.z*vec3(1.,.9,.76)*(df*(kn*1.7+.14)+Fr*pow(kh,mix(90.,8.,ro))*kn*2.*(1.-ro*.6));}float dist=length(cameraPosition-P);c=mix(c,haze,1.-exp(-dist*.0016));
if(max(abs(P.x),abs(P.z*1.4))>60.)c*=1.;gl_FragColor=vec4(c,1.);}`;
const QV = 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';
// Light for each time of day: where the sun is, what color things are, how much of the neon is on.
const DAY = [
  // t, sun dir, sun color, sky top, sky horizon, ground bounce, softbox, night, exposure, haze, wet, bloom start
  [0.00, [-.8, .42, .42], [1.9, 1.16, .66], [.19, .24, .37], [.42, .33, .28], [.13, .095, .07], [.8, .68, .55], .12, 1.0, [.36, .29, .26], .1, 1.0],
  [0.18, [-.55, .72, .5], [2.05, 1.78, 1.42], [.24, .31, .42], [.38, .41, .45], [.15, .125, .095], [1.2, 1.15, 1.05], 0, .92, [.36, .39, .43], 0, 1.5],
  [0.45, [-.42, .78, .5], [2.1, 1.85, 1.5], [.25, .32, .43], [.4, .43, .47], [.155, .13, .1], [1.25, 1.2, 1.1], 0, .9, [.38, .4, .44], 0, 1.5],
  [0.62, [-.86, .36, .3], [2.35, 1.12, .43], [.17, .19, .31], [.5, .3, .2], [.13, .08, .055], [.9, .58, .36], .3, 1.0, [.36, .22, .17], .1, 1.05],
  [0.76, [-.9, .24, .2], [.6, .23, .2], [.1, .11, .25], [.3, .165, .26], [.055, .04, .055], [.34, .24, .38], .85, 1.2, [.14, .085, .15], .45, .85],
  [1.00, [.35, .85, .42], [.16, .2, .36], [.028, .036, .08], [.055, .05, .1], [.018, .015, .024], [.12, .14, .26], 1, 1.32, [.022, .02, .042], .75, .75],
  [1.15, [-.8, .42, .42], [1.9, 1.16, .66], [.19, .24, .37], [.42, .33, .28], [.13, .095, .07], [.8, .68, .55], .12, 1.0, [.36, .29, .26], .1, 1.0], // around to sunrise again
];
export function Gfx(canvas, opt = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.still }); gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.toneMapping = THREE.NoToneMapping; gl.autoClear = true;
  const G = { gl, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(26, 1.78, 4, 420), q: opt.q || 1, focus: 100, blur: 1, fade: { value: 1 } }, HF = THREE.HalfFloatType;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; const pass = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(quad, flat); };
  const fs = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: QV, fragmentShader: 'precision highp float;varying vec2 q;' + f, depthTest: false, depthWrite: false });
  const share = { ...U };
  // One material per building so each can switch off, grow or glow on its own.
  G.mat = (o = {}) => { const m = new THREE.ShaderMaterial({ uniforms: { ...share, lot: { value: new THREE.Vector4(1, 1, 0, 0) }, glow: { value: new THREE.Vector4(0, 0, 0, 0) } }, vertexShader: VERT, fragmentShader: FRAG, side: o.two ? THREE.DoubleSide : THREE.FrontSide }); return m; };
  const LV = `uniform vec4 lot;varying float y;varying vec2 u;varying float k;attribute vec4 dat;void main(){vec3 p=position;p.y*=lot.x;
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#else
mat4 M=modelMatrix;
#endif
vec4 w=M*vec4(p,1.);y=w.y;k=dat.x;u=dat.yz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const depthOf = m => m.dm || (m.dm = new THREE.ShaderMaterial({ uniforms: { lot: m.uniforms.lot, signs: U.signs }, vertexShader: LV, fragmentShader: 'varying float y,k;varying vec2 u;uniform sampler2D signs;void main(){if(k>16.5&&k<17.5&&texture2D(signs,u).a<.35)discard;gl_FragColor=vec4(y,0.,0.,1.);}', side: THREE.DoubleSide }));
  // Sun shadows, plus a height map that drives the soft shading between buildings.
  const SM = opt.sm || 2048, shRT = new THREE.WebGLRenderTarget(SM, SM, { depthTexture: new THREE.DepthTexture(SM, SM, THREE.UnsignedIntType) }); shRT.depthTexture.compareFunction = THREE.LessEqualCompare; shRT.depthTexture.minFilter = shRT.depthTexture.magFilter = THREE.LinearFilter; U.sh.value = shRT.depthTexture;
  const sun = new THREE.OrthographicCamera(-46, 46, 34, -34, 1, 200), top = new THREE.OrthographicCamera(-SX / 2, SX / 2, SZ / 2, -SZ / 2, 1, 80); top.position.set(X0 + SX / 2, 50, Z0 + SZ / 2); top.up.set(0, 0, -1); top.lookAt(X0 + SX / 2, 0, Z0 + SZ / 2);
  const HW = 768, HH = 552, hr = o => new THREE.WebGLRenderTarget(HW, HH, { type: HF, depthBuffer: !!o, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }), h0 = hr(1), hA = hr(), hB = hr(), hC = hr(), lmRT = new THREE.WebGLRenderTarget(HW, HH, { type: HF, depthBuffer: false }); U.h0.value = h0.texture; U.hm.value = hC.texture; U.lm.value = lmRT.texture;
  const bl = fs({ a: { value: null }, d: { value: new THREE.Vector2() }, n: { value: 1 } }, 'uniform sampler2D a;uniform vec2 d;void main(){vec4 c=vec4(0.);float s=0.;for(int i=-9;i<=9;i++){float w=exp(-float(i*i)/30.);c+=texture2D(a,q+d*float(i))*w;s+=w;}gl_FragColor=c/s;}'), mixH = fs({ a: { value: null }, b: { value: null } }, 'uniform sampler2D a,b;void main(){gl_FragColor=vec4(texture2D(a,q).r,texture2D(b,q).r,0.,1.);}'), hD = hr();
  const swap = f => { const L = []; G.scene.traverseVisible(o => { if (o.isMesh && o.material.uniforms && o.material.uniforms.lot && !o.noShadow) { L.push([o, o.material]); o.material = depthOf(o.material); } else if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { L.push([o, null]); o.visible = false; } }); f(); L.forEach(([o, m]) => m ? o.material = m : o.visible = true); };
  G.shadows = (heights = true) => { gl.setClearColor(0, 1);
    const d = U.sun.value; sun.position.copy(d).multiplyScalar(90).add(new THREE.Vector3(0, 0, -2)); sun.up.set(0, 1, 0); sun.lookAt(0, 0, -2); sun.updateMatrixWorld(); // fit the board tightly
    const inv = sun.matrixWorldInverse, v = new THREE.Vector3(); let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const x of [-37, 37]) for (const z of [-27, 21]) for (const y of [0, 13]) { v.set(x, y, z).applyMatrix4(inv); ['x', 'y', 'z'].forEach((k, i) => { a[i] = Math.min(a[i], v[k]); b[i] = Math.max(b[i], v[k]); }); } sun.left = a[0]; sun.right = b[0]; sun.bottom = a[1]; sun.top = b[1]; sun.near = -b[2] - 2; sun.far = -a[2] + 2; sun.updateProjectionMatrix(); U.shM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(sun.projectionMatrix).multiply(sun.matrixWorldInverse);
    swap(() => { gl.setRenderTarget(shRT); gl.clear(); gl.render(G.scene, sun); if (heights) { gl.setRenderTarget(h0); gl.clear(); gl.render(G.scene, top); } });
    if (heights) { const go = (src, r, out) => { bl.uniforms.a.value = src; bl.uniforms.d.value.set(r / 9 / SX, 0); pass(bl, hA); bl.uniforms.a.value = hA.texture; bl.uniforms.d.value.set(0, r / 9 / SZ); pass(bl, out); }; go(h0.texture, .8, hB); go(hB.texture, 3.2, hD); mixH.uniforms.a.value = hB.texture; mixH.uniforms.b.value = hD.texture; pass(mixH, hC); } };
  // Neon spilling onto the streets: soft colored dots drawn from above.
  const lsc = new THREE.Scene(), lg = new THREE.InstancedBufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1]), 3)); lg.setIndex([0, 1, 2, 0, 2, 3]); const LN = 1400, lp = new THREE.InstancedBufferAttribute(new Float32Array(LN * 4), 4), lc = new THREE.InstancedBufferAttribute(new Float32Array(LN * 4), 4); lg.setAttribute('at', lp); lg.setAttribute('hue', lc); lg.instanceCount = 0;
  const lmesh = new THREE.Mesh(lg, new THREE.ShaderMaterial({ uniforms: { t: U.t }, vertexShader: 'attribute vec4 at,hue;varying vec2 f;varying vec4 c;varying float y;void main(){f=position.xz;c=hue;y=at.y;gl_Position=projectionMatrix*viewMatrix*vec4(at.x+position.x*at.w,1.,at.z+position.z*at.w,1.);}', fragmentShader: 'varying vec2 f;varying vec4 c;varying float y;void main(){float d=max(0.,1.-dot(f,f));d*=d;vec3 h=c.rgb*d;gl_FragColor=vec4(h,dot(h,vec3(.3333))*y);}', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false })); lmesh.frustumCulled = false; lsc.add(lmesh);
  G.lights = list => { let n = 0; for (const l of list) { if (n >= LN) break; lp.setXYZW(n, l[0], l[1], l[2], l[6]); lc.setXYZW(n, l[3], l[4], l[5], 1); n++; } lg.instanceCount = n; lp.needsUpdate = lc.needsUpdate = true; gl.setClearColor(0, 0); gl.setRenderTarget(lmRT); gl.clear(); gl.render(lsc, top); gl.setClearColor(0, 1); };
  // Lens: bloom, shallow focus, film color.
  let rt, hf, hf2, b = [], W = 2, H = 2; const pre = fs({ a: { value: null }, z: { value: null }, px: { value: new THREE.Vector2() }, foc: { value: 100 }, rng: { value: 10 }, str: { value: 1 }, nf: { value: new THREE.Vector2(4, 420) } }, 'uniform sampler2D a,z;uniform vec2 px,nf;uniform float foc,rng,str;void main(){vec3 c=vec3(0.);float w=0.,m=0.;for(int i=0;i<4;i++){vec2 o=(vec2(float(i&1),float(i>>1))-.5)*px;vec3 s=min(texture2D(a,q+o).rgb,vec3(14.));float k=1./(1.+max(s.r,max(s.g,s.b))*.15);c+=s*k;w+=k;}float d=texture2D(z,q).r;d=nf.x*nf.y/(nf.y-d*(nf.y-nf.x));float e=(d-foc);float k=clamp((abs(e)-rng)/foc*3.2*str*(foc/d),0.,1.);gl_FragColor=vec4(c/w,e<0.?-k:k);}');
  const mkBok = TAPS => fs({ a: { value: null }, px: { value: new THREE.Vector2() }, R: { value: 9 } }, `uniform sampler2D a;uniform vec2 px;uniform float R;void main(){vec4 c=texture2D(a,q);float cs=abs(c.a)*R,tot=1.;vec3 s=c.rgb;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.283;for(int i=1;i<${TAPS};i++){float f=float(i)/${TAPS}.,rad=sqrt(f)*R,an=float(i)*2.39996+j*.35;vec4 p=texture2D(a,q+vec2(cos(an),sin(an))*px*rad);float z=abs(p.a)*R;if(p.a>c.a)z=min(z,cs*1.6);float m=smoothstep(rad-1.1,rad+.6,z);s+=mix(s/tot,p.rgb,m);tot+=1.;}gl_FragColor=vec4(s/tot,c.a);}`), bokHi = mkBok(56), bokLo = mkBok(18); let bok = bokHi;
  const brt = fs({ a: { value: null }, px: { value: new THREE.Vector2() }, lo: { value: 1 } }, 'uniform sampler2D a;uniform vec2 px;uniform float lo;void main(){vec3 c=(texture2D(a,q+px*vec2(-.5,-.5)).rgb+texture2D(a,q+px*vec2(.5,-.5)).rgb+texture2D(a,q+px*vec2(-.5,.5)).rgb+texture2D(a,q+px*vec2(.5,.5)).rgb)*.25;c=min(c,vec3(9.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(lo,lo*2.2,l),1.);}'), dn = fs({ a: { value: null } }, 'uniform sampler2D a;void main(){gl_FragColor=texture2D(a,q);}');
  const fin = fs({ a: { value: null }, d: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, exp: { value: 1 }, t: U.t, res: { value: new THREE.Vector2() }, fade: G.fade, sat: { value: 1.08 }, blo: { value: 1 } }, `uniform sampler2D a,d,b0,b1,b2;uniform float exp,t,fade,sat,blo;uniform vec2 res;${NOISE}
vec3 film(vec3 x){x*=.92;vec3 a=x*(2.51*x+.03),b=x*(2.43*x+.59)+.14;return clamp(a/b,0.,1.);}
void main(){vec2 e=1.6/res*2.;vec4 h=texture2D(d,q)*.36+(texture2D(d,q+vec2(e.x,e.y)*.7)+texture2D(d,q+vec2(-e.x,e.y)*.7)+texture2D(d,q+vec2(e.x,-e.y)*.7)+texture2D(d,q-vec2(e.x,e.y)*.7))*.16;vec3 c=texture2D(a,q).rgb;c=mix(c,h.rgb,smoothstep(.06,.3,abs(h.a)));c+=(texture2D(b0,q).rgb*.30+texture2D(b1,q).rgb*.26+texture2D(b2,q).rgb*.22)*blo;c*=exp;c=film(c);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c=pow(max(c,0.),vec3(1./2.2));vec2 v=q-.5;c*=1.-dot(v,v)*.62;c+=(h1(q*res+fract(t)*61.)-.5)*.022;gl_FragColor=vec4(c*fade,1.);}`);
  G.fit = (w, h) => { W = Math.max(2, Math.round(w * G.q)); H = Math.max(2, Math.round(h * G.q)); gl.setPixelRatio(1); gl.setSize(W, H, false); [rt, hf, hf2, ...b].forEach(x => x && x.dispose()); rt = new THREE.WebGLRenderTarget(W, H, { type: HF, samples: G.low ? 0 : G.aa == null ? opt.aa == null ? 4 : opt.aa : G.aa, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); const o = { type: HF, depthBuffer: false }; hf = new THREE.WebGLRenderTarget(W >> 1, H >> 1, o); hf2 = hf.clone(); b = [2, 2, 3, 3, 4, 4].map(k => new THREE.WebGLRenderTarget(Math.max(1, W >> k), Math.max(1, H >> k), o)); G.cam.aspect = W / H; G.cam.updateProjectionMatrix(); fin.uniforms.res.value.set(W, H); G.W = W; G.H = H; };
  // tod: 0 sunrise, .3 noon, .62 golden hour, .76 dusk, 1 night
  const mixA = (a, c, k) => a.map((v, i) => v + (c[i] - v) * k); G.time = tod => { let i = 0; while (i < DAY.length - 2 && tod > DAY[i + 1][0]) i++; const a = DAY[i], c = DAY[i + 1], k = Math.max(0, Math.min(1, (tod - a[0]) / (c[0] - a[0]))), e = k * k * (3 - 2 * k), m = j => mixA(a[j], c[j], e); U.sun.value.set(...m(1)).normalize(); [['sunC', 2], ['skyT', 3], ['skyH', 4], ['gnd', 5], ['box', 6], ['haze', 9]].forEach(([n, j]) => { const v = m(j); U[n].value.setRGB(v[0], v[1], v[2], THREE.LinearSRGBColorSpace); }); U.night.value = a[7] + (c[7] - a[7]) * e; fin.uniforms.exp.value = a[8] + (c[8] - a[8]) * e; U.wet.value = a[10] + (c[10] - a[10]) * e; brt.uniforms.lo.value = a[11] + (c[11] - a[11]) * e; G.tod = tod; };
  G.draw = () => {
    gl.setClearColor(new THREE.Color(U.haze.value.r * .5, U.haze.value.g * .5, U.haze.value.b * .5), 1); gl.setRenderTarget(rt); gl.clear(); gl.render(G.scene, G.cam);
    let src = rt.texture; pre.uniforms.a.value = src; pre.uniforms.z.value = rt.depthTexture; pre.uniforms.px.value.set(1 / W, 1 / H); pre.uniforms.foc.value = G.focus; pre.uniforms.rng.value = G.range || G.focus * .06; pre.uniforms.str.value = G.blur; pre.uniforms.nf.value.set(G.cam.near, G.cam.far); pass(pre, hf); bok.uniforms.a.value = hf.texture; bok.uniforms.px.value.set(1 / hf.width, 1 / hf.height); bok.uniforms.R.value = Math.max(3, H / 100); pass(bok, hf2);
    brt.uniforms.a.value = hf2.texture; brt.uniforms.px.value.set(1 / hf.width, 1 / hf.height); pass(brt, b[0]); for (let i = 0; i < 3; i++) { const A = b[i * 2], B = b[i * 2 + 1]; if (i) { dn.uniforms.a.value = b[i * 2 - 2].texture; pass(dn, A); } bl.uniforms.a.value = A.texture; bl.uniforms.d.value.set(1 / A.width, 0); pass(bl, B); bl.uniforms.a.value = B.texture; bl.uniforms.d.value.set(0, 1 / A.height); pass(bl, A); }
    const u = fin.uniforms; u.a.value = src; u.d.value = hf2.texture; u.b0.value = b[0].texture; u.b1.value = b[2].texture; u.b2.value = b[4].texture; pass(fin, null);
  };
  G.setLow = v => { G.low = v; bok = v ? bokLo : bokHi; }; G.lens = fin.uniforms; return G;
}
