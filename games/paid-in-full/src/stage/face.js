// Eyes, brows and mouth, drawn by formula so they stay sharp at any size. fe: 0 calm, 1 terrified.
export const FACE = `float eyeK=0.;if(kind<.5&&O.y>1.545&&O.z>.035&&m.x>.5){float fe=K0.a,bl=step(.975,fract(t*.21+I*.379));vec2 e=vec2(abs(O.x)-.0302,O.y-1.6463);
float w=.0142,hh=mix(.0068,.0088,fe)*(1.-bl*.92),ax=e.x/w,ay=e.y/hh,q2=ax*ax+abs(ay)*(.55+.45*abs(ay))*(1.+ax*ax*.6),pw=max(fwidth(q2),.02);eyeK=1.-smoothstep(1.-pw,1.+pw,q2);
float gx=sin(t*.6+I*3.1)*.0016;vec2 ir=vec2(abs(O.x)-.0298+(O.x>0.?-gx:gx),e.y-.0003);float d=length(ir)/.0060,dw=max(fwidth(d),.03);vec3 ic=mix(vec3(.10,.045,.018),vec3(.13,.17,.16),step(.8,fract(I*.618)));
vec3 ey=mix(vec3(.62,.6,.58),ic*(.7+.6*smoothstep(.4,1.,d)),1.-smoothstep(1.-dw,1.+dw,d));ey=mix(ey,vec3(.006),1.-smoothstep(.46-dw,.46+dw,d));ey*=.55+.45*smoothstep(1.,.1,ay);a0=mix(a0,ey,eyeK);
float la=smoothstep(.0021,.0006,abs(e.y-hh*.96*sqrt(max(0.,1.-ax*ax))-.0004))*step(abs(ax),1.04);a0=mix(a0,vec3(.012,.008,.007),la*.9);float cr=smoothstep(.0016,.0004,abs(e.y-hh*1.45*sqrt(max(0.,1.-ax*ax*.8))-.0012))*step(abs(ax),1.);a0*=1.-.3*cr*(1.-bl);
vec2 b=vec2(abs(O.x)-.0305,O.y-mix(1.6695,1.6748,fe)-(.0305-abs(O.x))*mix(.05,.28,fe));float bw=smoothstep(.0205,.0165,abs(b.x+.001))*smoothstep(mix(.0032,.0014,smoothstep(-.004,.018,b.x)),.0004,abs(b.y+b.x*b.x*6.));a0=mix(a0,K2.rgb*K2.rgb*.55+.004,bw*.85);
float mw=.0205*(1.-.2*fe),mx=O.x/mw,my=O.y-1.5868+.0014*(1.-mx*mx)*(1.-2.*fe),lp=smoothstep(1.08,.86,abs(mx))*smoothstep(.0098,.0066,abs(my+(my<0.?-.001:.0015))+mx*mx*.004);a0=mix(a0,a0*vec3(.86,.5,.5)+vec3(.022,0.,.003),lp*.8);
float op=mix(.0009,.0042,fe);a0=mix(a0,vec3(.03,.006,.006),smoothstep(op+.0005,op-.0003,abs(my))*smoothstep(1.,.88,abs(mx))*.85);a0*=1.-.10*smoothstep(.022,0.,length(vec2(abs(O.x)-.044,O.y-1.612)))*vec3(0.,1.,.9);}
`;
