// Return private JSON and keep the browser from caching account responses.
function reply(data, cookie) {
  const headers = {'Cache-Control':'no-store'}
  if (cookie) headers['Set-Cookie'] = cookie
  return Response.json(data, {headers})
}

// Hash a password before comparing fixed-size values.
async function digest(text) {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
}

// Sign a session deadline with a key derived from the owner's random password.
async function sign(password, deadline) {
  const key = await crypto.subtle.importKey('raw', await digest(password), {name:'HMAC',hash:'SHA-256'}, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('liftrook:'+deadline))
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
}

// Store a batch atomically, keeping newer versions and deletion markers.
async function exchange(db, rows) {
  if (!Array.isArray(rows) || rows.length > 40) return reply({error:'Invalid batch'})
  const statements = []
  for (const row of rows) {
    if (!row || !/^(workout|body|routine|exercise)-[a-z0-9-]{1,64}$/.test(row.id) ||
        !/^\d{13}-[a-f0-9-]{36}$/.test(row.version) || row.value === undefined) return reply({error:'Invalid record'})
    statements.push(db.prepare(`INSERT INTO records VALUES(?,?,?)
      ON CONFLICT(id) DO UPDATE SET version=excluded.version,value=excluded.value
      WHERE excluded.version > records.version`).bind(row.id,row.version,JSON.stringify(row.value)))
  }
  statements.push(db.prepare('SELECT id,version,value FROM records'))
  const all = (await db.batch(statements)).at(-1).results
  for (const row of all) row.value = JSON.parse(row.value)
  return reply({rows:all})
}

export default {
  // Accept only same-origin JSON and require a valid cookie for any data access.
  async fetch(request,env) {
    const url = new URL(request.url)
    if (request.method !== 'POST' || request.headers.get('origin') !== url.origin ||
        request.headers.get('content-type') !== 'application/json') return new Response(null,{status:403})
    const password = env.APP_PASSWORD
    if (!password || password.length < 24) return reply({error:'Set the APP_PASSWORD secret on the Worker first.'})
    const cookie = '; Path=/; HttpOnly; SameSite=Strict' + (url.protocol === 'https:' ? '; Secure' : '')
    if (url.pathname === '/api/logout') return reply({ok:true},'session=; Max-Age=0'+cookie)
    const raw = await request.text()
    if (raw.length > 1500000) return reply({error:'Batch too large'})
    try {
      const body = JSON.parse(raw)
      if (url.pathname === '/api/login') {
        if (!crypto.subtle.timingSafeEqual(await digest(String(body.password)),await digest(password))) {
          return reply({error:'Incorrect password'})
        }
        const end = Date.now() + 2592000000
        return reply({ok:true},'session='+end+'.'+await sign(password,end)+'; Max-Age=2592000'+cookie)
      }
      const token = request.headers.get('cookie')?.match(/(?:^|; *)session=([^;]+)/)?.[1] || ''
      const [end,mac] = token.split('.')
      if (!(Number(end)>Date.now()) || !crypto.subtle.timingSafeEqual(await digest(mac),await digest(await sign(password,end)))) {
        return reply({login:true})
      }
      if (url.pathname === '/api/sync') return await exchange(env.DB,body.rows)
      return new Response(null,{status:404})
    } catch {
      return reply({error:'Sync failed. Check the database setup and retry.'})
    }
  }
}
