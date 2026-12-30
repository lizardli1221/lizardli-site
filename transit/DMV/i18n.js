'use strict';
const languages = ['en', 'zh', 'ko', 'ja', 'es'];
const preference = 'dmv-transit.language';
let language = 'en';
try {
  const saved = localStorage.getItem(preference);
  if (languages.includes(saved)) language = saved;
} catch {
  // Browsers may disable storage. The selector still works for this visit.
}

const messages = {
  riderTitle: ['Fares and bikes','票价与自行车','운임 및 자전거','運賃と自転車','Tarifas y bicicletas'],
  map: ['Washington, Baltimore & Annapolis transit map', '华盛顿、巴尔的摩和安纳波利斯公共交通地图', '워싱턴·볼티모어·아나폴리스 대중교통 지도', 'ワシントン・ボルチモア・アナポリスの公共交通マップ','Mapa de transporte de Washington, Baltimore y Annapolis'],
  panel: ['Expand or collapse panel','展开或收起面板','패널 펼치기 또는 접기','パネルを開閉','Expandir o contraer el panel'],
  language: ['Language','语言','언어','言語','Idioma'],
  info: ['Data sources','数据来源','데이터 출처','データ提供元','Fuentes de datos'],
  search: ['Search routes, stops or agencies','搜索线路、站名或运营商','노선, 정류장, 운영사 검색','路線・駅・バス停・事業者を検索','Buscar líneas, paradas u operadores'],
  all: ['All','全部','전체','すべて','Todo'],
  rail: ['Metro & light rail','地铁和轻轨','지하철·경전철','地下鉄・ライトレール','Metro y tren ligero'],
  train: ['Commuter rail','通勤铁路','통근열차','通勤鉄道','Cercanías'],
  bus: ['Bus','公交','버스','バス','Autobús'],
  agency: ['Choose an agency','选择运营商','운영사 선택','事業者を選択','Elegir operador'],
  agencies: ['All agencies','所有运营商','모든 운영사','すべての事業者','Todos los operadores'],
  loading: ['Loading routes…','正在载入线路…','노선 불러오는 중…','路線を読み込み中…','Cargando líneas…'],
  layers: ['All routes','显示全部线路','모든 노선','全路線を表示','Todas las líneas'],
  share: ['Share map','分享地图','지도 공유','地図を共有','Compartir mapa'],
  home: ['Reset view','重置视图','지도 초기화','表示をリセット','Restablecer vista'],
  plus: ['Zoom in','放大','확대','拡大','Acercar'],
  minus: ['Zoom out','缩小','축소','縮小','Alejar'],
  coverage: ['Data and coverage','数据与覆盖范围','데이터 및 서비스 지역','データと対象エリア','Datos y cobertura'],
  close: ['Close','关闭','닫기','閉じる','Cerrar'],
  routeCount: ['{0} routes','{0} 条线路','노선 {0}개','{0} 路線','{0} líneas'],
  stopCount: ['{0} stops','{0} 站','정류장 {0}개','{0} 駅・停留所','{0} paradas'],
  stops: ['Stops','站点','정류장','駅・停留所','Paradas'],
  more: ['Refine your search to see more matches.','结果较多，请输入更完整的名称。','검색어를 더 구체적으로 입력하세요.','検索条件を絞り込んでください。','Afina la búsqueda para ver más coincidencias.'],
  empty: ['No matches. Try another name or clear the filters.','没有匹配的线路或站点。试试其他名称或取消筛选。','검색 결과가 없습니다. 다른 이름으로 검색하거나 필터를 해제하세요.','該当する路線や駅がありません。別の名前を入力するか、絞り込みを解除してください。','No hay resultados. Prueba otro nombre o borra los filtros.'],
  backRoute: ['Back to route','返回线路','노선으로 돌아가기','路線に戻る','Volver a la línea'],
  backList: ['Back to list','返回列表','목록으로 돌아가기','一覧に戻る','Volver a la lista'],
  approx: ['Dashed lines connect stops','虚线为站点连线','점선은 정류장 간 직선','破線は停留所を結ぶ直線','Las líneas discontinuas unen paradas'],
  pattern: ['Direction or branch','选择行驶方向或支线','방향 또는 지선 선택','方向・支線を選択','Sentido o ramal'],
  reverse: ['Reverse direction','切换方向','방향 전환','方向を切り替え','Cambiar de sentido'],
  trip: ['To {0} · {1} · From {2}','往 {0} · {1} · 从 {2} 出发','{0} 방면 · {1} · {2} 출발','{0} 行き · {1} · {2} 発','Hacia {0} · {1} · Desde {2}'],
  serving: ['Routes at this stop','本站线路','이 정류장의 노선','この駅・停留所の路線','Líneas en esta parada'],
  nearby: ['Transfers within 300 m','附近换乘 · 直线距离 300 米内','300m 이내 환승','300 m 以内の乗り換え','Conexiones a menos de 300 m'],
  streetError: ['Some map tiles could not load. Routes remain available.','部分底图未能加载，仍可查看线路。','일부 지도를 불러오지 못했습니다. 노선은 볼 수 있습니다.','地図の一部を読み込めませんでした。路線は表示できます。','Parte del mapa no se pudo cargar. Las líneas siguen disponibles.'],
  changed: ['Service changed. Showing the main route.','班次已更新，显示该线路的主线','운행 정보가 변경되어 기본 노선을 표시합니다.','運行情報が変わったため主な経路を表示しています。','El servicio ha cambiado. Se muestra el recorrido principal.'],
  shown: ['Showing all routes','已显示全部线路','모든 노선 표시 중','全路線を表示中','Se muestran todas las líneas'],
  zoomBus: ['Zoom in to see buses','放大地图可查看公交线路','확대하면 버스 노선이 표시됩니다','拡大するとバス路線が表示されます','Acerca el mapa para ver los autobuses'],
  copied: ['Map link copied','地图链接已复制','지도 링크가 복사되었습니다','地図のリンクをコピーしました','Enlace copiado'],
  copy: ['Copy map link','复制地图链接','지도 링크 복사','地図のリンクをコピー','Copiar enlace del mapa'],
  summary: [
    'Washington, Baltimore and Annapolis · {0} routes and {1} stop records. Includes scheduled service over 28 days from each import date. Zoom in for bus stops.',
    '华盛顿、巴尔的摩和安纳波利斯 · {0} 条线路，{1} 条站点记录。按各数据源导入日起 28 天内的计划班次汇总。放大地图可查看公交站点。',
    '워싱턴·볼티모어·아나폴리스 · 노선 {0}개, 정류장 기록 {1}건. 각 자료를 불러온 날부터 28일간의 운행 계획을 표시합니다. 확대하면 버스 정류장이 보입니다.',
    'ワシントン・ボルチモア・アナポリス · {0} 路線、駅・停留所の登録件数 {1} 件。各データの取得日から28日間の運行予定に基づいています。拡大するとバス停が表示されます。','Washington, Baltimore y Annapolis · {0} líneas y {1} registros de paradas. Se incluyen los servicios previstos para los 28 días a partir de cada importación. Acerca el mapa para ver las paradas de autobús.'],
  data: [
    'Dates below show the latest imports. WMATA and TheBus data come via Mobility Database. Dashed lines connect stops where paths are missing. Transfer distances are straight-line estimates. Check schedules with the operator.',
    '下方列出各数据源的导入日期。WMATA 和 TheBus 数据经 Mobility Database 获取。缺少轨迹时以虚线连接站点。换乘距离按直线计算。当天班次请向运营商核对。',
    '아래 날짜는 데이터 수집일입니다. WMATA와 TheBus 자료는 Mobility Database에서 제공합니다. 경로 정보가 없는 구간은 점선으로 연결하며 환승 거리는 직선 기준입니다. 시간표는 운영사에서 확인하세요.',
    '下記の日付はデータ取得日です。WMATA と TheBus のデータは Mobility Database 経由です。経路情報がない区間は破線で結び、乗り換え距離は直線で計算しています。時刻表は各事業者にご確認ください。','Las fechas indican la última importación. Los datos de WMATA y TheBus proceden de Mobility Database. Si falta el trazado, se unen las paradas con líneas discontinuas. Las distancias de transbordo se calculan en línea recta. Consulta los horarios con el operador.'],
  stale: ['Previous data','沿用旧版','이전 자료','前回のデータ','Datos anteriores'],
  warning: ['Some routes use previous data. See data sources.','部分线路沿用上次数据，详见数据来源','일부 노선은 이전 자료를 사용합니다. 데이터 출처를 확인하세요.','一部の路線は前回のデータを使用しています。提供元をご確認ください。','Algunas líneas usan datos anteriores. Consulta las fuentes.'],
  failed: ['Map unavailable. Check your connection and reload.','无法加载地图，请检查网络并刷新。','지도를 불러올 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.','地図を読み込めません。接続を確認して再読み込みしてください。','No se pudo cargar el mapa. Comprueba la conexión e inténtalo de nuevo.'],
  retry: ['Reload','重新载入','다시 시도','再読み込み','Volver a cargar'],
  R: ['Red Line','红线','레드 라인','レッドライン','Línea roja'],
  B: ['Blue Line','蓝线','블루 라인','ブルーライン','Línea azul'],
  G: ['Green Line','绿线','그린 라인','グリーンライン','Línea verde'],
  Y: ['Yellow Line','黄线','옐로 라인','イエローライン','Línea amarilla'],
  O: ['Orange Line','橙线','오렌지 라인','オレンジライン','Línea naranja'],
  S: ['Silver Line','银线','실버 라인','シルバーライン','Línea plateada']
};
Object.assign(messages,{
  alight:["Get off at", "下车站", "하차 정류장", "降車駅・停留所", "Bajada"],
  anyStop:["Any destination", "所有目的地", "모든 목적지", "すべての行き先", "Cualquier destino"],
  expandRun:["Select a trip for all stop times. ≈ Estimated", "点开班次看各站时刻。≈ 表示估算时间", "편을 선택하면 각 정류장 시각이 표시됩니다. ≈ 추정", "便を選ぶと各停留所の時刻を表示します。≈ 推定", "Abre un viaje para ver todas las paradas. ≈ Estimación"],
  showTrip:["Show trip on map", "在地图上查看此班次", "지도에서 보기", "地図で表示", "Ver en el mapa"],
  arrival:["Arrival", "到站", "도착", "到着", "Llegada"],
  depart:["Departure", "发车", "출발", "出発", "Salida"],
  chooseTrip:["Choose stops & trip", "选站和班次", "정류장과 편 선택", "乗降場所と便を選択", "Elegir paradas y viaje"],
  onlyBoard:["Board only", "仅上车", "승차만", "乗車のみ", "Solo subida"],
  onlyExit:["Exit only", "仅下车", "하차만", "降車のみ", "Solo bajada"],
  retainedTimes:['Saved schedule · Missing times estimated from distance and typical route speed','沿用上次时刻表，缺失时刻按距离和线路典型速度估算','저장된 시간표 · 누락 시각은 거리와 노선 속도로 추정','保存済み時刻表 · 欠落時刻は距離と通常の速度から推定','Horario guardado · Horas faltantes estimadas por distancia y velocidad habitual'],
  directory:['Route directory','线路目录','노선 목록','路線一覧','Directorio de líneas'],

  bikeOnly:["Bikes allowed, including conditional access", "可携带自行车，含有条件允许的线路", "조건부 포함 자전거 허용 노선", "条件付きも含む自転車持ち込み可の路線", "Bicicletas permitidas, incluso con condiciones"],
  bikeOff:['Bike filter off','已关闭自行车筛选','자전거 필터 해제','自転車フィルター解除','Filtro de bicicletas desactivado'],
  locate:['My location','定位当前位置','내 위치','現在地','Mi ubicación'],
  locating:['Finding your location…','正在定位…','위치 확인 중…','現在地を取得中…','Buscando tu ubicación…'],
  denied:['Allow location access in your browser to use this feature.','请在浏览器中允许使用位置。','브라우저에서 위치 권한을 허용하세요.','ブラウザで位置情報を許可してください。','Permite el acceso a tu ubicación en el navegador.'],
  unavailable:['Location unavailable. Try again.','无法定位，请重试。','위치를 확인할 수 없습니다.','現在地を取得できません。','Ubicación no disponible. Inténtalo de nuevo.'],
  feedback:['Corrections & feedback','纠错与反馈','오류 신고 및 의견','訂正・フィードバック','Correcciones y sugerencias'],
  correction:['What should we change?','哪里有误？有什么建议？','무엇을 수정해야 하나요?','修正点やご意見をお聞かせください','¿Qué deberíamos cambiar?'],
  public:['Review and submit on GitHub. A GitHub account is required. Posts are public. Omit personal information.','前往 GitHub 核对并提交，需要登录。提交后内容公开，请勿填写个人信息。','GitHub에 로그인한 후 검토하고 제출하세요. 공개되므로 개인정보는 적지 마세요.','GitHub にログインして確認・投稿してください。公開されるため個人情報は入力しないでください。','Revisa y envía en GitHub. Requiere una cuenta. El mensaje será público. Omite datos personales.'],
  draft:['Review on GitHub ↗','去 GitHub 确认 ↗','GitHub에서 검토 ↗','GitHub で確認 ↗','Revisar en GitHub ↗'],
  timetable:['Timetable','时刻表','시간표','時刻表','Horarios'],
  boarding:['Boarding stop','上车站','탑승 정류장','乗車駅・停留所','Parada de salida'],
  day:['Date','日期','날짜','日付','Fecha'],
  scheduled:["Scheduled · ET", "计划时间 · 美东", "예정 · 미국 동부", "予定 · 米国東部", "Horario · Este"],
  noRuns:["No trips for these stops on this date. Try another stop or date.", "当天没有符合条件的班次，请更换车站或日期。", "이 날짜와 정류장에 해당하는 운행이 없습니다.", "該当する便がありません。日付や駅を変更してください。", "No hay viajes para estas paradas y fecha."],
  timeError:['Timetable unavailable. Please check with the operator.','时刻表暂不可用，请向运营商确认。','시간표를 불러올 수 없습니다. 운송사에 확인하세요.','時刻表を取得できません。運行会社にご確認ください。','Horario no disponible. Consulta al operador.'],
  nextRun:['Next','下一班','다음','次発','Próxima'],
  loadingTimes:['Loading timetable…','正在加载时刻表…','시간표 로딩 중…','時刻表を読み込み中…','Cargando horarios…']
});
function t(key,...args) {
  if (language==='es' && args[0]===1) {
    if (key==='routeCount') return '1 línea';
    if (key==='stopCount') return '1 parada';
  }
  if (language==='en' && args[0]===1) {
    if (key==='routeCount') return '1 route';
    if (key==='stopCount') return '1 stop';
  }
  return messages[key][languages.indexOf(language)].replace(/\{(\d+)\}/g,(_,i)=>args[i]);
}
function translatePage() {
  document.documentElement.lang=language==='zh'?'zh-CN':language;
  document.title=language==='en'?'DMV Transit Map & Schedules | Washington DC, Baltimore & Annapolis':'DMV Transit · '+t('map');
  document.querySelectorAll('[data-text]').forEach(el=>el.textContent=t(el.dataset.text));
  document.querySelectorAll('[data-label]').forEach(el=>{
    el.setAttribute('aria-label',t(el.dataset.label));
    if(el.tagName==='BUTTON') el.title=t(el.dataset.label);
  });
  document.getElementById('search').placeholder=t('search');
  document.getElementById('language').value=language;
}
translatePage();
