/* ---------- images (sprite sheets) ---------- */
/* @if pages */
function bg(p,kind){ if(p&&p.art) return `background-image:url(${p.art});background-size:cover;background-position:center`; if(!p||!p.im) return ""; return `background-image:url(${pgImg(p,kind)});background-size:cover;background-position:center`; }
/* @else */
function bg(p,kind){ // kind t=thumb, l=large
  if(p&&p.art) return `background-image:url(${p.art});background-size:cover;background-position:center`;
  if(!p||!p.im) return "";
  if(kind==="l"){const [sh,i]=p.im[1];const c=i%4,r=Math.floor(i/4);return `background-image:url(img/l${sh}.webp);background-size:400% 300%;background-position:${c/3*100}% ${r/2*100}%`;}
  const [sh,i]=p.im[0];const c=i%8,r=Math.floor(i/8);return `background-image:url(img/t${sh}.webp);background-size:800% 800%;background-position:${c/7*100}% ${r/7*100}%`;
}
/* @endif */

