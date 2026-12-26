// Puzzle frame geometry. Millimetres. z = 0 is the FRONT face, lying on the print bed.
export const DEF={shape:'rect',w:686,h:508,d:216,thick:7,clear:1,lip:5,border:28,face:3,back:3,led:false,ledW:11,ledD:4,bed:256,margin:6,joint:0.2};
export function plan(o){
  const p={...DEF,...o},e=[],round=p.shape==='round';
  for(const k of['w','h','d','thick','clear','lip','border','face','back','bed','joint','ledW','ledD'])if(!Number.isFinite(p[k])||p[k]<0)e.push(`Check the number for ${k}.`);
  if(e.length)return{p,errors:e};
  const W=round?p.d:p.w,H=round?p.d:p.h;
  const wall=p.border-p.lip-p.clear;                      // solid part beside the puzzle
  const open=[W-2*p.lip,H-2*p.lip],pocket=[W+2*p.clear,H+2*p.clear],outer=[open[0]+2*p.border,open[1]+2*p.border];
  const depth=p.face+p.thick+p.back,use=p.bed-2*p.margin;
  const need=p.led?p.ledW+8:8;
  if(Math.min(W,H)<50)e.push('The puzzle has to be at least 50 mm (2 in) across.');
  if(Math.max(W,H)>1500)e.push('That is bigger than this tool handles (1500 mm, about 59 in).');
  if(p.bed<120)e.push('The printer bed has to be at least 120 mm.');
  if(p.face<1.2)e.push('Make the front at least 1.2 mm thick.');
  if(p.thick<1)e.push('Puzzle plus backing has to be at least 1 mm thick.');
  if(p.lip<2)e.push('The lip has to cover at least 2 mm of the puzzle, or it can fall out the front.');
  if(wall<need)e.push(`Make the border at least ${Math.ceil(need+p.lip+p.clear)} mm wide${p.led?' to leave room for the light channel':''}.`);
  if(p.led&&depth-p.ledD<p.face+1)e.push('The light channel is too deep for this frame.');
  if(open[0]<=10||open[1]<=10)e.push('The lip covers the whole puzzle.');
  if(e.length)return{p,errors:e};
  const tail={len:Math.min(10,wall*.5),a:wall*.38,b:wall*.58},seam=[];
  if(round){const R=outer[0]/2,r=open[0]/2;let n=0;
    if(outer[0]>use){for(n=2;n<40;n++){const a=Math.PI/n;if(2*R*Math.sin(a)+tail.len<=use&&R-r*Math.cos(a)+tail.len<=use)break}
      if(n>=40)e.push('This will not split small enough for that bed.');
      for(let i=0;i<n;i++)seam.push({ang:-Math.PI/2+Math.PI/n+i*2*Math.PI/n})}}
  else{const cuts=S=>{let n=0;while((S/(n+1)+(n?tail.len:0))>use)n++;return n};let nx=cuts(outer[0]),ny=cuts(outer[1]);
    const mk=(S,n,ax)=>{for(let i=1;i<=n;i++)for(const s of[-1,1])seam.push({ax,at:-S/2+S*i/(n+1),s})};
    // a seam may not land in a corner
    for(const[S,n]of[[outer[0],nx],[outer[1],ny]])if(n&&S/(n+1)<p.border+tail.len+6)e.push('The bed is too small for a border that wide.');
    mk(outer[0],nx,'x');mk(outer[1],ny,'y')}
  return{p,errors:e,round,wall,open,pocket,outer,depth,use,tail,seam};
}
export function build(M,q){
  const{Manifold,CrossSection}=M,{p,round,wall,open,pocket,outer,depth,tail,seam}=q,bin=[],t=x=>(bin.push(x),x);
  const seg=Math.max(96,Math.ceil(outer[0]*Math.PI/1.5/4)*4);
  const sh=(s,g=0)=>t(round?CrossSection.circle(s[0]/2+g,seg):CrossSection.square([s[0]+2*g,s[1]+2*g],true));
  const slab=(c,z,h)=>t(t(c.extrude(h)).translate([0,0,z]));
  const ch=Math.min(1.5,p.face/2),E=.01;
  let b=t(Manifold.hull([slab(sh(outer,-ch),0,E),slab(sh(outer),ch,depth-ch)]));
  const cut=[slab(sh(open),-1,depth+2),t(Manifold.hull([slab(sh(open,ch+1),-1,E),slab(sh(open),ch,E)])),slab(sh(pocket),p.face,depth)];
  if(p.led){const mid=(p.lip+p.clear)+wall/2-p.lip; // from puzzle edge to channel centre
    const ps=round?[p.d,p.d]:[p.w,p.h],z=depth-p.ledD;
    cut.push(slab(t(sh(ps,mid+p.ledW/2).subtract(sh(ps,mid-p.ledW/2))),z,p.ledD+1));
    // wire exit, bottom edge, a little off centre so it misses a middle seam
    const off=round?0:outer[0]/2-p.border*2.2,y=-ps[1]/2-mid;
    cut.push(t(t(Manifold.cube([5,wall,p.ledD+1])).translate([off-2.5,y-wall,z])))}
  b=t(b.subtract(t(Manifold.union(cut))));
  if(!seam.length){const r=[b.translate([0,0,0])];bin.forEach(x=>x.delete());return r}
  // seams: a thin zigzag of gap, dovetail inside the solid wall; what is left falls apart into pieces
  const c0=p.lip+p.clear+wall/2,k=p.joint/2+.001,w=p.border,L=tail.len,h0=tail.a/2,h1=tail.b/2;
  const pts=[[0,-5],[0,c0-h0],[L,c0-h1],[L,c0+h1],[0,c0+h0],[0,w+5]]; // [along, across from inner edge]
  const dots=pts.map(v=>t(t(CrossSection.circle(k,8)).translate(v))),rib=[];
  for(let i=0;i+1<dots.length;i++)rib.push(t(CrossSection.hull([dots[i],dots[i+1]])));
  const kerf=slab(t(CrossSection.union(rib)),-1,depth+2),ks=seam.map(s=>{
    if(round){const r=open[0]/2;return t(t(kerf.translate([0,r,0])).rotate([0,0,s.ang*180/Math.PI-90]))}
    if(s.ax==='x'){const m=s.s>0?kerf:t(kerf.mirror([0,1,0]));return t(m.translate([s.at,s.s*open[1]/2,0]))}
    const r0=t(kerf.rotate([0,0,90])),m=s.s<0?r0:t(r0.mirror([1,0,0]));return t(m.translate([s.s*open[0]/2,s.at,0]))});
  const parts=t(b.subtract(t(Manifold.union(ks)))).decompose().filter(x=>x.volume()>50||(x.delete(),false));
  bin.forEach(x=>x.delete());return parts;
}
export function flat(q,m){ // turn a round segment square to the bed, then put it at the origin
  let r=m;if(q.round&&q.seam.length){const b=m.boundingBox(),v=m.getMesh(),n=v.numProp;let x=0,y=0;for(let i=0;i<v.vertProperties.length;i+=n){const a=Math.atan2(v.vertProperties[i+1],v.vertProperties[i]);x+=Math.cos(a);y+=Math.sin(a)}r=m.rotate([0,0,90-Math.atan2(y,x)*180/Math.PI])}
  const b=r.boundingBox(),o=r.translate([-b.min[0],-b.min[1],-b.min[2]]);if(r!==m)r.delete();return o}
export function stl(m){const g=m.getMesh(),n=g.numProp,T=g.triVerts,V=g.vertProperties,c=T.length/3,b=new ArrayBuffer(84+50*c),d=new DataView(b);d.setUint32(80,c,true);
  for(let i=0,o=84;i<c;i++,o+=50){const q=[0,1,2].map(j=>{const a=T[3*i+j]*n;return[V[a],V[a+1],V[a+2]]}),u=[0,1,2].map(j=>q[1][j]-q[0][j]),w=[0,1,2].map(j=>q[2][j]-q[0][j]);
    let N=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...N)||1;[N.map(x=>x/l),...q].flat().forEach((x,j)=>d.setFloat32(o+4*j,x,true))}
  return new Uint8Array(b)}
export function zip(files){ // stored, no compression
  const tb=[...Array(256)].map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n>>>0}),crc=u=>{let c=~0;for(const x of u)c=tb[(c^x)&255]^(c>>>8);return~c>>>0};
  const out=[],cd=[];let off=0;for(const[name,u]of files){const nm=new TextEncoder().encode(name),k=crc(u),h=(sig,cen)=>{const b=new DataView(new ArrayBuffer(cen?46:30));let o=0;const s=v=>{b.setUint16(o,v,true);o+=2},l=v=>{b.setUint32(o,v,true);o+=4};l(sig);if(cen)s(20);s(20);s(0);s(0);s(0);s(33);l(k);l(u.length);l(u.length);s(nm.length);s(0);if(cen){s(0);s(0);s(0);l(0);l(off)}return new Uint8Array(b.buffer)};
    const a=h(0x04034b50,0);cd.push(h(0x02014b50,1),nm);out.push(a,nm,u);off+=a.length+nm.length+u.length}
  const cl=cd.reduce((a,x)=>a+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cl,true);e.setUint32(16,off,true);
  return new Blob([...out,...cd,new Uint8Array(e.buffer)],{type:'application/zip'})}
