'use strict';

(() => {
  function shuffle(values, random = Math.random) {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index--) {
      const swap = Math.floor(random() * (index + 1));
      [result[index], result[swap]] = [result[swap], result[index]];
    }
    return result;
  }

  function forQuestion(question, language = 'da', random = Math.random) {
    if (question.type === 'fri') return { options: [], correct: -1, order: [] };
    if (question.type === 'sandt_falsk') {
      const labels = language === 'en' ? ['True', 'False'] : ['Sandt', 'Falsk'];
      const options = shuffle(labels, random);
      return { options, correct: options.indexOf(question.korrekt), order: options.map(option => labels.indexOf(option)) };
    }
    const answers = [question.korrekt, ...(question.forkerte || [])];
    const options = shuffle(answers, random);
    return { options, correct: options.indexOf(question.korrekt), order: options.map(option => answers.indexOf(option)) };
  }

  window.QJAnswerOptions = { shuffle, forQuestion };
})();
