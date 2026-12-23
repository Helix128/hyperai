// The water and the glass blocks of the home page, in GLSL, and the small amount of WebGL they need.

/** The waterline, the three kinds of water, and what is behind a point. */
const COMMON = `
precision highp float;uniform vec2 size;uniform float t,e,A,ph,mode,ma,mb,calm;
float wave(float s){return A*(sin(s*.011+t*.9+ph*5.)+.5*sin(s*.027-t*1.3-ph*3.)+.25*sin(s*.061+t*2.1));}
float sdEdge(vec2 p){return mode<.5?p.y-(e+wave(p.x)):e+wave(p.y)-p.x;}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(0.,1.,57.,58.)+dot(i,vec2(1.,57.)))*4375.85);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
vec3 air(vec2 p,vec2 v){return mix(vec3(.02,.024,.034),vec3(.055,.07,.115),exp(-length((v-vec2(.7,.3))*vec2(1.2,1.6))*2.));}
// silted water: depth gradient and long swells of sediment made of crossed sines, so there is no noise cell to show an edge
vec3 murk(vec2 p,vec2 v){vec3 c=mix(vec3(.135,.115,.052),vec3(.022,.020,.012),smoothstep(0.,1.,v.y));
 vec2 q=p*.0042+vec2(t*.05,-ph*.9);q+=.9*vec2(sin(q.y*1.3+t*.17),sin(q.x*.8-t*.13));q+=.5*vec2(sin(q.y*2.1-t*.21),sin(q.x*1.7+t*.19));
 c*=1.+.17*sin(q.y*2.3+sin(q.x*.9))+.08*sin(q.x*1.6+q.y*1.1-t*.2);float sh=(p.x*.9+p.y*.35)*.008+.6*sin(q.x*.7+q.y*.5);
 c+=vec3(.14,.115,.045)*pow(.5+.5*sin(sh+t*.3),4.)*(1.-v.y)*.45;return c;}
vec3 clear(vec2 p,vec2 v){vec3 c=mix(vec3(.035,.2,.35),vec3(.006,.036,.09),smoothstep(0.,1.,v.y));
 vec2 w=p*.0135+vec2(0.,ph*1.7)+2.6*vec2(n(p*.0045+t*.03),n(p*.0045+9.-t*.025));w+=.9*vec2(sin(w.y*1.3+t*.8),sin(w.x*1.1-t*.6));float ca=pow(1.-abs(sin(w.x)*sin(w.y)),6.);
 float s=(p.x+p.y*.45)*.012;float shaft=pow(.5+.5*sin(s+t*.25+ph),5.)+pow(.5+.5*sin(s*2.25-t*.18),7.)*.5;
 return (c+vec3(.13,.36,.58)*ca*(.22-.16*v.y)+vec3(.12,.3,.45)*shaft*(1.-v.y)*.26)*(1.-.5*calm);}
vec3 mat(float k,vec2 p){vec2 v=p/size;return k<.5?air(p,v):k<1.5?murk(p,v):clear(p,v);}
vec3 water(vec2 p){float d=sdEdge(p);float k=smoothstep(-1.5,1.5,d);return k<=0.?mat(ma,p):k>=1.?mat(mb,p):mix(mat(ma,p),mat(mb,p),k);}
`;

export const WATER = COMMON + `
uniform float ratio,on;void main(){vec2 p=vec2(gl_FragCoord.x,size.y*ratio-gl_FragCoord.y)/ratio;float d=sdEdge(p);vec3 c=water(p);
vec3 tone=(mb>1.5)?vec3(.55,.85,1.):vec3(.82,.74,.42);c+=on*tone*(exp(-d*d/8.)*.8+exp(-d*d/900.)*.18+exp(-abs(d)/90.)*.06);
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/180.;gl_FragColor=vec4(c,1.);}
`;

/** One group of blocks: center `ctr` and size `rad` in px, solid above `cut`, and up to 12 blocks. */
export const GLASS = COMMON + `
uniform vec2 ctr,sq;uniform float rad,cut,dim,sc,al0;uniform vec3 tn;uniform vec4 PA[12],PB[12],PC[12];uniform mat3 VR;uniform int N;uniform sampler2D tx;uniform float words;
// PA: centre and half width; PB: half height, half depth, edge radius, how much it melts into its neighbours; PC: its own turn
float map(vec3 v){vec3 q=VR*v;float d=9.;for(int i=0;i<12;i++){if(i>=N)break;vec4 a=PA[i],b=PB[i],c=PC[i];vec3 o=q-a.xyz;
 o=vec3(c.z*o.x-c.w*o.z,o.y,c.w*o.x+c.z*o.z);o=vec3(c.x*o.x+c.y*o.y,-c.y*o.x+c.x*o.y,o.z);vec3 w=abs(o)-vec3(a.w,b.xy)+b.z;
 float s=length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-b.z;float k=b.w;float m=clamp(.5+.5*(d-s)/k,0.,1.);d=mix(d,s,m)-k*m*(1.-m);}return d;}
void main(){vec2 p=vec2(gl_FragCoord.x,size.y*sc-gl_FragCoord.y)/sc;
 vec2 uv=vec2(p.x-ctr.x,ctr.y-p.y)/rad/sq;float px=1./(rad*sc*min(sq.x,sq.y));if(dot(uv,uv)>4.)discard;
 vec3 q=vec3(uv,1.6),rd=vec3(0.,0.,-1.);float near=9.,s=0.;bool hit=false;
 for(int i=0;i<40;i++){q=vec3(uv,1.6-s);float d=map(q);near=min(near,d);if(d<px*.5){hit=true;break;}s+=d*.95;if(s>3.2)break;}
 float solid=1.-smoothstep(cut-.012,cut+.012,-uv.y);float cov=hit?1.:clamp(1.-near/(px*1.2),0.,1.);vec3 col=vec3(0.);float al=0.;
// the undecided part: a dashed silhouette and a whisper of body
 if(solid<1.){float ang=atan(uv.y,uv.x);float dash=step(.45,fract(ang*rad/19.));float ln=hit?0.:max(clamp(1.-abs(near/px-2.4)/1.6,0.,1.),cov);al=max(ln*dash,hit?.07:0.);col=vec3(.84,.79,1.)*al;}
 if(solid>0.&&cov>0.){vec2 k=vec2(1.,-1.)*.004;vec3 nn=normalize(k.xyy*map(q+k.xyy)+k.yyx*map(q+k.yyx)+k.yxy*map(q+k.yxy)+k.xxx*map(q+k.xxx));
  float thick=max(nn.z,0.);float inMurk=sdEdge(p)>0.?step(.5,mb)*step(mb,1.5):step(.5,ma)*step(ma,1.5);
// the water behind, bent and turned over by the lens; the waterline bends with it
  vec2 bend=p+vec2(-nn.x,nn.y)*rad*(.5+1.3*(1.-thick));vec3 behind=water(bend);float bl=sdEdge(bend);
  behind+=(mb>1.5?vec3(.55,.85,1.):vec3(.82,.74,.42))*exp(-bl*bl/60.)*.55*step(.001,abs(mb-ma));
  vec3 tint=mix(tn,vec3(.72,.57,.2),inMurk);vec3 r=reflect(vec3(0.,0.,-1.),nn);
  vec3 env=mix(vec3(.02,.03,.07),mix(vec3(.2,.42,.72),vec3(.4,.33,.12),inMurk),smoothstep(-.4,.95,r.y));
  env+=vec3(1.)*words*texture2D(tx,vec2(.5+r.x*.36,.56-r.y*.36)).a*.4;
  float fres=pow(1.-thick,2.2);
  vec3 body=behind*(1.+1.1*thick)*mix(vec3(1.),tint*1.55,.72)+tint*(.07+.2*thick*thick);
// light gathered at the far side of the glass, broken by ripples
  float low=max(dot(nn,normalize(vec3(.3,-.75,.5))),0.);vec2 c2=uv*5.+vec2(n(uv*3.+t*.1),n(uv*3.-t*.08))*2.5+ph*2.;float ca=pow(1.-abs(sin(c2.x)*sin(c2.y)),7.);
  body+=tint*(1.25*pow(low,5.)+ca*.28*low)+vec3(.12)*ca*low*low;
  vec3 c=mix(body,env,.06+.8*fres);
  float spec=max(dot(nn,normalize(vec3(-.5,.62,.6))),0.);c+=vec3(.92,.96,1.)*(pow(spec,160.)*.95+pow(spec,14.)*.14);c+=fres*fres*mix(vec3(.5,.78,1.),vec3(.95,.85,.45),inMurk)*.5;
  float a2=cov*solid;col=c*a2+col*(1.-a2);al=a2+al*(1.-a2);}
 col*=mix(1.,.34,dim);col=mix(col,col.ggg*.9,dim*.45);gl_FragColor=vec4(col,al*(1.-dim*.2))*al0;}
`;

export type Uniforms = (name: string) => WebGLUniformLocation | null;

/** A program that covers the canvas with one triangle; returns its uniforms by name. */
export function createProgram(gl: WebGLRenderingContext, fragment: string): Uniforms {
  const program = gl.createProgram()!;
  const sources: [number, string][] = [
    [gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'],
    [gl.FRAGMENT_SHADER, fragment],
  ];
  for (const [type, source] of sources) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`shader: ${gl.getProgramInfoLog(program)}`);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const found = new Map<string, WebGLUniformLocation | null>();
  return (name) => {
    if (!found.has(name)) found.set(name, gl.getUniformLocation(program, name));
    return found.get(name)!;
  };
}
