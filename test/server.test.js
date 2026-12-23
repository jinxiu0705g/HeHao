import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { bridge } from '../server.js'

const config = { HEHAO_ENDPOINT:'https://model.example/v1/chat/completions', HEHAO_MODEL:'fixture', HEHAO_API_KEY:'fixture-only' }
const input = { text:'甲方：怎么没回消息？\n乙方：还在开会。', consent:true, relation:'情侣' }
const example = { verdict:'沟通', action:'问清楚', language:'语气', lens:'关系', fix:'下次', a:'你好', b:'收到' }

async function harness(t, env=config, result=JSON.stringify(example)) {
  const calls = []
  const server = bridge(env, async (url, init) => {
    calls.push({ url, init })
    return Response.json({ choices:[{ message:{ content:result } }] })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.closeAllConnections(); server.close() })
  const base = 'http://127.0.0.1:' + server.address().port
  const get = path => fetch(base + path)
  const submit = (data=input, origin=base) => fetch(base + '/api/mediate', {
    method:'POST', headers:{ origin, 'Content-Type':'application/json' }, body:JSON.stringify(data)
  })
  return { get, submit, calls }
}

test('static assets only and no provider without configuration', async t => {
  const { get, submit } = await harness(t, {})
  assert.equal((await get('/')).status, 200)
  for (const path of ['/.env','/server.js','/api/mediate']) assert.equal((await get(path)).status, 404)
  assert.equal((await submit()).status, 404)
})
test('only provider origin and model are visible', async t => {
  const {get} = await harness(t)
  assert.deepEqual(await (await get('/api/status')).json(), { provider:'https://model.example', model:'fixture' })
})
test('reject unconfirmed, badly labelled and cross-origin requests', async t => {
  const {submit, calls} = await harness(t)
  assert.equal((await submit({...input,consent:false})).status,400)
  assert.equal((await submit({...input,text:'原名：你好\n乙方：好'})).status,400)
  assert.equal((await submit(input,'https://other.example')).status,403)
  assert.equal(calls.length,0)
})
test('safety pause before contacting provider', async t => {
  const {submit,calls} = await harness(t)
  const res = await submit({...input, text:'甲方：我要打你\n乙方：不要'})
  assert.deepEqual(await res.json(),{unsafe:true})
  assert.equal(calls.length,0)
})
test('send only reviewed contents to configured provider', async t => {
  const {submit,calls} = await harness(t)
  assert.deepEqual(await (await submit({...input,privateNote:'omit this'})).json(),example)
  assert.equal(calls.length,1)
  assert.equal(calls[0].init.headers.Authorization,'Bearer fixture-only')
  assert.equal(calls[0].init.redirect,'error')
  assert.doesNotMatch(calls[0].init.body,/omit this|fixture-only/)
})
test('reject unexpected model response', async t => {
  const {submit} = await harness(t,config,'invalid')
  assert.equal((await submit()).status,502)
})
test('reject plaintext provider outside loopback', () => {
  assert.throws(() => bridge({...config,HEHAO_ENDPOINT:'http://model.example/api'}))
})
