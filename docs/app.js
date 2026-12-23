import { relations, examples, cases } from './stories.js'
import { parse, anonymize } from './import.js'
import { mediate } from './mediate.js'

const $ = id => document.getElementById(id)
const text = (id, value) => { $(id).textContent = value }
const show = (id, visible) => { $(id).hidden = !visible }
const item = (tag, value) => {
  const el = document.createElement(tag)
  el.textContent = value
  return el
}
function buttons(node, labels, selected, choose) {
  node.replaceChildren(...labels.map((label, i) => {
    const b = item('button', label)
    b.setAttribute('aria-pressed', selected === i)
    b.onclick = () => choose(i)
    return b
  }))
}
let relation = 0, sample = true, result, generation = 0, pending
const raw = $('raw')
function warn(message = '') {
  text('error', message)
  show('error', !!message)
}
function showDraft(names, index) {
  buttons($('speakers'), names.map(n => n + '说'), index, i => showDraft(names, i))
  text('draft', result.replies[index])
  text('copy', '复制这句')
}
function render(chat, data, ai = false) {
  result = data
  show('empty', false)
  show('safe', data.unsafe)
  show('analysis', !data.unsafe)
  text('mode', ai ? '模型建议' : sample ? '示例 · 本地分析' : '本地分析')
  if (data.unsafe) return
  for (const k of ['verdict', 'action', 'language', 'lens', 'fix']) text(k, data[k])
  show('proof', !!data.evidence?.length)
  $('proof').open = false
  $('evidence').replaceChildren(...(data.evidence ?? []).map(e =>
    item('p', '第 ' + e.line + ' 条 · ' + chat.names[e.side] + '「' + e.quote + '」')))
  showDraft(ai ? ['甲方', '乙方'] : chat.names, 0)
}
function reset() {
  generation++
  warn()
  result = null
  for (const id of ['verdict','action','language','fix','lens','evidence','speakers','draft','mapping','modelError']) text(id, '')
  $('review').value = ''
  show('analysis', false)
  show('safe', false)
  show('empty', true)
  text('mode', '等待分析')
  try {
    const c = parse(raw.value)
    text('readout', c.names.join(' / ') + ' · ' + c.messages.length + ' 条' + (c.skipped ? ' · 忽略 ' + c.skipped + ' 条' : ''))
  } catch { text('readout', raw.value.length + ' 字') }
}

function run(focus = true) {
  reset()
  try {
    const c = parse(raw.value)
    render(c, mediate(c, relation))
    if (focus && matchMedia('(max-width:850px)').matches) $('report').focus()
  } catch (e) { warn(e.message); raw.focus() }
}
function loadSample() {
  raw.value = examples[relation].text
  sample = true
  run(false)
}
function choices(i) {
  relation = i
  buttons($('relations'), relations, relation, choices)
  text('example', '示例 · ' + examples[i].title)
  if (sample) loadSample()
  else reset()
}
raw.oninput = () => { sample = false; reset() }
$('example').onclick = () => {
  if (sample || !raw.value.trim() || confirm('载入示例将替换当前对话，继续吗？')) loadSample()
}
$('clear').onclick = () => {
  sample = false
  raw.value = ''
  reset()
  raw.focus()
}
$('submit').onclick = () => run()
$('import').onclick = () => $('file').click()
$('file').onchange = async event => {
  const file = event.target.files[0]
  if (!file) return
  event.target.value = ''
  const id = generation
  try {
    if (file.size > 524288) throw Error('文件超过 512 KB，请截取一段再导入。')
    const ext = file.name.split('.').pop().toLowerCase()
    if (!['json', 'csv', 'txt'].includes(ext)) throw Error('仅接受 TXT、JSON 或 CSV 文件。')
    const source = await file.text()
    if (id !== generation) return
    const c = parse(source, ext)
    const normalized = c.messages.map(m => c.names[m.side] + '：' + m.text.replace(/\n/g, ' ')).join('\n')
    if (normalized.length > 80000 || c.names.some(n => /[:：\n\r]/.test(n))) throw Error('消息过长或昵称中含冒号、换行，请整理后再试。')
    if (!sample && raw.value.trim() && !confirm('要用文件中的对话替换当前内容吗？')) return
    raw.value = normalized
    sample = false
    reset()
    if (c.skipped) warn('已忽略 ' + c.skipped + ' 条无效或非文字消息，请核对对话。')
  } catch (e) { warn(e.message) }
}
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('draft').textContent)
    text('copy', '已复制')
  } catch { text('copy', '请手动选择文字复制') }
}

let backend = null
if (location.hostname === '127.0.0.1') {
  fetch('/api/status').then(r => r.json()).then(x => {
    if (x.provider && x.model) {
      backend = x
      text('ai', '用模型再看看')
    }
  }).catch(() => {})
}
$('ai').onclick = () => {
  show('setup', !backend)
  show('preview', !!backend)
  if (backend) {
    try {
      const c = parse(raw.value)
      const data = mediate(c, relation)
      if (data.unsafe) { run(); return }
      const review = anonymize(c)
      if (review.length > 12000) throw Error('模型模式请精简至 12000 字符内。')
      text('destination', backend.provider + ' · ' + backend.model + ' · 关系为' + relations[relation])
      text('mapping', '甲方是' + c.names[0] + '，乙方是' + c.names[1] + '。这行对应关系只在本机显示。')
      $('review').value = review
      resetConsent()
    } catch (e) { warn(e.message); return }
  }
  $('model').showModal()
}
function resetConsent() {
  $('consent').checked = false
  $('send').disabled = true
  text('modelError', '')
}
$('review').oninput = resetConsent
$('consent').onchange = () => { $('send').disabled = !$('consent').checked || !!pending }
$('close').onclick = () => $('model').close()
$('model').onclose = () => {
  pending?.abort()
  $('review').value = ''
  text('mapping', '')
  resetConsent()
}
$('send').onclick = async () => {
  if (pending || !$('consent').checked || !backend) return
  const controller = new AbortController()
  pending = controller
  $('send').disabled = true
  $('review').disabled = $('consent').disabled = true
  text('send', '正在等待模型…')
  try {
    const r = await fetch('/api/mediate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ text: $('review').value, relation: relations[relation], consent: true })
    })
    if (!r.ok) throw Error()
    const answer = await r.json()
    if (!controller.signal.aborted) {
      render(null, { ...answer, replies: [answer.a, answer.b] }, true)
      $('model').close()
      $('report').focus()
    }
  } catch {
    if (!controller.signal.aborted) text('modelError', '模型未能返回有效建议。请检查配置、甲乙方标签或网络，也可以继续用本地评理。')
  } finally {
    pending = null
    $('review').disabled = $('consent').disabled = false
    text('send', '确认发送给模型')
    $('send').disabled = !$('consent').checked
  }
}

function makeCase(c) {
  const panel = item('article', '')
  panel.className = 'card'
  const tag = item('span', relations[c.kind] + ' · 虚构')
  tag.className = 'label'
  const opts = item('div', '')
  const opinion = item('p', '')
  opinion.className = 'opinion'
  opinion.hidden = true
  const labels = [c.a, c.b, '双方都有', '信息不足']
  function vote(i) {
    buttons(opts, labels, i, vote)
    opinion.hidden = i < 0
    opinion.textContent = i < 0 ? '' : '你的选择是「' + labels[i] + '」。换个角度想，' + c.note
  }
  vote(-1)
  panel.append(tag, item('h2', c.title), item('p', c.story), item('b', '谁更需要先补救？'), opts, opinion)
  return panel
}
function route() {
  const jury = location.hash === '#jury'
  show('talk', !jury)
  show('jury', jury)
  $('toJury').setAttribute('aria-current', jury ? 'page' : 'false')
  $('toTalk').setAttribute('aria-current', jury ? 'false' : 'page')
  text('kicker', jury ? '听听不同的想法' : '两个人的事，一起捋一捋')
  $('heroTitle').replaceChildren(jury ? '换你来当' : '气话放一放，', item('em', jury ? '和事佬。' : '有话好好说。'))
  text('intro', jury ? '读一段小故事，选出你的判断，再看看调解思路。' : '看看谁该先补救，哪句话伤了人，再给彼此留个台阶。')
  window.scrollTo(0, 0)
}
$('cases').append(...cases.map(makeCase))
window.onhashchange = route
window.addEventListener('pagehide', () => {
  if ($('model').open) $('model').close()
  raw.value = ''
  reset()
})
choices(0)
route()
