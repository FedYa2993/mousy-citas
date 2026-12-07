(() => {
const realFetch = window.fetch.bind(window)
const CFG = {
  texts: {
    site: {
      "title": "Reserva tu cita · MOUSY nails",
      "heroTitle": "Uñas con personalidad",
      "heroSub": "Elige tu servicio, a tu manicurista y la hora que mejor te venga. Te recordamos la cita y la cambias con un toque.",
      "heroCta": "Reservar cita",
      "stepService": "Servicio",
      "stepTime": "Hora",
      "stepData": "Tus datos",
      "services": "Servicios",
      "backServices": "← Servicios",
      "backTime": "← Hora",
      "master": "Manicurista",
      "date": "Día",
      "time": "Hora",
      "formTitle": "Tus datos",
      "name": "Nombre",
      "namePh": "¿Cómo te llamas?",
      "phone": "Teléfono",
      "phonePh": "+34 600 000 000",
      "submit": "Reservar",
      "formHint": "Al reservar aceptas que el salón te contacte para gestionar tu cita.",
      "doneTitle": "¡Cita reservada! 💛",
      "perksTitle": "Qué más hace el bot",
      "perks": [
        "Reserva sin web: una nueva cita en un par de toques, el bot ya te conoce.",
        "Reserva sin llamadas: eliges servicio y hora cuando te viene bien.",
        "Te avisa el primero de ofertas y promociones, sin spam; lo desactivas con un toque.",
        "Cambia o cancela la cita sin llamar: solo te muestra las horas libres.",
        "Responde sobre precios, dirección y horario a cualquier hora.",
        "Te avisa cuando toca renovar tu manicura."
      ],
      "ics": "Añadir al calendario",
      "again": "Reservar otra cita",
      "anyMaster": "Cualquiera",
      "searching": "Buscando horas libres…",
      "noSlots": "No quedan horas este día",
      "noSlotsHint": "Ahora mismo no hay horas libres. Prueba con otro día o escríbenos por Instagram.",
      "loadFail": "No se han podido cargar los servicios. Recarga la página.",
      "errName": "Escribe tu nombre",
      "errPhone": "Escribe tu teléfono",
      "errGeneric": "No se ha podido reservar. Inténtalo de nuevo.",
      "taken": "Esa hora acaba de ocuparse. Elige otra.",
      "connectBot": "Recuérdame la cita el día antes",
      "botOff": "Los recordatorios se activarán tras la configuración",
      "icsTitle": "{service} · {salon}",
      "pickService": "Elige un servicio",
      "pickMaster": "Elige profesional",
      "pickTime": "Elige una hora",
      "done": "Reservado: {service}, {day} a las {time}",
      "lang": "es",
      "hUnit": "h",
      "mUnit": "min",
      "stepsAria": "Pasos de la reserva"
    }
  },
  features: { booking: true, gallery: true },
  design: {}
}
const loaded = realFetch('data.json').then(r => r.json())
const booked = []
let nextId = 1000

const pad = n => String(n).padStart(2, '0')
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const wdOf = s => { const w = parse(s).getDay(); return w === 0 ? 7 : w }
const clock = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }
const rng = seed => () => (seed = Math.imul(seed ^ (seed >>> 15), 2246822519) >>> 0, (seed ^ (seed >>> 13)) / 4294967296 + .5)

const busy = (D, mid, day) => {
  const wins = D.hours[mid]?.[wdOf(day)] || []
  const r = rng(hash(`${mid}:${day}`))
  const out = []
  for (const [a, b] of wins) {
    const n = Math.floor(Math.abs(r()) * 2.4)
    for (let i = 0; i < n; i++) {
      const len = [60, 90, 120][Math.floor(Math.abs(r()) * 3) % 3]
      const s = a + Math.floor(Math.abs(r()) * Math.max(1, (b - a - len) / 30)) * 30
      out.push([s, s + len])
    }
  }
  return out.concat(booked.filter(x => x.mid === mid && x.day === day).map(x => [x.min, x.min + x.len]))
}

const freeSlots = (D, mid, svc, day) => {
  const t0 = parse(day).getTime()
  const bs = busy(D, mid, day)
  const out = []
  for (const [a, b] of D.hours[mid]?.[wdOf(day)] || [])
    for (let s = a; s + svc.min <= b; s += 30) {
      if (t0 + s * 6e4 <= Date.now()) continue
      if (bs.some(([x, y]) => s < y && s + svc.min > x)) continue
      out.push(s)
    }
  return out
}

const svcOf = (D, id) => D.salon.categories.flatMap(c => c.services).find(s => s.id === id)

const daySlots = (D, svc, day, master) => {
  const res = {}
  for (const mid of master ? [master] : svc.masters) for (const s of freeSlots(D, mid, svc, day)) (res[s] ||= []).push(mid)
  return Object.entries(res).map(([s, m]) => ({ time: clock(+s), min: +s, masters: m })).sort((a, b) => a.min - b.min)
}

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })

window.fetch = async (url, opts) => {
  const u = String(url)
  if (u.startsWith('api/config')) return json(CFG)
  if (!u.startsWith('api/')) return realFetch(url, opts)
  const D = await loaded
  const q = new URL(u, location.href).searchParams
  if (u.startsWith('api/salon')) return json(D.salon)
  if (u.startsWith('api/slots')) {
    const svc = svcOf(D, +q.get('service'))
    const [y, m, d] = q.get('day').split('-').map(Number)
    const n = Math.min(+q.get('days') || 1, 21)
    return json(Array.from({ length: n }, (_, i) => { const day = ymd(new Date(y, m - 1, d + i)); return { day, slots: daySlots(D, svc, day, +q.get('master') || 0) } }))
  }
  if (u.startsWith('api/book')) {
    const b = JSON.parse(opts.body)
    const svc = svcOf(D, +b.service)
    if (!freeSlots(D, +b.master, svc, b.day).includes(+b.min)) return json({ error: 'taken' }, 409)
    booked.push({ mid: +b.master, day: b.day, min: +b.min, len: svc.min })
    return json({ id: nextId++, bot: '#demo' })
  }
  return json({ error: 'none' }, 404)
}

document.addEventListener('click', e => {
  const a = e.target.closest('#bot-c a')
  if (!a) return
  e.preventDefault()
  a.insertAdjacentHTML('afterend', '<p class="demo-note">En la versión real, aquí se abre el bot de Telegram del salón con tu cita y el recordatorio.</p>')
  a.remove()
})
})()
