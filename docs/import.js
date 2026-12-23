// Only parse text deliberately supplied by the user. No database or client access.
function csvRows(text) {
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++ }
      else quoted = !quoted
    } else if (c === ',' && !quoted) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' && !quoted) {
      rows.push([...row, cell])
      cell = ''
      row = []
    } else cell += c
  }
  if (quoted) throw Error('CSV 引号没有闭合。')
  rows.push([...row, cell])
  const header = rows.shift().map(s => s.trim())
  return rows.map(r => Object.fromEntries(header.map((key, i) => [key, r[i]])))
}

function fromRows(rows) {
  if (!Array.isArray(rows)) throw Error('请使用消息数组或带有 messages 数组的 JSON。')
  return rows.map(r => {
    const from = r?.sender ?? r?.from ?? r?.name ?? r?.nickname ?? r?.nickName ?? r?.发言人 ?? r?.发送人 ?? r?.发送者
    const body = r?.text ?? r?.content ?? r?.message ?? r?.内容 ?? r?.消息
    return { from, body }
  })
}

const clock = /^(?:(?:\d{4}[-/.年])?\d{1,2}[-/.月]\d{1,2}日?\s+|昨天\s*|今天\s*|星期[一二三四五六日]\s*)?(?:上午|下午|晚上)?\s*\d{1,2}:\d{2}(?::\d{2})?$/
function fromText(text) {
  const out = []
  let pending = ''
  for (let line of text.split('\n')) {
    line = line.trim()
    if (!line || clock.test(line) || /^(?:以下是.*聊天记录|[-=]{5,}|.*的聊天记录如下)/.test(line)) continue
    line = line.replace(/^\[[^\]]*\d{1,2}:\d{2}[^\]]*\]\s*/, '')
      .replace(/^(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\s+)?\d{1,2}:\d{2}(?::\d{2})?\s+/, '')
    const timed = line.match(/^(.{1,40}?)\s+((?:\d{4}[-/.年])?\d{1,2}[-/.月]\d{1,2}日?\s+.*|\d{1,2}:\d{2}(?::\d{2})?)$/)
    if (timed && !/[:：]/.test(timed[1]) && clock.test(timed[2])) {
      pending = timed[1]
      continue
    }
    const m = line.match(/^([^:：]{1,40})[:：]\s*(.*)$/)
    if (pending) {
      out.push({ from: pending, body: line })
      pending = ''
    } else if (m) {
      if (m[2]) out.push({ from: m[1], body: m[2] })
      else pending = m[1]
    } else if (out.length) out.at(-1).body += '\n' + line
    else out.push({})
  }
  if (pending) out.push({})
  return out
}

export function parse(text, format = 'txt') {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
  if (!text) throw Error('先写下两个人各自说过的话。')
  if (text.length > 80000) throw Error('一次最多 8 万字符，请只保留相关片段。')
  let rows
  if (format === 'json' || /^\s*(?:\[\s*\{|\{)/.test(text)) {
    let value
    try { value = JSON.parse(text) } catch { throw Error('JSON 无法解析，请检查格式。') }
    rows = fromRows(value?.messages ?? value)
  } else if (format === 'csv' || /^(?:sender|name|发送人|发送者|发言人),/i.test(text)) {
    rows = fromRows(csvRows(text))
  } else rows = fromText(text)
  const names = [], messages = []
  for (const row of rows) {
    if (typeof row.from !== 'string' || typeof row.body !== 'string') continue
    const name = row.from.trim(), body = row.body.trim()
    if (!name || name.length > 40 || !body || /^\[(?:图片|语音|动画表情|视频|文件|表情|转账)\]$/.test(body)) continue
    if (!names.includes(name)) names.push(name)
    if (names.length > 2) throw Error('识别到三人以上。请只保留两位当事人的发言，并检查冒号前的称呼。')
    messages.push({ side: names.indexOf(name), text: body })
  }
  if (names.length !== 2) throw Error('需要两位发言人。请按「小林：……」和「阿远：……」分行填写。')
  if (messages.length > 500) throw Error('请选取不超过 500 条的相关对话。')
  return { names, messages, skipped: rows.length - messages.length }
}

export function anonymize({ names, messages }) {
  return messages.map(m => {
    let s = m.text
    for (const name of [...names].sort((a, b) => b.length - a.length)) {
      if (name.length > 1) s = s.replaceAll(name, names.indexOf(name) ? '乙方' : '甲方')
    }
    s = s.replace(/https?:\/\/[^\s]+/gi, '[链接]')
      .replace(/[\w.+-]+@[\w.-]+\.[a-z]+/gi, '[邮箱]')
      .replace(/(?:微信号?|微信ID|wxid|wechat|QQ)\s*[:：=]?\s*[a-z0-9_-]{5,}/gi, '[账号]')
      .replace(/\d[\d \-]{5,}\d[Xx]?/g, '[号码]')
    return (m.side ? '乙方' : '甲方') + '：' + s.replace(/\s*\n\s*/g, ' ')
  }).join('\n')
}
