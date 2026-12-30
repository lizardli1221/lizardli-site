'use strict';

// Standard adult single fares and full-size, non-electric bicycles.
// Keep this table separate from GTFS: several agencies publish racks only in their rider guides.
Object.assign(messages, {
  single: ['Adult one-way fare','成人单程票价','성인 편도 운임','大人片道運賃','Tarifa de ida para adultos'],
  free: ['Free','免费','무료','無料','Gratis'],
  fareSource: ['Fare details','票价说明','운임 안내','運賃の詳細','Ver tarifas'],
  bikeSource: ['Bike policy','携车规定','자전거 이용 안내','自転車の持ち込み規定','Normas para bicicletas'],
  bicycle: ['Standard bicycle','普通自行车','일반 자전거','一般の自転車','Bicicleta convencional'],
  yes: ['Allowed','可携带','허용','可','Permitida'],
  limited: ['Restrictions','有限制','조건부','条件付き','Con condiciones'],
  no: ['No full-size bikes','普通自行车不可带','일반 자전거 불가','通常の自転車は不可','No se admiten'],
  unknown: ['Unconfirmed','待确认','미확인','未確認','Sin confirmar'],
  rack: ['Use the bus bike rack. Space is limited.','使用巴士自行车架，车位有限。','버스 자전거 거치대를 이용하세요. 공간이 한정되어 있습니다.','バスの自転車ラックを利用してください。台数に限りがあります。','Usa el portabicicletas del autobús. Hay plazas limitadas.'],
  inside: ['Use the bike rack inside the bus.','使用车内自行车架。','차내 자전거 거치대를 이용하세요.','車内の自転車ラックを利用してください。','Usa el portabicicletas del interior del autobús.'],
  available: ['Bicycles are accepted when space permits.','有空位时可携带普通自行车。','공간이 있으면 자전거를 실을 수 있습니다.','空きがあれば自転車を載せられます。','Se admiten bicicletas si hay espacio.'],
  onboard: ['Bikes are allowed on trains when space permits.','车内有足够空间时可携车上车。','차내 공간에 여유가 있으면 반입할 수 있습니다.','車内に空きがあれば持ち込めます。','Se permite llevar bicicletas en el tren si hay espacio.'],
  marcBike: ['All trains. Bring two bungee cords and use the marked bike area.','各班次均可。请自备两条弹力绑带，使用指定自行车区。','모든 열차에 반입 가능합니다. 고정용 탄성 끈 2개를 지참하고 지정 구역을 이용하세요.','全列車で利用できます。固定用ゴムひもを2本持参し、指定エリアを利用してください。','En todos los trenes. Lleva dos correas elásticas y usa la zona señalizada.'],
  permit: ['Register in advance for a bike permit. Bikes go in the luggage compartment.','须提前登记并取得许可，自行车放入行李舱。','사전 등록 후 허가증을 받아야 합니다. 자전거는 짐칸에 보관하세요.','事前の登録と許可証が必要です。自転車は荷物室に預けます。','Solicita un permiso con antelación. La bicicleta viaja en el maletero.'],
  folded: ['Only folding bikes in a case are permitted.','仅允许装袋的折叠自行车。','가방에 넣은 접이식 자전거만 가능합니다.','袋に入れた折りたたみ自転車のみ持ち込み可能です。','Solo se admiten bicicletas plegables en una funda.'],
  noRack: ['Express coaches have no bike racks.','快线客车没有自行车架。','급행버스에는 자전거 거치대가 없습니다.','急行バスに自転車ラックはありません。','Los autocares exprés no tienen portabicicletas.'],
  someRack: ['Only on buses with a rack. Check the vehicle before boarding.','仅限配备车架的车辆，请在上车前确认。','거치대가 있는 차량만 가능합니다. 탑승 전에 확인하세요.','ラック付きの車両のみ利用できます。乗車前にご確認ください。','Solo en autobuses con portabicicletas. Compruébalo antes de subir.'],
  askBike: ['Check with the operator before bringing a bike.','携车前请向运营商确认。','자전거 반입은 운영사에 확인하세요.','持ち込み前に事業者にご確認ください。','Consulta al operador antes de llevar una bicicleta.'],
  railFare: ['By distance. Weekends and weekdays after 9:30 pm: $2.25–$2.50.','按距离收费。周末及工作日晚上 9:30 后为 $2.25–$2.50。','거리별 운임입니다. 주말과 평일 오후 9시 30분 이후에는 $2.25–$2.50입니다.','距離制。週末と平日21時30分以降は $2.25–$2.50 です。','Según la distancia. Fines de semana y días laborables después de las 21:30, $2.25–$2.50.'],
  stationsFare: ['Depends on the origin and destination. See the station fare chart.','按上下车站计费，具体金额见车站票价表。','출발역과 도착역에 따라 다릅니다. 역별 운임표를 확인하세요.','乗降駅によって異なります。駅別の運賃表をご確認ください。','Depende de las estaciones de origen y destino. Consulta la tabla de tarifas.'],
  zoneFare: ['Depends on the fare zones traveled.','按乘车分区收费。','이용 구간에 따라 운임이 달라집니다.','乗車ゾーンによって運賃が異なります。','Depende de las zonas recorridas.'],
  loudFare: ['SmarTrip $12 · Exact cash $13','SmarTrip $12 · 现金 $13，需备零钱','SmarTrip $12 · 현금 $13 (거스름돈 없음)','SmarTrip $12 · 現金 $13（お釣りなし）','SmarTrip $12 · Efectivo exacto $13'],
  omniFare: ['SmarTrip only. Local trips within Prince William are free.','仅限 SmarTrip。Prince William 地区内的本地行程免费。','SmarTrip 전용입니다. Prince William 지역 내 이동은 무료입니다.','SmarTrip 専用。Prince William 地域内の利用は無料です。','Solo SmarTrip. Los viajes locales dentro de Prince William son gratuitos.'],
  cashFare: ['Cash on board.','车上使用现金。','차내 결제는 현금만 가능합니다.','車内での支払いは現金のみです。','Pago en efectivo a bordo.'],
  checkFare: ['Check fare','请核对票价','운임 확인','運賃を確認','Consultar tarifa'],
  reviewed: ['Policy check','资料核对日期','확인일','確認日','Última revisión']
});

const farePages = {
  rail:'https://www.wmata.com/pay.html',
  bus:'https://www.wmata.com/pay.html',
  marc:'https://www.mta.maryland.gov/marc-fares',
  vre:'https://www.vre.org/service/fares-and-tickets/',
  rideon:'https://www3.montgomerycountymd.gov/311/SolutionView.aspx?AspxAutoDetectCookieSupport=1&SolutionId=1-3ETS69',
  thebus:'https://www.princegeorgescountymd.gov/departments-offices/public-works-transportation/metro-and-transportation/gopgc/fares-rules',
  fairfax:'https://www.fairfaxcounty.gov/connector/fares-and-policies',
  art:'https://www.arlingtontransit.com/rider-info-fares/fares/',
  dash:'https://www.dashbus.com/free/',
  cue:'https://www.fairfaxva.gov/Services/CUE-Bus',
  commuter:'https://www.mta.maryland.gov/commuterbus-fares',
  loudoun:'https://www.loudoun.gov/2472/Fares',
  omni:'https://www.omniride.com/services/fares/',
  frederick:'https://www.frederickcountymd.gov/105/Transit-Services',
  rta:'https://www.transitrta.com/realtime/',
  vrt:'https://vatransit.org/wp-content/uploads/2022/09/Circuit-Brochure2022-V2-Blue-Green-M-F-final.pdf',
  vango:'https://www.charlescountymd.gov/services/transportation/vango-public-transportation',
  calvert:'https://www.calvertcountymd.gov/DocumentCenter/View/38646/Website-Bus-Fares-2022',
  metro:'https://www.mta.maryland.gov/regular-fares',
  light:'https://www.mta.maryland.gov/regular-fares',
  baltbus:'https://www.mta.maryland.gov/regular-fares',
  ccc:'https://baltimore.org/plan/transportation/how-to-use-baltimores-public-transportation',
  towson:'https://baltcoloop.com/about/',
  annapolis:'https://www.annapolis.gov/194/ADOT-Transit-Fares',
  anne:'https://www.aacounty.org/transportation/transit'
};
const bikePages = {
  rail:'https://www.wmata.com/ride/guides/bikes/bikes-on-rail.html',
  bus:'https://www.wmata.com/ride/guides/bikes/bikes-on-bus.html',
  marc:'https://www.mta.maryland.gov/marcbikes',
  vre:'https://www.vre.org/about/onboard-policies/',
  rideon:'https://www3.montgomerycountymd.gov/311/SolutionView.aspx?AspxAutoDetectCookieSupport=1&SolutionId=1-3ETS3L',
  fairfax:'https://www.fairfaxcounty.gov/connector/node/262',
  art:'https://www.arlingtontransit.com/services/art/',
  dash:'https://www.dashbus.com/bike/',
  cue:'https://www.fairfaxva.gov/Services/CUE-Bus/CUE-Bus-Rider-Rules-Lost-Found-Accessibility',
  commuter:'https://www.mta.maryland.gov/commuter-bus-faqs',
  loudoun:'https://www.loudoun.gov/biking',
  omni:'https://www.omniride.com/services/faqs/',
  frederick:'https://frederickcountymd.gov/m/faq',
  metro:'https://www.mta.maryland.gov/bike',
  light:'https://www.mta.maryland.gov/bike',
  baltbus:'https://www.mta.maryland.gov/bike',
  anne:'https://www.aacounty.org/sites/default/files/2025-08/otcmp_annualreport_2025.pdf#page=48',
  annapolis:'https://www.annapolis.gov/2223/Red-Route'
};

function riderPolicy({key,code,name}) {
  let source=farePages[key];
  let fare=t('checkFare'), note='';
  let bike='yes', rule='rack';
  switch(key) {
    case 'rail':
      fare='$2.25–$6.75'; note='railFare'; rule='onboard';
      break;
    case 'bus':
      fare=['F19','F28','F81','F83'].includes(code)?'$4.80':'$2.25';
      break;
    case 'marc':
      fare=name.startsWith('PENN')?'$6–$13':name.startsWith('CAMDEN')?'$6–$9':'$6–$14';
      note='stationsFare'; rule='marcBike'; bike='limited';
      break;
    case 'vre':
      fare=name.startsWith('Manassas')?'$3.90–$11.05':'$3.90–$13.45';
      note='zoneFare'; rule='onboard';
      break;
    case 'commuter':
      fare='$4–$8'; note='zoneFare'; rule='folded'; bike='no';
      break;
    case 'rideon':
      fare=t('free');
      if(code==='FLASH') rule='inside';
      break;
    case 'fairfax':
      fare='$2.25';
      if(['350','423','427'].includes(code)) fare='$0.55';
      if(['393','394','395','396','598','599','697','698','699','798','835'].includes(code)) fare='$4.80';
      if(code==='798'||code==='598') source='https://www.fairfaxcounty.gov/connector/schedules/'+code;
      break;
    case 'art':
      fare='$2.25';
      break;
    case 'loudoun':
      if(/^[2468]8\d$/.test(code)) {
        fare='$12–$13'; note='loudFare'; bike='limited'; rule='permit';
      } else {
        fare=t('free');
        if(code==='STLCH') {bike='limited';rule='someRack';}
        if(code==='STLHT') {bike='unknown';rule='askBike';}
      }
      break;
    case 'omni':
      if(['60','95','95-SS'].includes(code)) {
        fare=t('free'); bike='limited'; rule='someRack';
      } else if(/^\d{3}/.test(code)&&code!=='972-M') {
        fare='$11'; note='omniFare'; bike='no'; rule='noRack';
      } else {
        fare=t('free');
        if(['972-M','SLC'].includes(code)) {bike='unknown';rule='askBike';}
      }
      break;
    case 'vrt':
      if(name.startsWith('Purcellville')) {
        fare=t('free'); source=farePages.loudoun;
      } else fare='$0.50';
      break;
    case 'calvert':
      fare=name.includes('Shuttle')?'$0.75':'$1.50';
      bike='unknown';rule='askBike';
      break;
    case 'metro': case 'light':
      fare='$2'; rule='onboard';
      break;
    case 'rta': case 'baltbus':
      fare='$2';
      break;
    case 'annapolis':
      if(name.includes('Free Annapolis')) fare=t('free');
      else {fare='$2';note='cashFare';}
      if(name==='State Shuttle') source='https://www.annapolis.gov/365/State-Shuttle';
      break;
    case 'ccc':
      fare=t('free'); bike='limited';rule='someRack';
      break;
    case 'anne':
      fare=t('free'); rule='available';
      break;
    case 'thebus': case 'dash': case 'cue': case 'frederick': case 'vango': case 'towson':
      fare=t('free');
      break;
    default:
      bike='unknown';rule='askBike';
  }
  return {fare,note,bike,rule,source,bikeSource:bikePages[key]};
}

const bicycleIcon='<svg aria-hidden="true" viewBox="0 0 28 22" width="21" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="15" r="4.6"/><circle cx="22" cy="15" r="4.6"/><path d="M6 15l5-9 4 9H6m9 0 5-9h-9M9 3h4m-2 3-1-3m12 12-3-13h4"/></svg>';
function riderRow(route) {
  const p=riderPolicy(route);
  return `<button id="rider" aria-haspopup="dialog">
    <span class="fare"><small>${t('single')}</small><strong>${p.fare}</strong></span>
    <span class="bike ${p.bike}">${bicycleIcon}<span>${t(p.bike)}</span></span>${icon('next',15)}
  </button>`;
}
function showPolicy(route) {
  const p=riderPolicy(route);
  const link=(url,label)=>url?`<a href="${url}" target="_blank" rel="noopener">${t(label)} ↗</a>`:'';
  $('terms').innerHTML=`
    <p class="muted">${escapeText(route.operator)} · ${escapeText(routeTitle(route))}</p>
    <h4>${t('single')} · ${p.fare}</h4>
    ${p.note?`<p>${t(p.note)}</p>`:''}
    ${link(p.source,'fareSource')}
    <h4 class="bike ${p.bike}">${bicycleIcon}${t('bicycle')} · ${t(p.bike)}</h4>
    <p>${t(p.rule)}</p>
    ${link(p.bikeSource,'bikeSource')}
    <p class="muted">${t('reviewed')} · 2026-12-29</p>`;
  $('policy').showModal();
}
document.getElementById('dismiss').onclick=()=>document.getElementById('policy').close();
