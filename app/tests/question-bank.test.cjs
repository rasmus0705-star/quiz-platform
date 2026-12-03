const test = require('node:test')
const assert = require('node:assert/strict')
const { convert, allowedByLicense, BANK_TILLAD_NC } = require('../question-bank.js')

test('CC BY-NC questions are controlled by the editor setting', () => {
  const question = { data: { kilde: { license: 'CC BY-NC 4.0' } } }
  assert.equal(BANK_TILLAD_NC, true)
  assert.equal(allowedByLicense(question), true)
  assert.equal(allowedByLicense(question, false), false)
  assert.equal(allowedByLicense({ data: { kilde: { navn: 'psch.dk' } } }, false), true)
})

test('multiple choice becomes four unique options with a string answer key', () => {
  const item = { id: 'q1', kind: 'question', type: 'mc', question: 'Q?', data: { korrekt: 'A', forkerte: ['B','C','D'] } }
  const result = convert(item, { random: () => 0 })
  assert.equal(result.activity.type, 'mc')
  assert.equal(result.activity.options.length, 4)
  assert.equal(new Set(result.activity.options).size, 4)
  assert.equal(result.answerKey.correct, 'A')
})

test('true false becomes a two-option multiple choice question', () => {
  const result = convert({ id: 'q2', kind: 'question', type: 'sandt_falsk', question: 'Q?', data: { korrekt: 'Falsk' } })
  assert.deepEqual(result.activity.options, ['Sandt','Falsk'])
  assert.equal(result.answerKey.correct, 'Falsk')
})

test('free text keeps commas as one accepted answer', () => {
  const result = convert({ id: 'q3', kind: 'question', type: 'fri', question: 'Q?', data: { korrekt: 'København, Danmark' } })
  assert.equal(result.activity.type, 'tekst')
  assert.deepEqual(result.answerKey.correct, ['København, Danmark'])
})

test('timeline becomes a numeric activity with selected tolerance', () => {
  const item = { id: 'tl1', kind: 'timeline', data: { event: 'Begivenhed', year: 1999 } }
  const result = convert(item, { tolerance: 4 })
  assert.equal(result.activity.type, 'tal')
  assert.equal(result.activity.question, 'Gæt årstallet: Begivenhed')
  assert.equal(result.answerKey.correct, 1999)
  assert.equal(result.answerKey.tolerance, 4)
})
