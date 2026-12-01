// 테스트 전용 메모리 저장소(db/store와 같은 함수 모양)
function memoryStore() {
  let rows = {}
  let seq = 0
  const get = c => rows[c] || []
  const set = (c, v) => { rows = { ...rows, [c]: v } }
  return {
    insert: async (c, d) => {
      const r = { id: ++seq, created_at: new Date().toISOString(), ...d }
      set(c, [...get(c), r])
      return r
    },
    find: async (c, w) => w ? get(c).filter(w) : get(c),
    findOne: async (c, w) => get(c).find(w || (() => true)) || null,
    update: async (c, w, p) => { set(c, get(c).map(r => w(r) ? { ...r, ...p } : r)) },
    remove: async (c, w) => { set(c, get(c).filter(r => !w(r))) },
  }
}

// 실제 DB 대신 메모리 저장소를 끼운 앱. 로컬 .env의 알림·메일 설정은 비활성화한다.
function testApp() {
  process.env.SUPABASE_SERVICE_KEY = 'test-secret'
  process.env.ADMIN_PASSWORD = 'test-admin'
  process.env.TELEGRAM_BOT_TOKEN = ''
  process.env.TELEGRAM_CHAT_ID = ''
  process.env.EMAIL_USER = ''
  const path = require.resolve('../db/store')
  const store = memoryStore()
  require.cache[path] = { id: path, filename: path, loaded: true, exports: store }
  return { app: require('../server'), store }
}

module.exports = { testApp }
