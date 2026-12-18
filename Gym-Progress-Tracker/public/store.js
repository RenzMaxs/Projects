const prefix = 'lift:'
let busy = false, retry = 0
export let connected = localStorage.signed === 'true'
export let status = connected ? 'Waiting to sync' : 'Sign in'

// Look up one local record, including deletions.
function read(id) {
  return JSON.parse(localStorage.getItem(prefix+id))
}

// Save a record before changing anything on screen.
function put(row) {
  localStorage.setItem(prefix+row.id,JSON.stringify(row))
}

// Get the latest rows for this device.
function rows() {
  const result = []
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(prefix)) result.push(read(key.slice(prefix.length)))
  }
  return result
}

// Include built-in routines until the owner edits or deletes them.
export function list(kind,defaults = []) {
  const result = new Map()
  for (const item of defaults) result.set(item.id,item)
  for (const row of rows()) {
    if (!row.id.startsWith(kind+'-')) continue
    if (row.value) result.set(row.id,row.value)
    else result.delete(row.id)
  }
  return [...result.values()]
}

// Give every change a sortable version so an older retry cannot overwrite it.
export function save(id,value) {
  const last = Number(read(id)?.version.slice(0,13) || 0)
  put({id,value,version:Math.max(Date.now(),last+1)+'-'+crypto.randomUUID(),dirty:true})
  sync()
}

// Send a short private request without caching the response.
async function api(path,data) {
  const response = await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data),signal:AbortSignal.timeout(15000)})
  if (!response.ok) throw Error('Server unavailable')
  return response.json()
}

// Update sign-in and sync indicators.
function report(message) {
  status = message
  window.dispatchEvent(new Event('syncstatus'))
}

// Start or end this browser's session.
export async function account(password) {
  const result = await api(password ? 'login':'logout',{password})
  if (!result.ok) return result.error
  connected = Boolean(password)
  localStorage.signed = String(connected)
  if (connected) await sync()
  else report('Sign in')
}

// Send outstanding edits, then merge remote changes with edits made during the request.
export async function sync() {
  if (busy || !connected) return
  if (!navigator.onLine) return report('Offline')
  busy = true
  clearTimeout(retry)
  report('Syncing')
  try {
    const batch = []
    for (const row of rows()) if (row.dirty && batch.length < 40) batch.push(row)
    const result = await api('sync',{rows:batch})
    if (!connected) return
    if (result.login) {
      connected = false
      localStorage.signed = 'false'
      return report('Sign in')
    }
    if (result.error) return report('Sync failed')
    let changed = false
    for (const remote of result.rows) {
      const here = read(remote.id)
      if (!here || here.version < remote.version) {
        put(remote)
        changed = true
      } else if (here.dirty && here.version === remote.version) put(remote)
    }
    if (changed) window.dispatchEvent(new Event('records'))
    for (const row of rows()) {
      if (row.dirty) {
        retry = setTimeout(sync,200)
        return
      }
    }
    report('Synced')
  } catch {
    report(navigator.onLine ? 'Sync failed':'Offline')
  } finally {
    busy = false
  }
}

// Check for edits on another device when the app returns to the foreground.
function refresh() {
  if (!document.hidden) sync()
}

window.addEventListener('online',sync)
window.addEventListener('offline',sync)
document.addEventListener('visibilitychange',refresh)
setInterval(refresh,15000)
