import assert from 'node:assert/strict'
import test from 'node:test'

const head = {
  children: [],
  appendChild(el) { this.children.push(el) },
}
class FakeStyleElement {
  dataset = {}
  textContent = ''
  remove() {
    const index = head.children.indexOf(this)
    if (index >= 0) head.children.splice(index, 1)
  }
}
globalThis.document = {
  head,
  querySelector: () => head.children.find(el => el.dataset.plugin === 'dsh-unrestricted') ?? null,
  createElement: () => new FakeStyleElement(),
}
const { ensureStyles } = await import('../src/client/styles.ts')

test('样式标签引用计数：先释放的一方不摘掉仍在挂载的一方，最后一释放才移除', () => {
  const first = ensureStyles()
  const second = ensureStyles()
  assert.equal(head.children.length, 1)
  first()
  assert.equal(head.children.length, 1, '第一方释放后标签仍在')
  second()
  assert.equal(head.children.length, 0, '双方都释放后标签移除')
  second()
  assert.equal(head.children.length, 0, '重复释放幂等')
  const third = ensureStyles()
  assert.equal(head.children.length, 1, '全部释放后可重新挂载')
  third()
  assert.equal(head.children.length, 0)
})
