import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse, anonymize } from '../docs/import.js'
import { mediate } from '../docs/mediate.js'
import { examples } from '../docs/stories.js'

for (const [i, file] of ['wechat.txt', 'messages.csv', 'messages.json'].entries()) {
  test('import ' + file, () => {
    const chat = parse(readFileSync(new URL('../examples/' + file, import.meta.url), 'utf8'), file.split('.')[1])
    assert.equal(chat.names.length, 2)
    assert.equal(chat.messages.length, i ? 3 : 4)
    assert.ok(mediate(chat, i).verdict.startsWith(chat.names[1]))
  })
}
test('keep quoted CSV commas and newlines', () => {
  const chat = parse('\uFEFF发送人,内容\r\n甲,"a,b\nc"\r\n乙,"你好""呀"','csv')
  assert.equal(chat.messages[0].text, 'a,b\nc')
  assert.equal(chat.messages[1].text, '你好"呀')
})
test('handle merged text, headers, metadata, multiline and skipped media', () => {
  const c = parse('以下是聊天记录\n[20:45] 甲：今天\n还好吗\n乙：[图片]\n20:47 乙:好')
  assert.equal(c.messages[0].text, '今天\n还好吗')
  assert.equal(c.skipped, 1)
})
test('accept messages array wrapper', () => {
  const c = parse('{"messages":[{"from":"阿蓝","content":"一"},{"from":"阿黄","content":"二"}]}')
  assert.equal(c.names[1], '阿黄')
})
test('reject malformed, single party, group and long chat', () => {
  for (const s of ['','{','甲：你好','甲：好\n乙：嗯\n丙：哈','甲：一\n乙：二\n'.repeat(251)]) {
    assert.throws(() => parse(s))
  }
  assert.throws(() => parse('sender,text\n甲,"未闭合', 'csv'))
})
test('preview replaces names, numbers, links and addresses', () => {
  const t = anonymize(parse('小舟：阿林去 https://example.org\n阿林：小舟的号码是12345678，foo@example.org'))
  assert.doesNotMatch(t,/小舟|阿林|example|1234/)
  assert.match(t,/甲方：乙方/)
})
test('distinguish missed commitments and speech', () => {
  const report = mediate(parse(examples[0].text), 0)
  assert.match(report.action,/阿川/)
  assert.match(report.language,/小满/)
  assert.deepEqual(report.evidence.map(e => e.line), [2,3])
  assert.equal(report.replies.length, 2)
})
test('a reported quote is not an admission', () => {
  const report = mediate(parse('甲：他说“我迟到了”\n乙：你说我迟到了吗？'), 0)
  assert.match(report.action,/不足/)
})
test('a topic suggests a question, not a verdict', () => {
  const report = mediate(parse('甲：怎么没回消息？\n乙：刚刚忙完。'), 1)
  assert.match(report.action,/不足/)
  assert.match(report.fix,/紧急/)
})
test('safety takes priority over blame and replies', () => {
  for (const message of ['我要打你','他动手打我了','拿 刀','不想活了']) {
    assert.deepEqual(mediate(parse('甲：' + message + '\n乙：我迟到了。'), 0), { unsafe:true })
  }
})
test('both parties can acknowledge different actions', () => {
  const result = mediate(parse('甲：我迟到了。\n乙：我没还你钱。'), 2)
  assert.match(result.verdict,/两边/)
  assert.match(result.replies[1],/钱/)
})
test('treat HTML-like text as plain text', () => {
  const chat = parse('<b>甲</b>：钱呢？\n乙：我没还你。')
  assert.equal(chat.names[0], '<b>甲</b>')
})
