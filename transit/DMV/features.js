'use strict';
let bikesOnly=false, userDot=null;
const allowed=r=>!bikesOnly||r.bike==='yes';

function setupFeatures(hash) {
  bikesOnly=hash.get('bike')==='1';
  $('bikes').innerHTML=bicycleIcon;
  $('bikes').setAttribute('aria-pressed',bikesOnly);
  $('bikes').onclick=()=>{
    bikesOnly=!bikesOnly;
    $('bikes').setAttribute('aria-pressed',bikesOnly);
    filters();
    draw();
    notify(t(bikesOnly?'bikeOnly':'bikeOff'));
  };
  $('locate').onclick=locate;
  $('feedback').onclick=$('report').onclick=feedback;
  for(const button of document.querySelectorAll('[data-close]')) {
    button.onclick=()=>button.closest('dialog').close();
  }
}

function locate() {
  if(!navigator.geolocation) return notify(t('unavailable'));
  $('locate').disabled=true;
  notify(t('locating'));
  navigator.geolocation.getCurrentPosition(({coords})=>{
    $('locate').disabled=false;
    $('note').textContent='';
    const point=L.latLng(coords.latitude,coords.longitude);
    userDot?.remove();
    userDot=L.layerGroup([
      L.circle(point,{radius:coords.accuracy,stroke:false,fillColor:'#1766de',fillOpacity:.12,interactive:false}),
      L.circleMarker(point,{radius:8,color:'white',weight:3,fillColor:'#1766de',fillOpacity:1,interactive:false})
    ]).addTo(map);
    sheet();
    map.setView(point,16,{animate:false});
    draw();
  },error=>{
    $('locate').disabled=false;
    notify(t(error.code===1?'denied':'unavailable'));
  },{timeout:12000,maximumAge:30000,enableHighAccuracy:true});
}

function feedback() {
  $('sources').parentElement.close();
  const context=['DMV Transit',selected&&[selected.operator,selected.code,routeTitle(selected)].join(' · '),
    place&&[network[place.key].name,place.name].join(' · ')].filter(Boolean).join(' / ');
  $('context').textContent=context;
  $('form').showModal();
  const field=$('comment');
  field.focus();
  $('draft').onclick=()=>{
    field.value=field.value.trim();
    if(!field.reportValidity()) return;
    const params=new URLSearchParams({title:context+' — '+t('feedback'),body:context+'\n\n'+field.value});
    window.open('https://github.com/lizardli1221/lizardli-site/issues/new?'+params,'_blank','noopener,noreferrer');
  };
}

// Fetch only the chosen operator. Keep one decoded schedule in memory.
let cached;
async function timetable(key) {
  if(cached?.key===key) return cached.data;
  const response=await fetch('times/'+key+'.bin?d='+network[key].date);
  if(!response.ok) throw Error('Timetable '+response.status);
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
  const data=await new Response(stream).json();
  cached={key,data};
  return data;
}
function easternNow() {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',
    year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date());
  const p=Object.fromEntries(parts.map(o=>[o.type,o.value]));
  return {date:[p.year,p.month,p.day].join('-'),minute:Number(p.hour)*60+Number(p.minute)};
}
const calendarDay=(date,offset)=>new Date(Date.parse(date)+offset*86400000).toISOString().slice(0,10);
const clockText=minute=>[Math.floor(minute/60),minute%60].map(n=>String(n).padStart(2,'0')).join(':');

function departuresAt(patterns,dir,id,day) {
  const result=[];
  for(const [direction,stops,runs] of patterns) {
    if(direction!==dir) continue;
    stops.forEach((sid,i)=>{
      if(sid!==id||i===stops.length-1) return;
      for(const [mask,values] of runs) {
        const raw=values[i];
        if(raw==null) continue;
        const minutes=raw<0?-raw-1:raw;
        // A service-day departure at 25:00 belongs to the following civil day.
        const service=day-Math.floor(minutes/1440);
        if(service>=0&&(mask & (1<<service))) {
          result.push({minute:minutes%1440,estimated:raw<0,end:stops.at(-1)});
        }
      }
    });
  }
  return result.sort((a,b)=>a.minute-b.minute);
}

let requestId=0;
async function showTimes(route,index) {
  const token=++requestId;
  const pattern=$('tripPattern'), stop=$('boarding'), date=$('day'), runs=$('runs');
  $('lineName').textContent=route.operator+' · '+routeTitle(route);
  pattern.replaceChildren(...Array.from($('pattern').options,o=>new Option(o.text,o.value)));
  pattern.value=index;
  const populate=()=>{
    const v=route.variants[pattern.value];
    stop.replaceChildren(...v.stops.slice(0,-1).map(s=>new Option(s.name,s.id)));
  };
  populate();
  if(boardingStop&&Array.from(stop.options).some(o=>o.value===boardingStop.id)) stop.value=boardingStop.id;
  pattern.disabled=stop.disabled=date.disabled=true;
  pattern.onchange=stop.onchange=date.onchange=null;
  date.value=easternNow().date;
  runs.textContent=t('loadingTimes');
  $('clock').showModal();
  try {
    const table=await timetable(route.key);
    if(token!==requestId) return;
    const patterns=table.routes[route.id.slice(route.key.length+1)];
    date.min=calendarDay(table.first,1);
    date.max=calendarDay(table.first,28);
    if(!patterns||date.value>date.max) throw Error('Expired timetable');
    if(date.value<date.min) date.value=date.min;
    function render() {
      const v=route.variants[pattern.value];
      const day=(Date.parse(date.value)-Date.parse(table.first))/86400000;
      if(!(day>=1&&day<=28)) {runs.textContent=t('timeError');return;}
      const trips=departuresAt(patterns,v.dir,stop.value.slice(route.key.length+1),day);
      const now=easternNow();
      const next=date.value===now.date?trips.findIndex(trip=>trip.minute>=now.minute):-1;
      runs.innerHTML=trips.map(({minute,estimated,end},i)=>{
        const name=network[route.key].stops[end]?.[0]||end;
        return '<div'+(i===next?' class="upcoming"':'')+'><b>'+(estimated?'≈ ':'')+clockText(minute)+
          '</b><span>→ '+escapeText(name)+'</span>'+(i===next?'<strong>'+t('nextRun')+'</strong>':'')+'</div>';
      }).join('')||t('noRuns');
      runs.scrollTop=0;
      const current=runs.querySelector('.upcoming');
      if(current) runs.scrollTop=current.offsetTop;
    }
    pattern.onchange=()=>{populate();render();};
    stop.onchange=date.onchange=render;
    pattern.disabled=stop.disabled=date.disabled=false;
    render();
  } catch {
    runs.textContent=t('timeError');
  }
}

// A fixed page identifier keeps searches, route fragments and location out of the counter.
if(location.hostname==='lizardli.top') {
  document.getElementById('hits').src='https://hitscounter.dev/api/hit?url='+encodeURIComponent('https://lizardli.top/transit/DMV/');
} else {
  document.getElementById('stats').hidden=true;
}
