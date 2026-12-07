// Спільні математичні позначення розрахунку та протоколу.
const mi=s=>`<mi>${s}</mi>`, mn=s=>`<mn>${s}</mn>`, mo=s=>`<mo>${s}</mo>`, row=(...s)=>`<mrow>${s.join('')}</mrow>`;
const sub=(s,t)=>`<msub>${mi(s)}${mi(t)}</msub>`, pow=s=>`<msup>${s}${mn(2)}</msup>`, frac=(a,b)=>`<mfrac>${row(a)}${row(b)}</mfrac>`, root=s=>`<msqrt>${row(s)}</msqrt>`;
const fn=s=>`<mi mathvariant="normal">${s}</mi><mspace width="0.12em"/>`, plus=mo('+'), times=mo('·'), eq=mo('='), approx=mo('≈'), par=s=>row(mo('('),s,mo(')'));
const m=s=>`<math displaystyle="true" xmlns="http://www.w3.org/1998/Math/MathML">${row(s)}</math>`;
const dx=row(mi('Δ'),mi('x')),dy=row(mi('Δ'),mi('y')),Z=mi('Z'),R=mi('R'),I=sub('I','β'),L=sub('L','β'),S=mi('S'),Sl=sub('S','л'),E=mi('E'),E1=sub('E','1'),E2=sub('E','2'),F=mi('Φ'),O=mi('ω'),ca=fn('cos')+mi('α'),cb=fn('cos')+mi('β');
const n=(v,d=6,min=0)=>mn(v.toLocaleString('uk-UA',{maximumFractionDigits:d,minimumFractionDigits:min,useGrouping:false}));
const val=(v,s,d)=>Number.isFinite(v)&&v>0?n(v,d):s;
const sqnum=(v,d)=>pow(v<0?par(n(v,d)):n(v,d));
export const formulas={r:m(R+eq+root(pow(dx)+plus+pow(dy)+plus+pow(Z))),i:m(I+approx+frac(E+times+pow(R),ca)),l:m(L+approx+frac(I,Sl+times+cb)),f:m(F+approx+frac(E1+plus+E2,mn(2))+times+S),o:m(O+approx+frac(F,I))};
export const areaFormula=m(S+eq+`<msubsup>${mo('∫')}${mn(0)}${mi('Y')}</msubsup>`+mo('|')+sub('x','1')+par(mi('y'))+mo('−')+sub('x','2')+par(mi('y'))+mo('|')+fn('d')+mi('y'));
export function substitutions(a,values={}){const {s,v,S:area,E:level}=a;if(!v||!(area>0))return {};const g=s.g;
 return {r:m(R+eq+root(sqnum(v.dx,6)+plus+sqnum(v.dy,6)+plus+sqnum(v.Z,6))),i:m(I+approx+frac(n(level)+times+pow(val(values.r,R,4)),n(v.ca,6))),l:m(L+approx+frac(val(values.i,I,2),n(g.bulb,6)+times+n(v.cb,6))),f:m(F+approx+frac(n(g.E1)+plus+n(g.E2),mn(2))+times+n(area,4,4)),o:m(O+approx+frac(val(values.f,F,2),val(values.i,I,2)))};
}
const xC=sub('x','С'),yC=sub('y','С'),xD=sub('x','Д'),yD=sub('y','Д'),phi=mi('φ'),ell=mi('ℓ'),OD=row(mi('О'),mi('Д'));
export const geometryFormulas=[m(ell+fn('cos')+phi+mo('−')+mi('d')),m(frac(mi('Y'),mn(2))),m(mi('h')+plus+ell+fn('sin')+phi),m(xD+mo('−')+xC),m(yD+mo('−')+yC),m(root(pow(dx)+plus+pow(dy))),m(fn('arctg')+par(frac(OD,Z))),m(frac(Z,R)),m(fn('arccos')+par(cb)),m(frac(dx+fn('sin')+phi+plus+Z+fn('cos')+phi,R))];
// Форматування відомих позначень; решта вмісту подається текстовими вузлами.
export function notation(el,value){el.replaceChildren();for(const part of String(value).split(/(Iβ|Lβ|Sₗ|Sл|Rрул|xД|x[СC]|yД|y[СC])/g)){if(!/^(Iβ|Lβ|Sₗ|Sл|Rрул|xД|x[СC]|yД|y[СC])$/.test(part)){el.append(document.createTextNode(part));continue;}const i=document.createElement('i'),sub=document.createElement('sub');i.textContent=part[0];sub.textContent=part==='Sₗ'?'л':part.slice(1).replace('C','С');el.append(i,sub);}}
