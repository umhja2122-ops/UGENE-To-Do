/* مولّد QR مضغوط (وضع البايتات UTF-8، الإصدارات 1-14، مستوى تصحيح L/M/Q/H). بلا مكتبات. */
const QR=(()=>{
  const ECC=[[7,10,15,20,26,18,20,24,30,18,20,24,26,30],[10,16,26,18,24,16,18,22,22,26,30,22,22,24],[13,22,18,26,18,24,18,22,20,24,28,26,24,20],[17,28,22,16,22,28,26,26,24,28,24,28,22,24]];
  const BLK=[[1,1,1,1,1,2,2,2,2,4,4,4,4,4],[1,1,1,2,2,4,4,4,5,5,5,8,9,9],[1,1,2,2,4,4,6,6,8,8,8,10,12,16],[1,1,2,4,4,4,5,6,8,8,11,11,16,16]];
  const FB={L:1,M:0,Q:3,H:2},LV={L:0,M:1,Q:2,H:3};
  const raw=v=>{let r=(16*v+128)*v+64;if(v>=2){const a=Math.floor(v/7)+2;r-=(25*a-10)*a-55;if(v>=7)r-=36}return r};
  const dataCw=(v,l)=>Math.floor(raw(v)/8)-ECC[l][v-1]*BLK[l][v-1];
  const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x}return z};
  const rsDiv=d=>{const r=Array(d).fill(0);r[d-1]=1;let root=1;for(let i=0;i<d;i++){for(let j=0;j<d;j++){r[j]=mul(r[j],root);if(j+1<d)r[j]^=r[j+1]}root=mul(root,2)}return r};
  const rsRem=(data,div)=>{const r=Array(div.length).fill(0);for(const b of data){const f=b^r.shift();r.push(0);div.forEach((c,i)=>r[i]^=mul(c,f))}return r};
  const bit=(x,i)=>((x>>>i)&1)!==0;
  function encode(text,ecl='M'){
    const bytes=[...new TextEncoder().encode(text)],l=LV[ecl];let v=1;
    for(;;v++){if(v>14)throw new Error('النص طويل جداً للملصق');const cc=v<10?8:16;if(4+cc+bytes.length*8<=dataCw(v,l)*8)break}
    const bits=[],put=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push((x>>>i)&1)};
    put(4,4);put(bytes.length,v<10?8:16);bytes.forEach(b=>put(b,8));
    const cap=dataCw(v,l)*8;put(0,Math.min(4,cap-bits.length));while(bits.length%8)bits.push(0);
    const data=[];for(let i=0;i<bits.length;i+=8)data.push(parseInt(bits.slice(i,i+8).join(''),2));
    for(let p=0xEC;data.length<dataCw(v,l);p^=0xEC^0x11)data.push(p);
    // تصحيح الأخطاء والتشابك
    const nb=BLK[l][v-1],el=ECC[l][v-1],rc=Math.floor(raw(v)/8),ns=nb-rc%nb,sl=Math.floor(rc/nb),div=rsDiv(el),blocks=[];
    for(let i=0,k=0;i<nb;i++){const dat=data.slice(k,k+sl-el+(i<ns?0:1));k+=dat.length;const ec=rsRem(dat,div);if(i<ns)dat.push(0);blocks.push(dat.concat(ec))}
    const all=[];for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!==sl-el||j>=ns)all.push(b[i])});
    const n=v*4+17,m=Array.from({length:n},()=>Array(n).fill(false)),fn=Array.from({length:n},()=>Array(n).fill(false));
    const set=(x,y,d)=>{m[y][x]=d;fn[y][x]=true};
    for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
    const finder=(cx,cy)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy)),x=cx+dx,y=cy+dy;if(x>=0&&x<n&&y>=0&&y<n)set(x,y,d!==2&&d!==4)}};
    finder(3,3);finder(n-4,3);finder(3,n-4);
    const al=[];if(v>1){const na=Math.floor(v/7)+2,st=v===32?26:Math.ceil((v*4+4)/(na*2-2))*2;al.push(6);for(let p=n-7;al.length<na;p-=st)al.splice(1,0,p)}
    for(let i=0;i<al.length;i++)for(let j=0;j<al.length;j++){if((i===0&&j===0)||(i===0&&j===al.length-1)||(i===al.length-1&&j===0))continue;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(al[i]+dx,al[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1)}
    const fmt=mask=>{const d=FB[ecl]<<3|mask;let r=d;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const b=(d<<10|r)^0x5412;
      for(let i=0;i<6;i++)set(8,i,bit(b,i));set(8,7,bit(b,6));set(8,8,bit(b,7));set(7,8,bit(b,8));for(let i=9;i<15;i++)set(14-i,8,bit(b,i));
      for(let i=0;i<8;i++)set(n-1-i,8,bit(b,i));for(let i=8;i<15;i++)set(8,n-15+i,bit(b,i));set(8,n-8,true)};
    fmt(0);
    if(v>=7){let r=v;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);const b=v<<12|r;for(let i=0;i<18;i++){const a=n-11+i%3,c=Math.floor(i/3);set(a,c,bit(b,i));set(c,a,bit(b,i))}}
    // وضع البيانات بشكل متعرج
    for(let i=0,right=n-1;right>=1;right-=2){if(right===6)right=5;for(let vert=0;vert<n;vert++)for(let j=0;j<2;j++){const x=right-j,up=((right+1)&2)===0,y=up?n-1-vert:vert;if(!fn[y][x]&&i<all.length*8){m[y][x]=bit(all[i>>>3],7-(i&7));i++}}}
    const MK=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,(x,y)=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,(x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];
    const pen=g=>{let p=0;for(let pass=0;pass<2;pass++)for(let a=0;a<n;a++){let run=1;for(let b=1;b<n;b++){const c=pass?g[b][a]:g[a][b],q=pass?g[b-1][a]:g[a][b-1];if(c===q){run++;if(run===5)p+=3;else if(run>5)p++}else run=1}}
      for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){const c=g[y][x];if(c===g[y][x+1]&&c===g[y+1][x]&&c===g[y+1][x+1])p+=3}
      let d=0;g.forEach(r=>r.forEach(c=>{if(c)d++}));p+=Math.floor(Math.abs(d*20-n*n*10)/(n*n))*10;return p};
    let best=null,bp=1e9,bm=0;
    for(let k=0;k<8;k++){const g=m.map((r,y)=>r.map((c,x)=>fn[y][x]?c:c!==MK[k](x,y)));
      const sv=m.map(r=>r.slice());fmt(k);const f2=m.map((r,y)=>r.map((c,x)=>fn[y][x]?c:g[y][x]));
      for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(fn[y][x])g[y][x]=m[y][x];
      m.forEach((r,y)=>r.forEach((_,x)=>{m[y][x]=sv[y][x]}));const p=pen(g);if(p<bp){bp=p;best=g;bm=k}}
    return best;
  }
  function svg(text,px=160,ecl='M'){
    const g=encode(text,ecl),n=g.length,q=4;let d='';
    g.forEach((r,y)=>{let x=0;while(x<n){if(r[x]){let e=x;while(e<n&&r[e])e++;d+=`M${x+q} ${y+q}h${e-x}v1h${-(e-x)}z`;x=e}else x++}});
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n+2*q} ${n+2*q}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }
  return {encode,svg};
})();
if(typeof module!=='undefined')module.exports=QR;
