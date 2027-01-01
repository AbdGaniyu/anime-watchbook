// Dates, pace, picks, badges and challenges. Plain functions with no page or network, so they are easy to test.
export const GOAL=100,YEAR=2027;
export const hash=s=>[...s].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
export const INKS=['#d92455','#1a74c4','#8440cc','#bd4f12','#0b7f76'];
export const ink=s=>INKS[hash(s)%INKS.length];
export const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export const day=s=>{const[y,m,d]=s.split('-');return new Date(y,m-1,d)};
export const nice=s=>day(s).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
export const slug=t=>t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'t'+hash(t).toString(36);
export const same=(a,b)=>slug(a)===slug(b);
export const total=m=>m<60?Math.round(m)+' min':m<600?(m/60).toFixed(1).replace('.0','')+' h':Math.round(m/60).toLocaleString('en-GB')+' h';
export const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
export const dayNo=d=>Math.floor((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(YEAR,0,1))/864e5)+1; // 1 January is 1

export function pace(count,d){
  const n=dayNo(d);if(n<1)return{phase:'before',days:1-n,due:0,diff:0};
  const due=Math.floor(GOAL*Math.min(n,365)/365);
  return{phase:n>365?'after':'on',day:n,left:Math.max(0,365-n+1),due,diff:count-due};
}

/* title, episodes, about how many minutes each, format, year, genres */
export const PICKS=[['A Silent Voice',1,130,'Film',2016,'Drama|Romance|Slice of Life'],['Your Name',1,107,'Film',2016,'Drama|Romance|Supernatural'],['Spirited Away',1,125,'Film',2001,'Adventure|Fantasy|Supernatural'],['Perfect Blue',1,81,'Film',1997,'Horror|Psychological|Thriller'],['Akira',1,124,'Film',1988,'Action|Horror|Sci-Fi'],['Paprika',1,90,'Film',2006,'Fantasy|Mystery|Sci-Fi'],['Princess Mononoke',1,133,'Film',1997,'Action|Adventure|Fantasy'],['Wolf Children',1,117,'Film',2012,'Drama|Fantasy|Slice of Life'],['Redline',1,102,'Film',2009,'Action|Sci-Fi|Sports'],['Tokyo Godfathers',1,92,'Film',2003,'Comedy|Drama'],['Summer Wars',1,114,'Film',2009,'Comedy|Sci-Fi'],["Howl's Moving Castle",1,119,'Film',2004,'Adventure|Fantasy|Romance'],['My Neighbor Totoro',1,86,'Film',1988,'Adventure|Slice of Life|Supernatural'],['Ghost in the Shell',1,83,'Film',1995,'Action|Mecha|Sci-Fi'],['Millennium Actress',1,87,'Film',2001,'Drama|Fantasy|Romance'],['Suzume',1,122,'Film',2022,'Adventure|Fantasy'],['Look Back',1,58,'Film',2024,'Drama|Slice of Life'],['Promare',1,111,'Film',2019,'Action|Mecha|Sci-Fi'],['The Garden of Words',1,46,'Film',2013,'Drama|Romance|Slice of Life'],['5 Centimeters per Second',1,63,'Film',2007,'Drama|Romance|Slice of Life'],['FLCL',6,25,'Series',2000,'Comedy|Mecha|Sci-Fi'],['Devilman Crybaby',10,25,'Series',2018,'Action|Horror|Supernatural'],['Erased',12,23,'Series',2016,'Mystery|Psychological|Thriller'],['Cyberpunk: Edgerunners',10,25,'Series',2022,'Action|Drama|Sci-Fi'],['Death Parade',12,23,'Series',2015,'Drama|Mystery|Psychological'],['Angel Beats!',13,24,'Series',2010,'Action|Comedy|Drama|Supernatural'],['Ping Pong the Animation',11,23,'Series',2014,'Drama|Psychological|Sports'],['Terror in Resonance',11,23,'Series',2014,'Mystery|Psychological|Thriller'],['Anohana',11,23,'Series',2011,'Drama|Slice of Life|Supernatural'],['Odd Taxi',13,23,'Series',2021,'Drama|Mystery'],['Madoka Magica',12,24,'Series',2011,'Mahou Shoujo|Psychological|Thriller'],['Another',12,24,'Series',2012,'Horror|Mystery|Thriller'],['Vampire in the Garden',5,25,'Series',2022,'Drama|Fantasy'],['Hellsing Ultimate',10,50,'Series',2006,'Action|Horror|Supernatural'],['Pluto',8,60,'Series',2023,'Drama|Mystery|Sci-Fi'],['Kids on the Slope',12,23,'Series',2012,'Drama|Music|Romance'],['Mob Psycho 100',12,24,'Series',2016,'Action|Comedy|Supernatural'],['Bakemonogatari',15,24,'Series',2009,'Mystery|Romance|Supernatural'],['Baccano!',13,24,'Series',2007,'Action|Comedy|Mystery'],['Cowboy Bebop',26,24,'Series',1998,'Action|Adventure|Sci-Fi']]
  .map(([title,eps,mins,fmt,year,g])=>({key:slug(title),title,eps,mins,fmt,year,genres:g.split('|'),cover:''}));

/* ---------- numbers about a list ---------- */
export const byDate=(a,b)=>a.finished<b.finished?-1:a.finished>b.finished?1:String(a.stamped||'')<String(b.stamped||'')?-1:1;
export const watched=list=>list.reduce((a,e)=>a+e.done*(e.mins||24),0); // minutes; 24 stands in when the length isn't known
export function genres(list){const m={};for(const e of list)for(const g of e.genres||[])m[g]=(m[g]||0)+1;return Object.entries(m).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1))}
export const months=f=>Array.from({length:12},(_,i)=>f.filter(e=>+e.finished.slice(5,7)===i+1).length);
export const rated=f=>f.filter(e=>e.rating);
export const favourites=(f,n=3)=>rated(f).sort((a,b)=>b.rating-a.rating||byDate(b,a)).slice(0,n);
export const average=f=>{const r=rated(f);return r.length?(r.reduce((a,e)=>a+e.rating,0)/r.length).toFixed(1).replace('.0',''):''};

const bestDay=f=>Math.max(0,...Object.values(f.reduce((m,e)=>(m[e.finished]=(m[e.finished]||0)+1,m),{})));
function bestSpan(f,len){let best=0;const n=f.map(e=>dayNo(day(e.finished))).sort((a,b)=>a-b);for(let i=0,j=0;j<n.length;j++){while(n[j]-n[i]>=len)i++;best=Math.max(best,j-i+1)}return best}
function weekRun(f){const w=new Set(f.map(e=>Math.floor((dayNo(day(e.finished))-1)/7)));let best=0,run=0;for(let i=0;i<53;i++){run=w.has(i)?run+1:0;best=Math.max(best,run)}return best}
function walk(f,today,fn){const n=f.map(e=>dayNo(day(e.finished))).sort((a,b)=>a-b);let c=0;for(let d=1;d<=Math.min(today,365);d++){while(c<n.length&&n[c]<=d)c++;if(fn(c-Math.floor(GOAL*d/365)))return true}return false}

/* ---------- badges: have(finished, {today, likes}) says how far along someone is ---------- */
const count=(id,name,how,need,mark)=>({id,name,how,need,mark,have:f=>f.length});
export const BADGES=[
  count('b1','First stamp','Finish your first anime',1,'1'),
  count('b10','Ten up','Finish 10',10,'10'),
  count('b25','Quarter card','Finish 25',25,'25'),
  count('b50','Halfway','Finish 50',50,'50'),
  count('b75','Home stretch','Finish 75',75,'75'),
  count('b100','Full card','Finish all 100',100,'100'),
  {id:'triple',name:'Triple feature',how:'Finish 3 in one day',need:3,mark:'×3',have:bestDay},
  {id:'films',name:'Film week',how:'Finish 5 films in 7 days',need:5,mark:'5F',have:f=>bestSpan(f.filter(e=>e.fmt==='Film'),7)},
  {id:'weeks',name:'Every week',how:'Stamp something 8 weeks in a row',need:8,mark:'8W',have:weekRun},
  {id:'haul',name:'Long haul',how:'Finish a series of 50 or more episodes',need:1,mark:'50+',have:f=>f.filter(e=>e.eps>=50).length},
  {id:'old',name:'Time traveller',how:'Finish 5 from before 2000',need:5,mark:"'99",have:f=>f.filter(e=>e.year&&e.year<2000).length},
  {id:'genres',name:'Genre hopper',how:'Cover 10 different genres',need:10,mark:'10G',have:f=>genres(f).length},
  {id:'ahead',name:'Speed run',how:'Get 10 ahead of pace',need:1,mark:'+10',have:(f,x)=>+walk(f,x.today,d=>d>=10)},
  {id:'back',name:'Comeback',how:'Fall 5 behind, then get back on pace',need:1,mark:'↺',have:(f,x)=>{let low=false;return+walk(f,x.today,d=>{if(d<=-5)low=true;return low&&d>=0})}},
  {id:'critic',name:'Critic',how:'Rate 25 anime',need:25,mark:'R25',have:f=>rated(f).length},
  {id:'likes',name:'Crowd pleaser',how:'Get 10 reactions from friends',need:10,mark:'♥10',have:(f,x)=>x.likes},
];
export const badges=(f,x)=>BADGES.map(b=>{const n=Math.min(b.need,b.have(f,x));return{...b,n,got:n>=b.need}});

/* ---------- one challenge a month: have(finished this month, friends' entries) ---------- */
const has=(...g)=>e=>(e.genres||[]).some(x=>g.includes(x)),num=(f,t)=>f.filter(t).length;
export const CHALLENGES=[
  ['Fresh start','Finish one film and one series',2,f=>+f.some(e=>e.fmt==='Film')+ +f.some(e=>e.fmt==='Series')],
  ['Heartstrings','Finish a romance',1,f=>num(f,has('Romance')),1],
  ['Before 2000','Finish something made before 2000',1,f=>num(f,e=>e.year&&e.year<2000),1],
  ['Trust a friend','Finish something a friend rated 8 or higher',1,(f,o)=>num(f,e=>o.some(x=>x.rating>=8&&(x.key===e.key||same(x.title,e.title))))],
  ['Game on','Finish a sports anime',1,f=>num(f,has('Sports')),1],
  ['Film club','Finish 3 films',3,f=>num(f,e=>e.fmt==='Film')],
  ['Big adventure','Finish 2 adventure or fantasy anime',2,f=>num(f,has('Adventure','Fantasy')),1],
  ['The long one','Finish a series of 24 or more episodes',1,f=>num(f,e=>e.eps>=24)],
  ['Slow down','Finish a slice of life',1,f=>num(f,has('Slice of Life')),1],
  ['Lights off','Finish 2 horror, thriller or mystery anime',2,f=>num(f,has('Horror','Thriller','Mystery')),1],
  ['Future shock','Finish 2 sci-fi or mecha anime',2,f=>num(f,has('Sci-Fi','Mecha')),1],
  ['Sprint finish','Finish 4 that take under 2.5 hours each',4,f=>num(f,e=>e.eps&&e.eps*(e.mins||24)<=150)],
].map(([name,how,need,have,tagged])=>({name,how,need,have,tagged:!!tagged}));
export const monthName=i=>['January','February','March','April','May','June','July','August','September','October','November','December'][i];
export function challenge(i,f,others){const c=CHALLENGES[i],m=f.filter(e=>+e.finished.slice(5,7)===i+1),n=Math.min(c.need,c.have(m,others));return{...c,n,done:n>=c.need}}
