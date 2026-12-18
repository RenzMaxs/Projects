import {exercises,defaults,measures,day,week,newest,rounded,factor,stats,progress} from './model.js'
import {list,save,sync,account,connected,status} from './store.js'

const main = document.querySelector('main')
const dialog = document.querySelector('dialog')
const tools = document.querySelector('#tools')
const notice = document.querySelector('#notice')
const tabs = {Workout:'dumbbell',Routines:'layers',History:'history',Progress:'chart-no-axes-combined',Body:'user-round'}
let page = 'Workout', offset = 0, metric = 'Weight', selected = '', pending, routine, edit, searchTarget
let unit = localStorage.unit || 'kg', rest = Number(localStorage.rest ?? 90)
let draft = JSON.parse(localStorage.draft || 'null')
let timer = JSON.parse(localStorage.timer || 'null')
let workouts, routines, body, lifts, catalog, toastHandle, motion, installPrompt
const media = matchMedia('(prefers-reduced-motion: reduce)')

// Escape typed names before displaying them in HTML.
function esc(value) {
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
}

// Draw a local Lucide icon.
function icon(name) {
  return `<svg aria-hidden="true" class="ico glyph-${name}"><use href="/icons.svg#${name}"/></svg>`
}

// Make a button with an action, a label and an optional record key.
function button(act,label,cls='',key='',title='') {
  return `<button type="button" class="${cls}" data-act="${act}" data-key="${esc(key)}" ${title ? 'aria-label="'+esc(title)+'" title="'+esc(title)+'"':''}>${label}</button>`
}

// Make an accessible icon button.
function tool(act,symbol,title,key='',cls='') {
  return button(act,icon(symbol),'icon '+cls,key,title)
}

// Format a local date with the requested level of detail.
function dateText(date,format={month:'short',day:'numeric'}) {
  return new Date(date+'T12:00').toLocaleDateString('en-US',format)
}

// Display a length of time including hours when needed.
function clock(sec) {
  return (sec>=3600 ? Math.floor(sec/3600)+':':'')+String(Math.floor(sec/60)%60).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')
}

// Format the stored weight in the current unit.
function weight(kg) {
  return rounded(kg*factor(unit))
}

// Tell the lifter about a change.
function toast(message) {
  notice.textContent = message
  notice.classList.add('show')
  clearTimeout(toastHandle)
  toastHandle = setTimeout(hideNotice,3500)
}

// Dismiss a status message.
function hideNotice() {
  notice.classList.remove('show')
}

// Give new screens a single small entrance.
function enter() {
  motion?.revert()
  if (media.matches || !window.gsap) return
  motion = gsap.timeline({defaults:{ease:'power2.out',duration:0.22,clearProps:'transform,opacity'}})
  motion.from(main,{opacity:0.55,y:4})
  const plot = main.querySelector('.plot')
  if (plot) motion.from(plot,{opacity:0},'<0.06')
}

// Stop any active transition if the motion preference changes.
media.onchange = () => motion?.revert()

// Read the current log and build the search index.
function load() {
  workouts = list('workout').sort(newest)
  routines = list('routine',defaults)
  body = list('body').sort(newest)
  lifts = progress(workouts)
  catalog = new Map()
  for (const [group,names] of Object.entries(exercises)) {
    for (const name of names) catalog.set(name,group)
  }
  for (const item of list('exercise')) catalog.set(item.name,'Custom')
}

// Show active timing and connection state without interrupting input.
function toolbar() {
  const state = navigator.onLine ? status : 'Offline'
  tools.innerHTML = tool('timer','timer','Rest timer')+
    tool('settings','settings','Settings')+
    button('account',icon(connected ? (state==='Offline'?'cloud-off':'cloud'):'circle-user-round')+
      '<span>'+state+'</span>','account','',state)
  tick()
}

// Switch between the main views.
function navigate(next) {
  dialog.close()
  page = next
  if (next !== 'Session') edit = null
  offset = 0
  render()
  window.scrollTo(0,0)
  main.focus({preventScroll:true})
  enter()
}

// Refresh the visible page and the navigation state.
function render() {
  load()
  document.documentElement.dataset.theme = localStorage.theme || 'dark'
  document.querySelector('meta[name=theme-color]').content = localStorage.theme === 'light' ? '#f8f8f8':'#101113'
  let nav = ''
  for (const [key,symbol] of Object.entries(tabs)) {
    const current = page==='Session' ? (edit?'History':'Workout'):page
    nav += `<button data-act="${key}" ${current===key?'aria-current="page"':''}>${icon(symbol)}${key}</button>`
  }
  document.querySelector('nav').innerHTML = nav
  toolbar()
  const views = {Workout:home,Routines:library,Session:session,History:historyView,Progress:progressView,Body:bodyView}
  main.innerHTML = views[page]()
  tick()
}

// Show today's session and quick starts.
function home() {
  return `<section class="hero" data-enter>
    <div><h1>${draft?'Workout in progress':"Today’s workout"}</h1>
    <p>${icon(draft?'clock-3':'calendar-days')}${draft?esc(draft.name)+' · <span id="elapsed"></span>':dateText(day(),{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</p>
    ${button('start',icon(draft?'play':'plus')+(draft?'Resume workout':'Start workout'),'primary')}</div>
  </section>
  <div class="columns"><section>
    <div class="heading"><h2>My routines</h2>${button('routine',icon('plus')+'New routine','text')}</div>
    ${routineRows(3)}
    ${routines.length>3?button('Routines','All routines '+icon('chevron-right'),'text'):''}
  </section><section id="week">${weekly()}</section></div>`
}

// List the saved routines and their shortcuts.
function routineRows(limit) {
  let html = ''
  for (const r of routines.slice(0,limit)) {
    const groups = new Set()
    for (const name of r.items) groups.add(catalog.get(name))
    const focus = ['Chest, shoulders, triceps','Back, biceps','Quads, hamstrings, glutes'][r.art] || [...groups].join(', ')
    html += `<article class="routine">
      <button class="launch" data-act="start" data-key="${r.id}" aria-label="Start ${esc(r.name)}">
        <span class="muscle m${r.art ?? 3}">${r.art==null?icon('dumbbell'):''}</span>
        <span class="details"><strong>${esc(r.name)}</strong>
        <small>${r.items.length} exercise${r.items.length===1?'':'s'}<span class="focus"> · ${esc(focus)}</span></small></span>
        <span class="startIcon">${icon('play')}</span>
      </button>${tool('routine','ellipsis','Edit '+r.name,r.id)}
    </article>`
  }
  return html || '<p class="empty">Create a routine to start it with one tap.</p>'
}

// Add a title and action to a view.
function heading(title,action='') {
  return `<div class="heading"><h1>${title}</h1>${action}</div>`
}

// Open the full routine library.
function library() {
  return heading('Routines',button('routine',icon('plus')+'New routine','primary'))+routineRows()
}

// Show one summary number and its unit.
function stat(symbol,label,value) {
  return `<div class="stat">${icon(symbol)}${label}<strong>${value}</strong></div>`
}

// Count the current week's sessions and draw its day strip.
function weekly() {
  const days = week(offset)
  const trained = new Set()
  let count=0, volume=0, duration=0, records=0
  for (const w of workouts) {
    if (!days.includes(w.date)) continue
    trained.add(w.date)
    count++
    volume+=stats(w).volume
    duration+=w.seconds
  }
  for (const lift of lifts.values()) if (days.includes(lift.date)) records++
  let strip = ''
  for (const d of days) {
    strip += `<div class="${d===day()?'today':''} ${trained.has(d)?'trained':''}">
      ${dateText(d,{weekday:'short'})}<span aria-label="${d} ${trained.has(d)?'trained':''}">${trained.has(d)?icon('check'):Number(d.slice(-2))}</span></div>`
  }
  const end = days[0].slice(0,7)===days[6].slice(0,7) ? Number(days[6].slice(-2)):dateText(days[6])
  const title = offset===0?'This week':offset===-1?'Last week':'Week of '+dateText(days[0])
  return `<div class="heading"><h2>${title}</h2><div class="arrows">
    ${tool('earlier','chevron-left','Previous week')}${dateText(days[0])} – ${end}
    <button data-act="later" aria-label="Next week" class="icon" ${!offset?'disabled':''}>${icon('chevron-right')}</button></div></div>
    <div class="panel summary"><div class="strip">${strip}</div>
    ${stat('dumbbell','Workouts',count)}
    ${stat('clock-3','Training time',Math.floor(duration/3600)+'h '+Math.floor(duration%3600/60)+'m')}
    ${stat('weight','Total volume',Math.round(weight(volume)).toLocaleString('en-US')+' '+unit)}
    ${stat('trophy','Personal records',records)}</div>`
}

// Open a focused task and keep keyboard navigation inside it.
function modal(title,content) {
  dialog.innerHTML = `<div class="heading"><h2 id="caption">${esc(title)}</h2>${tool('close','x','Close')}</div>${content}<p id="error" role="alert"></p>`
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  dialog.querySelector('[autofocus]')?.focus()
}

// Build a form with a single submit action.
function form(action,inner,label) {
  return `<form id="${action}">${inner}<button class="primary wide">${label}</button></form>`
}

// Explain a validation error where the action took place.
function warn(message) {
  if (dialog.open) document.querySelector('#error').textContent = message
  else toast(message)
}

// Ask before throwing away work.
function confirmDelete(id,label) {
  pending = id
  modal(label+'?',`<p>This can’t be undone.</p>${button('delete',label,'primary wide')}`)
}

// Find an entry by its permanent key.
function find(items,id) {
  for (const item of items) if (item.id === id) return item
}

// Keep typed changes on the device, even if the tab closes.
function persist() {
  if (draft) localStorage.draft = JSON.stringify(draft)
  else localStorage.removeItem('draft')
}

// Create a blank exercise row.
function exercise(name) {
  return {name,sets:[{kg:'',reps:'',done:false}]}
}

// Resume a session or start from a saved template.
function start(id) {
  if (draft && id) {
    modal('Workout in progress',`<p>Finish or discard ${esc(draft.name)} before starting another workout.</p>${button('start','Resume workout','primary wide')}`)
    return
  }
  if (!draft) {
    const r = find(routines,id)
    draft = {id:'workout-'+crypto.randomUUID(),name:r?.name || 'Workout',date:day(),started:Date.now(),items:[]}
    for (const name of r?.items || []) draft.items.push(exercise(name))
    persist()
  }
  navigate('Session')
  if (!draft.items.length) picker('session')
}

// Build a date field that accepts past sessions.
function dateField(date) {
  return `<label>Date<input type="date" name="date" value="${date}" max="${day()}" required></label>`
}

// Show one editable set with a checkmark and a delete button.
function setRow(set,i,j) {
  const key = i+'-'+j
  return `<div class="setRow ${set.done?'done':''}">
    <span>${j+1}</span>
    <input aria-label="Weight (${unit}), set ${j+1}" data-row="${key}" name="kg" type="number" min="0" max="99999" step="any" inputmode="decimal" placeholder="0" value="${set.kg===''?'':weight(set.kg)}">
    <input aria-label="Reps, set ${j+1}" data-row="${key}" name="reps" type="number" min="1" max="9999" inputmode="numeric" value="${set.reps}" placeholder="–">
    <button class="t-check" data-act="done" data-key="${key}" aria-label="Complete set ${j+1}" aria-checked="${set.done}" role="checkbox"><svg viewBox="0 0 10.1668 10.1668"><path d="M1 5.52L3.92 9.17L9.17 1"/></svg></button>
    ${tool('dropSet','x','Remove set '+(j+1),key)}
  </div>`
}

// Render the live workout or history editor.
function session() {
  const w = edit || draft
  let html = heading(edit?'Edit workout':'Workout',button('finish',edit?'Save changes':'Finish workout','primary'))
  html += `<div class="fields">
    <label>Workout name<input name="name" maxlength="60" value="${esc(w.name)}"></label>${dateField(w.date)}
    ${edit?'':`<div class="live">${icon('clock-3')}<span id="elapsed"></span></div>`}</div>`
  for (const [i,item] of w.items.entries()) {
    let prev = ''
    for (const old of workouts) {
      if (old.id===w.id || old.date>w.date) continue
      for (const x of old.items) {
        if (x.name===item.name) {
          for (const set of x.sets) prev += weight(set.kg)+' × '+set.reps+' · '
          break
        }
      }
      if (prev) break
    }
    html += `<article class="panel exercise"><div class="heading"><h2>${esc(item.name)}</h2>${tool('dropExercise','trash-2','Remove '+item.name,i)}</div>
      ${prev?'<small>Last time ('+unit+') &nbsp; '+prev.slice(0,-3)+'</small>':''}
      <div class="setRow labels"><span>Set</span><span>Weight (${unit})</span><span>Reps</span><span>Done</span></div>`
    for (const [j,set] of item.sets.entries()) html += setRow(set,i,j)
    html += button('set',icon('plus')+'Add set','text',i)+'</article>'
  }
  return html+button('pick',icon('plus')+'Add exercise','wide outline','session')+
    '<div class="actions">'+button('discard',edit?'Cancel edit':'Discard workout','text')+
    (edit?button('remove','Delete workout','text',w.id):button('template','Save as routine','text'))+'</div>'
}

// Check a set before marking it complete.
function valid(set) {
  return Number.isInteger(set.reps) && set.reps>0 && set.reps<=9999 && set.kg>=0 && set.kg<=99999
}

// Save filled sets and update the personal record summary.
function finish() {
  const w = structuredClone(edit || draft)
  w.name = w.name.trim()
  if (!w.name || !w.date || w.date>day()) return warn('Enter a name and a valid workout date.')
  const items = []
  for (const item of w.items) {
    const sets = []
    for (const s of item.sets) {
      if (s.kg==='' && s.reps==='') continue
      if (!valid(s)) return warn('Check weight and reps for '+item.name)
      sets.push({kg:Number(s.kg),reps:s.reps,done:true})
    }
    if (sets.length) items.push({name:item.name,sets})
  }
  if (!items.length) return warn('Enter reps for at least one set.')
  w.items = items
  if (!edit) w.seconds = Math.floor((Date.now()-w.started)/1000)
  save(w.id,w)
  if (!edit) {
    draft=null
    persist()
    setTimer(null)
  }
  selected=items[0].name
  navigate('History')
  let records=0
  for (const lift of lifts.values()) if (lift.id===w.id) records++
  toast('Workout saved'+(records?' · '+records+' personal record'+(records===1?'':'s'):''))
}

// Edit a routine without affecting any workouts that already used it.
function routineEditor() {
  let rows=''
  for (const [i,name] of routine.items.entries()) {
    rows+=`<div class="line"><span>${esc(name)}</span>${tool('dropItem','x','Remove '+name,i)}</div>`
  }
  modal(routine.id?'Edit routine':'New routine',form('routineForm',
    `<label>Routine name<input name="routineName" value="${esc(routine.name)}" maxlength="60" required></label>
     ${rows}${button('pick',icon('plus')+'Add exercise','text','routine')}`,'Save routine')+
    (routine.id?button('remove','Delete routine','text wide',routine.id):''))
}

// Open the searchable exercise list.
function picker(target) {
  searchTarget = target
  modal('Add exercise',`<label class="search">${icon('search')}<input aria-label="Search exercises" id="query" type="search" placeholder="Search exercises" maxlength="60" autofocus></label>
    ${button('custom',icon('plus')+'Create exercise','text')}<div id="choices"></div>`)
  choices('')
}

// Filter by exercise name or body area.
function choices(query) {
  let html=''
  for (const [name,group] of catalog) {
    if ((name+' '+group).toLowerCase().includes(query.trim().toLowerCase())) {
      html+=button('choose','<span>'+esc(name)+'</span><small>'+group+'</small>','line',name)
    }
  }
  document.querySelector('#choices').innerHTML = html || '<p>No matches. Create your own exercise above.</p>'
}

// Add a selected exercise to the correct editor.
function choose(name) {
  const items = searchTarget==='routine'?routine.items:(edit||draft).items
  for (const entry of items) if ((entry.name || entry)===name) return warn('Already added.')
  if (searchTarget==='routine') {
    items.push(name)
    routineEditor()
  } else {
    items.push(exercise(name))
    persist()
    dialog.close()
    render()
    main.querySelector('.exercise:last-of-type')?.scrollIntoView({block:'nearest'})
  }
}

// List sessions that match the search.
function matches(query) {
  let html=''
  for (const w of workouts) {
    const names=[]
    for (const item of w.items) names.push(item.name)
    const info = stats(w)
    const date = dateText(w.date,{month:'short',day:'numeric',year:'numeric'})
    if (![w.name,w.date,date,...names].join(' ').toLowerCase().includes(query.trim().toLowerCase())) continue
    html+=button('edit',`<span><strong>${esc(w.name)}</strong><small>${date} · ${info.sets} sets · ${weight(info.volume)} ${unit} · ${clock(w.seconds)}</small><small>${esc(names.join(', '))}</small></span>${icon('pencil')}`,'panel record',w.id,'Edit '+w.name)
  }
  return html || '<p class="empty">'+(query?'No matching workouts.':'Finish a workout to see it here.')+'</p>'
}

// Show history with its search input.
function historyView() {
  return heading('Workout history')+`<label class="search">${icon('search')}<input id="history" type="search" aria-label="Search workouts" placeholder="Search workouts, exercises or dates"></label><div id="results">${matches('')}</div>`
}

// Draw a weight chart with selectable points and a visible value for each date.
function chart(points,suffix) {
  if (!points.length) return '<p class="empty">No entries for this measurement yet.</p>'
  const data = new Map()
  for (const point of points) data.set(point.date,Math.max(point.kg,data.get(point.date) ?? 0))
  const values = [...data.values()]
  const dates = [...data.keys()]
  const high = Math.max(...values), low = Math.min(...values)
  const pad = Math.max(1,(high-low)*0.15)
  const min = Math.max(0,low-pad), max = high+pad
  const first = Date.parse(dates[0]), last = Date.parse(dates.at(-1))
  let grid='',path='',dots=''
  for (let i=0;i<=4;i++) {
    const value = rounded(max-(max-min)*i/4)
    grid+=`<div class="gridline" style="top:${i*25}%"><span>${value}</span></div>`
  }
  for (const [date,value] of data) {
    const x = first===last?50:100*(Date.parse(date)-first)/(last-first)
    const y = 100*(max-value)/(max-min)
    path+=x+','+y+' '
    const label = dateText(date,{day:'numeric',month:'short',year:'numeric'})+' · '+value+' '+suffix
    dots+=`<button class="dot" style="left:${x}%;top:${y}%" data-act="point" data-key="${label}" aria-label="${label}" title="${label}"></button>`
  }
  return `<div class="chart"><output id="point">${dateText(dates.at(-1),{day:'numeric',month:'short',year:'numeric'})} · ${values.at(-1)} ${suffix}</output>
    <div class="plot">${grid}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${path}" vector-effect="non-scaling-stroke"/></svg>${dots}</div>
    <div class="actions"><small>${dateText(dates[0])}</small><small>${dates.length>1?dateText(dates.at(-1)):'One entry'}</small></div></div>`
}

// Make a labeled drop-down with the current choice.
function select(id,label,options,value) {
  let html = ''
  for (const name of options) html+=`<option ${name===value?'selected':''}>${esc(name)}</option>`
  return `<label>${label}<select id="${id}">${html}</select></label>`
}

// Show a daily best chart and current personal records.
function progressView() {
  if (!lifts.size) return heading('Progress')+'<p class="empty">Log a workout to see your heaviest sets and personal records.</p>'+button('Workout','Go to workout','primary')
  if (!lifts.has(selected)) selected = [...lifts.keys()].at(-1)
  const lift = lifts.get(selected)
  let html = heading('Progress')+select('lift','Exercise',lifts.keys(),selected)+
    '<div class="panel"><h2>Heaviest set per day</h2>'+chart(lift.points,unit)+'</div><h2>Personal records</h2>'
  for (const [name,record] of lifts) {
    html+=button('record',`<span>${icon('trophy')} ${esc(name)}</span><span>${weight(record.best)} ${unit} × ${record.reps}<small>${dateText(record.date)}</small></span>`,'line pr',name)
  }
  return html
}

// Chart and list body measurements.
function bodyView() {
  let html=heading('Body',button('measure',icon('plus')+'Log entry','primary'))
  if (!body.length) return html+'<p class="empty">Log body weight or measurements to start a chart.</p>'
  const points=[]
  let rows=''
  for (const entry of body) {
    let text=''
    for (const name of measures) {
      if (entry[name]==null) continue
      const value = name==='Weight'?weight(entry[name]):entry[name]
      text+=name+' '+value+(name==='Weight'?' '+unit:' cm')+' · '
      if (name===metric) points.unshift({date:entry.date,kg:value})
    }
    rows+=button('measure',`<span>${entry.date}<small>${text.slice(0,-3)}</small></span>${icon('pencil')}`,'line',entry.id)
  }
  return html+select('metric','Measurement',measures,metric)+'<div class="panel">'+chart(points,metric==='Weight'?unit:'cm')+'</div><h2>Entries</h2>'+rows
}

// Edit a dated set of optional measurements.
function measure(id) {
  const entry = find(body,id) || {date:day()}
  let fields=dateField(entry.date)+'<div class="measurements">'
  for (const name of measures) {
    const value = entry[name]==null?'':name==='Weight'?weight(entry[name]):entry[name]
    fields+=`<label>${name} (${name==='Weight'?unit:'cm'})<input name="${name}" type="number" inputmode="decimal" step="any" min="0.01" max="9999" value="${value}"></label>`
  }
  pending=id
  modal('Body measurements',form('bodyForm',fields+'</div>','Save entry')+(id?button('remove','Delete entry','text wide',id):''))
}

// Set a timer by its deadline so phone sleep does not add time.
function setTimer(value) {
  timer=value
  localStorage.timer=JSON.stringify(timer)
  toolbar()
}

// Get seconds left, including a paused rest.
function remaining() {
  return timer?.paused ?? Math.max(0,Math.ceil(((timer?.end || 0)-Date.now())/1000))
}

// Update only the clocks once per second.
function tick() {
  const elapsed=document.querySelector('#elapsed')
  if (elapsed && draft) elapsed.textContent=clock(Math.max(0,Math.floor((Date.now()-draft.started)/1000)))
  const toggle=tools.querySelector('[data-act=timer]')
  if (!timer || !toggle) return
  const left=remaining()
  if (!left) {
    setTimer(null)
    if (dialog.open && dialog.querySelector('#countdown')) dialog.close()
    toast('Rest complete')
    return
  }
  const label=clock(left)
  toggle.setAttribute('data-time',label)
  toggle.setAttribute('aria-label','Rest timer '+label)
  const display=document.querySelector('#countdown')
  if (display) display.textContent=label
}

// Offer quick controls for the running rest.
function timerView() {
  modal('Rest timer',timer?`<div id="countdown">${clock(remaining())}</div>
    <div class="actions">${button('pause',timer.paused?'Resume':'Pause','outline')}${button('extra','+15s','outline')}${button('stop','Skip rest','primary')}</div>`:
    form('timerForm',`<label>Seconds<input name="seconds" type="number" inputmode="numeric" min="1" max="3600" required value="${rest||90}"></label>`,'Start timer'))
}

// Display preferences and data controls.
function settings() {
  modal('Settings',`<div class="fields">${select('unit','Weight unit',['kg','lb'],unit)}${select('theme','Theme',['Dark','Light'],localStorage.theme==='light'?'Light':'Dark')}</div>
    <label>Rest after each set<select id="rest">${restOptions()}</select></label>
    ${button('account',icon('cloud')+'Cloud sync · '+status,'line')}
    ${button('export',icon('download')+'Export data (JSON)','line')}
    ${button('install',icon('plus')+'Install app','line')}`)
}

// Offer common rest periods or no automatic timer.
function restOptions() {
  let result=''
  for (const sec of [0,30,45,60,90,120,150,180,240,300]) result+=`<option value="${sec}" ${sec===rest?'selected':''}>${sec?clock(sec):'Off'}</option>`
  return result
}

// Explain which browser data will be linked to the personal log.
function signIn() {
  modal('Cloud sync',connected?
    `<p>${status}. Completed workouts, routines, exercises and measurements sync across devices. Signing out keeps the offline copy on this device.</p>
    ${button('sync','Sync now','primary wide')}${button('logout','Sign out','wide text')}`:
    form('login',`<p>Sign in with your Liftrook password to merge this device’s log with your cloud history. Only use a trusted device.</p>
    <input type="text" hidden autocomplete="username" value="Owner"><label>Personal password<input type="password" name="password" autocomplete="current-password" required autofocus></label>`,'Sign in'))
}

// Save a readable backup including the current unfinished workout.
function download() {
  const backup={workouts,routines,body,customExercises:list('exercise'),draft,settings:{unit,rest,theme:localStorage.theme||'dark'},storageUnits:'kg and cm'}
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}))
  link.download='liftrook-'+day()+'.json'
  link.click()
  // Release the temporary file when the browser has started downloading it.
  setTimeout(() => URL.revokeObjectURL(link.href),5000)
}

// Start the browser installer or explain the platform's own menu.
async function install() {
  if (installPrompt) {
    await installPrompt.prompt()
    installPrompt=null
    dialog.close()
  } else modal('Install Liftrook','<p>On iPhone or iPad, open Safari and choose Share, then Add to Home Screen. In Chrome or Edge, open the browser menu and choose Install app or Add to Home screen.</p>')
}

// Handle all button presses from the current screen or dialog.
async function click(event) {
  const target = event.target.closest('[data-act]')
  if (!target) return
  const {act,key=''}=target.dataset
  const w=edit||draft
  const [i,j]=key.split('-')
  if (Object.hasOwn(tabs,act)) return navigate(act)
  switch(act) {
    case 'earlier': offset--; break
    case 'later': offset++; break
    case 'start': return start(key)
    case 'close':
      if (dialog.querySelector('#choices,#customForm') && searchTarget==='routine') return routineEditor()
      return dialog.close()
    case 'account': return signIn()
    case 'settings': return settings()
    case 'install': return install()
    case 'export': return download()
    case 'sync': await sync(); return signIn()
    case 'logout':
      try {
        await account('')
        dialog.close()
      } catch {warn('Connect to the internet to sign out.')}
      return
    case 'routine':
      routine=structuredClone(find(routines,key) || {name:'',items:[]})
      return routineEditor()
    case 'template':
      routine={name:w.name,items:[]}
      for (const item of w.items) routine.items.push(item.name)
      return routineEditor()
    case 'pick': return picker(key)
    case 'dropItem': routine.items.splice(key,1); return routineEditor()
    case 'custom':
      return modal('Create exercise',form('customForm',`<label>Exercise name<input name="exercise" maxlength="60" value="${esc(document.querySelector('#query').value)}" autofocus required></label>`,'Create and add'))
    case 'choose': return choose(key)
    case 'set': {
      const sets=w.items[key].sets
      sets.push({kg:sets.at(-1)?.kg ?? '',reps:'',done:false})
      break
    }
    case 'dropExercise': w.items.splice(key,1); break
    case 'dropSet':
      w.items[i].sets.splice(j,1)
      if (!w.items[i].sets.length) w.items[i].sets.push({kg:'',reps:'',done:false})
      break
    case 'done': {
      const set=w.items[i].sets[j]
      if (!valid(set)) return warn('Use 1 to 9,999 reps and a nonnegative weight.')
      set.done=!set.done
      target.setAttribute('aria-checked',set.done)
      target.closest('.setRow').classList.toggle('done',set.done)
      if (set.done && !edit && rest) setTimer({end:Date.now()+rest*1000})
      persist()
      return
    }
    case 'finish': return finish()
    case 'edit':
      edit=structuredClone(find(workouts,key))
      return navigate('Session')
    case 'discard':
      if (edit) return navigate('History')
      return confirmDelete('draft','Discard workout')
    case 'remove': return confirmDelete(key,'Delete '+key.split('-')[0].replace('body','entry'))
    case 'delete':
      if (pending==='draft') {
        draft=null
        persist()
        setTimer(null)
        return navigate('Workout')
      }
      save(pending,null)
      dialog.close()
      if (pending.startsWith('workout-')) return navigate('History')
      break
    case 'measure': return measure(key)
    case 'record': selected=key; window.scrollTo(0,0); break
    case 'point': document.querySelector('#point').textContent=key; return
    case 'timer': return timerView()
    case 'stop': setTimer(null); return dialog.close()
    case 'pause':
      setTimer(timer.paused?{end:Date.now()+timer.paused*1000}:{paused:remaining()})
      return timerView()
    case 'extra':
      setTimer(timer.paused?{paused:timer.paused+15}:{end:timer.end+15000})
      return timerView()
  }
  persist()
  render()
}

// Preserve typed numbers without resetting the keyboard or caret.
function input(event) {
  const field=event.target
  const w=edit||draft
  if (field.id==='query') return choices(field.value)
  if (field.id==='history') {
    document.querySelector('#results').innerHTML=matches(field.value)
    return
  }
  if (field.name==='routineName') routine.name=field.value
  if (!main.contains(field) || page!=='Session') return
  if (field.dataset.row) {
    const [i,j]=field.dataset.row.split('-')
    const set=w.items[i].sets[j]
    set[field.name]=field.value===''?'':Number(field.value)/(field.name==='kg'?factor(unit):1)
    if (set.done) {
      set.done=false
      field.closest('.setRow').classList.remove('done')
      field.closest('.setRow').querySelector('.t-check').setAttribute('aria-checked','false')
    }
  } else if (field.name==='name'||field.name==='date') w[field.name]=field.value
  persist()
}

// Update the chosen chart, units or appearance.
function change(event) {
  const {id,value}=event.target
  switch(id) {
    case 'lift': selected=value; break
    case 'metric': metric=value; break
    case 'rest': localStorage.rest=value; rest=Number(value); break
    case 'unit': unit=localStorage.unit=value; break
    case 'theme': localStorage.theme=value.toLowerCase(); break
    default: return
  }
  render()
  if (!dialog.open) enter()
}

// Validate and save the active form.
async function submit(event) {
  event.preventDefault()
  const formEl=event.target
  const fields=Object.fromEntries(new FormData(formEl))
  switch(formEl.id) {
    case 'routineForm':
      if (!routine.items.length || !routine.name.trim()) return warn('Add a name and at least one exercise.')
      routine.id ||= 'routine-'+crypto.randomUUID()
      routine.name=routine.name.trim()
      if (routine.art!=null && String(routine.items)!==String(defaults[routine.art].items)) routine.art=null
      save(routine.id,routine)
      toast('Routine saved')
      break
    case 'customForm': {
      const name=fields.exercise.trim()
      if (!name) return warn('Enter an exercise name.')
      for (const other of catalog.keys()) if (other.toLowerCase()===name.toLowerCase()) return choose(other)
      const id='exercise-'+crypto.randomUUID()
      save(id,{id,name})
      load()
      return choose(name)
    }
    case 'timerForm': setTimer({end:Date.now()+Number(fields.seconds)*1000}); return timerView()
    case 'bodyForm': {
      const entry={id:pending||'body-'+crypto.randomUUID(),date:fields.date,started:Date.now()}
      let first=''
      for (const name of measures) {
        if (!fields[name]) continue
        first ||= name
        entry[name]=Number(fields[name])/(name==='Weight'?factor(unit):1)
      }
      if (!first) return warn('Enter at least one measurement.')
      metric=first
      save(entry.id,entry)
      break
    }
    case 'login': {
      formEl.querySelector('button').disabled=true
      try {
        const error = await account(fields.password)
        if (!dialog.contains(formEl)) return
        if (error) return warn(error)
        toast(status)
      } catch {return warn('Unable to sign in. Check your connection and retry.')}
      finally {formEl.querySelector('button').disabled=false}
      break
    }
  }
  dialog.close()
  render()
}

// Merge remote changes without disrupting the active editor or search.
function refresh() {
  load()
  if (dialog.open || page==='Session' || document.querySelector('#history')?.value) return
  render()
}

// Keep the browser's install prompt available for Settings.
function rememberPrompt(event) {
  event.preventDefault()
  installPrompt=event
}

// Explain a storage failure instead of reporting a successful save.
function failed(event) {
  const error=event.reason||event.error
  if (error?.name==='QuotaExceededError') warn('Device storage full. Export your log and free space before closing.')
}

document.addEventListener('click',click)
document.addEventListener('input',input)
document.addEventListener('change',change)
document.addEventListener('submit',submit)
window.addEventListener('records',refresh)
window.addEventListener('syncstatus',toolbar)
window.addEventListener('beforeinstallprompt',rememberPrompt)
window.addEventListener('error',failed)
window.addEventListener('unhandledrejection',failed)
window.addEventListener('online',toolbar)
window.addEventListener('offline',toolbar)
render()
enter()
setInterval(tick,1000)
sync()
if ('serviceWorker' in navigator) {
  try { await navigator.serviceWorker.register('/sw.js') }
  catch { toast('Offline setup failed. Reload when connected.') }
}
