'use strict'
const params = new URLSearchParams(location.search)
const tabs = {overview:'widget-2', trends:'graph-up', alerts:'bell', accuracy:'target'}
const pagasa = 'https://www.pagasa.dost.gov.ph/'
const stormUrl = pagasa + 'tropical-cyclone/severe-weather-bulletin'
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let fil = (params.get('lang') || localStorage.language) === 'fil'
let selected = Number(params.get('city') || localStorage.city || 0)
let view = params.get('view') || location.hash.slice(1) || 'overview'
let data, report, version = 0, span = 24, days = 1, layer = 'temperature'
let zoom = 1, dx = 0, dy = 0, drag, terrain, busy = false, pending3D = false
const labels = {
  overview:['Overview','Ngayon'], trends:['Trends','Kasaysayan'], alerts:['Alerts','Mga alerto'],
  accuracy:['Accuracy','Katumpakan'], skip:['Skip to weather','Pumunta sa panahon'],
  temperature:['Temperature','Temperatura'], rain:['Rainfall','Ulan'], wind:['Wind','Hangin'],
  humidity:['Humidity','Halumigmig'], pressure:['Pressure','Presyon'], chance:['Rain chance','Tsansa ng ulan'],
  search:['Search city or province','Hanapin ang lungsod o lalawigan'],
  full:['Expand map','Palakihin ang mapa'], reset:['Reset map','Ibalik ang mapa'],
  in:['Zoom in','Ilapit'], out:['Zoom out','Ilayo'], close:['Close','Isara'],
  sources:['Data sources','Pinagmulan ng datos'], history:['Weather trends','Nakaraang panahon'],
  heavy:['Heavy rain','Malakas na ulan'], windy:['Strong wind','Malakas na hangin'],
  flood:['Flood risk','Panganib ng baha'], cyclone:['Tropical cyclones','Mga bagyo'],
  clear:['Clear sky','Maaliwalas'], partly:['Partly cloudy','Bahagyang maulap'],
  cloudy:['Cloudy','Maulap'], overcast:['Overcast','Makulimlim'], drizzle:['Drizzle','Ambon'],
  showers:['Rain showers','Pabugso-bugsong ulan'], fog:['Fog','Mahamog'],
  storm:['Thunderstorms','Pagkulog at pagkidlat'], wet:['Rain','Umuulan']
}

// Select one element on the page.
function $(query) { return document.querySelector(query) }

// Choose the active language.
function tr(en, tl) { return fil ? tl : en }

// Look up a short interface label.
function t(key) { return tr(...labels[key]) }

// Use one local icon set for buttons and readings.
function icon(name) { return `<svg class="icon" aria-hidden="true"><use href="assets/icons.svg#${name}"/></svg>` }

// Give an icon button a readable name.
function control(id, name, key=id) {
  const el = $('#'+id)
  el.innerHTML = icon(name)
  el.title = t(key)
  el.setAttribute('aria-label', t(key))
}

// Always format dates in Philippine time, even for visitors abroad.
function format(date, options) {
  return new Intl.DateTimeFormat(fil?'fil-PH':'en-PH', {timeZone:'Asia/Manila', ...options}).format(new Date(date))
}

// Label an hourly bucket relative to the last whole hour.
function hour(offset, day=false) {
  const time = Math.floor(Date.parse(report.time)/3600000)*3600000 + offset*3600000
  return format(time, {hour:'numeric', hour12:true, ...(day?{weekday:'short'}:{})}).replace(/\s+(AM|PM)/i,' $1')
}

// Flag old readings even if the scheduler has stopped entirely.
function stale(time) { return !time || Math.abs(Date.now()-Date.parse(time)) > 3*3600000 }

// Translate a WMO condition code and choose its matching day or night symbol.
function condition(code, day) {
  const phase = day ? 'day' : 'night'
  if (code === 0) return ['clear','clear-'+phase]
  if (code <= 2) return ['partly','partly-cloudy-'+phase]
  if (code === 3) return ['overcast','overcast']
  if (code < 50) return ['fog','fog']
  if (code < 60) return ['drizzle','drizzle']
  if (code < 80) return ['wet','rain']
  if (code < 95) return ['showers','rain']
  return ['storm','thunderstorms']
}

// Show a static symbol so reduced motion works in every browser.
function symbol(code, day) {
  const [key,file] = condition(code, day)
  return `<img width="36" height="36" loading="lazy" alt="${t(key)}" src="assets/${file}.svg">`
}

// Show current readings and the actual valid time.
function readings() {
  const p = data.places[selected]
  const [temp, feel, humidity, code, wind, pressure, day] = report.current
  const date = format(report.time, {weekday:'long',month:'short',day:'numeric'})
  const time = format(report.time, {hour:'numeric',minute:'2-digit',hour12:true})
  $('#reading').innerHTML = `<h1>${icon('map-point')}${p.city}<span>, ${p.province}</span></h1>
    <div class="date">${date} · ${time} PHT</div>
    <div class="temp">${Math.round(temp)}<span>°C</span></div>
    <div class="condition">${symbol(code,day)}${t(condition(code,day)[0])}</div>
    <div class="feels">${tr('Feels like','Parang')} ${Math.round(feel)}°C</div>`
  const metrics = [['cloud-rain','rain',report.past.at(-1)[1].toFixed(1),'mm'],
    ['waterdrop','humidity',humidity,'%'],['wind','wind',Math.round(wind),'km/h'],
    ['speedometer-middle','pressure',Math.round(pressure),'hPa']]
  let html = ''
  for (const [image,key,v,unit] of metrics)
    html += `<div><span>${icon(image)}${t(key)}</span><b>${v}<small>${unit}</small></b></div>`
  $('#details').innerHTML = html
}

// Build a smooth curve with no overshoot between adjacent readings.
function plot(values, color, id, bars=false) {
  const min = Math.min(...values), max = Math.max(...values)
  const middle = (min+max)/2, spread = Math.max(3,max-min)
  const width = 800/values.length
  const radius=4*800/Math.max(260,$('#panel').clientWidth-40)
  let path = '', dots = '', guides = ''
  for (const [i,val] of values.entries()) {
    const x = (i+.5)*width
    const y = 51-(val-middle)/spread*64
    if (bars) {
      dots += `<rect x="${x-width*.18}" y="${98-val/(max||1)*84}" width="${width*.36}" height="${val/(max||1)*84}" rx="4" fill="${color}"/>`
      continue
    }
    const prev = values[i-1]
    const py = 51-(prev-middle)/spread*64
    path += i ? ` C${x-width*.5} ${py} ${x-width*.5} ${y} ${x} ${y}` : `M${x} ${y}`
    guides += `<path d="M${x} 0V108" stroke="#ffffff17" stroke-dasharray="3 5"/>`
    dots += `<ellipse cx="${x}" cy="${y}" rx="${radius}" ry="${id==='hist'?8:5}" vector-effect="non-scaling-stroke" fill="#14202e" stroke="${color}" stroke-width="2.5"/>`
  }
  return `<svg class="plot" viewBox="0 0 800 110" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".32"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${guides}${bars?'':`<path d="${path} V110 H${width/2} Z" fill="url(#${id})"/><path d="${path}" stroke="${color}" stroke-width="2.5" vector-effect="non-scaling-stroke" fill="none"/>`}${dots}</svg>`
}

// Make a compact switch for choosing a forecast or history length.
function switcher(options, active) {
  let html = '<div class="t-tabs"><span class="t-tabs-pill"></span>'
  for (const [v,label] of options) html += `<button class="t-tab" data-span="${v}" aria-pressed="${v===active}">${label}</button>`
  return html+'</div>'
}

// Position the sliding selection without animating initial layout.
function movePill(animate=false) {
  const tab = $('.t-tab[aria-pressed=true]'), pill = $('.t-tabs-pill')
  if (!tab) return
  if (!animate) pill.style.transition='none'
  pill.style.transform = 'translateX('+tab.offsetLeft+'px)'
  pill.style.width = tab.offsetWidth+'px'
  if (!animate) { void pill.offsetWidth; pill.style.transition='' }
}

// Render the temperature and hourly chance of rain on a shared time axis.
function outlook() {
  const count = $('#panel').clientWidth < 490 ? 6 : 8
  let times='', temps='', rain='', values=[]
  for (let i=0; i<count; i++) {
    const n = (i+1)*span/count
    const [temp,chance,code,day] = report.hours[n-1]
    values.push(temp)
    times += `<div>${hour(n,span>24)}${symbol(code,day)}</div>`
    temps += `<b>${temp.toFixed(1)}°</b>`
    rain += `<span>${icon('waterdrop')}${chance}%</span>`
  }
  return `<div class="forecast">
    <div class="forecast-times">${times}</div><div class="degrees">${temps}</div>
    ${plot(values,'#ffbe58','warm')}
    <div class="rain">${rain}</div></div>
    <div class="panel-end"><span>${icon('cpu')}${tr('ML forecast','Taya ng modelo')}</span>
    <button id="hourly">${tr('View all hours','Bawat oras')}${icon('alt-arrow-right')}</button></div>`
}

// Group the previous seven days into complete 24-hour windows.
function trends() {
  const n = days===1 ? 6 : 7, size = days===1 ? 4 : 24
  const temps=[], rain=[]
  let times='', tvals='', rvals=''
  for(let i=0; i<n; i++) {
    const start=168-n*size+i*size
    let total=0, temp=0
    for(const [v,r] of report.past.slice(start,start+size)) { temp+=v; total+=r }
    temps.push(temp/size)
    rain.push(total)
    const end = start+size-168
    times+=`<span>${days===1?hour(end):format(Date.parse(report.time)+end*3600000,{weekday:'short'})}</span>`
    tvals+=`<b>${(temp/size).toFixed(1)}°</b>`
    rvals+=`<b>${total.toFixed(1)}</b>`
  }
  return `<div class="history"><p>${tr('Mean temperature','Karaniwang temperatura')} (°C)</p>
    <div>${tvals}</div>${plot(temps,'#ffbe58','hist')}<p>${t('rain')} (mm)</p>
    <div>${rvals}</div>${plot(rain,'#67caff','rain',true)}<div>${times}</div>
    <small>${tr('GFS estimates, grouped by','Mga pagtataya ng GFS, kada')} ${size} ${tr('hours ending at the time shown','oras hanggang sa nakasaad na oras')}</small></div>`
}

// Check each local indicator and separate it from national cyclone status.
function alerts() {
  let html = '', count = 0
  const old = stale(report.time)
  const signals = [['rain','heavy',10,'mm/h'],['wind','windy',40,'km/h'],['flood','flood',60,'mm/24h']]
  for (const [key,name,limit,unit] of signals) {
    const v = report.alerts[key], high = v>=limit
    if (high && !old) count++
    const status = old ? tr('Outdated','Luma na') : high ? tr('Elevated','Mataas') : tr('Below threshold','Di umabot sa limitasyon')
    html+=`<div class="signal"><b>${t(name)}</b><span>${v} ${unit}</span><strong class="${old||high?'warning':''}">${status}</strong></div>`
  }
  const state = stale(data.health.updated)?'unknown':data.health.cyclone
  if (state==='bulletin') count++
  const text = state==='none'?tr('No active cyclone in PAR','Walang aktibong bagyo sa PAR'):
    state==='bulletin'?tr('Check active bulletin','Tingnan ang babala'):tr('Status unavailable','Walang bagong ulat')
  html+=`<a class="signal" href="${stormUrl}"><b>${t('cyclone')}</b><strong class="${state==='none'?'':'warning'}">${text} ${icon("arrow-right-up")}</strong></a>`
  return {count,html:html+`<p class="note">${tr('Local checks for the next 24 hours flag rain ≥10 mm/h, wind ≥40 km/h or ≥60 mm of rain in a day. Rain alone cannot predict flooding. Check PAGASA for typhoon warnings.','Sa susunod na 24 oras, may alerto sa ulan na ≥10 mm/oras, hangin na ≥40 km/oras o ulan na ≥60 mm sa isang araw. Kulang ang datos ng ulan para matiyak ang pagbaha. Tingnan ang PAGASA para sa mga babala.')}</p>`}
}

// Compare paired errors at each lead time instead of reporting a misleading percentage.
function accuracy() {
  let rows=''
  for (const m of data.scores) rows+=`<tr><th>${m.hours}h</th><td>${m.mae.toFixed(2)}°</td><td>${m.baseMae.toFixed(2)}°</td><td>${m.brier.toFixed(3)}</td><td>${m.baseBrier.toFixed(3)}</td></tr>`
  return `<table><thead><tr><th></th><th colspan="2">${tr('Temp. error','Agwat ng temperatura')} (°C)</th><th colspan="2">${tr('Rain','Ulan')} · Brier</th></tr>
    <tr><th>${tr('Lead','Oras')}</th><th>ML</th><th>Base</th><th>ML</th><th>Base</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note">${tr('Lower scores are better. The baseline repeats the weather at forecast time. Tested against ERA5 estimates in 10 Philippine cities, July–September 2026.','Mas mabuti ang mababang marka. Inuulit ng batayan ang lagay ng panahon sa oras ng pagtaya. Sinuri gamit ang ERA5 sa 10 lungsod, Hulyo–Setyembre 2026.')}</p>
    <button id="method">${tr('How we tested','Paraan ng pagsusuri')}${icon('alt-arrow-right')}</button>`
}

// Render the chosen panel, keeping the national map available for comparison.
function panels() {
  if (!Object.hasOwn(tabs,view)) view='overview'
  const signals=alerts()
  let links=''
  for (const [id,name] of Object.entries(tabs))
    links+=`<a href="?view=${id}" ${id===view?'aria-current="page"':''}>${icon(name)}${t(id)}${id==='alerts'&&signals.count?`<em>${signals.count}</em>`:''}</a>`
  $('nav').innerHTML=links
  let heading = t(view), buttons='', body
  if (view==='overview') {
    heading = tr('Hourly forecast','Taya bawat oras')
    buttons=switcher([[24,'24h'],[48,'48h'],[72,'72h']],span)
    body=outlook()
  } else if (view==='trends') {
    heading=t('history')
    buttons=switcher([[1,'24h'],[7,tr('7 days','7 araw')]], days)
    body=trends()
  } else if(view==='accuracy') {
    heading=tr('Model accuracy','Katumpakan ng modelo')
    body=accuracy()
  } else {
    heading=tr('Weather alerts','Mga alerto sa panahon')
    body=signals.html
  }
  $('#panel').innerHTML=`<div class="panel-head"><h2>${heading}</h2>${buttons}</div><div id="chart">${body}</div>`
  movePill()
}

// Explain data sources, indicators and limitations in both languages.
function sources() {
  return `<p><a href="https://open-meteo.com/">Open-Meteo</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>
  <p>${tr('Current and past values are GFS estimates for each place. Rainfall covers the last complete hour. Symbols show GFS conditions. Our model adjusts forecast temperatures and estimates the chance of at least 0.1 mm of rain each hour.','Mga tantiya ng GFS ang kasalukuyan at nakaraang datos sa bawat lugar. Sakop ng ulan ang huling buong oras. Mula sa GFS ang mga simbolo. Inaayos ng modelo ang temperatura at tinataya ang tsansa ng hindi bababa sa 0.1 mm ng ulan bawat oras.')}</p>
  <p><a href="${stormUrl}">PAGASA</a> · ${tr('National tropical cyclone bulletin. Always check official warnings directly.','Pambansang ulat ng bagyo. Laging tingnan ang opisyal na mga babala.')}</p>
  <p><a href="https://registry.opendata.aws/terrain-tiles/">Mapzen</a> · USGS SRTM/GMTED2010 · NOAA ETOPO1. ${tr('Height is exaggerated in 3D.','Pinalaki ang taas ng lupa sa 3D.')}</p>
  <p>Solar · 480 Design (CC BY 4.0) · <a href="assets/MIT.txt">Meteocons · Bas Milius</a> · <a href="assets/OFL.txt">Host Grotesk</a> · ${tr('Mayon illustration','Larawan ng Mayon')} · OpenAI</p>`
}

// Show full hourly readings or context without crowding the chart.
function dialog(title,body) {
  $('dialog h2').textContent=title
  $('#content').innerHTML=body
  $('dialog').showModal()
  $('#content').scrollTop=0
}

// Handle the forecast range and detailed readings.
function panelAction(event) {
  const button=event.target.closest('button')
  if (!button) return
  if (button.dataset.span) {
    if (view==='overview') span=Number(button.dataset.span)
    else days=Number(button.dataset.span)
    for (const b of document.querySelectorAll('.t-tab')) b.setAttribute('aria-pressed', b===button)
    movePill(true)
    $('#chart').innerHTML=view==='overview'?outlook():trends()
    animatePanel()
  } else if(button.id==='hourly') {
    let html=`<table><thead><tr><th>PHT</th><th>°C</th><th>${t('chance')}</th><th>${tr('Sky','Langit')}</th></tr></thead><tbody>`
    for (let i=0;i<span;i++) {
      const [temp,chance,code,day]=report.hours[i]
      html+=`<tr><th>${hour(i+1,true)}</th><td>${temp.toFixed(1)}°</td><td>${chance}%</td><td>${symbol(code,day)}</td></tr>`
    }
    dialog(data.places[selected].city+' · '+span+'h',html+'</tbody></table>')
  } else if (button.id==='method') {
    dialog(t('accuracy'),`<p>${tr('We trained linear temperature corrections and logistic rain models on archived GFS forecasts paired with ERA5 reanalysis, October 2025 to June 2026.','Sinanay ang mga modelo ng temperatura at ulan gamit ang mga taya ng GFS at datos ng ERA5 mula Oktubre 2025 hanggang Hunyo 2026.')}</p>
    <p>${tr('These scores cover fixed leads of 24, 48 and 72 hours. The live chart applies each model to its whole day. Scores compare with gridded estimates, not station readings. Results outside these cities can differ.','Para sa 24, 48 at 72 oras ang mga marka. Ginagamit ang bawat modelo sa buong araw nito. Batay ang pagsusuri sa tantiya ng ERA5, hindi sa sukat sa estasyon. Maaaring iba ang resulta sa ibang lugar.')}</p>
    <p>${tr('Temperature uses mean absolute error. Brier is the mean squared difference between rain probability and whether at least 0.1 mm fell that hour (1 or 0). The baseline did better on temperature.','Ginagamit ang karaniwang laki ng mali sa temperatura. Para sa Brier, kinukuha ang parisukat ng diperensiya ng tsansa ng ulan at ng aktuwal na kinalabasan (1 kung umulan ng 0.1 mm o higit pa, 0 kung hindi), saka kinukuha ang average. Mas tumpak ang batayan sa temperatura.')}</p>
    <p>${data.sites.join(' · ')}</p>`)
  }
}

// Convert a latitude and longitude into Mapzen tile coordinates.
function project(lat,lon) {
  return [(Number(lon)+180)*128/360-103,64-Math.asinh(Math.tan(lat*Math.PI/180))*64/Math.PI-55]
}

// Return the current value for a map label.
function measurement(p) {
  const c=p.current
  return {temperature:Math.round(c[0])+'°',humidity:c[2]+'%',rain:p.rain.toFixed(1)+' mm',
    wind:Math.round(c[4])+' km/h',pressure:Math.round(c[5])+' hPa'}[layer]
}

// Position labels from the same Mercator transform as the terrain.
function drawMap() {
  if (!data || !report) return
  const map=$('#map'), w=map.clientWidth, h=map.clientHeight
  const tilt=terrain?.tilt||1
  const unit=Math.min(h/(6.28*tilt),w/4.35)*zoom
  const [cx,cy]=project(12.9,122.1)
  const left=w/2-cx*unit+dx, top=h/2-cy*unit*tilt+dy
  const image=terrain?.canvas || $('#relief')
  Object.assign(image.style,{width:unit*9+'px',height:unit*9*tilt+'px',left:left+'px',top:top+'px'})
  const boxes=[[0,0,175,70],[w-165,0,w,70],[w-70,h-182,w,h],[0,h-28,146,h]]
  let html=''
  const ids=new Set([selected,0,1,2,3,4,6,7,11,9,10,5,8,12,...data.places.keys()])
  for (const id of ids) {
    if (id!==selected && zoom<1.3 && (id>12 || boxes.length>=(w<480?18:22))) continue
    const p=data.places[id]
    if (!p.current || (id!==selected && stale(p.time))) continue
    const [u,v]=project(p.lat,p.lon)
    const x=left+u*unit, y=top+v*unit*tilt
    if(x<0||x>w||y<0||y>h) continue
    const name=p.city.replace(/ City$/,'')
    const value=measurement(p)
    const length=Math.max(76,Math.max(name.length*7.4,value.length*8+28)+18)
    const west=x<w*.49
    const sideways=[x+(west?-length-12:12),y-26]
    const mid=Math.max(6,Math.min(w-length-6,x-length/2))
    const up=[mid,y-60], down=[mid,y+9]
    const choices=w>490&&zoom===1?[sideways,up,down]:[up,down,sideways]
    let slot
    for(const [sx,sy] of choices) {
      if(sx<4||sx+length>w-4||sy<4||sy+52>h-4) continue
      let overlaps=false
      for(const [a,b,c,d] of boxes)
        if(sx<c+4&&sx+length>a-4&&sy<d+4&&sy+52>b-4) overlaps=true
      if(!overlaps) {slot=[sx,sy];break}
    }
    if(!slot && id!==selected) continue
    const [x0,y0]=slot||[mid,Math.min(h-58,Math.max(76,y-60))]
    boxes.push([x0,y0,x0+length,y0+52],[x-4,y-4,x+4,y+4])
    html+=`<button class="pin" data-city="${id}" aria-pressed="${id===selected}" style="top:${y0}px;left:${x0}px;width:${length}px">
      <span>${name}</span><b>${symbol(p.current[3],p.current[6])}${value}</b><i style="left:${x-x0}px;top:${y-y0}px"></i></button>`
  }
  const focus=$('#places :focus')?.dataset.city
  $('#places').innerHTML=html
  if(focus) $('#places [data-city="'+focus+'"]')?.focus({preventScroll:true})
  let sea=''
  for(const [name,lat,lon] of [['West Philippine Sea',14.3,116.7],['Philippine Sea',15.5,127.2],['Sulu Sea',8,119.6]]) {
    const [u,v]=project(lat,lon)
    const x=left+u*unit, y=top+v*unit*tilt
    if(x<54||x>w-54||y<36||y>h-36) continue
    let covered=false
    for(const [a,b,c,d] of boxes)
      if(x-50<c&&x+50>a&&y-20<d&&y+20>b) covered=true
    if(covered) continue
    sea+=`<span style="left:${x}px;top:${y}px">${name}</span>`
  }
  $('#labels').innerHTML=sea
  $('#out').disabled=zoom<=1
  $('#in').disabled=zoom>=5
}

// Keep the selected city in view at high zoom.
function centerMap() {
  dx=dy=0
  const tilt=terrain?.tilt||1, map=$('#map'), p=data?.places[selected]
  if(!p) return
  const unit=Math.min(map.clientHeight/(6.28*tilt),map.clientWidth/4.35)*zoom
  const [cx,cy]=project(12.9,122.1)
  const [u,v]=project(p.lat,p.lon)
  if(zoom>1) {
    dx=(cx-u)*unit
    dy=(cy-v)*unit*tilt
  } else {
    const y=map.clientHeight/2+(v-cy)*unit*tilt
    dy=gsap.utils.clamp(84,map.clientHeight-40,y)-y
  }
  drawMap()
}

// Change the scale without moving the map outside its bounds.
function scaleMap(factor) {
  zoom=gsap.utils.clamp(1,5,zoom*factor)
  $('#atlas').classList.toggle('draggable',zoom>1)
  centerMap()
}

// Return to the flat map if the device loses GPU support.
function flatMap() {
  pending3D=false
  terrain?.dispose()
  terrain=null
  $('#relief').hidden=false
  $('#flat').setAttribute('aria-pressed','true')
  $('#depth').setAttribute('aria-pressed','false')
  centerMap()
}

// Load the optional WebGL module only after the visitor requests it.
async function depthMap() {
  if (busy || terrain) return
  busy=pending3D=true
  $('#depth').disabled=true
  $('#depth').setAttribute('aria-busy','true')
  $('#depth').textContent='…'
  $('#depth').setAttribute('aria-label',tr('Loading 3D terrain','Inihahanda ang 3D na mapa'))
  try {
    const module=await import('./terrain.js')
    if(!pending3D) return
    const scene=await module.createTerrain(flatMap)
    if(!pending3D) { scene.dispose(); return }
    terrain=scene
    $('#atlas').prepend(terrain.canvas)
    $('#relief').hidden=true
    $('#flat').setAttribute('aria-pressed','false')
    $('#depth').setAttribute('aria-pressed','true')
    centerMap()
  } catch {
    if(!pending3D) return
    flatMap()
    dialog('3D',tr('3D terrain needs WebGL 2. The 2D map is still available.','Kailangan ng WebGL 2 para sa 3D. Maaari pa ring gamitin ang 2D.'))
  } finally {
    $('#depth').disabled=false
    $('#depth').removeAttribute('aria-busy')
    $('#depth').removeAttribute('aria-label')
    $('#depth').textContent='3D'
    busy=pending3D=false
  }
}

// Keep full-screen keyboard navigation inside the expanded map.
function expandMap() {
  const full=$('#map').classList.toggle('expanded')
  for(const item of document.querySelectorAll('header,footer,.column,#message,.skip')) item.inert=full
  document.body.classList.toggle('locked',full)
  control('expand',full?'close':'full-screen',full?'close':'full')
  centerMap()
  $('#expand').focus()
}

// Start panning only on an enlarged map.
function startDrag(e) {
  if (zoom<=1 || e.target.closest('button')) return
  drag={x:e.clientX-dx,y:e.clientY-dy}
  $('#atlas').setPointerCapture(e.pointerId)
}

// Move the enlarged map while leaving part of the country in view.
function moveDrag(e) {
  if(!drag) return
  const map=$('#map')
  const extent=Math.min(map.clientHeight,map.clientWidth)*zoom*.46
  dx=gsap.utils.clamp(-extent,extent,e.clientX-drag.x)
  dy=gsap.utils.clamp(-extent,extent,e.clientY-drag.y)
  cancelAnimationFrame(drag.frame)
  drag.frame=requestAnimationFrame(drawMap)
}

// Stop panning when the finger or mouse leaves the map.
function stopDrag() { drag=null }

// Tell the visitor if an update failed or a report is no longer current.
function message(text='') {
  $('#message').hidden=!text
  $('#message').textContent=text
}

// Make the freshness status visible on every view.
function freshness() {
  const time=data.health.updated, old=stale(report.time)||stale(time)
  const delayed=data.health.missing.includes(data.places[selected].city)
  const status=old?tr('Outdated','Luma na'):tr('Updated','Na-update')
  const stamp=format(time,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',hour12:true})
  $('#updated').innerHTML=`<i class="${old||delayed||data.health.cyclone==='unknown'?'late':''}"></i>${status} ${stamp} PHT`
  if (old) message(tr('Saved weather is over 3 hours old. Check PAGASA before making plans.','Mahigit 3 oras na ang datos. Tingnan ang PAGASA bago magplano.'))
  else if(delayed) message(tr('Refresh delayed for this city. Showing the last report.','Naantala ang datos. Huling ulat ang ipinapakita.'))
  else message()
}

// Render every language-dependent control together.
function render() {
  document.documentElement.lang=fil?'fil':'en'
  document.title='Amihan · '+tr('Philippine weather','Panahon sa Pilipinas')
  $('.skip').textContent=t('skip')
  $('.search label').title=t('search')
  $('#lang span').textContent=fil?'FIL':'EN'
  $('#lang').title=tr('Filipino','English')
  $('#lang').setAttribute('aria-label',$('#lang').title)
  $('.search label span').textContent=tr('Search','Hanapin')
  $('#query').placeholder=tr('city or province','ang lungsod o lalawigan')
  $('#query').setAttribute('aria-label',t('search'))
  $('#layer').setAttribute('aria-label',tr('Map layer','Datos sa mapa'))
  let opts=''
  for(const key of ['temperature','rain','humidity','wind','pressure']) opts+=`<option value="${key}">${t(key)}</option>`
  $('#layer').innerHTML=opts
  $('#layer').value=layer
  const full=$('#map').classList.contains('expanded')
  control('expand',full?'close':'full-screen',full?'close':'full')
  control('reset','gps')
  control('in','add')
  control('out','minus')
  control('close','close')
  $('#notice').innerHTML=tr('This is not an official forecast. Follow <a href="'+pagasa+'">PAGASA</a> for official warnings.','Hindi ito opisyal na taya. Sundin ang mga babala ng <a href="'+pagasa+'">PAGASA</a>.')
  $('#sources').textContent=t('sources')
  $('#dashboard').hidden=false
  $('main').classList.remove('loading')
  $('#lang').disabled=false
  freshness()
  readings()
  panels()
  centerMap()
}

// Animate only changed information, with no ongoing render loop.
function animatePanel(first=false) {
  if(motion.matches) return
  const tl=gsap.timeline({defaults:{duration:.32,ease:'power2.out',overwrite:'auto',clearProps:'transform,opacity'}})
  if(first) tl.from(['#reading','#details'],{opacity:.35,y:6,stagger:.04})
  tl.from('#chart',{opacity:.5,y:4},first ? .1 : 0)
  const points=gsap.utils.toArray('.plot ellipse')
  if(points.length) tl.from(points,{opacity:0,stagger:{amount:.18}},'<')
}

// Read a new snapshot without using a stale browser cache.
async function load(name) {
  const response=await fetch('data/'+name+'.json',{cache:'no-store',signal:AbortSignal.timeout(15000)})
  if(!response.ok) throw Error('Weather data unavailable')
  return response.json()
}

// Ignore late responses after a visitor has chosen another location.
async function refresh(id=selected, reload=true) {
  const token=++version
  try {
    const next=reload?await load('index'):data
    if(!next.places[id]?.current) {
      if(report) throw Error('No city data')
      id=0
      while(id<next.places.length&&!next.places[id].current) id++
    }
    const detail=await load(id)
    if(detail.time!==next.places[id].time) throw Error('Snapshot changing')
    if(token!==version) return
    const first=!report, changed=selected!==id
    if(!first&&!changed&&report.time===detail.time&&data.health.updated===next.health.updated) {
      freshness()
      if(stale(report.time)) panels()
      return
    }
    selected=id
    localStorage.city=id
    data=next
    report=detail
    render()
    if(changed || (first && document.documentElement.classList.contains('m-enter'))) animatePanel(true)
    document.documentElement.classList.remove('m-enter')
    if(first && params.get('map')==='3d') await depthMap()
    window.__ready=true
  } catch {
    if(token!==version) return
    if(report && stale(report.time)) { freshness(); panels(); return }
    if(report) freshness()
    message(report?tr('Could not load new data. Showing the last saved report.','Hindi makuha ang bagong datos. Huling ulat ang ipinapakita.'):
      tr('Weather data unavailable. Check the update job or reload.','Walang datos. Tingnan ang iskedyul ng pag-update o i-reload ang pahina.'))
  }
}

// Show matching places and identify the town used for a province.
function search() {
  if (!data) return
  const query=$('#query').value.trim().toLowerCase()
  let rows='',n=0
  for(const [id,p] of data.places.entries()) {
    if(!(p.city+' '+p.province).toLowerCase().includes(query)) continue
    rows+=`<button role="option" tabindex="-1" id="place-${id}" data-city="${id}">${p.city}<span>${p.province}</span></button>`
    if(++n===12) break
  }
  $('#results').innerHTML=rows||`<p>${tr('No match. Try the province name.','Walang nakita. Subukan ang pangalan ng lalawigan.')}</p>`
  $('#results').hidden=false
  $('#query').setAttribute('aria-expanded','true')
  $('#query').removeAttribute('aria-activedescendant')
}

// Dismiss the search without discarding a selected city.
function dismiss() {
  $('#results').hidden=true
  $('#query').setAttribute('aria-expanded','false')
  $('#query').removeAttribute('aria-activedescendant')
}

// Choose a location from search or the atlas.
function choose(btn) {
  dismiss()
  $('#query').value=''
  $('#query').blur()
  if($('#map').classList.contains('expanded')) expandMap()
  refresh(Number(btn.dataset.city),false)
  if(matchMedia('(max-width: 900px)').matches) window.scrollTo(0,0)
}

// Support arrow keys, escape, enter and the search shortcut.
function keyboard(event) {
  if($('dialog').open) return
  if(event.key==='Escape') {
    if($('#map').classList.contains('expanded')) expandMap()
    dismiss()
    $('#query').blur()
  } else if(event.key==='/'&&event.target!==$('#query')) {
    event.preventDefault()
    $('#query').focus()
  } else if(event.target===$('#query')&&!$('#results').hidden) {
    const items=[...document.querySelectorAll('#results button')]
    if(!items.length) return
    const active=$('#results [aria-selected=true]')
    if(event.key==='Enter') choose(active||items[0])
    if(event.key==='ArrowDown'||event.key==='ArrowUp') {
      event.preventDefault()
      const index=active?items.indexOf(active)+(event.key==='ArrowDown'?1:-1):0
      const next=items[gsap.utils.wrap(0,items.length,index)]
      active?.removeAttribute('aria-selected')
      next.setAttribute('aria-selected','true')
      next.scrollIntoView({block:'nearest'})
      $('#query').setAttribute('aria-activedescendant',next.id)
    }
  }
}

// Handle clicks that may come from a newly rendered location button.
function click(event) {
  const btn=event.target.closest('[data-city]')
  if(btn) choose(btn)
  else if(!event.target.closest('.search')) dismiss()
}

// Rebuild only the panel on navigation.
function navigate() {
  view=new URLSearchParams(location.search).get('view')||'overview'
  if(!report) return
  panels()
  drawMap()
  animatePanel()
}

// Update the panel layout after a viewport change.
function resize() {
  if(!report) return
  if(view==='overview') $('#chart').innerHTML=outlook()
  movePill()
  centerMap()
}

// Refresh from the most recent scheduled job on returning to the page.
function poll() { if(!document.hidden) refresh() }

$('#query').addEventListener('focus',search)
$('#query').addEventListener('input',search)
$('#query').addEventListener('click',search)
document.addEventListener('click',click)
document.addEventListener('keydown',keyboard)
// Update the local view without reloading the map.
$('nav').onclick=e=>{
  const a=e.target.closest('a')
  if(!a||e.ctrlKey||e.metaKey||e.shiftKey) return
  e.preventDefault()
  history.pushState(null,'',a.href)
  navigate()
  $('nav [aria-current]').focus({preventScroll:true})
}
window.addEventListener('popstate',navigate)
window.addEventListener('resize',resize)
document.addEventListener('visibilitychange',poll)
$('#panel').onclick=panelAction
$('#atlas').onpointerdown=startDrag
$('#atlas').onpointermove=moveDrag
$('#atlas').onlostpointercapture=stopDrag
$('#expand').onclick=expandMap
$('#flat').onclick=flatMap
$('#depth').onclick=depthMap
// Zoom in one step.
$('#in').onclick=()=>scaleMap(1.45)
// Zoom out one step.
$('#out').onclick=()=>scaleMap(1/1.45)
// Fit the entire country again.
$('#reset').onclick=()=>scaleMap(0)
// Keep the chosen weather layer while switching cities.
$('#layer').onchange=e=>{layer=e.target.value;drawMap()}
// Remember the language on this device.
$('#lang').onclick=()=>{fil=!fil;localStorage.language=fil?'fil':'en';if(report)render()}
// Open provider notes from either attribution link.
$('#sources').onclick=()=>dialog(t('sources'),sources())
// Keep the map attribution from navigating away.
$('.credits').onclick=e=>{e.preventDefault();$('#sources').click()}
// Return to the previous view.
$('#close').onclick=()=>$('dialog').close()
// Hide results when moving through the page by keyboard.
document.addEventListener('focusin',e=>{if(!e.target.closest('.search'))dismiss()})
// Recalculate text widths when the local typeface finishes loading.
document.fonts.ready.then(()=>movePill())
flatMap()
refresh()
setInterval(poll,300000)
