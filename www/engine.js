/* ==========================================================================
   YKS MATEMATİK (TYT + AYT) BİRLEŞİK PARAMETRİK SORU MOTORU (engine.js)
   DOM / HTML üretmez; yalnızca saf veri nesneleri döndürür.
   ========================================================================== */
(function (root) {
  'use strict';

  const __g = typeof globalThis !== 'undefined' ? globalThis : root;

  // --- PART 1: CORE UTILS & TYT ÜSLÜ SAYILAR + KÖKLÜ ÖNİZLEME ---
(function () {
  'use strict';

  let _idCounter = 0;

  const Utils = {
    randInt(min, max) {
      const lo = Math.ceil(Math.min(min, max));
      const hi = Math.floor(Math.max(min, max));
      return Math.floor(Math.random() * (hi - lo + 1)) + lo;
    },

    pick(arr) {
      if (!Array.isArray(arr) || arr.length === 0) {
        throw new Error('Utils.pick requires a non-empty array');
      }
      return arr[Math.floor(Math.random() * arr.length)];
    },

    shuffle(arr) {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    },

    gcd(a, b) {
      let x = Math.abs(Math.trunc(a));
      let y = Math.abs(Math.trunc(b));
      while (y !== 0) {
        const t = x % y;
        x = y;
        y = t;
      }
      return x;
    },

    formatSigned(n, isFirst = false) {
      return n >= 0
        ? (isFirst ? String(n) : '+ ' + n)
        : (isFirst ? '-' + Math.abs(n) : '- ' + Math.abs(n));
    },

    formatTerm(coeff, varStr, isFirst = false) {
      if (coeff === 0) return '';
      if (!varStr) {
        return Utils.formatSigned(coeff, isFirst);
      }
      const abs = Math.abs(coeff);
      const coeffPart = abs === 1 ? '' : String(abs);
      if (coeff > 0) {
        return (isFirst ? '' : '+ ') + coeffPart + varStr;
      }
      return (isFirst ? '-' : '- ') + coeffPart + varStr;
    },

    formatPoly(coeffs, varName = 'x') {
      if (!Array.isArray(coeffs) || coeffs.length === 0) return '0';
      const deg = coeffs.length - 1;
      const parts = [];
      for (let i = 0; i < coeffs.length; i++) {
        const c = coeffs[i];
        if (c === 0) continue;
        const power = deg - i;
        let varStr = '';
        if (power === 1) {
          varStr = varName;
        } else if (power > 1) {
          varStr = `${varName}^${power}`;
        }
        const term = Utils.formatTerm(c, varStr, parts.length === 0);
        if (term) parts.push(term);
      }
      return parts.length > 0 ? parts.join(' ') : '0';
    },

    makeId(prefix = 'q') {
      _idCounter += 1;
      return `${prefix}_${Date.now().toString(36)}_${_idCounter}_${Math.floor(Math.random() * 10000)}`;
    },

    buildNumericOptions(correct, distractors = [], opts = {}) {
      if (!Number.isSafeInteger(correct) || Math.abs(correct) > 10000) {
        throw new Error(`buildNumericOptions: invalid correct value (${correct})`);
      }

      const nonNegative = Boolean(opts.nonNegative);
      const rawMin = opts.minVal !== undefined ? opts.minVal : -10000;
      const rawMax = opts.maxVal !== undefined ? opts.maxVal : 10000;
      const minVal = Math.max(-10000, nonNegative ? Math.max(0, rawMin) : rawMin);
      const maxVal = Math.min(10000, rawMax);

      if (correct < minVal || correct > maxVal) {
        throw new Error(`buildNumericOptions: correct (${correct}) outside [${minVal}, ${maxVal}]`);
      }

      const isValidCandidate = (val) =>
        Number.isSafeInteger(val) &&
        Math.abs(val) <= 10000 &&
        val >= minVal &&
        val <= maxVal;

      const values = new Set([correct]);

      if (Array.isArray(distractors)) {
        for (let i = 0; i < distractors.length && values.size < 5; i++) {
          const d = distractors[i];
          if (isValidCandidate(d) && !values.has(d)) {
            values.add(d);
          }
        }
      }

      const maxAttempts = 100;
      let attempts = 0;
      while (values.size < 5 && attempts < maxAttempts) {
        attempts += 1;
        const step = Utils.randInt(1, 12);
        const sign = Math.random() < 0.5 ? -1 : 1;
        const cand = correct + sign * step;
        if (isValidCandidate(cand) && !values.has(cand)) {
          values.add(cand);
        }
      }

      // Deterministic fallback if random neighborhood was constrained by minVal/maxVal
      let offset = 1;
      while (values.size < 5 && offset <= 20000) {
        if (isValidCandidate(correct + offset) && !values.has(correct + offset)) {
          values.add(correct + offset);
        }
        if (values.size < 5 && isValidCandidate(correct - offset) && !values.has(correct - offset)) {
          values.add(correct - offset);
        }
        offset += 1;
      }

      if (values.size !== 5) {
        throw new Error('buildNumericOptions: unable to build 5 unique options');
      }

      const shuffled = Utils.shuffle(Array.from(values));
      const correctIndex = shuffled.indexOf(correct);
      return {
        options: shuffled.map(String),
        correctIndex
      };
    },

    buildCategoricalOptions(correctText, distractorTexts = []) {
      const correct = String(correctText).trim();
      if (!correct || correct === 'undefined' || correct === 'NaN') {
        throw new Error('buildCategoricalOptions: invalid correctText');
      }

      const set = new Set([correct]);
      if (Array.isArray(distractorTexts)) {
        for (let i = 0; i < distractorTexts.length && set.size < 5; i++) {
          const text = String(distractorTexts[i]).trim();
          if (text && text !== 'undefined' && text !== 'NaN' && !set.has(text)) {
            set.add(text);
          }
        }
      }

      if (set.size !== 5) {
        throw new Error(`buildCategoricalOptions: expected 5 unique options, got ${set.size}`);
      }

      const shuffled = Utils.shuffle(Array.from(set));
      const correctIndex = shuffled.indexOf(correct);
      return {
        options: shuffled,
        correctIndex
      };
    },

    validateQuestion(q) {
      if (!q || typeof q !== 'object') return false;
      if (!Array.isArray(q.options) || q.options.length !== 5) return false;
      if (new Set(q.options).size !== 5) return false;
      if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 4) {
        return false;
      }
      if (typeof q.prompt !== 'string' || q.prompt.trim().length === 0) return false;
      if (typeof q.solution !== 'string' || q.solution.trim().length === 0) return false;

      const hasInvalidValue = (val) => {
        if (val === undefined || val === null) return true;
        if (typeof val === 'number') return Number.isNaN(val) || !Number.isFinite(val);
        if (typeof val === 'string') {
          return /\bNaN\b/.test(val) || /\bundefined\b/.test(val);
        }
        if (Array.isArray(val)) {
          return val.some(hasInvalidValue);
        }
        if (typeof val === 'object') {
          return Object.values(val).some(hasInvalidValue);
        }
        return false;
      };

      return !hasInvalidValue(q);
    },

    TemplateQueue: class TemplateQueue {
      constructor(templates) {
        if (!Array.isArray(templates) || templates.length === 0) {
          throw new Error('TemplateQueue requires a non-empty templates array');
        }
        this.templates = templates.slice();
        this.queue = [];
        this.lastKey = null;
      }

      _getKey(item) {
        return item && typeof item === 'object' && item.id !== undefined ? item.id : item;
      }

      _refill() {
        const nextBatch = Utils.shuffle(this.templates);
        if (nextBatch.length > 1 && this.lastKey !== null && this._getKey(nextBatch[0]) === this.lastKey) {
          const swapIdx = Utils.randInt(1, nextBatch.length - 1);
          const tmp = nextBatch[0];
          nextBatch[0] = nextBatch[swapIdx];
          nextBatch[swapIdx] = tmp;
        }
        this.queue = nextBatch;
      }

      next() {
        if (this.queue.length === 0) {
          this._refill();
        }
        const item = this.queue.shift();
        this.lastKey = this._getKey(item);
        return item;
      }

      reset() {
        this.queue = [];
        this.lastKey = null;
      }
    }
  };

  function createTopics(U) {
    const utils = U || Utils;

    const tytUsluTopic = {
      id: 'tyt_uslu',
      examId: 'tyt',
      number: 3,
      title: 'Üslü Sayılar',
      subtitle: 'Üs kuralları, negatif üs, üssün üssü ve üslü denklemler',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Tabanlar Aynı İken Çarpma ve Bölme',
            formula: 'a^m \\cdot a^n = a^{m+n} \\quad \\text{ve} \\quad \\frac{a^m}{a^n} = a^{m-n} \\quad (a \\neq 0)',
            note: 'Tabanları aynı üslü ifadeler çarpılırken üsler toplanır, bölünürken payın üssünden paydanın üssü çıkarılır.'
          },
          {
            title: 'Negatif Üs Kuralı',
            formula: 'a^{-n} = \\frac{1}{a^n} \\quad \\text{ve} \\quad \\left(\\frac{1}{a}\\right)^{-n} = a^n \\quad (a \\neq 0)',
            note: 'Negatif üs tabanı çarpmaya göre tersine çevirir; sayının işaretini değiştirmez.'
          },
          {
            title: 'Üssün Üssü Kuralı',
            formula: '(a^m)^n = a^{m \\cdot n}',
            note: 'Bir üslü ifadenin tekrar üssü alınırken üsler birbiriyle çarpılır.'
          },
          {
            title: 'Parantez ve İşaret Kuralı',
            formula: '(-a)^{2k} = a^{2k}, \\quad (-a)^{2k+1} = -a^{2k+1}, \\quad -a^{2k} = -(a^{2k})',
            note: 'Çift kuvvet yalnızca parantez içindeki eksi işaretini artı yapar; parantez yoksa eksi işareti üsten etkilenmez.'
          }
        ],
        example: {
          prompt: '$\\dfrac{(2^3)^4 \\cdot 2^{-2}}{2^7}$ işleminin sonucu kaçtır?',
          solution: 'Üssün üssü kuralıyla $(2^3)^4 = 2^{12}$ yazılır. Paydaki çarpma işleminde üsler toplanır: $2^{12} \\cdot 2^{-2} = 2^{10}$. Son olarak bölme kuralı uygulanır: $\\dfrac{2^{10}}{2^7} = 2^{10-7} = 2^3 = 8$.'
        }
      },
      templates: [
        {
          id: 'tyt_uslu_t1',
          title: 'Taban Aynı Üs Toplama ve Çıkarma',
          type: 'numeric',
          generate() {
            const a = utils.pick([2, 3, 5]);
            const resExp = utils.randInt(1, 5);
            const m = utils.randInt(2, 6);
            let k = utils.randInt(2, 6);
            let n = resExp + k - m;
            if (n < 1) {
              k += 1 - n;
              n = 1;
            }
            const correct = a ** resExp;
            const distractors = [
              a ** (resExp + 1),
              resExp > 1 ? a ** (resExp - 1) : 1,
              a * resExp,
              resExp,
              a ** (resExp + 2),
              correct + a,
              Math.max(1, correct - a)
            ];
            const { options, correctIndex } = utils.buildNumericOptions(correct, distractors, {
              nonNegative: true,
              minVal: 1,
              maxVal: 10000
            });
            return {
              id: utils.makeId('tyt_uslu_t1'),
              templateId: 'tyt_uslu_t1',
              topicId: 'tyt_uslu',
              type: 'numeric',
              prompt: `$\\dfrac{${a}^{${m}} \\cdot ${a}^{${n}}}{${a}^{${k}}}$ işleminin sonucu kaçtır?`,
              options,
              correctIndex,
              solution: `Tabanlar aynı olduğu için paydaki üsler toplanır, paydadaki üs çıkarılır: $${a}^{${m} + ${n} - ${k}} = ${a}^{${resExp}} = ${correct}$.`
            };
          }
        },
        {
          id: 'tyt_uslu_t2',
          title: 'Negatif Üs İşlemleri',
          type: 'numeric',
          generate() {
            const variant = utils.randInt(0, 1);

            if (variant === 0) {
              const a = utils.pick([2, 3, 4, 5, 6]);
              const maxExpMap = { 2: 6, 3: 5, 4: 4, 5: 4, 6: 3 };
              const n = utils.randInt(2, maxExpMap[a]);
              const correct = a ** n;
              const distractors = [
                -(a ** n),
                a * n,
                -(a * n),
                a ** (n - 1),
                n ** a,
                correct + a
              ];
              const { options, correctIndex } = utils.buildNumericOptions(correct, distractors, {
                minVal: -10000,
                maxVal: 10000
              });
              return {
                id: utils.makeId('tyt_uslu_t2'),
                templateId: 'tyt_uslu_t2',
                topicId: 'tyt_uslu',
                type: 'numeric',
                prompt: `$\\left(\\dfrac{1}{${a}}\\right)^{-${n}}$ işleminin sonucu kaçtır?`,
                options,
                correctIndex,
                solution: `Negatif üs tabanı çarpmaya göre tersine çevirir: $\\left(\\dfrac{1}{${a}}\\right)^{-${n}} = ${a}^{${n}} = ${correct}$.`
              };
            }

            const a = utils.pick([2, 3, 5]);
            const diff = utils.randInt(0, a === 5 ? 4 : 5);
            const m = utils.randInt(2, 6);
            const n = m + diff;
            const correct = a ** diff;
            const distractors = [
              a ** (diff + 1),
              -(a ** diff),
              a * diff,
              diff,
              0,
              a ** (diff + 2),
              correct + a
            ];
            const { options, correctIndex } = utils.buildNumericOptions(correct, distractors, {
              minVal: -10000,
              maxVal: 10000
            });
            return {
              id: utils.makeId('tyt_uslu_t2'),
              templateId: 'tyt_uslu_t2',
              topicId: 'tyt_uslu',
              type: 'numeric',
              prompt: `$${a}^{-${m}} \\cdot ${a}^{${n}}$ işleminin sonucu kaçtır?`,
              options,
              correctIndex,
              solution: `Tabanlar aynı olduğundan üsler toplanır: $${a}^{-${m} + ${n}} = ${a}^{${diff}} = ${correct}$.`
            };
          }
        },
        {
          id: 'tyt_uslu_t3',
          title: 'Üssün Üssü',
          type: 'numeric',
          generate() {
            const variant = utils.randInt(0, 1);

            if (variant === 0) {
              const a = utils.pick([2, 3, 5]);
              let m = utils.randInt(2, 4);
              let n = utils.randInt(2, 4);
              const resExp = utils.randInt(1, a === 5 ? 4 : 5);
              if (m * n <= resExp) {
                m = 3;
                n = 3;
              }
              const prod = m * n;
              const k = prod - resExp;
              const correct = a ** resExp;
              const wrongAddExp = m + n - k;
              const distractors = [
                a ** (resExp + 1),
                resExp > 1 ? a ** (resExp - 1) : 1,
                a * resExp,
                resExp,
                wrongAddExp >= 0 && wrongAddExp <= 5 ? a ** wrongAddExp : correct + a
              ];
              const { options, correctIndex } = utils.buildNumericOptions(correct, distractors, {
                nonNegative: true,
                minVal: 1,
                maxVal: 10000
              });
              return {
                id: utils.makeId('tyt_uslu_t3'),
                templateId: 'tyt_uslu_t3',
                topicId: 'tyt_uslu',
                type: 'numeric',
                prompt: `$\\dfrac{(${a}^{${m}})^{${n}}}{${a}^{${k}}}$ işleminin sonucu kaçtır?`,
                options,
                correctIndex,
                solution: `Önce üssün üssü kuralıyla $(${a}^{${m}})^{${n}} = ${a}^{${m} \\cdot ${n}} = ${a}^{${prod}}$ bulunur. Ardından bölme kuralı uygulanır: $\\dfrac{${a}^{${prod}}}{${a}^{${k}}} = ${a}^{${prod}-${k}} = ${a}^{${resExp}} = ${correct}$.`
              };
            }

            const a = utils.pick([2, 3, 5, 7]);
            const m = utils.randInt(2, 5);
            const n = utils.randInt(2, 5);
            const p = utils.randInt(1, 5);
            const correct = m * n + p;
            const distractors = [
              m + n + p,
              m * (n + p),
              m * n - p,
              m * n,
              (m + n) * p
            ];
            const { options, correctIndex } = utils.buildNumericOptions(correct, distractors, {
              nonNegative: true,
              minVal: 1,
              maxVal: 10000
            });
            return {
              id: utils.makeId('tyt_uslu_t3'),
              templateId: 'tyt_uslu_t3',
              topicId: 'tyt_uslu',
              type: 'numeric',
              prompt: `$(${a}^{${m}})^{${n}} \\cdot ${a}^{${p}} = ${a}^{x}$ olduğuna göre $x$ kaçtır?`,
              options,
              correctIndex,
              solution: `Üssün üssü ve çarpma kurallarıyla sol taraf $${a}^{${m} \\cdot ${n}} \\cdot ${a}^{${p}} = ${a}^{${m * n} + ${p}} = ${a}^{${correct}}$ olur. Tabanlar eşit olduğundan $x = ${correct}$ bulunur.`
            };
          }
        },
        {
          id: 'tyt_uslu_t4',
          title: 'Üslü Denklemde x Bulma',
          type: 'numeric',
          generate() {
            const a = utils.pick([2, 3, 5]);
            const k = a === 2 ? utils.pick([2, 3]) : 2;
            const b = a ** k;
            const x = utils.pick([-4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
            const p = utils.randInt(1, 3);
            let s = utils.randInt(2, 5);
            let q = k * s - p * x;
            if (q === 0) {
              s += 1;
              q = k * s - p * x;
            }
            const rhsExp = k * s;
            const lhsPoly = utils.formatPoly([p, q], 'x');
            const correct = x;

            const distractors = [
              x + 1,
              x - 1,
              -x,
              x + 2,
              s - q,
              Math.trunc((rhsExp + q) / p)
            ];
            const { options, correctIndex } = utils.buildNumericOptions(correct, distractors, {
              minVal: -10000,
              maxVal: 10000
            });

            return {
              id: utils.makeId('tyt_uslu_t4'),
              templateId: 'tyt_uslu_t4',
              topicId: 'tyt_uslu',
              type: 'numeric',
              prompt: `$${a}^{${lhsPoly}} = ${b}^{${s}}$ olduğuna göre $x$ kaçtır?`,
              options,
              correctIndex,
              solution: `Sağ tarafı $${a}$ tabanında yazalım: $${b}^{${s}} = (${a}^{${k}})^{${s}} = ${a}^{${rhsExp}}$. Tabanlar eşit olduğundan üsler de eşittir: $${lhsPoly} = ${rhsExp} \\Rightarrow ${p === 1 ? 'x' : p + 'x'} = ${rhsExp - q} \\Rightarrow x = ${correct}$.`
            };
          }
        },
        {
          id: 'tyt_uslu_t5',
          title: 'Parantezli İşaret Farkı',
          type: 'numeric',
          generate() {
            const variant = utils.randInt(0, 1);

            if (variant === 0) {
              const a = utils.pick([2, 3, 4]);
              const p2 = (-a) ** 2;
              const p3 = (-a) ** 3;
              const isSub = utils.randInt(0, 1) === 0;
              const correct = isSub ? p2 - p3 : p2 + p3;
              const opStr = isSub ? '-' : '+';

              const distractors = [
                isSub ? p2 + p3 : p2 - p3,
                -(a ** 2) - p3,
                -(a ** 2) + p3,
                a ** 2 - a ** 3,
                -(a ** 2) - (a ** 3),
                0
              ];
              const { options, correctIndex } = utils.buildNumericOptions(correct, distractors, {
                minVal: -10000,
                maxVal: 10000
              });

              return {
                id: utils.makeId('tyt_uslu_t5'),
                templateId: 'tyt_uslu_t5',
                topicId: 'tyt_uslu',
                type: 'numeric',
                prompt: `$(-${a})^2 ${opStr} (-${a})^3$ işleminin sonucu kaçtır?`,
                options,
                correctIndex,
                solution: `Çift kuvvet parantez içindeki eksiyi artı yapar: $(-${a})^2 = ${p2}$. Tek kuvvet işareti korur: $(-${a})^3 = ${p3}$. Dolayısıyla $${p2} ${opStr} (${p3}) = ${correct}$ bulunur.`
              };
            }

            const a = utils.pick([2, 3, 4, 5]);
            const b = utils.pick([1, 2, 3]);
            const term1 = -(a ** 2);
            const term2 = (-a) ** 2;
            const term3 = (-b) ** 3;
            const subMode = utils.randInt(0, 1) === 0;

            if (subMode) {
              const correct = term1 + term2 - term3;
              const distractors = [
                a ** 2 + term2 - term3,
                term1 + term2 + term3,
                term1 - term2 - term3,
                -(b ** 3),
                0,
                2 * (a ** 2) + b ** 3
              ];
              const { options, correctIndex } = utils.buildNumericOptions(correct, distractors, {
                minVal: -10000,
                maxVal: 10000
              });
              return {
                id: utils.makeId('tyt_uslu_t5'),
                templateId: 'tyt_uslu_t5',
                topicId: 'tyt_uslu',
                type: 'numeric',
                prompt: `$-${a}^2 + (-${a})^2 - (-${b})^3$ işleminin sonucu kaçtır?`,
                options,
                correctIndex,
                solution: `Parantezsiz çift kuvvette eksi dışarıda kalır: $-${a}^2 = ${term1}$. Parantezli çift kuvvette sonuç pozitiftir: $(-${a})^2 = ${term2}$. Tek kuvvette işaret korunur: $(-${b})^3 = ${term3}$. Yerine yazarsak $${term1} + ${term2} - (${term3}) = ${correct}$ bulunur.`
              };
            }

            const bSq = (-b) ** 2;
            const correct = term1 - term2 + bSq;
            const distractors = [
              a ** 2 - term2 + bSq,
              term1 + term2 + bSq,
              term1 - term2 - bSq,
              bSq,
              -bSq,
              2 * (a ** 2) + bSq
            ];
            const { options, correctIndex } = utils.buildNumericOptions(correct, distractors, {
              minVal: -10000,
              maxVal: 10000
            });
            return {
              id: utils.makeId('tyt_uslu_t5'),
              templateId: 'tyt_uslu_t5',
              topicId: 'tyt_uslu',
              type: 'numeric',
              prompt: `$-${a}^2 - (-${a})^2 + (-${b})^2$ işleminin sonucu kaçtır?`,
              options,
              correctIndex,
              solution: `Parantez kurallarına göre $-${a}^2 = ${term1}$, $(-${a})^2 = ${term2}$ ve $(-${b})^2 = ${bSq}$ olur. İşlem $${term1} - ${term2} + ${bSq} = ${correct}$ olarak bulunur.`
            };
          }
        }
      ]
    };

    const tytKokluTopic = {
      id: 'tyt_koklu',
      examId: 'tyt',
      number: 4,
      title: 'Köklü Sayılar',
      subtitle: 'Yakında açılacak — Önizleme konusu',
      lockedPreview: true,
      summary: null,
      templates: []
    };

    return [tytUsluTopic, tytKokluTopic];
  }

  globalThis.__TYT_PART2__ = {
    Utils,
    createTopics
  };
})();


  // --- PART 2: TYT TEMEL KAVRAMLAR & BÖLME/BÖLÜNEBİLME ---
'use strict';

globalThis.__TYT_PART1__ = {
  createTopics(U) {
    function buildTemelKavramlar() {
      const topicId = 'tyt_temel_kavramlar';

      const templates = [
        // 1) Tek / Çift Sayı (categorical)
        function tkTekCift() {
          const aOdd = U.pick([true, false]);
          const bOdd = U.pick([true, false]);
          const askOdd = U.pick([true, false]);

          const c1 = U.pick([3, 5, 7]);
          const e1 = U.pick([2, 4, 6]);
          const c2 = U.pick([3, 5, 7]);

          const cond1ParityText = aOdd ? 'tek' : 'çift';
          const cond2Odd = aOdd !== bOdd;
          const cond2ParityText = cond2Odd ? 'tek' : 'çift';
          const targetWord = askOdd ? 'tektir' : 'çifttir';

          const candidates = [
            { tex: '$a + b$', isOdd: aOdd !== bOdd },
            { tex: '$a \\cdot b$', isOdd: aOdd && bOdd },
            { tex: '$a \\cdot b + 1$', isOdd: !(aOdd && bOdd) },
            { tex: '$a + b + 1$', isOdd: aOdd === bOdd },
            { tex: '$2a + b$', isOdd: bOdd },
            { tex: '$a + 2b$', isOdd: aOdd },
            { tex: '$a^2 + 2b + 1$', isOdd: !aOdd },
            { tex: '$2a + b^2 + 1$', isOdd: !bOdd },
            { tex: '$a \\cdot b + a$', isOdd: aOdd && !bOdd },
            { tex: '$a \\cdot b + b$', isOdd: !aOdd && bOdd },
            { tex: '$a^2 + b^2 + 3$', isOdd: aOdd === bOdd },
            { tex: '$3a + 4b$', isOdd: aOdd },
            { tex: '$4a + 3b$', isOdd: bOdd },
            { tex: '$a \\cdot b + a + b$', isOdd: aOdd || bOdd },
            { tex: '$a \\cdot b + a + b + 1$', isOdd: !(aOdd || bOdd) },
          ];

          const matching = candidates.filter((item) => item.isOdd === askOdd);
          const nonMatching = candidates.filter((item) => item.isOdd !== askOdd);

          const chosen = U.pick(matching);
          const distractors = U.shuffle(nonMatching)
            .slice(0, 4)
            .map((item) => item.tex);

          const { options, correctIndex } = U.buildCategoricalOptions(
            chosen.tex,
            distractors
          );

          const aLabel = aOdd ? 'tek' : 'çift';
          const bLabel = bOdd ? 'tek' : 'çift';

          const stemTex =
            `$a$ ve $b$ birer tam sayı olmak üzere, $${c1}a + ${e1}$ sayısı ${cond1ParityText} ` +
            `ve $a + ${c2}b$ sayısı ${cond2ParityText} sayıdır. ` +
            `Buna göre aşağıdakilerden hangisi daima ${targetWord}?`;

          const solutionTex =
            `1. $${e1}$ çift ve $${c1}$ tek olduğundan, $${c1}a + ${e1}$ ifadesinin ${cond1ParityText} olması için $a$ sayısı ${aLabel} olmalıdır.\n` +
            `2. $a$ ${aLabel} ve $${c2}$ tek iken $a + ${c2}b$ toplamının ${cond2ParityText} olması için $b$ sayısı ${bLabel} olmalıdır.\n` +
            `3. Bulunan $a$ (${aLabel}) ve $b$ (${bLabel}) değerleri şıklarda yerine konulduğunda ${chosen.tex} ifadesinin daima ${askOdd ? 'tek' : 'çift'} olduğu görülür.`;

          return {
            id: U.makeId('tk_tc'),
            topicId,
            templateId: 'tk_tek_cift',
            answerType: 'categorical',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 2) Ardışık Sayılar Toplamı (numeric, tersine üretim)
        function tkArdisikToplam() {
          const n = U.pick([3, 5, 7]);
          const step = U.pick([1, 2]);
          let mid;
          let typePhrase;

          if (step === 1) {
            mid = U.randInt(8, 35);
            typePhrase = 'ardışık tam sayının';
          } else {
            const isEvenSeq = U.pick([true, false]);
            if (isEvenSeq) {
              mid = 2 * U.randInt(5, 22);
              typePhrase = 'ardışık çift tam sayının';
            } else {
              mid = 2 * U.randInt(5, 22) + 1;
              typePhrase = 'ardışık tek tam sayının';
            }
          }

          const total = n * mid;
          const half = (n - 1) / 2;
          const smallest = mid - half * step;
          const largest = mid + half * step;
          const askMax = U.pick([true, false]);
          const ans = askMax ? largest : smallest;
          const askWord = askMax ? 'en büyüğü' : 'en küçüğü';

          const distractors = [
            mid,
            askMax ? smallest : largest,
            ans + step,
            ans - step,
            ans + 2 * step,
            mid + (askMax ? step : -step),
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            ans,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const stemTex =
            `Ardışık $${n}$ tane ${typePhrase.replace('ardışık ', '')} toplamı $${total}$ olduğuna göre, ` +
            `bu sayılardan ${askWord} kaçtır?`;

          const opSign = askMax ? '+' : '-';
          const solutionTex =
            `1. Terim sayısı tek ($n = ${n}$) olduğundan ortanca sayı toplamın terim sayısına bölümüdür:\n` +
            `$$\\text{Ortanca} = \\frac{${total}}{${n}} = ${mid}$$\n` +
            `2. Ortanca terimin ${askMax ? 'sağında' : 'solunda'} $${half}$ terim bulunur ve ardışık terimler arasındaki fark $${step}$'dir.\n` +
            `3. Bu sayılardan ${askWord}:\n` +
            `$$${mid} ${opSign} ${half} \\cdot ${step} = ${ans}$$`;

          return {
            id: U.makeId('tk_ard'),
            topicId,
            templateId: 'tk_ardisik_toplam',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 3) Basamak Değeri (numeric)
        function tkBasamakDegeri() {
          const mode = U.pick(['sum', 'diff']);
          let A;
          let B;

          if (mode === 'sum') {
            A = U.randInt(2, 9);
            B = U.randInt(1, 9);
            if (A === B) {
              B = A === 9 ? 8 : A + 1;
            }
            const val = 11 * (A + B);
            const ans = A + B;
            const distractors = [
              ans - 1,
              ans + 1,
              ans + 2,
              ans - 2,
              Math.abs(A - B) + 3,
            ];
            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 2, maxVal: 18, nonNegative: true }
            );

            const stemTex =
              `$AB$ ve $BA$ iki basamaklı doğal sayılar olmak üzere, ` +
              `$$AB + BA = ${val}$$ olduğuna göre $A + B$ toplamı kaçtır?`;

            const solutionTex =
              `1. İki basamaklı sayıları basamak değerlerine göre çözümleyelim:\n` +
              `$$AB + BA = (10A + B) + (10B + A) = 11(A + B)$$\n` +
              `2. Verilen eşitlikten:\n` +
              `$$11(A + B) = ${val} \\Rightarrow A + B = \\frac{${val}}{11} = ${ans}$$`;

            return {
              id: U.makeId('tk_bas'),
              topicId,
              templateId: 'tk_basamak_degeri',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          } else {
            B = U.randInt(1, 7);
            A = U.randInt(B + 1, 9);
            const val = 9 * (A - B);
            const ans = A - B;
            const distractors = [
              ans + 1,
              ans - 1,
              ans + 2,
              ans + 3,
              A + B,
            ];
            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 1, maxVal: 17, nonNegative: true }
            );

            const stemTex =
              `$AB$ ve $BA$ iki basamaklı doğal sayılar olmak üzere, ` +
              `$$AB - BA = ${val}$$ olduğuna göre $A - B$ farkı kaçtır?`;

            const solutionTex =
              `1. İki basamaklı sayıları basamak değerlerine göre çözümleyelim:\n` +
              `$$AB - BA = (10A + B) - (10B + A) = 9(A - B)$$\n` +
              `2. Verilen eşitlikten:\n` +
              `$$9(A - B) = ${val} \\Rightarrow A - B = \\frac{${val}}{9} = ${ans}$$`;

            return {
              id: U.makeId('tk_bas'),
              topicId,
              templateId: 'tk_basamak_degeri',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }
        },

        // 4) İşaret Analizi (categorical)
        function tkIsaretAnalizi() {
          const config = U.pick(['twoNegOnePos', 'oneNegTwoPos']);
          const askPos = U.pick([true, false]);

          let orderTex;
          let signSummary;
          let posList;
          let negList;

          if (config === 'twoNegOnePos') {
            orderTex = '$a < b < 0 < c$';
            signSummary = '$a < 0$, $b < 0$, $c > 0$ ve $a < b$';
            posList = [
              { tex: '$b - a$', reason: '$b > a$ olduğundan $b - a > 0$' },
              { tex: '$c - a$', reason: '$c > a$ olduğundan $c - a > 0$' },
              { tex: '$c - b$', reason: '$c > b$ olduğundan $c - b > 0$' },
              { tex: '$a \\cdot b \\cdot c$', reason: '$(-) \\cdot (-) \\cdot (+) = (+)$' },
              { tex: '$(b - a) \\cdot c$', reason: '$b - a > 0$ ve $c > 0$ olduğundan çarpım pozitiftir' },
              { tex: '$-a \\cdot c$', reason: '$-a > 0$ ve $c > 0$ olduğundan çarpım pozitiftir' },
            ];
            negList = [
              { tex: '$a - b$', reason: '$a < b$ olduğundan $a - b < 0$' },
              { tex: '$a - c$', reason: '$a < c$ olduğundan $a - c < 0$' },
              { tex: '$b - c$', reason: '$b < c$ olduğundan $b - c < 0$' },
              { tex: '$a + b$', reason: 'iki negatif sayının toplamı negatiftir' },
              { tex: '$a \\cdot c$', reason: '$(-) \\cdot (+) = (-)$' },
              { tex: '$b \\cdot c$', reason: '$(-) \\cdot (+) = (-)$' },
              { tex: '$(a + b) \\cdot c$', reason: '$a + b < 0$ ve $c > 0$ olduğundan çarpım negatiftir' },
            ];
          } else {
            orderTex = '$a < 0 < b < c$';
            signSummary = '$a < 0$, $b > 0$, $c > 0$ ve $b < c$';
            posList = [
              { tex: '$b + c$', reason: 'iki pozitif sayının toplamı pozitiftir' },
              { tex: '$c - b$', reason: '$c > b$ olduğundan $c - b > 0$' },
              { tex: '$b - a$', reason: '$b > a$ olduğundan $b - a > 0$' },
              { tex: '$c - a$', reason: '$c > a$ olduğundan $c - a > 0$' },
              { tex: '$b \\cdot c$', reason: '$(+) \\cdot (+) = (+)$' },
              { tex: '$(c - b) \\cdot b$', reason: '$c - b > 0$ ve $b > 0$ olduğundan çarpım pozitiftir' },
            ];
            negList = [
              { tex: '$b - c$', reason: '$b < c$ olduğundan $b - c < 0$' },
              { tex: '$a - b$', reason: '$a < b$ olduğundan $a - b < 0$' },
              { tex: '$a - c$', reason: '$a < c$ olduğundan $a - c < 0$' },
              { tex: '$a \\cdot b$', reason: '$(-) \\cdot (+) = (-)$' },
              { tex: '$a \\cdot c$', reason: '$(-) \\cdot (+) = (-)$' },
              { tex: '$a \\cdot b \\cdot c$', reason: '$(-) \\cdot (+) \\cdot (+) = (-)$' },
              { tex: '$a \\cdot (b + c)$', reason: '$a < 0$ ve $b + c > 0$ olduğundan çarpım negatiftir' },
            ];
          }

          const targetPool = askPos ? posList : negList;
          const otherPool = askPos ? negList : posList;

          const chosen = U.pick(targetPool);
          const distractors = U.shuffle(otherPool)
            .slice(0, 4)
            .map((item) => item.tex);

          const { options, correctIndex } = U.buildCategoricalOptions(
            chosen.tex,
            distractors
          );

          const targetWord = askPos ? 'pozitiftir' : 'negatiftir';

          const stemTex =
            `$a, b, c$ gerçel sayıları için ${orderTex} sıralaması veriliyor. ` +
            `Buna göre aşağıdakilerden hangisi daima ${targetWord}?`;

          const solutionTex =
            `1. Verilen sıralamaya göre ${signSummary} koşulu sağlanır.\n` +
            `2. Seçenekler incelendiğinde ${chosen.tex} ifadesi için ${chosen.reason}.\n` +
            `3. Dolayısıyla ${chosen.tex} ifadesi daima ${targetWord}.`;

          return {
            id: U.makeId('tk_isr'),
            topicId,
            templateId: 'tk_isaret_analizi',
            answerType: 'categorical',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 5) En Büyük / En Küçük Değer (numeric)
        function tkEnBuyukEnKucuk() {
          const mode = U.pick(['maxProd', 'minSum', 'maxSum']);

          if (mode === 'maxProd') {
            const S = U.randInt(10, 28);
            const x = Math.floor(S / 2);
            const y = S - x;
            const ans = x * y;

            const distractors = [
              (x - 1) * (y + 1),
              (x - 2) * (y + 2),
              ans + 1,
              ans - 1,
              S * 2,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 1, nonNegative: true }
            );

            const stemTex =
              `$x$ ve $y$ birer doğal sayı olmak üzere, $$x + y = ${S}$$ olduğuna göre ` +
              `$x \\cdot y$ çarpımının alabileceği en büyük değer kaçtır?`;

            const solutionTex =
              `1. Toplamları sabit olan iki doğal sayının çarpımının en büyük olması için sayılar birbirine en yakın seçilmelidir.\n` +
              `2. $x + y = ${S}$ için en yakın değerler $x = ${x}$ ve $y = ${y}$ olur.\n` +
              `3. Buradan en büyük çarpım:\n` +
              `$$x \\cdot y = ${x} \\cdot ${y} = ${ans}$$`;

            return {
              id: U.makeId('tk_ebek'),
              topicId,
              templateId: 'tk_en_buyuk_en_kucuk',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }

          const compositePool = [
            12, 16, 18, 20, 24, 28, 30, 32, 36, 40, 42, 45, 48, 54, 56, 60, 64, 72,
          ];
          const P = U.pick(compositePool);

          if (mode === 'minSum') {
            let bestA = 1;
            let bestB = P;
            const limit = Math.floor(Math.sqrt(P));
            for (let d = 1; d <= limit; d++) {
              if (P % d === 0) {
                bestA = d;
                bestB = P / d;
              }
            }
            const ans = bestA + bestB;
            const distractors = [
              P + 1,
              ans + 1,
              ans + 2,
              ans - 1,
              ans + 4,
              Math.floor(P / 2) + 2,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 2, nonNegative: true }
            );

            const stemTex =
              `$x$ ve $y$ birer pozitif tam sayı olmak üzere, $$x \\cdot y = ${P}$$ olduğuna göre ` +
              `$x + y$ toplamının alabileceği en küçük değer kaçtır?`;

            const solutionTex =
              `1. Çarpımları sabit olan pozitif tam sayıların toplamının en küçük olması için sayılar birbirine en yakın seçilmelidir.\n` +
              `2. $${P}$ sayısının birbirine en yakın pozitif çarpanları $${bestA}$ ve $${bestB}$ olur.\n` +
              `3. Buradan en küçük toplam:\n` +
              `$$x + y = ${bestA} + ${bestB} = ${ans}$$`;

            return {
              id: U.makeId('tk_ebek'),
              topicId,
              templateId: 'tk_en_buyuk_en_kucuk',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          } else {
            const ans = P + 1;
            const distractors = [
              P,
              P + 2,
              P - 1,
              Math.floor(P / 2) + 2,
              P + 3,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 2, nonNegative: true }
            );

            const stemTex =
              `$x$ ve $y$ birer pozitif tam sayı olmak üzere, $$x \\cdot y = ${P}$$ olduğuna göre ` +
              `$x + y$ toplamının alabileceği en büyük değer kaçtır?`;

            const solutionTex =
              `1. Çarpımları sabit olan pozitif tam sayıların toplamının en büyük olması için sayılar birbirine en uzak seçilmelidir.\n` +
              `2. $x = 1$ ve $y = ${P}$ seçildiğinde toplam en büyük değerini alır.\n` +
              `3. Buradan:\n` +
              `$$x + y = 1 + ${P} = ${ans}$$`;

            return {
              id: U.makeId('tk_ebek'),
              topicId,
              templateId: 'tk_en_buyuk_en_kucuk',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }
        },
      ];

      return {
        id: topicId,
        examId: 'tyt',
        number: 1,
        title: 'Temel Kavramlar',
        subtitle: 'Tek/çift sayılar, ardışık toplamlar, basamak ve işaret analizi',
        lockedPreview: false,
        summary: {
          rules: [
            {
              title: 'Tek ve Çift Sayı Kuralları',
              tex: 'Toplama/çıkarmada aynı cinslerin sonucu çift ($\\text{T}+\\text{T}=\\text{Ç}$, $\\text{Ç}+\\text{Ç}=\\text{Ç}$), farklı cinslerin sonucu tektir ($\\text{T}+\\text{Ç}=\\text{T}$). Çarpımda en az bir çarpan çiftse sonuç çifttir; $n \\in \\mathbb{Z}^+$ için $a^n$ ile $a$ aynı teklik/çiftliktedir.',
            },
            {
              title: 'Ardışık Sayılar ve Ortanca Terim',
              tex: 'Terim sayısı $n = \\frac{\\text{son}-\\text{ilk}}{\\text{artış}} + 1$ ve toplam $$S = n \\cdot \\frac{\\text{ilk}+\\text{son}}{2}$$ Tek sayıda ardışık tam sayının toplamı $S$ ise ortanca sayı doğrudan $\\frac{S}{n}$ olur.',
            },
            {
              title: 'Basamak Değeri Çözümlemesi',
              tex: 'İki basamaklı $AB$ sayısı $10A + B$ ($A \\neq 0$) şeklinde yazılır. Buradan $$AB + BA = 11(A + B), \\quad AB - BA = 9(A - B)$$ özdeşlikleri elde edilir.',
            },
            {
              title: 'En Büyük ve En Küçük Değer Prensibi',
              tex: 'Pozitif tam sayılarda $x + y$ sabitken $x \\cdot y$ çarpımı sayılar birbirine en yakın seçildiğinde en büyük olur. $x \\cdot y$ sabitken $x + y$ toplamı sayılar en yakınken en küçük, en uzakken ($1$ ve $P$) en büyük olur.',
            },
          ],
          example: {
            questionTex:
              'Ardışık $5$ tek tam sayının toplamı $95$ olduğuna göre, bu sayılardan en büyüğü kaçtır?',
            stepsTex: [
              'Ardışık $5$ sayının ortancası toplamın terim sayısına bölümüdür: $$\\text{Ortanca} = \\frac{95}{5} = 19$$',
              'Ardışık tek sayılar $2$\'şer arttığı için ortancadan büyük $2$ terim vardır: $19 + 2 = 21$ ve $19 + 4 = 23$.',
              'Dolayısıyla en büyük sayı $23$ bulunur.',
            ],
            answerTex: '$23$',
          },
        },
        templates,
      };
    }

    function buildBolme() {
      const topicId = 'tyt_bolme';

      const templates = [
        // 1) Kalanlı Bölme Özdeşliği (numeric)
        function blKalanliBolme() {
          const mode = U.pick(['maxA', 'findA']);

          if (mode === 'maxA') {
            const B = U.randInt(5, 14);
            const C = U.randInt(4, 15);
            const kMax = B - 1;
            const ans = B * C + kMax;

            const distractors = [
              B * C,
              B * C + B,
              B * C + kMax - 1,
              B * (C + 1) + kMax,
              (B - 1) * C + B,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 1, nonNegative: true }
            );

            const stemTex =
              `Bir bölme işleminde bölen $${B}$ ve bölüm $${C}$ olduğuna göre, ` +
              `bölünen $A$ doğal sayısının alabileceği en büyük değer kaçtır?`;

            const solutionTex =
              `1. Kalanlı bölme özdeşliğine göre $A = B \\cdot C + K$ ve $0 \\le K < B$ olmalıdır.\n` +
              `2. $A$'nın en büyük değeri için kalan $K$ en büyük tam sayı değeri olan $K = ${B} - 1 = ${kMax}$ seçilir.\n` +
              `3. Buradan:\n` +
              `$$A = ${B} \\cdot ${C} + ${kMax} = ${B * C} + ${kMax} = ${ans}$$`;

            return {
              id: U.makeId('bl_ozd'),
              topicId,
              templateId: 'bl_kalanli_bolme',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          } else {
            const B = U.randInt(6, 15);
            const C = U.randInt(4, 14);
            const K = U.randInt(1, B - 1);
            const ans = B * C + K;

            const distractors = [
              B * C,
              B * C - K,
              B * C + K + 1,
              B * C + K - 1,
              B * (C + 1) + K,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 1, nonNegative: true }
            );

            const stemTex =
              `Bir bölme işleminde bölen $${B}$, bölüm $${C}$ ve kalan $${K}$ olduğuna göre, ` +
              `bölünen $A$ sayısı kaçtır?`;

            const solutionTex =
              `1. Kalanlı bölme özdeşliği $A = B \\cdot C + K$ şeklindedir ($0 \\le ${K} < ${B}$).\n` +
              `2. Verilen değerler yerine yazılırsa:\n` +
              `$$A = ${B} \\cdot ${C} + ${K} = ${B * C} + ${K} = ${ans}$$`;

            return {
              id: U.makeId('bl_ozd'),
              topicId,
              templateId: 'bl_kalanli_bolme',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }
        },

        // 2) 3 ile Bölünebilme (numeric, asla "kalan kaçtır?" sormaz)
        function blUcIleBolunebilme() {
          const d1 = U.randInt(1, 9);
          const d2 = U.randInt(0, 9);
          const d3 = U.randInt(0, 9);
          const pos = U.pick([1, 2, 3]);

          let numStr;
          if (pos === 1) numStr = `${d1}a${d2}${d3}`;
          else if (pos === 2) numStr = `${d1}${d2}a${d3}`;
          else numStr = `${d1}${d2}${d3}a`;

          const knownSum = d1 + d2 + d3;
          const valid = [];
          for (let a = 0; a <= 9; a++) {
            if ((knownSum + a) % 3 === 0) valid.push(a);
          }

          const askType = U.pick(['sum', 'max']);

          if (askType === 'sum') {
            const ans = valid.reduce((acc, v) => acc + v, 0);
            const distractors = [
              ans - 3,
              ans + 3,
              ans - 2,
              ans + 2,
              ans + 6,
              ans - 6,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 0, nonNegative: true }
            );

            const stemTex =
              `Dört basamaklı $${numStr}$ sayısı $3$ ile tam bölünebildiğine göre, ` +
              `$a$ rakamının alabileceği değerler toplamı kaçtır?`;

            const solutionTex =
              `1. $3$ ile tam bölünebilme kuralına göre rakamlar toplamı $3$'ün katı olmalıdır:\n` +
              `$$${d1} + ${d2} + ${d3} + a = ${knownSum} + a = 3k$$\n` +
              `2. Bu eşitliği sağlayan $a$ rakamları $\\{${valid.join(', ')}\\}$ olur.\n` +
              `3. Değerler toplamı:\n` +
              `$$${valid.join(' + ')} = ${ans}$$`;

            return {
              id: U.makeId('bl_3'),
              topicId,
              templateId: 'bl_uc_ile_bolunebilme',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          } else {
            const ans = valid[valid.length - 1];
            const distractors = [
              ans - 1,
              ans - 2,
              ans - 3,
              ans - 4,
              ans === 9 ? 6 : 9,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 0, maxVal: 9, nonNegative: true }
            );

            const stemTex =
              `Dört basamaklı $${numStr}$ sayısı $3$ ile tam bölünebildiğine göre, ` +
              `$a$ rakamının alabileceği en büyük değer kaçtır?`;

            const solutionTex =
              `1. $3$ ile tam bölünebilme kuralına göre rakamlar toplamı $3$'ün katı olmalıdır:\n` +
              `$$${d1} + ${d2} + ${d3} + a = ${knownSum} + a = 3k$$\n` +
              `2. Koşulu sağlayan $a$ rakamları $\\{${valid.join(', ')}\\}$ olduğundan en büyük değer $${ans}$ bulunur.`;

            return {
              id: U.makeId('bl_3'),
              topicId,
              templateId: 'bl_uc_ile_bolunebilme',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }
        },

        // 3) 4 ile Bölünebilme (numeric, son iki basamakta bilinmeyen rakam)
        function blDortIleBolunebilme() {
          const d1 = U.randInt(1, 9);
          const d2 = U.randInt(0, 9);
          const pos = U.pick(['ones', 'tens']);

          let numStr;
          let lastTwoTex;
          const valid = [];

          if (pos === 'ones') {
            const tens = U.randInt(0, 9);
            numStr = `${d1}${d2}${tens}a`;
            lastTwoTex = `${tens}a`;
            for (let a = 0; a <= 9; a++) {
              if ((tens * 10 + a) % 4 === 0) valid.push(a);
            }
          } else {
            const ones = U.pick([0, 2, 4, 6, 8]);
            numStr = `${d1}${d2}a${ones}`;
            lastTwoTex = `a${ones}`;
            for (let a = 0; a <= 9; a++) {
              if ((a * 10 + ones) % 4 === 0) valid.push(a);
            }
          }

          const askType = U.pick(['sum', 'max']);

          if (askType === 'sum') {
            const ans = valid.reduce((acc, v) => acc + v, 0);
            const distractors = [
              ans - 2,
              ans + 2,
              ans - 4,
              ans + 4,
              ans + 6,
              ans - 6,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 0, nonNegative: true }
            );

            const stemTex =
              `Dört basamaklı $${numStr}$ sayısı $4$ ile tam bölünebildiğine göre, ` +
              `$a$ rakamının alabileceği değerler toplamı kaçtır?`;

            const solutionTex =
              `1. $4$ ile tam bölünebilme kuralına göre sayının son iki basamağı olan $${lastTwoTex}$ sayısı $4$'ün katı olmalıdır.\n` +
              `2. Bu koşulu sağlayan $a$ rakamları $\\{${valid.join(', ')}\\}$ olur.\n` +
              `3. Değerler toplamı:\n` +
              `$$${valid.join(' + ')} = ${ans}$$`;

            return {
              id: U.makeId('bl_4'),
              topicId,
              templateId: 'bl_dort_ile_bolunebilme',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          } else {
            const ans = valid[valid.length - 1];
            const distractors = [
              ans - 1,
              ans - 2,
              ans - 3,
              ans - 4,
              ans === 9 ? 7 : 9,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 0, maxVal: 9, nonNegative: true }
            );

            const stemTex =
              `Dört basamaklı $${numStr}$ sayısı $4$ ile tam bölünebildiğine göre, ` +
              `$a$ rakamının alabileceği en büyük değer kaçtır?`;

            const solutionTex =
              `1. $4$ ile tam bölünebilme kuralına göre son iki basamaktaki $${lastTwoTex}$ sayısı $4$'ün katı olmalıdır.\n` +
              `2. Koşulu sağlayan $a$ değerleri $\\{${valid.join(', ')}\\}$ olduğundan en büyük değer $${ans}$ bulunur.`;

            return {
              id: U.makeId('bl_4'),
              topicId,
              templateId: 'bl_dort_ile_bolunebilme',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }
        },

        // 4) 9 ile Bölünebilme (numeric, nonNegative: true)
        function blDokuzIleBolunebilme() {
          const d1 = U.randInt(1, 9);
          const d2 = U.randInt(0, 9);
          const d3 = U.randInt(0, 9);
          const pos = U.pick([1, 2, 3]);

          let numStr;
          if (pos === 1) numStr = `${d1}a${d2}${d3}`;
          else if (pos === 2) numStr = `${d1}${d2}a${d3}`;
          else numStr = `${d1}${d2}${d3}a`;

          const knownSum = d1 + d2 + d3;
          const rem = knownSum % 9;
          const isMultipleOfNine = rem === 0;
          const ans = isMultipleOfNine ? 9 : 9 - rem;

          const distractors = [
            ans - 1,
            ans + 1,
            ans - 2,
            ans + 2,
            (ans + 3) % 10,
            (ans + 4) % 10,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            ans,
            distractors,
            { minVal: 0, maxVal: 9, nonNegative: true }
          );

          const stemTex = isMultipleOfNine
            ? `Dört basamaklı $${numStr}$ sayısı $9$ ile tam bölünebildiğine göre, $a$ rakamının alabileceği en büyük değer kaçtır?`
            : `Dört basamaklı $${numStr}$ sayısı $9$ ile tam bölünebildiğine göre, $a$ rakamı kaçtır?`;

          const solutionTex = isMultipleOfNine
            ? `1. $9$ ile tam bölünebilme kuralına göre rakamlar toplamı $9$'un katı olmalıdır:\n` +
              `$$${d1} + ${d2} + ${d3} + a = ${knownSum} + a = 9k$$\n` +
              `2. $${knownSum}$ sayısı $9$'un katı olduğundan $a \\in \\{0, 9\\}$ olabilir.\n` +
              `3. $a$'nın alabileceği en büyük değer $${ans}$ bulunur.`
            : `1. $9$ ile tam bölünebilme kuralına göre rakamlar toplamı $9$'un katı olmalıdır:\n` +
              `$$${d1} + ${d2} + ${d3} + a = ${knownSum} + a = 9k$$\n` +
              `2. $${knownSum}$ sayısının $9$ ile bölümünden kalan $${rem}$ olduğundan, toplamı $9$'un katı yapan tek rakam $a = 9 - ${rem} = ${ans}$ bulunur.`;

          return {
            id: U.makeId('bl_9'),
            topicId,
            templateId: 'bl_dokuz_ile_bolunebilme',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 5) Kalan Hesaplama (B >= 5, numeric, minVal: 0, maxVal: B - 1)
        function blKalanHesabi() {
          const B = U.pick([6, 7, 8, 9, 11]);
          const r1 = U.randInt(2, B - 1);
          const r2 = U.randInt(2, B - 1);
          const k = U.randInt(1, B - 1);

          const raw = r1 * r2 + k;
          const ans = raw % B;

          const otherRems = [];
          for (let r = 0; r < B; r++) {
            if (r !== ans) otherRems.push(r);
          }
          const distractors = U.shuffle(otherRems);

          const { options, correctIndex } = U.buildNumericOptions(
            ans,
            distractors,
            { minVal: 0, maxVal: B - 1, nonNegative: true }
          );

          const stemTex =
            `Bir $A$ doğal sayısının $${B}$ ile bölümünden kalan $${r1}$, ` +
            `bir $C$ doğal sayısının $${B}$ ile bölümünden kalan $${r2}$ olarak veriliyor. ` +
            `Buna göre, $$A \\cdot C + ${k}$$ sayısının $${B}$ ile bölümünden kalan kaçtır?`;

          const solutionTex =
            `1. Kalanlarla işlem kuralına göre $A$ yerine $${r1}$ ve $C$ yerine $${r2}$ yazılabilir:\n` +
            `$$A \\cdot C + ${k} \\equiv ${r1} \\cdot ${r2} + ${k} = ${raw} \\pmod{${B}}$$\n` +
            `2. $${raw}$ sayısının $${B}$ ile bölümünden kalan hesaplanırsa:\n` +
            `$$${raw} = ${B} \\cdot ${Math.floor(raw / B)} + ${ans} \\Rightarrow \\text{Kalan} = ${ans}$$`;

          return {
            id: U.makeId('bl_kal'),
            topicId,
            templateId: 'bl_kalan_hesabi',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },
      ];

      return {
        id: topicId,
        examId: 'tyt',
        number: 2,
        title: 'Bölme ve Bölünebilme',
        subtitle: 'Kalanlı bölme özdeşliği, 3-4-5-9 kuralları ve kalan hesabı',
        lockedPreview: false,
        summary: {
          rules: [
            {
              title: 'Kalanlı Bölme Özdeşliği',
              tex: '$A$ bölünen, $B$ bölen, $C$ bölüm ve $K$ kalan olmak üzere $$A = B \\cdot C + K \\quad \\text{ve} \\quad 0 \\le K < B$$ Kalan daima bölenden küçüktür; $A$ en büyük değerini $K = B - 1$ iken alır.',
            },
            {
              title: '3 ve 9 ile Bölünebilme',
              tex: 'Bir doğal sayının $3$ (veya $9$) ile bölümünden kalan, rakamları toplamının $3$ (veya $9$) ile bölümünden kalana eşittir. Tam bölünme için rakamlar toplamı $3$ (veya $9$) katı olmalıdır.',
            },
            {
              title: '4 ve 5 ile Bölünebilme',
              tex: '$4$ ile tam bölünebilme için sayının son iki basamağının oluşturduğu sayı $4$\'ün katı ($00, 04, 08, \\dots, 96$) olmalıdır. $5$ ile tam bölünebilme için birler basamağı $0$ veya $5$ olmalıdır.',
            },
            {
              title: 'Kalanlarla İşlem (Modüler Aritmetik)',
              tex: '$A \\equiv r_1 \\pmod{B}$ ve $C \\equiv r_2 \\pmod{B}$ ise toplam, fark ve çarpımın $B$ ile bölümünden kalanı bulmak için sayıların yerine kalanları yazılır: $$A \\cdot C + k \\equiv r_1 \\cdot r_2 + k \\pmod{B}$$',
            },
          ],
          example: {
            questionTex:
              'Dört basamaklı $42a6$ sayısı $3$ ile tam bölünebildiğine göre, $a$ rakamının alabileceği değerler toplamı kaçtır?',
            stepsTex: [
              '$3$ ile tam bölünebilme kuralı gereği rakamlar toplamı $3$\'ün katı olmalıdır: $$4 + 2 + a + 6 = 12 + a = 3k$$',
              '$12$ sayısı $3$\'ün katı olduğundan $a$ rakamı $0, 3, 6, 9$ değerlerini alabilir.',
              'Alabileceği değerler toplamı $0 + 3 + 6 + 9 = 18$ olur.',
            ],
            answerTex: '$18$',
          },
        },
        templates,
      };
    }

    return [buildTemelKavramlar(), buildBolme()];
  },
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = globalThis.__TYT_PART1__;
}


  // --- PART 3: AYT POLİNOMLAR ---
globalThis.__AYT_PART1__ = {
  createTopics(U) {
    const randInt = (min, max) => U.randInt(min, max);
    const pick = (arr) => U.pick(arr);
    const shuffle = (arr) => U.shuffle(arr);
    const makeId = (prefix) => (typeof U.makeId === 'function' ? U.makeId(prefix) : `${prefix}_${Math.random().toString(36).slice(2, 8)}`);

    const NON_ZERO_COEFFS = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
    const POS_COEFFS = [1, 2, 3, 4, 5];

    // Detect U.formatPoly calling convention once so formatting always stays clean
    const polyFormatMode = (() => {
      if (typeof U.formatPoly !== 'function') return 'fallback';
      try {
        const probeDesc = U.formatPoly([2, 0, -1, 5], 'x');
        if (typeof probeDesc === 'string' && probeDesc.includes('2x^3') && !probeDesc.includes('0x')) {
          return 'desc';
        }
      } catch (_) {}
      try {
        const probeTuples = U.formatPoly([[2, 3], [-1, 1], [5, 0]], 'x');
        if (typeof probeTuples === 'string' && probeTuples.includes('2x^3') && !probeTuples.includes('0x')) {
          return 'tuples';
        }
      } catch (_) {}
      try {
        const probeObjs = U.formatPoly([{ coeff: 2, power: 3 }, { coeff: -1, power: 1 }, { coeff: 5, power: 0 }], 'x');
        if (typeof probeObjs === 'string' && probeObjs.includes('2x^3') && !probeObjs.includes('0x')) {
          return 'objects';
        }
      } catch (_) {}
      return 'fallback';
    })();

    function formatSignedOffset(n) {
      if (n === 0) return '';
      if (typeof U.formatSigned === 'function') {
        try {
          const formatted = String(U.formatSigned(n)).trim();
          if (formatted && !formatted.includes('+ -') && !formatted.includes('+-') && !formatted.includes('NaN')) {
            return ` ${formatted}`;
          }
        } catch (_) {}
      }
      return n > 0 ? ` + ${n}` : ` - ${Math.abs(n)}`;
    }

    function formatPowerVar(variable, power) {
      if (power === 0) return '';
      if (power === 1) return variable;
      return `${variable}^${power}`;
    }

    function formatPolyTerms(terms, variable = 'x') {
      const grouped = new Map();
      for (const { coeff, power } of terms) {
        if (!coeff) continue;
        grouped.set(power, (grouped.get(power) || 0) + coeff);
      }
      const cleanTerms = Array.from(grouped.entries())
        .filter(([, coeff]) => coeff !== 0)
        .sort((a, b) => b[0] - a[0])
        .map(([power, coeff]) => ({ coeff, power }));

      if (cleanTerms.length === 0) return '0';

      if (polyFormatMode === 'desc') {
        const maxPow = cleanTerms[0].power;
        const coeffsDesc = new Array(maxPow + 1).fill(0);
        for (const t of cleanTerms) {
          coeffsDesc[maxPow - t.power] = t.coeff;
        }
        const out = U.formatPoly(coeffsDesc, variable);
        if (typeof out === 'string' && out.trim() && !out.includes('+ -') && !out.includes('0x')) {
          return out.trim();
        }
      } else if (polyFormatMode === 'tuples') {
        const out = U.formatPoly(cleanTerms.map((t) => [t.coeff, t.power]), variable);
        if (typeof out === 'string' && out.trim() && !out.includes('+ -') && !out.includes('0x')) {
          return out.trim();
        }
      } else if (polyFormatMode === 'objects') {
        const out = U.formatPoly(cleanTerms, variable);
        if (typeof out === 'string' && out.trim() && !out.includes('+ -') && !out.includes('0x')) {
          return out.trim();
        }
      }

      const parts = [];
      for (let i = 0; i < cleanTerms.length; i++) {
        const { coeff, power } = cleanTerms[i];
        const absCoeff = Math.abs(coeff);
        const varPart = formatPowerVar(variable, power);
        const mag = power === 0 ? `${absCoeff}` : absCoeff === 1 ? varPart : `${absCoeff}${varPart}`;

        if (i === 0) {
          parts.push(coeff < 0 ? `-${mag}` : mag);
        } else {
          parts.push(coeff < 0 ? `- ${mag}` : `+ ${mag}`);
        }
      }
      return parts.join(' ');
    }

    function formatCustomExpTerm(coeff, expTex, isFirst) {
      const absCoeff = Math.abs(coeff);
      const body = absCoeff === 1 ? `x^{${expTex}}` : `${absCoeff}x^{${expTex}}`;
      if (isFirst) {
        return coeff < 0 ? `-${body}` : body;
      }
      return coeff < 0 ? ` - ${body}` : ` + ${body}`;
    }

    function evalPoly(terms, x) {
      let total = 0;
      for (const { coeff, power } of terms) {
        total += coeff * Math.pow(x, power);
      }
      return total;
    }

    function buildEvalStepTex(terms, xVal) {
      const xStr = xVal < 0 ? `(${xVal})` : `${xVal}`;
      const pieces = [];
      const vals = [];
      for (let i = 0; i < terms.length; i++) {
        const { coeff, power } = terms[i];
        if (coeff === 0) continue;
        const absC = Math.abs(coeff);
        const termVal = coeff * Math.pow(xVal, power);
        vals.push(termVal);

        let expr = '';
        if (power === 0) {
          expr = `${absC}`;
        } else if (power === 1) {
          expr = absC === 1 ? xStr : `${absC} \\cdot ${xStr}`;
        } else {
          expr = absC === 1 ? `${xStr}^${power}` : `${absC} \\cdot ${xStr}^${power}`;
        }

        if (pieces.length === 0) {
          pieces.push(coeff < 0 ? `-${expr}` : expr);
        } else {
          pieces.push(coeff < 0 ? `- ${expr}` : `+ ${expr}`);
        }
      }

      const valPieces = vals.map((v, idx) => {
        if (idx === 0) return `${v}`;
        return v < 0 ? `- ${Math.abs(v)}` : `+ ${v}`;
      });
      const total = vals.reduce((acc, v) => acc + v, 0);
      return `${pieces.join(' ')} = ${valPieces.join(' ')} = ${total}`;
    }

    function buildOptions(answer, distractors, opts = {}) {
      const nonNegative = Boolean(opts.nonNegative);
      const cleanDistractors = [];
      const seen = new Set([answer]);

      for (const d of distractors) {
        if (typeof d !== 'number' || !Number.isFinite(d)) continue;
        const val = Math.round(d);
        if (nonNegative && val < 0) continue;
        if (Math.abs(val) > 10000) continue;
        if (seen.has(val)) continue;
        seen.add(val);
        cleanDistractors.push(val);
      }

      if (typeof U.buildNumericOptions === 'function') {
        const built = U.buildNumericOptions(answer, cleanDistractors, opts);
        if (built) return built;
      }

      let step = 1;
      while (cleanDistractors.length < 4) {
        const candidates = [answer + step, answer - step];
        for (const cand of candidates) {
          if (cleanDistractors.length >= 4) break;
          if (nonNegative && cand < 0) continue;
          if (Math.abs(cand) > 10000) continue;
          if (!seen.has(cand)) {
            seen.add(cand);
            cleanDistractors.push(cand);
          }
        }
        step += 1;
      }

      const values = shuffle([answer, ...cleanDistractors.slice(0, 4)]);
      const correctIndex = values.indexOf(answer);
      return {
        options: values.map((v) => ({ value: v, tex: `${v}`, text: `${v}` })),
        correctIndex
      };
    }

    function makeRandomPoly(degree) {
      const terms = [];
      const lead = pick(NON_ZERO_COEFFS);
      terms.push({ coeff: lead, power: degree });
      for (let p = degree - 1; p >= 1; p--) {
        const c = randInt(-5, 5);
        if (c !== 0) terms.push({ coeff: c, power: p });
      }
      const c0 = pick(NON_ZERO_COEFFS);
      terms.push({ coeff: c0, power: 0 });
      return terms;
    }

    const topic = {
      id: 'ayt_polinomlar',
      examId: 'ayt',
      number: 1,
      title: 'Polinomlar',
      subtitle: 'Polinom şartı, değer hesabı, kalan teoremi, derece ve katsayılar',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Polinom Olma Şartı',
            tex: 'P(x) = a_n x^n + \\dots + a_1 x + a_0 \\text{ polinomunda her üs } n \\in \\mathbb{N} = \\{0, 1, 2, \\dots\\} \\text{ olmalıdır.}',
            note: 'Değişkenin üsleri negatif veya kesirli olamaz.'
          },
          {
            title: 'Kalan Teoremi',
            tex: 'P(x) \\text{ polinomunun } (x - a) \\text{ ile bölümünden kalan } P(a) \\text{ değeridir.}',
            note: 'Böleni sıfıra eşitleyip bulduğun kökü polinomda yerine yaz.'
          },
          {
            title: 'Katsayılar Toplamı ve Sabit Terim',
            tex: '\\text{Katsayılar toplamı} = P(1), \\quad \\text{Sabit terim} = P(0)',
            note: 'Verilen ifade P(x+k) ise içeriği 1 veya 0 yapan x değerini kullan.'
          },
          {
            title: 'Derece Kuralları',
            tex: '\\text{der}[P(x)] = m, \\; \\text{der}[Q(x)] = n \\Rightarrow \\text{der}[P \\cdot Q] = m + n, \\; \\text{der}[P^k(x^r)] = k \\cdot r \\cdot m',
            note: 'Çarpımda dereceler toplanır, kuvvet ve iç üs dereceyle çarpılır.'
          }
        ],
        example: {
          questionTex: 'P(x) = 2x^3 - 3x^2 + 4x - 5 \\text{ polinomunun } (x - 2) \\text{ ile bölümünden kalan kaçtır?}',
          stepsTex: [
            '\\text{Bölen sıfıra eşitlenir: } x - 2 = 0 \\Rightarrow x = 2',
            '\\text{Kalan teoremine göre kalan } P(2) \\text{ değerine eşittir.}',
            'P(2) = 2 \\cdot 2^3 - 3 \\cdot 2^2 + 4 \\cdot 2 - 5 = 16 - 12 + 8 - 5 = 7'
          ],
          answerTex: '7'
        }
      },
      templates: [
        // 1) Polinom Olma Şartı (n tam sayısı bulma)
        {
          id: 'ayt_polinomlar_t1_sart',
          title: 'Polinom Olma Şartı',
          answerType: 'numeric',
          generate() {
            const a = randInt(1, 5);
            const span = randInt(2, 5);
            const c = a + span;
            const k = pick(POS_COEFFS);
            const b = pick(NON_ZERO_COEFFS);
            const d = pick(NON_ZERO_COEFFS);
            const askMode = pick(['sum', 'count']);

            const count = c - a + 1;
            const sum = (count * (a + c)) / 2;
            const polyExpr = `${formatCustomExpTerm(k, `n - ${a}`, true)}${formatCustomExpTerm(b, `${c} - n`, false)}${formatSignedOffset(d)}`;

            const valuesList = [];
            for (let v = a; v <= c; v++) valuesList.push(v);

            if (askMode === 'sum') {
              const answer = sum;
              const built = buildOptions(
                answer,
                [sum - a, sum - c, sum - a - c, count, sum + a, a + c],
                { nonNegative: true }
              );
              return {
                id: makeId('ayt_polinomlar_t1'),
                topicId: 'ayt_polinomlar',
                templateId: 'ayt_polinomlar_t1_sart',
                answerType: 'numeric',
                questionTex: `P(x) = ${polyExpr} \\text{ ifadesi bir polinom olduğuna göre, } n \\text{ tam sayılarının toplamı kaçtır?}`,
                answer,
                answerTex: `${answer}`,
                ...built,
                stepsTex: [
                  `\\text{Polinom olma şartından her üs doğal sayı olmalıdır: } n - ${a} \\ge 0 \\text{ ve } ${c} - n \\ge 0`,
                  `${a} \\le n \\le ${c} \\Rightarrow n \\in \\{${valuesList.join(', ')}\\}`,
                  `\\text{Toplam} = ${valuesList.join(' + ')} = ${answer}`
                ]
              };
            }

            const answer = count;
            const built = buildOptions(
              answer,
              [count - 1, Math.max(0, count - 2), count + 1, count + 2, sum],
              { nonNegative: true }
            );
            return {
              id: makeId('ayt_polinomlar_t1'),
              topicId: 'ayt_polinomlar',
              templateId: 'ayt_polinomlar_t1_sart',
              answerType: 'numeric',
              questionTex: `P(x) = ${polyExpr} \\text{ ifadesi bir polinom olduğuna göre, } n \\text{ kaç farklı tam sayı değeri alabilir?}`,
              answer,
              answerTex: `${answer}`,
              ...built,
              stepsTex: [
                `\\text{Polinom olma şartından üsler } \\mathbb{N} \\text{ elemanı olmalıdır: } n - ${a} \\ge 0 \\text{ ve } ${c} - n \\ge 0`,
                `${a} \\le n \\le ${c} \\Rightarrow n \\in \\{${valuesList.join(', ')}\\}`,
                `\\text{Terim sayısı} = ${c} - ${a} + 1 = ${answer}`
              ]
            };
          }
        },

        // 2) P(a) Değer Hesaplama
        {
          id: 'ayt_polinomlar_t2_deger',
          title: 'Polinomda Değer Hesaplama',
          answerType: 'numeric',
          generate() {
            const shifted = pick([false, true]);

            if (!shifted) {
              const degree = pick([2, 3]);
              const terms = makeRandomPoly(degree);
              const a = pick([-3, -2, -1, 2, 3]);
              const answer = evalPoly(terms, a);
              const polyTex = formatPolyTerms(terms, 'x');

              const wrongSign = evalPoly(terms, -a);
              const c0 = terms[terms.length - 1].coeff;
              const built = buildOptions(
                answer,
                [wrongSign, answer - 2 * c0, answer + a, answer - a, -answer]
              );

              return {
                id: makeId('ayt_polinomlar_t2'),
                topicId: 'ayt_polinomlar',
                templateId: 'ayt_polinomlar_t2_deger',
                answerType: 'numeric',
                questionTex: `P(x) = ${polyTex} \\text{ olduğuna göre, } P(${a}) \\text{ değeri kaçtır?}`,
                answer,
                answerTex: `${answer}`,
                ...built,
                stepsTex: [
                  `\\text{Polinomda } x = ${a} \\text{ yazılır.}`,
                  `P(${a}) = ${buildEvalStepTex(terms, a)}`
                ]
              };
            }

            // Shifted variant: P(x + k) = poly(x), ask P(target)
            const terms = makeRandomPoly(2);
            const k = pick([-3, -2, -1, 1, 2, 3]);
            const xVal = pick([-2, -1, 1, 2, 3]);
            const target = xVal + k;
            const answer = evalPoly(terms, xVal);
            const polyTex = formatPolyTerms(terms, 'x');
            const insideTex = `x${formatSignedOffset(k)}`;

            const directTrap = evalPoly(terms, target);
            const signTrap = evalPoly(terms, -xVal);
            const built = buildOptions(
              answer,
              [directTrap, signTrap, answer + k, answer - k, -answer]
            );

            return {
              id: makeId('ayt_polinomlar_t2'),
              topicId: 'ayt_polinomlar',
              templateId: 'ayt_polinomlar_t2_deger',
              answerType: 'numeric',
              questionTex: `P(${insideTex}) = ${polyTex} \\text{ olduğuna göre, } P(${target}) \\text{ değeri kaçtır?}`,
              answer,
              answerTex: `${answer}`,
              ...built,
              stepsTex: [
                `${insideTex} = ${target} \\Rightarrow x = ${xVal}`,
                `\\text{Eşitlikte } x = ${xVal} \\text{ yazılarak } P(${target}) \\text{ bulunur.}`,
                `P(${target}) = ${buildEvalStepTex(terms, xVal)}`
              ]
            };
          }
        },

        // 3) x - a (veya x + a) ile Bölümünden Kalan
        {
          id: 'ayt_polinomlar_t3_kalan',
          title: 'Kalan Teoremi',
          answerType: 'numeric',
          generate() {
            const degree = pick([2, 3]);
            let terms = makeRandomPoly(degree);
            const root = pick([-3, -2, -1, 1, 2, 3]);

            // Ensure P(root) !== P(-root) so the sign-error distractor is distinct
            let tries = 0;
            while (evalPoly(terms, root) === evalPoly(terms, -root) && tries < 10) {
              terms = makeRandomPoly(degree);
              tries += 1;
            }

            const answer = evalPoly(terms, root);
            const signError = evalPoly(terms, -root);
            const p0 = evalPoly(terms, 0);
            const p1 = evalPoly(terms, 1);

            const polyTex = formatPolyTerms(terms, 'x');
            const divisorTex = `x${formatSignedOffset(-root)}`;

            const built = buildOptions(
              answer,
              [signError, p0, p1, -answer, answer + root]
            );

            return {
              id: makeId('ayt_polinomlar_t3'),
              topicId: 'ayt_polinomlar',
              templateId: 'ayt_polinomlar_t3_kalan',
              answerType: 'numeric',
              questionTex: `P(x) = ${polyTex} \\text{ polinomunun } (${divisorTex}) \\text{ ile bölümünden kalan kaçtır?}`,
              answer,
              answerTex: `${answer}`,
              ...built,
              stepsTex: [
                `\\text{Bölen sıfıra eşitlenir: } ${divisorTex} = 0 \\Rightarrow x = ${root}`,
                `\\text{Kalan teoremine göre kalan } P(${root}) \\text{ değeridir.}`,
                `P(${root}) = ${buildEvalStepTex(terms, root)}`
              ]
            };
          }
        },

        // 4) Derece İşlemi (nonNegative: true)
        {
          id: 'ayt_polinomlar_t4_derece',
          title: 'Polinomlarda Derece İşlemleri',
          answerType: 'numeric',
          generate() {
            const m = randInt(2, 6);
            let n = randInt(2, 6);
            while (n === m) n = randInt(2, 6);

            const mode = pick(['prod', 'pow_inner', 'inner_pow']);

            if (mode === 'prod') {
              const answer = m + n;
              const built = buildOptions(
                answer,
                [m * n, Math.max(m, n), Math.abs(m - n), answer + 1, answer - 1],
                { nonNegative: true }
              );
              return {
                id: makeId('ayt_polinomlar_t4'),
                topicId: 'ayt_polinomlar',
                templateId: 'ayt_polinomlar_t4_derece',
                answerType: 'numeric',
                questionTex: `\\text{der}[P(x)] = ${m} \\text{ ve } \\text{der}[Q(x)] = ${n} \\text{ olduğuna göre, } \\text{der}[P(x) \\cdot Q(x)] \\text{ kaçtır?}`,
                answer,
                answerTex: `${answer}`,
                ...built,
                stepsTex: [
                  '\\text{Çarpım polinomunun derecesi, polinomların dereceleri toplamına eşittir.}',
                  `\\text{der}[P(x) \\cdot Q(x)] = \\text{der}[P(x)] + \\text{der}[Q(x)] = ${m} + ${n} = ${answer}`
                ]
              };
            }

            const k = randInt(2, 4);
            const r = randInt(2, 4);
            const answer = k * m + r * n;

            if (mode === 'pow_inner') {
              const built = buildOptions(
                answer,
                [r * m + k * n, m + n + k + r, Math.max(k * m, r * n), k * m + n, m + r * n],
                { nonNegative: true }
              );
              return {
                id: makeId('ayt_polinomlar_t4'),
                topicId: 'ayt_polinomlar',
                templateId: 'ayt_polinomlar_t4_derece',
                answerType: 'numeric',
                questionTex: `\\text{der}[P(x)] = ${m} \\text{ ve } \\text{der}[Q(x)] = ${n} \\text{ olduğuna göre, } \\text{der}[P^{${k}}(x) \\cdot Q(x^{${r}})] \\text{ kaçtır?}`,
                answer,
                answerTex: `${answer}`,
                ...built,
                stepsTex: [
                  `\\text{der}[P^{${k}}(x)] = ${k} \\cdot ${m} = ${k * m}`,
                  `\\text{der}[Q(x^{${r}})] = ${r} \\cdot ${n} = ${r * n}`,
                  `\\text{der}[P^{${k}}(x) \\cdot Q(x^{${r}})] = ${k * m} + ${r * n} = ${answer}`
                ]
              };
            }

            const built = buildOptions(
              answer,
              [r * m + k * n, m + n + k + r, Math.max(k * m, r * n), k * m + n, m + r * n],
              { nonNegative: true }
            );
            return {
              id: makeId('ayt_polinomlar_t4'),
              topicId: 'ayt_polinomlar',
              templateId: 'ayt_polinomlar_t4_derece',
              answerType: 'numeric',
              questionTex: `\\text{der}[P(x)] = ${m} \\text{ ve } \\text{der}[Q(x)] = ${n} \\text{ olduğuna göre, } \\text{der}[P(x^{${k}}) \\cdot Q^{${r}}(x)] \\text{ kaçtır?}`,
              answer,
              answerTex: `${answer}`,
              ...built,
              stepsTex: [
                `\\text{der}[P(x^{${k}})] = ${k} \\cdot ${m} = ${k * m}`,
                `\\text{der}[Q^{${r}}(x)] = ${r} \\cdot ${n} = ${r * n}`,
                `\\text{der}[P(x^{${k}}) \\cdot Q^{${r}}(x)] = ${k * m} + ${r * n} = ${answer}`
              ]
            };
          }
        },

        // 5) Katsayılar Toplamı ve Sabit Terim
        {
          id: 'ayt_polinomlar_t5_katsayi_sabit',
          title: 'Katsayılar Toplamı ve Sabit Terim',
          answerType: 'numeric',
          generate() {
            const shifted = pick([false, true]);
            const op = pick(['sum', 'diff']);

            if (!shifted) {
              const degree = pick([2, 3]);
              const terms = makeRandomPoly(degree);
              const polyTex = formatPolyTerms(terms, 'x');
              const p1 = evalPoly(terms, 1);
              const p0 = evalPoly(terms, 0);
              const answer = op === 'sum' ? p1 + p0 : p1 - p0;
              const otherOp = op === 'sum' ? p1 - p0 : p1 + p0;
              const pNeg1 = evalPoly(terms, -1);

              const built = buildOptions(
                answer,
                [otherOp, p1, p0, pNeg1 + p0, -answer]
              );

              const askWord = op === 'sum' ? 'toplamı' : 'farkı (P(1) - P(0))';
              const opSym = op === 'sum' ? '+' : '-';

              return {
                id: makeId('ayt_polinomlar_t5'),
                topicId: 'ayt_polinomlar',
                templateId: 'ayt_polinomlar_t5_katsayi_sabit',
                answerType: 'numeric',
                questionTex: `P(x) = ${polyTex} \\text{ polinomunun katsayılar toplamı ile sabit teriminin ${askWord} kaçtır?}`,
                answer,
                answerTex: `${answer}`,
                ...built,
                stepsTex: [
                  `\\text{Katsayılar toplamı: } P(1) = ${buildEvalStepTex(terms, 1)}`,
                  `\\text{Sabit terim: } P(0) = ${p0}`,
                  `P(1) ${opSym} P(0) = ${p1} ${opSym} (${p0}) = ${answer}`
                ]
              };
            }

            // Shifted variant: P(x + 1) = f(x), ask for P(x)'s P(1) +/- P(0)
            const terms = makeRandomPoly(2);
            const polyTex = formatPolyTerms(terms, 'x');
            // P(x + 1) = f(x) => P(1) = f(0), P(0) = f(-1)
            const p1 = evalPoly(terms, 0);
            const p0 = evalPoly(terms, -1);
            const answer = op === 'sum' ? p1 + p0 : p1 - p0;
            const otherOp = op === 'sum' ? p1 - p0 : p1 + p0;

            // Classic student trap: evaluating RHS directly at x=1 and x=0
            const trapF1 = evalPoly(terms, 1);
            const trapAns = op === 'sum' ? trapF1 + p1 : trapF1 - p1;

            const built = buildOptions(
              answer,
              [trapAns, otherOp, p1, p0, -answer]
            );

            const askWord = op === 'sum' ? 'toplamı' : 'farkı (P(1) - P(0))';
            const opSym = op === 'sum' ? '+' : '-';

            return {
              id: makeId('ayt_polinomlar_t5'),
              topicId: 'ayt_polinomlar',
              templateId: 'ayt_polinomlar_t5_katsayi_sabit',
              answerType: 'numeric',
              questionTex: `P(x + 1) = ${polyTex} \\text{ olduğuna göre, } P(x) \\text{ polinomunun katsayılar toplamı ile sabit teriminin ${askWord} kaçtır?}`,
              answer,
              answerTex: `${answer}`,
              ...built,
              stepsTex: [
                `P(1) \\text{ için } x + 1 = 1 \\Rightarrow x = 0 \\text{ yazılır: } P(1) = ${p1}`,
                `P(0) \\text{ için } x + 1 = 0 \\Rightarrow x = -1 \\text{ yazılır: } P(0) = ${buildEvalStepTex(terms, -1)}`,
                `P(1) ${opSym} P(0) = ${p1} ${opSym} (${p0}) = ${answer}`
              ]
            };
          }
        }
      ]
    };

    return [topic];
  }
};


  // --- PART 4: AYT İKİNCİ DERECEDEN DENKLEMLER ---
globalThis.__AYT_PART2__ = {
  createTopics(U) {
    const NONZERO_ROOTS = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6];

    const pickRoot = () => U.pick(NONZERO_ROOTS);

    const fmtSignedNum = (n) => {
      if (typeof U.formatSigned === 'function') {
        const s = U.formatSigned(n);
        if (typeof s === 'string' && !s.includes('NaN') && !s.includes('undefined')) {
          return s;
        }
      }
      return n >= 0 ? `+ ${n}` : `- ${Math.abs(n)}`;
    };

    const fmtParen = (n) => (n < 0 ? `(${n})` : `${n}`);

    const fmtLinearFactor = (r) => {
      if (r > 0) return `(x - ${r})`;
      if (r < 0) return `(x + ${Math.abs(r)})`;
      return 'x';
    };

    // Detect U.formatPoly signature once; guarantee zero '+ -', '0x', '1x', '-1x' defects
    let polyMode = 'fallback';
    if (typeof U.formatPoly === 'function') {
      try {
        const probeArr = U.formatPoly([1, -2, 3]);
        if (
          typeof probeArr === 'string' &&
          probeArr.includes('x^2') &&
          !probeArr.includes('1x^2') &&
          !probeArr.includes('+ -') &&
          !probeArr.includes('NaN') &&
          !probeArr.includes('undefined')
        ) {
          polyMode = 'coeffs';
        }
      } catch (_) {}

      if (polyMode === 'fallback') {
        try {
          const probePairs = U.formatPoly([
            [1, 'x^2'],
            [-2, 'x'],
            [3, ''],
          ]);
          if (
            typeof probePairs === 'string' &&
            probePairs.includes('x^2') &&
            !probePairs.includes('1x^2') &&
            !probePairs.includes('+ -') &&
            !probePairs.includes('NaN') &&
            !probePairs.includes('undefined')
          ) {
            polyMode = 'pairs_str';
          }
        } catch (_) {}
      }

      if (polyMode === 'fallback') {
        try {
          const probeDeg = U.formatPoly([
            [1, 2],
            [-2, 1],
            [3, 0],
          ]);
          if (
            typeof probeDeg === 'string' &&
            probeDeg.includes('x^2') &&
            !probeDeg.includes('1x^2') &&
            !probeDeg.includes('+ -') &&
            !probeDeg.includes('NaN') &&
            !probeDeg.includes('undefined')
          ) {
            polyMode = 'pairs_deg';
          }
        } catch (_) {}
      }
    }

    const formatQuad = (a, b, c) => {
      if (polyMode === 'coeffs') {
        return U.formatPoly([a, b, c]);
      }
      if (polyMode === 'pairs_str') {
        return U.formatPoly([
          [a, 'x^2'],
          [b, 'x'],
          [c, ''],
        ]);
      }
      if (polyMode === 'pairs_deg') {
        return U.formatPoly([
          [a, 2],
          [b, 1],
          [c, 0],
        ]);
      }
      const parts = [];
      const terms = [
        [a, 'x^2'],
        [b, 'x'],
        [c, ''],
      ];
      for (const [coef, sym] of terms) {
        if (coef === 0) continue;
        const isFirst = parts.length === 0;
        if (typeof U.formatTerm === 'function') {
          try {
            const t = U.formatTerm(coef, sym, isFirst);
            if (typeof t === 'string' && t.length > 0 && !t.includes('NaN') && !t.includes('undefined')) {
              parts.push(t);
              continue;
            }
          } catch (_) {}
        }
        const abs = Math.abs(coef);
        const sign = coef < 0 ? (isFirst ? '-' : ' - ') : (isFirst ? '' : ' + ');
        const numStr = sym && abs === 1 ? '' : String(abs);
        parts.push(`${sign}${numStr}${sym}`);
      }
      return parts.length ? parts.join('') : '0';
    };

    const uniqueDistractors = (correct, candidates) => {
      const seen = new Set([correct]);
      const result = [];
      for (const val of candidates) {
        if (typeof val !== 'number' || !Number.isFinite(val)) continue;
        if (!seen.has(val)) {
          seen.add(val);
          result.push(val);
        }
      }
      const fallbacks = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
      for (const delta of fallbacks) {
        if (result.length >= 4) break;
        const cand = correct + delta;
        if (!seen.has(cand)) {
          seen.add(cand);
          result.push(cand);
        }
      }
      return result.slice(0, 4);
    };

    const packOptions = (correct, distractors) => {
      const dist = uniqueDistractors(correct, distractors);
      const built = U.buildNumericOptions(correct, dist);
      if (Array.isArray(built)) {
        const idx = built.findIndex(
          (o) =>
            o &&
            (o.isCorrect === true ||
              o.value === correct ||
              String(o.value) === String(correct))
        );
        return { options: built, correctIndex: idx >= 0 ? idx : 0 };
      }
      return built || { options: [], correctIndex: 0 };
    };

    const topic = {
      id: 'ayt_ikinci_derece',
      examId: 'ayt',
      number: 2,
      title: 'İkinci Dereceden Denklemler',
      subtitle: 'Kök-katsayı ilişkileri, çarpanlara ayırma, diskriminant ve simetrik kökler',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Standart Form ve Diskriminant',
            formulaTex: 'ax^2 + bx + c = 0 \\; (a \\neq 0), \\quad \\Delta = b^2 - 4ac',
            note: '\\Delta > 0 ise iki farklı reel kök, \\Delta = 0 ise çakışık iki eşit reel kök, \\Delta < 0 ise reel kök yoktur.',
          },
          {
            title: 'Kökler Toplamı',
            formulaTex: 'x_1 + x_2 = -\\frac{b}{a}',
            note: 'Denklemin köklerini ayrı ayrı bulmadan toplamlarını katsayılardan doğrudan hesaplamayı sağlar.',
          },
          {
            title: 'Kökler Çarpımı',
            formulaTex: 'x_1 \\cdot x_2 = \\frac{c}{a}',
            note: 'Sabit terimin baş katsayıya oranı kökler çarpımını verir; işaret hatasına dikkat edilmelidir.',
          },
          {
            title: 'Simetrik Kök Özdeşliği',
            formulaTex: 'x_1^2 + x_2^2 = (x_1 + x_2)^2 - 2x_1x_2',
            note: 'Köklerin kareleri toplamı, kökler toplamı ve kökler çarpımı kullanılarak hızlıca bulunur.',
          },
        ],
        example: {
          questionTex:
            'x^2 - 5x + 6 = 0 \\text{ denkleminin kökleri } x_1 \\text{ ve } x_2 \\text{ olduğuna göre } x_1^2 + x_2^2 \\text{ değeri kaçtır?}',
          stepsTex: [
            '\\text{Katsayılar: } a = 1, \\; b = -5, \\; c = 6',
            'x_1 + x_2 = -\\frac{b}{a} = -\\frac{-5}{1} = 5',
            'x_1 \\cdot x_2 = \\frac{c}{a} = \\frac{6}{1} = 6',
            'x_1^2 + x_2^2 = (x_1 + x_2)^2 - 2x_1x_2 = 5^2 - 2 \\cdot 6 = 25 - 12 = 13',
          ],
          answerTex: '13',
        },
      },
      templates: [
        // 1) Kökler Toplamı / Çarpımı / (x1+1)(x2+1)
        {
          id: 'ayt_ikinci_derece_t1',
          title: 'Kökler Toplamı ve Çarpımı',
          difficulty: 'easy',
          answerType: 'numeric',
          generate() {
            let r1 = pickRoot();
            let r2 = pickRoot();
            while (r1 + r2 === 0 || r1 + r2 === r1 * r2) {
              r1 = pickRoot();
              r2 = pickRoot();
            }

            const a = U.pick([1, 1, 2, 3]);
            const sum = r1 + r2;
            const prod = r1 * r2;
            const b = -a * sum;
            const c = a * prod;
            const eqTex = `${formatQuad(a, b, c)} = 0`;

            const variant = U.pick(['sum', 'prod', 'shifted']);
            let targetTex = '';
            let prompt = '';
            let answer = 0;
            let distractors = [];
            let stepsTex = [];

            if (variant === 'sum') {
              targetTex = 'x_1 + x_2';
              prompt = `${eqTex.replace(/\^2/g, '²')} denkleminin kökleri x₁ ve x₂ olduğuna göre x₁ + x₂ değeri kaçtır?`;
              answer = sum;
              distractors = [
                -sum,          // işaret hatası: b/a
                prod,          // toplam yerine çarpım
                a > 1 ? -b : -prod,
                sum + 2,
              ];
              stepsTex = [
                `\\text{Katsayılar: } a = ${a}, \\; b = ${b}, \\; c = ${c}`,
                `x_1 + x_2 = -\\frac{b}{a} = -\\frac{${b}}{${a}} = ${sum}`,
              ];
            } else if (variant === 'prod') {
              targetTex = 'x_1 \\cdot x_2';
              prompt = `${eqTex.replace(/\^2/g, '²')} denkleminin kökleri x₁ ve x₂ olduğuna göre x₁ · x₂ değeri kaçtır?`;
              answer = prod;
              distractors = [
                -prod,         // işaret hatası: -c/a
                sum,           // çarpım yerine toplam
                a > 1 ? c : -sum,
                prod - 2,
              ];
              stepsTex = [
                `\\text{Katsayılar: } a = ${a}, \\; b = ${b}, \\; c = ${c}`,
                `x_1 \\cdot x_2 = \\frac{c}{a} = \\frac{${c}}{${a}} = ${prod}`,
              ];
            } else {
              targetTex = '(x_1 + 1)(x_2 + 1)';
              prompt = `${eqTex.replace(/\^2/g, '²')} denkleminin kökleri x₁ ve x₂ olduğuna göre (x₁ + 1)(x₂ + 1) değeri kaçtır?`;
              answer = prod + sum + 1;
              distractors = [
                prod - sum + 1,   // x1 + x2 işaret hatası (b/a)
                prod + 1,         // x1 + x2 terimini unutma
                prod + sum,       // +1 sabitini unutma
                -prod + sum + 1,  // x1·x2 işaret hatası
              ];
              stepsTex = [
                `\\text{Katsayılar: } a = ${a}, \\; b = ${b}, \\; c = ${c}`,
                `x_1 + x_2 = -\\frac{b}{a} = -\\frac{${b}}{${a}} = ${sum}, \\quad x_1 \\cdot x_2 = \\frac{c}{a} = \\frac{${c}}{${a}} = ${prod}`,
                `(x_1 + 1)(x_2 + 1) = x_1x_2 + (x_1 + x_2) + 1`,
                `= ${prod} ${fmtSignedNum(sum)} + 1 = ${answer}`,
              ];
            }

            const packed = packOptions(answer, distractors);
            return {
              id: U.makeId('ayt_ikinci_derece_t1'),
              topicId: 'ayt_ikinci_derece',
              templateId: 'ayt_ikinci_derece_t1',
              answerType: 'numeric',
              prompt,
              questionTex: `${eqTex} \\implies ${targetTex} = \\; ?`,
              answer,
              answerTex: String(answer),
              options: packed.options,
              correctIndex: packed.correctIndex,
              hint: 'Vieta bağıntılarını kullan: x₁ + x₂ = -b/a ve x₁ · x₂ = c/a.',
              stepsTex,
            };
          },
        },

        // 2) Çarpanlara Ayırma ile Büyük/Küçük Kök Bulma
        {
          id: 'ayt_ikinci_derece_t2',
          title: 'Çarpanlara Ayırma ile Kök Bulma',
          difficulty: 'easy',
          answerType: 'numeric',
          generate() {
            let r1 = pickRoot();
            let r2 = pickRoot();
            while (r1 === r2) {
              r2 = pickRoot();
            }

            const b = -(r1 + r2);
            const c = r1 * r2;
            const eqTex = `${formatQuad(1, b, c)} = 0`;
            const big = Math.max(r1, r2);
            const small = Math.min(r1, r2);
            const askMax = U.pick([true, false]);
            const answer = askMax ? big : small;
            const other = askMax ? small : big;
            const targetWord = askMax ? 'büyük' : 'küçük';

            const distractors = [
              other,            // diğer kökü seçme
              -answer,          // çarpandan köke geçerken işaret hatası
              -other,           // diğer kökün zıt işaretlisi
              r1 + r2,          // kökler toplamı
            ];

            const stepsTex = [
              `\\text{Çarpımları } ${c}, \\text{ toplamları } ${b} \\text{ olan iki sayı: } ${-r1} \\text{ ve } ${-r2}`,
              `${fmtLinearFactor(r1)}${fmtLinearFactor(r2)} = 0`,
              `x_1 = ${small}, \\quad x_2 = ${big}`,
              `\\text{Denklemin ${targetWord} kökü } ${answer} \\text{ olur.}`,
            ];

            const packed = packOptions(answer, distractors);
            return {
              id: U.makeId('ayt_ikinci_derece_t2'),
              topicId: 'ayt_ikinci_derece',
              templateId: 'ayt_ikinci_derece_t2',
              answerType: 'numeric',
              prompt: `${eqTex.replace(/\^2/g, '²')} denkleminin ${targetWord} kökü kaçtır?`,
              questionTex: `${eqTex} \\quad (\\text{${targetWord} kök} = \\; ?)`,
              answer,
              answerTex: String(answer),
              options: packed.options,
              correctIndex: packed.correctIndex,
              hint: 'Sabit terimi çarpanlarına ayırıp toplamı ortanca katsayıyı veren iki sayıyı bul.',
              stepsTex,
            };
          },
        },

        // 3) Diskriminant (Delta = 0 Çakışık Kök için m Bulma)
        {
          id: 'ayt_ikinci_derece_t3',
          title: 'Diskriminant ve Çakışık Kök',
          difficulty: 'medium',
          answerType: 'numeric',
          generate() {
            const k = pickRoot(); // k in [-6, 6] \ {0}
            const b = 2 * k;
            const kSq = k * k;

            let m = U.randInt(-10, 15);
            while (m === 0 || kSq - m === 0) {
              m = U.randInt(-10, 15);
            }
            const p = kSq - m; // m + p = k^2

            const prefixTex = formatQuad(1, b, 0);
            const constExprTex = p > 0 ? `m + ${p}` : `m - ${Math.abs(p)}`;
            const eqTex = `${prefixTex} + (${constExprTex}) = 0`;

            const answer = m;
            const distractors = [
              kSq + p,          // p'yi karşıya geçirirken işaret hatası
              -m,               // işaret hatası
              b * b - p,        // 4ac'deki 4'e bölmeyi unutma
              kSq,              // p sabitini ihmal etme
            ];

            const stepsTex = [
              `\\text{Çakışık (çift katlı) kök için } \\Delta = b^2 - 4ac = 0 \\text{ olmalıdır.}`,
              `a = 1, \\; b = ${b}, \\; c = ${constExprTex}`,
              `\\Delta = ${fmtParen(b)}^2 - 4 \\cdot 1 \\cdot (${constExprTex}) = 0`,
              `${b * b} - 4(${constExprTex}) = 0 \\implies ${constExprTex} = ${kSq}`,
              `m = ${kSq} ${fmtSignedNum(-p)} = ${m}`,
            ];

            const packed = packOptions(answer, distractors);
            return {
              id: U.makeId('ayt_ikinci_derece_t3'),
              topicId: 'ayt_ikinci_derece',
              templateId: 'ayt_ikinci_derece_t3',
              answerType: 'numeric',
              prompt: `${eqTex.replace(/\^2/g, '²')} denkleminin çakışık (birbirine eşit) iki reel kökü olduğuna göre m kaçtır?`,
              questionTex: `${eqTex}, \\quad \\Delta = 0 \\implies m = \\; ?`,
              answer,
              answerTex: String(answer),
              options: packed.options,
              correctIndex: packed.correctIndex,
              hint: 'Çakışık iki kök olması için Δ = b² - 4ac = 0 eşitliğini kur.',
              stepsTex,
            };
          },
        },

        // 4) x1^2 + x2^2 Simetrik Kök Değeri
        {
          id: 'ayt_ikinci_derece_t4',
          title: 'Simetrik Kök İfadesi (x₁² + x₂²)',
          difficulty: 'medium',
          answerType: 'numeric',
          generate() {
            let r1 = pickRoot();
            let r2 = pickRoot();
            while (r1 + r2 === 0) {
              r1 = pickRoot();
              r2 = pickRoot();
            }

            const sum = r1 + r2;
            const prod = r1 * r2;
            const b = -sum;
            const c = prod;
            const eqTex = `${formatQuad(1, b, c)} = 0`;

            const answer = r1 * r1 + r2 * r2; // = sum^2 - 2*prod
            const distractors = [
              sum * sum + 2 * prod, // (x1+x2)^2 + 2x1x2 işaret hatası
              sum * sum - prod,     // 2 katsayısını unutma
              sum * sum,            // sadece (x1+x2)^2 alma
              sum * sum + prod,
            ];

            const twoProd = -2 * prod;
            const stepsTex = [
              `x_1 + x_2 = -\\frac{b}{a} = ${sum}, \\quad x_1 \\cdot x_2 = \\frac{c}{a} = ${prod}`,
              `x_1^2 + x_2^2 = (x_1 + x_2)^2 - 2x_1x_2`,
              `= ${fmtParen(sum)}^2 - 2 \\cdot ${fmtParen(prod)} = ${sum * sum} ${fmtSignedNum(twoProd)} = ${answer}`,
            ];

            const packed = packOptions(answer, distractors);
            return {
              id: U.makeId('ayt_ikinci_derece_t4'),
              topicId: 'ayt_ikinci_derece',
              templateId: 'ayt_ikinci_derece_t4',
              answerType: 'numeric',
              prompt: `${eqTex.replace(/\^2/g, '²')} denkleminin kökleri x₁ ve x₂ olduğuna göre x₁² + x₂² değeri kaçtır?`,
              questionTex: `${eqTex} \\implies x_1^2 + x_2^2 = \\; ?`,
              answer,
              answerTex: String(answer),
              options: packed.options,
              correctIndex: packed.correctIndex,
              hint: 'x₁² + x₂² = (x₁ + x₂)² - 2x₁x₂ özdeşliğini kullan.',
              stepsTex,
            };
          },
        },

        // 5) Kökleri Verilen Denklemde Katsayı Bulma (m + n veya m - n)
        {
          id: 'ayt_ikinci_derece_t5',
          title: 'Kökleri Verilen Denklemde Katsayı Bulma',
          difficulty: 'medium',
          answerType: 'numeric',
          generate() {
            let r1 = pickRoot();
            let r2 = pickRoot();
            while (r1 === r2 || r1 + r2 === 0) {
              r1 = pickRoot();
              r2 = pickRoot();
            }

            const sum = r1 + r2;
            const prod = r1 * r2;
            const m = -sum;
            const n = prod;

            const askSum = U.pick([true, false]);
            const answer = askSum ? m + n : m - n;
            const exprTex = askSum ? 'm + n' : 'm - n';
            const exprText = askSum ? 'm + n' : 'm - n';

            const distractors = [
              askSum ? -m + n : -m - n, // m = r1 + r2 işaret hatası
              askSum ? m - n : m + n,   // toplama/çıkarma karıştırma
              askSum ? -m - n : -m + n, // çift işaret hatası
              sum,
            ];

            const stepsTex = [
              `x_1 + x_2 = -m \\implies ${r1} ${fmtSignedNum(r2)} = -m \\implies m = ${m}`,
              `x_1 \\cdot x_2 = n \\implies ${fmtParen(r1)} \\cdot ${fmtParen(r2)} = n \\implies n = ${n}`,
              askSum
                ? `m + n = ${m} ${fmtSignedNum(n)} = ${answer}`
                : `m - n = ${m} - ${fmtParen(n)} = ${answer}`,
            ];

            const packed = packOptions(answer, distractors);
            return {
              id: U.makeId('ayt_ikinci_derece_t5'),
              topicId: 'ayt_ikinci_derece',
              templateId: 'ayt_ikinci_derece_t5',
              answerType: 'numeric',
              prompt: `Kökleri ${r1} ve ${r2} olan x² + mx + n = 0 denkleminde ${exprText} değeri kaçtır?`,
              questionTex: `x^2 + mx + n = 0, \\quad \\{x_1, x_2\\} = \\{${r1}, ${r2}\\} \\implies ${exprTex} = \\; ?`,
              answer,
              answerTex: String(answer),
              options: packed.options,
              correctIndex: packed.correctIndex,
              hint: 'x² + mx + n = 0 denkleminde x₁ + x₂ = -m ve x₁ · x₂ = n bağıntılarını yaz.',
              stepsTex,
            };
          },
        },
      ],
    };

    return [topic];
  },
};


  // --- PART 5: AYT LOGARİTMA + TRİGONOMETRİ ÖNİZLEME ---
'use strict';

globalThis.__AYT_PART3__ = {
  createTopics(U) {
    const BASES_ALL = [2, 3, 4, 5];
    const BASES_PRIME = [2, 3, 5];

    const MAX_EXP_BY_BASE = {
      2: 6,
      3: 4,
      4: 3,
      5: 3,
    };

    function formatLinear(p, c) {
      const xPart = p === 1 ? 'x' : p === -1 ? '-x' : `${p}x`;
      if (c === 0) return xPart;
      if (c > 0) return `${xPart} + ${c}`;
      return `${xPart} - ${Math.abs(c)}`;
    }

    function pickUniqueDistractors(correct, candidates, count = 3) {
      const seen = new Set([correct]);
      const out = [];
      for (const val of candidates) {
        if (Number.isInteger(val) && !seen.has(val)) {
          seen.add(val);
          out.push(val);
          if (out.length === count) return out;
        }
      }
      let step = 1;
      while (out.length < count) {
        for (const delta of [step, -step]) {
          const cand = correct + delta;
          if (!seen.has(cand)) {
            seen.add(cand);
            out.push(cand);
            if (out.length === count) return out;
          }
        }
        step += 1;
      }
      return out;
    }

    function buildQuestionPayload({
      topicId,
      templateId,
      difficulty,
      prompt,
      questionTex,
      answer,
      distractors,
      stepsTex,
      hintTex,
    }) {
      const cleanDistractors = pickUniqueDistractors(answer, distractors, 3);
      const built = U.buildNumericOptions(answer, cleanDistractors);
      const options = Array.isArray(built) ? built : built.options;
      const correctIndex = Array.isArray(built)
        ? options.findIndex((o) => String(o) === String(answer))
        : built.correctIndex;

      return {
        id: U.makeId(templateId),
        topicId,
        templateId,
        difficulty,
        answerType: 'numeric',
        prompt,
        questionTex,
        answer,
        answerTex: String(answer),
        options,
        correctIndex,
        stepsTex,
        hintTex,
      };
    }

    // Precompute all valid (a, m, q, n, baseVal, argVal) for Template 2 (a^n <= 10000)
    const POWER_RULE_CASES = [];
    for (const a of BASES_ALL) {
      for (const m of [2, 3]) {
        for (const q of [2, 3, 4]) {
          const n = m * q;
          const baseVal = Math.pow(a, m);
          const argVal = Math.pow(a, n);
          if (argVal <= 10000 && Number.isInteger(baseVal) && Number.isInteger(argVal)) {
            POWER_RULE_CASES.push({ a, m, q, n, baseVal, argVal });
          }
        }
      }
    }

    const aytLogaritma = {
      id: 'ayt_logaritma',
      examId: 'ayt',
      number: 3,
      title: 'Logaritma',
      subtitle: 'Temel değer, kuvvet kuralı, toplama-çıkarma, denklemler ve tanım kümesi',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Logaritma Tanımı (Üstel-Logaritmik Geçiş)',
            formulaTex: '\\log_{a} b = c \\iff a^{c} = b',
            note: 'Tabanın c. kuvveti logaritmanın içindeki b sayısını verir.',
          },
          {
            title: 'Taban ve Üs Kuvvet Kuralı',
            formulaTex: '\\log_{a^{m}} a^{n} = \\frac{n}{m}',
            note: 'İçerideki üs paya, tabandaki üs paydaya katsayı olarak geçer.',
          },
          {
            title: 'Toplam ve Fark Kuralı',
            formulaTex: '\\log_{a} x + \\log_{a} y = \\log_{a}(x \\cdot y), \\quad \\log_{a} x - \\log_{a} y = \\log_{a}\\!\\left(\\frac{x}{y}\\right)',
            note: 'Aynı tabanlı logaritmaların toplamı çarpıma, farkı bölüme dönüşür.',
          },
          {
            title: 'En Geniş Tanım Kümesi',
            formulaTex: 'a > 0, \\quad a \\neq 1, \\quad f(x) > 0',
            note: 'Logaritma tabanı pozitif ve 1’den farklı, logaritmanın içi daima kesin pozitif olmalıdır.',
          },
        ],
        example: {
          questionTex: '\\log_{2}(3x - 5) = 4 \\text{ denklemini sağlayan } x \\text{ değeri kaçtır?}',
          stepsTex: [
            '\\text{Logaritma tanımından: } 3x - 5 = 2^{4}',
            '3x - 5 = 16 \\implies 3x = 21',
            'x = 7',
            '\\text{Tanım kümesi kontrolü: } 3(7) - 5 = 16 > 0 \\; (\\checkmark)',
          ],
          answerTex: '7',
        },
      },
      templates: [
        {
          id: 'ayt_log_basic_value',
          title: 'Temel Değer Hesaplama',
          answerType: 'numeric',
          difficulty: 'kolay',
          generate() {
            const twoTerms = U.randInt(1, 10) <= 7;
            const a = U.pick(BASES_ALL);
            const k = U.randInt(1, MAX_EXP_BY_BASE[a]);
            const argA = Math.pow(a, k);

            if (!twoTerms) {
              const answer = k;
              if (Math.pow(a, answer) !== argA) {
                throw new Error('Logaritma temel değer doğrulaması başarısız.');
              }
              return buildQuestionPayload({
                topicId: 'ayt_logaritma',
                templateId: 'ayt_log_basic_value',
                difficulty: 'kolay',
                prompt: 'Aşağıdaki logaritma ifadesinin değeri kaçtır?',
                questionTex: `\\log_{${a}} ${argA}`,
                answer,
                distractors: [a, answer + 1, answer - 1, answer + 2],
                stepsTex: [
                  `${argA} = ${a}^{${k}} \\text{ olduğundan } \\log_{${a}} ${argA} = \\log_{${a}} ${a}^{${k}}`,
                  `\\log_{${a}} ${a}^{${k}} = ${k}`,
                ],
                hintTex: `\\log_{a}(a^{k}) = k \\text{ özelliğini kullanın.}`,
              });
            }

            const otherBases = BASES_ALL.filter((x) => x !== a);
            const b = U.pick(otherBases);
            const m = U.randInt(1, MAX_EXP_BY_BASE[b]);
            const argB = Math.pow(b, m);
            const answer = k + m;

            if (Math.pow(a, k) !== argA || Math.pow(b, m) !== argB) {
              throw new Error('Logaritma temel değer toplamı doğrulaması başarısız.');
            }

            return buildQuestionPayload({
              topicId: 'ayt_logaritma',
              templateId: 'ayt_log_basic_value',
              difficulty: 'kolay',
              prompt: 'Aşağıdaki işlemin sonucu kaçtır?',
              questionTex: `\\log_{${a}} ${argA} + \\log_{${b}} ${argB}`,
              answer,
              distractors: [k * m, a + b, answer + 1, answer - 1],
              stepsTex: [
                `${argA} = ${a}^{${k}} \\implies \\log_{${a}} ${argA} = ${k}`,
                `${argB} = ${b}^{${m}} \\implies \\log_{${b}} ${argB} = ${m}`,
                `${k} + ${m} = ${answer}`,
              ],
              hintTex: '\\text{Her iki terimi de tabanın kuvveti biçiminde yazın.}',
            });
          },
        },
        {
          id: 'ayt_log_power_rule',
          title: 'Taban ve Üs Kuvvet Kuralı',
          answerType: 'numeric',
          difficulty: 'orta',
          generate() {
            const chosen = U.pick(POWER_RULE_CASES);
            const { a, m, q, n, baseVal, argVal } = chosen;

            if (
              Math.pow(a, m) !== baseVal ||
              Math.pow(a, n) !== argVal ||
              argVal > 10000 ||
              n / m !== q
            ) {
              throw new Error('Kuvvet kuralı doğrulaması başarısız.');
            }

            const answer = q;
            return buildQuestionPayload({
              topicId: 'ayt_logaritma',
              templateId: 'ayt_log_power_rule',
              difficulty: 'orta',
              prompt: 'Aşağıdaki logaritma ifadesinin değeri kaçtır?',
              questionTex: `\\log_{${baseVal}} ${argVal}`,
              answer,
              distractors: [n, n - m, answer + 1, Math.max(1, answer - 1), m],
              stepsTex: [
                `${baseVal} = ${a}^{${m}} \\text{ ve } ${argVal} = ${a}^{${n}} \\text{ yazalım.}`,
                `\\log_{${baseVal}} ${argVal} = \\log_{${a}^{${m}}} ${a}^{${n}} = \\frac{${n}}{${m}}`,
                `\\frac{${n}}{${m}} = ${answer}`,
              ],
              hintTex: '\\log_{a^{m}} a^{n} = \\frac{n}{m} \\text{ kuralını uygulayın.}',
            });
          },
        },
        {
          id: 'ayt_log_sum_diff',
          title: 'Toplam ve Fark Birleştirme',
          answerType: 'numeric',
          difficulty: 'orta',
          generate() {
            const isSum = U.randInt(0, 1) === 0;
            if (isSum) {
              const a = U.pick(BASES_ALL);
              let x;
              let y;
              let k;

              if (a === 4) {
                // Non-trivial integer factors of 4^k using odd powers of 2
                const pairs = [
                  { x: 2, y: 8, k: 2 },
                  { x: 2, y: 32, k: 3 },
                  { x: 8, y: 8, k: 3 },
                  { x: 8, y: 32, k: 4 },
                  { x: 2, y: 128, k: 4 },
                ];
                const picked = U.pick(pairs);
                x = picked.x;
                y = picked.y;
                k = picked.k;
              } else {
                const maxK = MAX_EXP_BY_BASE[a];
                k = U.randInt(2, maxK);
                const k1 = U.randInt(1, k - 1);
                const k2 = k - k1;
                x = Math.pow(a, k1);
                y = Math.pow(a, k2);
              }

              const prod = x * y;
              if (prod !== Math.pow(a, k)) {
                throw new Error('Toplam birleştirme doğrulaması başarısız.');
              }

              return buildQuestionPayload({
                topicId: 'ayt_logaritma',
                templateId: 'ayt_log_sum_diff',
                difficulty: 'orta',
                prompt: 'Aşağıdaki işlemin sonucu kaçtır?',
                questionTex: `\\log_{${a}} ${x} + \\log_{${a}} ${y}`,
                answer: k,
                distractors: [k + 1, k - 1, a, k + 2],
                stepsTex: [
                  `\\log_{${a}} ${x} + \\log_{${a}} ${y} = \\log_{${a}}(${x} \\cdot ${y})`,
                  `= \\log_{${a}} ${prod} = \\log_{${a}} ${a}^{${k}}`,
                  `= ${k}`,
                ],
                hintTex: '\\log_{a} x + \\log_{a} y = \\log_{a}(x \\cdot y) \\text{ kuralını kullanın.}',
              });
            }

            // Difference: log_a(x) - log_a(y) = log_a(x / y) = k
            const a = U.pick(BASES_PRIME);
            const maxK = a === 2 ? 5 : a === 3 ? 4 : 3;
            const k = U.randInt(1, maxK);
            const coprimeMultipliers = [2, 3, 5, 7].filter((c) => c !== a);
            const mult = U.pick(coprimeMultipliers);
            const y = mult;
            const x = mult * Math.pow(a, k);

            if (x % y !== 0 || x / y !== Math.pow(a, k)) {
              throw new Error('Fark birleştirme doğrulaması başarısız.');
            }

            const ratio = x / y;
            return buildQuestionPayload({
              topicId: 'ayt_logaritma',
              templateId: 'ayt_log_sum_diff',
              difficulty: 'orta',
              prompt: 'Aşağıdaki işlemin sonucu kaçtır?',
              questionTex: `\\log_{${a}} ${x} - \\log_{${a}} ${y}`,
              answer: k,
              distractors: [k + 1, k - 1, a, k + 2],
              stepsTex: [
                `\\log_{${a}} ${x} - \\log_{${a}} ${y} = \\log_{${a}}\\!\\left(\\frac{${x}}{${y}}\\right)`,
                `= \\log_{${a}} ${ratio} = \\log_{${a}} ${a}^{${k}}`,
                `= ${k}`,
              ],
              hintTex: '\\log_{a} x - \\log_{a} y = \\log_{a}\\!\\left(\\frac{x}{y}\\right) \\text{ kuralını kullanın.}',
            });
          },
        },
        {
          id: 'ayt_log_equation_x',
          title: 'Logaritmik Denklemde x Bulma',
          answerType: 'numeric',
          difficulty: 'orta',
          generate() {
            const a = U.pick(BASES_PRIME);
            const k = U.randInt(1, 3);
            const p = U.randInt(1, 3);
            const target = Math.pow(a, k);

            let x = U.randInt(-5, 10);
            let q = target - p * x;
            // Prefer non-zero constant term q so expression is genuinely px + q
            if (q === 0) {
              x = x === 10 ? 9 : x + 1;
              q = target - p * x;
            }

            const inside = p * x + q;
            if (!(inside > 0 && inside === Math.pow(a, k))) {
              throw new Error('Logaritmik denklem tanım kümesi doğrulaması başarısız.');
            }

            const exprTex = formatLinear(p, q);
            const rhsAfterMove = target - q;

            const stepsTex = [
              `\\text{Logaritma tanımından: } ${exprTex} = ${a}^{${k}}`,
              `${exprTex} = ${target}`,
            ];
            if (p === 1) {
              stepsTex.push(`x = ${x}`);
            } else {
              stepsTex.push(`${p}x = ${rhsAfterMove} \\implies x = ${x}`);
            }
            stepsTex.push(
              `\\text{Doğrulama: } ${p}(${x}) ${q >= 0 ? '+' : '-'} ${Math.abs(q)} = ${inside} > 0 \\; (\\checkmark)`
            );

            const linearError = Math.round((a * k - q) / p);
            const signError = Math.round((target + q) / p);

            return buildQuestionPayload({
              topicId: 'ayt_logaritma',
              templateId: 'ayt_log_equation_x',
              difficulty: 'orta',
              prompt: 'Verilen logaritmik denklemi sağlayan x değeri kaçtır?',
              questionTex: `\\log_{${a}}(${exprTex}) = ${k}`,
              answer: x,
              distractors: [linearError, signError, x + 1, x - 1, -x],
              stepsTex,
              hintTex: '\\log_{a}(px + q) = k \\iff px + q = a^{k} \\text{ eşitliğini kullanın.}',
            });
          },
        },
        {
          id: 'ayt_log_domain_min_int',
          title: 'Tanım Kümesinde En Küçük Tam Sayı',
          answerType: 'numeric',
          difficulty: 'orta',
          generate() {
            const a = U.pick(BASES_ALL);
            const p = U.randInt(1, 3);
            const s = U.randInt(-6, 12);
            const r = p === 1 ? 0 : U.randInt(0, p - 1);
            // Inequality: p*x - q > 0  <=>  x > q / p = s + r / p
            const q = p * s + r;
            const minInt = s + 1;

            // Runtime verification of strict smallest integer in domain
            if (!(p * minInt - q > 0 && p * (minInt - 1) - q <= 0)) {
              throw new Error('Tanım kümesi en küçük tam sayı doğrulaması başarısız.');
            }

            const exprTex = formatLinear(p, -q);
            const boundTex =
              r === 0 ? `${s}` : `\\frac{${q}}{${p}}`;

            const stepsTex = [
              `\\text{Logaritmanın içi pozitif olmalıdır: } ${exprTex} > 0`,
              p === 1 ? `x > ${q}` : `${p}x > ${q} \\implies x > ${boundTex}`,
              `\\text{Bu eşitsizliği sağlayan en küçük tam sayı } x = ${minInt} \\text{ olur.}`,
            ];

            return buildQuestionPayload({
              topicId: 'ayt_logaritma',
              templateId: 'ayt_log_domain_min_int',
              difficulty: 'orta',
              prompt: 'Fonksiyonun en geniş tanım kümesindeki en küçük tam sayı x değeri kaçtır?',
              questionTex: `f(x) = \\log_{${a}}(${exprTex})`,
              answer: minInt,
              distractors: [s, minInt + 1, minInt - 2, -minInt],
              stepsTex,
              hintTex: '\\log_{a}(g(x)) \\text{ ifadesinde } g(x) > 0 \\text{ olmalıdır (eşitlik dahil değildir).}',
            });
          },
        },
      ],
    };

    const aytTrigonometri = {
      id: 'ayt_trigonometri',
      examId: 'ayt',
      number: 4,
      title: 'Trigonometri',
      subtitle: 'Yakında açılacak — Önizleme konusu',
      lockedPreview: true,
      summary: null,
      templates: [],
    };

    return [aytLogaritma, aytTrigonometri];
  },
};


  // --- EXPERT QUESTION BANK MODULES (18 ÖSYM/YKS TEMPLATES) ---
'use strict';

globalThis.__EXPERT_TYT_TEMEL__ = {
  topicId: 'tyt_temel_kavramlar',

  createTemplates(U) {
    const topicId = 'tyt_temel_kavramlar';

    // 1) Faktöriyel Sadeleştirme (tersine üretim, n in [4, 12])
    function tytTemelExpert1() {
      const n = U.randInt(4, 12);
      const variant = U.pick([
        'sum_eval',
        'diff_eval',
        'sum_solve_n',
        'diff_solve_n',
      ]);

      let ans;
      let distractors;
      let stemTex;
      let solutionTex;

      if (variant === 'sum_eval') {
        const a = n + 1;
        const b = n;
        const c = n - 1;
        ans = n * (n + 2);

        distractors = [
          n * (n + 1),
          (n + 1) * (n + 2),
          n * n,
          n * (n + 2) + n,
          n * (n + 2) - n,
          (n - 1) * (n + 1),
        ];

        stemTex =
          `$$\\frac{${a}! + ${b}!}{${c}!}$$\n` +
          `işleminin sonucu kaçtır?`;

        solutionTex =
          `1. Paydaki tüm faktöriyel ifadeleri paydadaki en küçük faktöriyel olan $${c}!$ cinsinden yazalım:\n` +
          `$$${a}! = ${a} \\cdot ${b} \\cdot ${c}!, \\qquad ${b}! = ${b} \\cdot ${c}!$$\n` +
          `2. Payı $${c}!$ ortak parantezine alıp payda ile sadeleştirelim:\n` +
          `$$\\frac{${c}! \\cdot (${a} \\cdot ${b} + ${b})}{${c}!} = ${a} \\cdot ${b} + ${b} = ${b} \\cdot (${a} + 1)$$\n` +
          `3. İşlemi tamamladığımızda sonuç $${b} \\cdot ${n + 2} = ${ans}$ olur.`;
      } else if (variant === 'diff_eval') {
        const a = n + 2;
        const b = n + 1;
        const c = n;
        ans = (n + 1) * (n + 1);

        distractors = [
          n * (n + 1),
          (n + 1) * (n + 2),
          n * n,
          (n + 2) * (n + 2),
          ans + (n + 1),
          ans - (n + 1),
        ];

        stemTex =
          `$$\\frac{${a}! - ${b}!}{${c}!}$$\n` +
          `işleminin sonucu kaçtır?`;

        solutionTex =
          `1. Paydaki faktöriyel ifadeleri paydadaki $${c}!$ cinsinden açalım:\n` +
          `$$${a}! = ${a} \\cdot ${b} \\cdot ${c}!, \\qquad ${b}! = ${b} \\cdot ${c}!$$\n` +
          `2. Payı $${b} \\cdot ${c}!$ ortak parantezine alıp $${c}!$ ile sadeleştirelim:\n` +
          `$$\\frac{${b} \\cdot ${c}! \\cdot (${a} - 1)}{${c}!} = ${b} \\cdot ${b} = ${b}^2$$\n` +
          `3. Buradan sonuç $${b}^2 = ${ans}$ olarak bulunur.`;
      } else if (variant === 'sum_solve_n') {
        const val = n * (n + 2);
        ans = n;

        distractors = [
          n - 1,
          n + 1,
          n + 2,
          n - 2,
          n + 3,
        ];

        stemTex =
          `$n$ bir pozitif tam sayı olmak üzere,\n` +
          `$$\\frac{(n+1)! + n!}{(n-1)!} = ${val}$$\n` +
          `eşitliğini sağlayan $n$ değeri kaçtır?`;

        solutionTex =
          `1. Paydaki $(n+1)!$ ve $n!$ ifadelerini $(n-1)!$ cinsinden yazalım:\n` +
          `$$(n+1)! = (n+1) \\cdot n \\cdot (n-1)!, \\qquad n! = n \\cdot (n-1)!$$\n` +
          `2. Payı $n \\cdot (n-1)!$ ortak parantezine alıp sadeleştirelim:\n` +
          `$$\\frac{n \\cdot (n-1)! \\cdot [(n+1) + 1]}{(n-1)!} = n(n+2)$$\n` +
          `3. $n(n+2) = ${val}$ eşitliğinde aralarındaki fark $2$ olan pozitif çarpanlar $${n}$ ve $${n + 2}$ olduğundan $n = ${ans}$ bulunur.`;
      } else {
        const val = (n + 1) * (n + 1);
        ans = n;

        distractors = [
          n + 1,
          n - 1,
          n + 2,
          n - 2,
          n + 3,
        ];

        stemTex =
          `$n$ bir pozitif tam sayı olmak üzere,\n` +
          `$$\\frac{(n+2)! - (n+1)!}{n!} = ${val}$$\n` +
          `eşitliğini sağlayan $n$ değeri kaçtır?`;

        solutionTex =
          `1. Paydaki $(n+2)!$ ve $(n+1)!$ ifadelerini $n!$ cinsinden yazalım:\n` +
          `$$(n+2)! = (n+2)(n+1) \\cdot n!, \\qquad (n+1)! = (n+1) \\cdot n!$$\n` +
          `2. Payı $(n+1) \\cdot n!$ ortak parantezine alıp $n!$ ile sadeleştirelim:\n` +
          `$$\\frac{(n+1) \\cdot n! \\cdot [(n+2) - 1]}{n!} = (n+1)^2$$\n` +
          `3. $(n+1)^2 = ${val}$ ve $n > 0$ olduğundan $n + 1 = ${n + 1}$, buradan $n = ${ans}$ olur.`;
      }

      const { options, correctIndex } = U.buildNumericOptions(ans, distractors, {
        minVal: 1,
        nonNegative: true,
      });

      return {
        id: U.makeId('tyt_temel_exp1'),
        topicId,
        templateId: 'tyt_temel_expert_1',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    }

    // 2) Ardışık Çift / Tek Sayılar Problemi (ortanca sayıdan tersine üretim)
    function tytTemelExpert2() {
      const k = U.pick([3, 5]);
      const isEven = U.pick([true, false]);
      const half = (k - 1) / 2;

      const base = U.randInt(5, 28);
      const mid = isEven ? 2 * base : 2 * base + 1;
      const total = k * mid;
      const smallest = mid - 2 * half;
      const largest = mid + 2 * half;
      const parityWord = isEven ? 'çift' : 'tek';

      const askType = U.pick(['product', 'product', 'sum', 'diff']);

      let ans;
      let distractors;
      let askPhrase;
      let step3Tex;

      if (askType === 'product') {
        ans = smallest * largest;
        askPhrase = 'en büyüğü ile en küçüğünün **çarpımı**';
        distractors = [
          mid * mid,
          smallest * mid,
          largest * mid,
          (smallest - 2) * largest,
          smallest * (largest + 2),
          ans + 4,
          ans - 4,
        ];
        step3Tex =
          `3. En küçük sayı ile en büyük sayının çarpımı:\n` +
          `$$${smallest} \\cdot ${largest} = ${ans}$$`;
      } else if (askType === 'sum') {
        ans = smallest + largest;
        askPhrase = 'en büyüğü ile en küçüğünün **toplamı**';
        distractors = [
          mid,
          ans + 2,
          ans - 2,
          ans + 4,
          ans - 4,
          largest,
        ];
        step3Tex =
          `3. En küçük sayı ile en büyük sayının toplamı:\n` +
          `$$${smallest} + ${largest} = ${ans}$$`;
      } else {
        ans = largest - smallest;
        askPhrase = 'en büyüğü ile en küçüğünün **farkı**';
        distractors = [
          ans - 2,
          ans + 2,
          ans + 4,
          k,
          2 * k,
          k - 1,
        ];
        step3Tex =
          `3. En büyük sayı ile en küçük sayının farkı:\n` +
          `$$${largest} - ${smallest} = ${ans}$$`;
      }

      const { options, correctIndex } = U.buildNumericOptions(ans, distractors, {
        minVal: 1,
        nonNegative: true,
      });

      const stemTex =
        `Ardışık $${k}$ tane ${parityWord} tam sayının toplamı $${total}$ olduğuna göre, ` +
        `bu sayılardan ${askPhrase} kaçtır?`;

      const solutionTex =
        `1. Terim sayısı tek ($k = ${k}$) olduğundan ortanca sayı, toplamın terim sayısına bölümüyle bulunur:\n` +
        `$$\\text{Ortanca} = \\frac{${total}}{${k}} = ${mid}$$\n` +
        `2. Ardışık ${parityWord} sayılar ikişer ikişer arttığı ve ortancanın sağında/solunda $${half}$ terim bulunduğu için:\n` +
        `$$\\text{En küçük} = ${mid} - 2 \\cdot ${half} = ${smallest}, \\qquad \\text{En büyük} = ${mid} + 2 \\cdot ${half} = ${largest}$$\n` +
        step3Tex;

      return {
        id: U.makeId('tyt_temel_exp2'),
        topicId,
        templateId: 'tyt_temel_expert_2',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    }

    // 3) Kutu / İşlem Yerleştirme Yeni Nesil ve Asal Sayı Doğrusal Kombinasyonu
    function tytTemelExpert3() {
      const mode = U.pick(['box_equations', 'box_extreme', 'prime_linear']);

      function evalOp(x, op, y) {
        if (op === '+') return x + y;
        if (op === '-') return x - y;
        return x * y;
      }

      function opTex(op) {
        if (op === '+') return '+';
        if (op === '-') return '-';
        return '\\times';
      }

      let ans;
      let distractors;
      let stemTex;
      let solutionTex;
      let optBounds = { minVal: -10000, maxVal: 10000 };

      if (mode === 'box_equations') {
        // Her biri x > y >= 3 seçilerek +, -, * sonuçlarının kesinlikle farklı olması garanti edilir.
        const ops = U.shuffle(['+', '-', '*']);
        const pairs = [];
        for (let i = 0; i < 3; i++) {
          const y = U.randInt(3, 8);
          const x = y + U.randInt(2, 6);
          pairs.push([x, y]);
        }

        const [x1, y1] = pairs[0];
        const [x2, y2] = pairs[1];
        const [x3, y3] = pairs[2];

        const r1 = evalOp(x1, ops[0], y1);
        const r2 = evalOp(x2, ops[1], y2);
        ans = evalOp(x3, ops[2], y3);

        const altOps = ['+', '-', '*'].filter((o) => o !== ops[2]);
        distractors = [
          evalOp(x3, altOps[0], y3),
          evalOp(x3, altOps[1], y3),
          ans + 2,
          ans - 2,
          ans + y3,
          ans + 1,
        ];
        optBounds = { minVal: 1, nonNegative: true };

        stemTex =
          `Aşağıdaki eşitliklerde yer alan boş $\\square$ kutularının içine $+$, $-$ ve $\\times$ sembollerinden her biri **yalnızca bir kez** yerleştirildiğinde tüm eşitlikler sağlanmaktadır:\n` +
          `$$${x1} \\ \\square \\ ${y1} = ${r1}$$\n` +
          `$$${x2} \\ \\square \\ ${y2} = ${r2}$$\n` +
          `$$${x3} \\ \\square \\ ${y3} = A$$\n` +
          `Buna göre $A$ değeri kaçtır?`;

        solutionTex =
          `1. İlk eşitlikte $${x1} ${opTex(ops[0])} ${y1} = ${r1}$ sağlandığından ilk kutuya $${opTex(ops[0])}$ sembolü gelmelidir.\n` +
          `2. İkinci eşitlikte $${x2} ${opTex(ops[1])} ${y2} = ${r2}$ sağlandığından ikinci kutuya $${opTex(ops[1])}$ sembolü gelmelidir.\n` +
          `3. Her sembol yalnızca bir kez kullanıldığı için üçüncü kutuya kalan $${opTex(ops[2])}$ sembolü yerleşir:\n` +
          `$$A = ${x3} ${opTex(ops[2])} ${y3} = ${ans}$$`;
      } else if (mode === 'box_extreme') {
        // İşlem önceliği gözetilerek a □ b □ c ifadesine +, -, × sembollerinden farklı iki tanesi yerleştirilir.
        const a = U.randInt(4, 11);
        let b = U.randInt(3, 10);
        while (b === a) b = U.randInt(3, 10);
        let c = U.randInt(3, 10);
        while (c === a || c === b) c = U.randInt(3, 10);

        const askMax = U.pick([true, false]);

        function evalTwo(op1, op2) {
          if (op1 === '*') {
            return evalOp(a * b, op2, c);
          }
          if (op2 === '*') {
            return evalOp(a, op1, b * c);
          }
          return evalOp(evalOp(a, op1, b), op2, c);
        }

        const allOps = ['+', '-', '*'];
        const combos = [];
        for (let i = 0; i < allOps.length; i++) {
          for (let j = 0; j < allOps.length; j++) {
            if (i === j) continue;
            const op1 = allOps[i];
            const op2 = allOps[j];
            combos.push({ op1, op2, val: evalTwo(op1, op2) });
          }
        }

        combos.sort((u, v) => (askMax ? v.val - u.val : u.val - v.val));
        const best = combos[0];
        ans = best.val;

        // Çeldiriciler: diğer geçerli kombinasyonlar + işlem önceliği hatası
        const wrongPrecedenceMax = (a + b) * c;
        const wrongPrecedenceMin = (a - b) * c;
        distractors = combos
          .slice(1)
          .map((item) => item.val)
          .concat([wrongPrecedenceMax, wrongPrecedenceMin, ans + 2, ans - 2]);

        const targetWord = askMax ? 'en büyük' : 'en küçük';

        stemTex =
          `$$${a} \\ \\square \\ ${b} \\ \\square \\ ${c}$$\n` +
          `ifadesindeki boş $\\square$ kutularının içine $+$, $-$ ve $\\times$ sembollerinden **birbirinden farklı iki tanesi** yerleştiriliyor. ` +
          `İşlem önceliği kurallarına göre elde edilebilecek **${targetWord}** sonuç kaçtır?`;

        const candidateLines = combos
          .slice(0, 3)
          .map(
            (item) =>
              `$${a} ${opTex(item.op1)} ${b} ${opTex(item.op2)} ${c} = ${item.val}$`
          )
          .join(', ');

        solutionTex =
          `1. Kutulara $+$, $-$ ve $\\times$ sembollerinden farklı iki tanesi yerleştirilip işlem önceliği (önce $\\times$, sonra $+$ ve $-$) uygulanır.\n` +
          `2. Öne çıkan sonuçlar hesaplandığında: ${candidateLines}.\n` +
          `3. Buna göre elde edilebilecek ${targetWord} değer:\n` +
          `$$${a} ${opTex(best.op1)} ${b} ${opTex(best.op2)} ${c} = ${ans}$$`;
      } else {
        // İki farklı asal sayının doğrusal kombinasyonu: c1 * p + c2 * q
        const c1 = U.randInt(2, 8);
        let c2 = U.randInt(2, 8);
        while (c2 === c1) c2 = U.randInt(2, 8);

        const askMaxOneDigit = U.pick([true, false]);
        const bigC = Math.max(c1, c2);
        const smallC = Math.min(c1, c2);

        if (!askMaxOneDigit) {
          // En küçük değer: {p, q} = {2, 3}, büyük katsayıya 2, küçük katsayıya 3
          ans = 2 * bigC + 3 * smallC;
          const swapped = 3 * bigC + 2 * smallC;
          const bothTwo = 2 * (c1 + c2);
          const withFive = 2 * bigC + 5 * smallC;

          distractors = [
            swapped,
            bothTwo,
            withFive,
            ans + 1,
            ans - 1,
            ans + 2,
          ];
          optBounds = { minVal: 1, nonNegative: true };

          const pVal = c1 > c2 ? 2 : 3;
          const qVal = c1 > c2 ? 3 : 2;

          stemTex =
            `$p$ ve $q$ birbirinden farklı iki asal sayı olmak üzere,\n` +
            `$$${c1}p + ${c2}q$$\n` +
            `ifadesinin alabileceği **en küçük** değer kaçtır?`;

          solutionTex =
            `1. İfadenin en küçük değerini alması için en küçük iki farklı asal sayı olan $2$ ve $3$ seçilmelidir.\n` +
            `2. Toplamı küçültmek için katsayısı büyük olan terime ($${bigC}$) daha küçük asal sayı ($2$), katsayısı küçük olan terime ($${smallC}$) ise $3$ verilir. Yani $p = ${pVal}$ ve $q = ${qVal}$ alınır.\n` +
            `3. Yerine yazıldığında:\n` +
            `$$${c1} \\cdot ${pVal} + ${c2} \\cdot ${qVal} = ${c1 * pVal} + ${c2 * qVal} = ${ans}$$`;
        } else {
          // En büyük değer (bir basamaklı farklı asal sayılar): {p, q} = {5, 7}
          ans = 7 * bigC + 5 * smallC;
          const swapped = 5 * bigC + 7 * smallC;
          const bothSeven = 7 * (c1 + c2);
          const withThree = 7 * bigC + 3 * smallC;

          distractors = [
            swapped,
            bothSeven,
            withThree,
            ans + 2,
            ans - 2,
            ans + 4,
          ];
          optBounds = { minVal: 1, nonNegative: true };

          const pVal = c1 > c2 ? 7 : 5;
          const qVal = c1 > c2 ? 5 : 7;

          stemTex =
            `$p$ ve $q$ birbirinden farklı **bir basamaklı** iki asal sayı olmak üzere,\n` +
            `$$${c1}p + ${c2}q$$\n` +
            `ifadesinin alabileceği **en büyük** değer kaçtır?`;

          solutionTex =
            `1. Bir basamaklı asal sayılar $\\{2, 3, 5, 7\\}$ kümesidir. İfadenin en büyük değerini alması için en büyük iki farklı asal sayı olan $7$ ve $5$ seçilmelidir.\n` +
            `2. Toplamı büyütmek için katsayısı büyük olan terime ($${bigC}$) $7$, katsayısı küçük olan terime ($${smallC}$) $5$ verilir. Yani $p = ${pVal}$ ve $q = ${qVal}$ alınır.\n` +
            `3. Yerine yazıldığında:\n` +
            `$$${c1} \\cdot ${pVal} + ${c2} \\cdot ${qVal} = ${c1 * pVal} + ${c2 * qVal} = ${ans}$$`;
        }
      }

      const { options, correctIndex } = U.buildNumericOptions(
        ans,
        distractors,
        optBounds
      );

      return {
        id: U.makeId('tyt_temel_exp3'),
        topicId,
        templateId: 'tyt_temel_expert_3',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    }

    return [tytTemelExpert1, tytTemelExpert2, tytTemelExpert3];
  },
};

'use strict';

globalThis.__EXPERT_TYT_BOLME__ = {
  topicId: 'tyt_bolme',

  createTemplates(U) {
    // 1) 11 ile Bölünebilme Kuralı (4 veya 5 basamaklı, benzersiz tek rakam çözümü)
    function tytBolmeExpert1() {
      const len = U.pick([4, 5]);
      let digits;
      let unknownIdx;
      let ans;

      // Benzersiz tek rakam çözümü ve sol rakam in [1, 9] garanti altına alınır
      for (let attempt = 0; attempt < 200; attempt++) {
        digits = [];
        for (let i = 0; i < len; i++) {
          digits.push(i === 0 ? U.randInt(1, 9) : U.randInt(0, 9));
        }

        unknownIdx = U.randInt(0, len - 2);

        let knownSum = 0;
        let unknownSign = 1;
        for (let i = 0; i < len; i++) {
          const sign = (len - 1 - i) % 2 === 0 ? 1 : -1;
          if (i === unknownIdx) {
            unknownSign = sign;
          } else {
            knownSum += sign * digits[i];
          }
        }

        const minDigit = unknownIdx === 0 ? 1 : 0;
        const validSolutions = [];
        for (let d = minDigit; d <= 9; d++) {
          if ((((unknownSign * d + knownSum) % 11) + 11) % 11 === 0) {
            validSolutions.push(d);
          }
        }

        if (validSolutions.length === 1) {
          ans = validSolutions[0];
          digits[unknownIdx] = ans;
          break;
        }
      }

      const numStr = digits
        .map((d, i) => (i === unknownIdx ? 'a' : String(d)))
        .join('');
      const fullNumStr = digits.join('');

      const plusTerms = [];
      const minusTerms = [];
      for (let i = 0; i < len; i++) {
        const token = i === unknownIdx ? 'a' : String(digits[i]);
        if ((len - 1 - i) % 2 === 0) {
          plusTerms.push(token);
        } else {
          minusTerms.push(token);
        }
      }

      const minDigit = unknownIdx === 0 ? 1 : 0;
      const allDigits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
      const rawDistractors = [
        (ans + 1) % 10,
        (ans + 9) % 10,
        (ans + 2) % 10,
        (11 - ans) % 10,
        (ans + 3) % 10,
      ].filter((v) => v >= minDigit && v <= 9 && v !== ans);

      for (const d of U.shuffle(allDigits)) {
        if (rawDistractors.length >= 6) break;
        if (d >= minDigit && d !== ans && !rawDistractors.includes(d)) {
          rawDistractors.push(d);
        }
      }

      const { options, correctIndex } = U.buildNumericOptions(
        ans,
        rawDistractors,
        { minVal: 0, nonNegative: true }
      );

      const stemTex =
        `$${len}$ basamaklı $${numStr}$ doğal sayısı $11$ ile tam bölünebildiğine göre, $a$ rakamı kaçtır?`;

      const plusExpr = plusTerms.join(' + ');
      const minusExpr = minusTerms.join(' + ');
      const minBoundText =
        unknownIdx === 0
          ? '$a$ en soldaki basamak olduğundan $a \\in \\{1, 2, \\dots, 9\\}$ olmalıdır.'
          : '$a$ bir rakam olduğundan $a \\in \\{0, 1, \\dots, 9\\}$ olmalıdır.';

      const solutionTex =
        `1. $11$ ile bölünebilme kuralına göre sayının rakamları sağdan sola doğru sırasıyla $+, -, +, -$ şeklinde işaretlenir ve toplamları $11$'in katı ($11k$) olmalıdır.\n` +
        `2. $${numStr}$ sayısı için işaretli toplam:\n` +
        `$$(${plusExpr}) - (${minusExpr}) = 11k$$\n` +
        `3. ${minBoundText} Bu koşulu sağlayan tek rakam $a = ${ans}$ olur (sayı $${fullNumStr} = 11 \\cdot ${Number(fullNumStr) / 11}$).`;

      return {
        id: U.makeId('tyt_bolme_e1'),
        topicId: 'tyt_bolme',
        templateId: 'tyt_bolme_expert_1',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    }

    // 2) 15 veya 45 ile Bölünebilme — Çift Koşul (4 basamaklı d3 a d1 b)
    function tytBolmeExpert2() {
      const divisor = U.pick([15, 45]);
      const modOther = divisor === 15 ? 3 : 9;
      const distinctDigits = U.pick([true, false]);
      const askMode = U.pick(['max', 'sum']);

      let d3;
      let d1;
      let b0List;
      let b5List;
      let allA;
      let allAIgnoreDistinct;

      for (let attempt = 0; attempt < 200; attempt++) {
        d3 = U.randInt(1, 9);
        d1 = U.randInt(0, 9);
        if (distinctDigits && d3 === d1) continue;

        const solveForB = (b, enforceDistinct) => {
          if (enforceDistinct && (b === d3 || b === d1)) return [];
          const res = [];
          for (let a = 0; a <= 9; a++) {
            if (enforceDistinct && (a === d3 || a === d1 || a === b)) continue;
            if ((d3 + a + d1 + b) % modOther === 0) {
              res.push(a);
            }
          }
          return res;
        };

        b0List = solveForB(0, distinctDigits);
        b5List = solveForB(5, distinctDigits);

        const unionSet = new Set([...b0List, ...b5List]);
        allA = Array.from(unionSet).sort((x, y) => x - y);

        const ignoreSet = new Set([
          ...solveForB(0, false),
          ...solveForB(5, false),
        ]);
        allAIgnoreDistinct = Array.from(ignoreSet).sort((x, y) => x - y);

        if (allA.length >= 2) break;
      }

      const numTex = `${d3}a${d1}b`;
      const sumAll = allA.reduce((acc, v) => acc + v, 0);
      const maxAll = allA[allA.length - 1];
      const sumB0 = b0List.reduce((acc, v) => acc + v, 0);
      const sumB5 = b5List.reduce((acc, v) => acc + v, 0);
      const sumIgnore = allAIgnoreDistinct.reduce((acc, v) => acc + v, 0);
      const maxIgnore = allAIgnoreDistinct[allAIgnoreDistinct.length - 1];

      const ans = askMode === 'max' ? maxAll : sumAll;

      let distractors;
      if (askMode === 'max') {
        const secondMax = allA.length >= 2 ? allA[allA.length - 2] : Math.max(0, ans - 1);
        const maxB0 = b0List.length > 0 ? b0List[b0List.length - 1] : Math.max(0, ans - 2);
        const maxB5 = b5List.length > 0 ? b5List[b5List.length - 1] : Math.max(0, ans - 3);
        const pool = [
          secondMax,
          maxIgnore,
          maxB0,
          maxB5,
          ans < 9 ? ans + 1 : ans - 1,
          ans > 0 ? ans - 1 : ans + 2,
          ans > 1 ? ans - 2 : ans + 3,
        ];
        distractors = [];
        for (const v of pool) {
          if (v >= 0 && v <= 9 && v !== ans && !distractors.includes(v)) {
            distractors.push(v);
          }
        }
        for (const d of U.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])) {
          if (distractors.length >= 6) break;
          if (d !== ans && !distractors.includes(d)) {
            distractors.push(d);
          }
        }
      } else {
        distractors = [
          sumIgnore,
          sumB0,
          sumB5,
          ans + modOther,
          Math.max(0, ans - modOther),
          ans + 5,
          Math.max(0, ans - 2),
          ans + 2,
        ].filter((v) => v >= 0 && v !== ans);
      }

      const { options, correctIndex } = U.buildNumericOptions(
        ans,
        distractors,
        { minVal: 0, nonNegative: true }
      );

      const distinctPhrase = distinctDigits ? 'rakamları birbirinden farklı ' : '';
      const askPhrase =
        askMode === 'max'
          ? `$a$'nın alabileceği **en büyük** değer kaçtır?`
          : `$a$'nın alabileceği farklı değerlerin **toplamı** kaçtır?`;

      const stemTex =
        `$4$ basamaklı ${distinctPhrase}$${numTex}$ doğal sayısı $${divisor}$ ile tam bölünebildiğine göre, ${askPhrase}`;

      const formatSet = (arr) =>
        arr.length > 0 ? `$\\{${arr.join(', ')}\\}$` : '$\\emptyset$';

      const b0Desc =
        distinctDigits && (d3 === 0 || d1 === 0)
          ? `$b = 0$ durumu, sayıda $0$ rakamı zaten bulunduğu için elenir.`
          : `$b = 0$ için $${d3} + a + ${d1} + 0 = ${d3 + d1} + a$ toplamı $${modOther}$ ile tam bölünmelidir; uygun $a$ değerleri: ${formatSet(b0List)}.`;

      const b5Desc =
        distinctDigits && (d3 === 5 || d1 === 5)
          ? `$b = 5$ durumu, sayıda $5$ rakamı zaten bulunduğu için elenir.`
          : `$b = 5$ için $${d3} + a + ${d1} + 5 = ${d3 + d1 + 5} + a$ toplamı $${modOther}$ ile tam bölünmelidir; uygun $a$ değerleri: ${formatSet(b5List)}.`;

      const finalStep =
        askMode === 'max'
          ? `Tüm durumlar birleştirildiğinde $a \\in \\{${allA.join(', ')}\\}$ olur. Dolayısıyla $a$'nın alabileceği en büyük değer $${ans}$ bulunur.`
          : `Tüm durumlar birleştirildiğinde $a \\in \\{${allA.join(', ')}\\}$ olur. Değerler toplamı:\n$$${allA.join(' + ')} = ${ans}$$`;

      const solutionTex =
        `1. $${divisor} = 5 \\cdot ${modOther}$ ve $\\text{EBOB}(5, ${modOther}) = 1$ olduğundan sayı hem $5$ hem de $${modOther}$ ile tam bölünmelidir.\n` +
        `2. $5$ ile bölünebilme kuralından $b \\in \\{0, 5\\}$ olabilir.\n` +
        `3. ${b0Desc}\n` +
        `4. ${b5Desc}\n` +
        `5. ${finalStep}`;

      return {
        id: U.makeId('tyt_bolme_e2'),
        topicId: 'tyt_bolme',
        templateId: 'tyt_bolme_expert_2',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    }

    // 3) İki Aşamalı Kalanlı Bölme (0 <= K1 < B, 0 <= K2 < D kesin sağlanır)
    function tytBolmeExpert3() {
      const mode = U.pick(['findA', 'remBD']);
      const B = U.randInt(4, 10);
      let D = U.randInt(3, 9);
      while (D === B) {
        D = U.randInt(3, 9);
      }
      const K1 = U.randInt(1, B - 1);
      const K2 = U.randInt(1, D - 1);
      const BD = B * D;

      if (mode === 'findA') {
        const E = U.randInt(2, 6);
        const C = D * E + K2;
        const ans = B * C + K1;

        const distractors = [
          BD * E + K1 + K2,
          BD * E + D * K1 + K2,
          B * (D * E + K1) + K2,
          ans + B,
          Math.max(1, ans - K1),
          ans + K2,
        ].filter((v) => v >= 0 && v !== ans);

        const { options, correctIndex } = U.buildNumericOptions(
          ans,
          distractors,
          { minVal: 1, nonNegative: true }
        );

        const stemTex =
          `$A$ doğal sayısı $${B}$ ile bölündüğünde bölüm $C$, kalan $${K1}$ olmaktadır. ` +
          `$C$ doğal sayısı $${D}$ ile bölündüğünde bölüm $${E}$, kalan $${K2}$ olduğuna göre, $A$ sayısı kaçtır?`;

        const solutionTex =
          `1. İkinci bölme işleminden ($0 \\le ${K2} < ${D}$):\n` +
          `$$C = ${D} \\cdot ${E} + ${K2} = ${D * E} + ${K2} = ${C}$$\n` +
          `2. Birinci bölme işleminden ($0 \\le ${K1} < ${B}$) $C$ yerine yazılarak $A$ bulunur:\n` +
          `$$A = ${B} \\cdot C + ${K1} = ${B} \\cdot (${D} \\cdot ${E} + ${K2}) + ${K1} = ${BD} \\cdot ${E} + ${B * K2} + ${K1} = ${ans}$$`;

        return {
          id: U.makeId('tyt_bolme_e3'),
          topicId: 'tyt_bolme',
          templateId: 'tyt_bolme_expert_3',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex,
        };
      } else {
        // A'nın B*D ile bölümünden kalan: R = B * K2 + K1 (daima 0 <= R < B*D)
        const ans = B * K2 + K1;

        const distractors = [
          K1 + K2,
          D * K1 + K2,
          B * K1 + K2,
          K1 * K2,
          ans + B < BD ? ans + B : Math.max(0, ans - B),
          ans + 1 < BD ? ans + 1 : Math.max(0, ans - 1),
        ].filter((v) => v >= 0 && v < BD && v !== ans);

        const { options, correctIndex } = U.buildNumericOptions(
          ans,
          distractors,
          { minVal: 0, nonNegative: true }
        );

        const stemTex =
          `$A$ doğal sayısı $${B}$ ile bölündüğünde bölüm $C$, kalan $${K1}$ olmaktadır. ` +
          `$C$ doğal sayısı $${D}$ ile bölündüğünde bölüm $E$, kalan $${K2}$ olduğuna göre, ` +
          `$A$ sayısının $${BD}$ ile bölümünden kalan kaçtır?`;

        const solutionTex =
          `1. İki bölme özdeşliği yazılır ($0 \\le ${K1} < ${B}$ ve $0 \\le ${K2} < ${D}$):\n` +
          `$$A = ${B} \\cdot C + ${K1} \\quad \\text{ve} \\quad C = ${D} \\cdot E + ${K2}$$\n` +
          `2. $C$ ifadesi birinci eşitlikte yerine konulur:\n` +
          `$$A = ${B} \\cdot (${D} \\cdot E + ${K2}) + ${K1} = ${BD} \\cdot E + ${B * K2 + K1}$$\n` +
          `3. $0 \\le ${ans} < ${BD}$ sağlandığından $A$ sayısının $${BD}$ ile bölümünden kalan $${ans}$ bulunur.`;

        return {
          id: U.makeId('tyt_bolme_e3'),
          topicId: 'tyt_bolme',
          templateId: 'tyt_bolme_expert_3',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex,
        };
      }
    }

    return [tytBolmeExpert1, tytBolmeExpert2, tytBolmeExpert3];
  },
};

'use strict';

globalThis.__EXPERT_TYT_USLU__ = {
  topicId: 'tyt_uslu',

  createTemplates(U) {
    const topicId = 'tyt_uslu';

    // 1) Ortak Paranteze Alma Sadeleştirmesi
    function tytUsluExpert1() {
      const a = U.pick([2, 3, 4, 5]);
      const n = U.randInt(5, 18);
      const variant = U.pick([0, 1, 2]);

      const n1 = n + 1;
      const n2 = n + 2;

      let numeratorTex;
      let factoredInnerTex;
      let evalInnerTex;
      let ans;
      let distractors;

      if (variant === 0) {
        // (a^{n+2} + a^{n+1}) / a^n = a^2 + a
        ans = a * a + a;
        numeratorTex = `${a}^{${n2}} + ${a}^{${n1}}`;
        factoredInnerTex = `${a}^2 + ${a}`;
        evalInnerTex = `${a * a} + ${a}`;
        distractors = [
          a * a + a + 1,
          a * a - a,
          a * a + 1,
          a * a + 2 * a,
          a * a * a,
          2 * a + 3,
          ans + 2,
          Math.max(1, ans - 2),
        ];
      } else if (variant === 1) {
        // (a^{n+2} - a^{n+1} + a^n) / a^n = a^2 - a + 1
        ans = a * a - a + 1;
        numeratorTex = `${a}^{${n2}} - ${a}^{${n1}} + ${a}^{${n}}`;
        factoredInnerTex = `${a}^2 - ${a} + 1`;
        evalInnerTex = `${a * a} - ${a} + 1`;
        distractors = [
          a * a - a,
          a * a + a + 1,
          a * a + 1,
          a * a - 1,
          a * a - a + 2,
          2 * a + 1,
          ans + 2,
          Math.max(1, ans - 2),
        ];
      } else {
        // (a^{n+2} + a^{n+1} + a^n) / a^n = a^2 + a + 1
        ans = a * a + a + 1;
        numeratorTex = `${a}^{${n2}} + ${a}^{${n1}} + ${a}^{${n}}`;
        factoredInnerTex = `${a}^2 + ${a} + 1`;
        evalInnerTex = `${a * a} + ${a} + 1`;
        distractors = [
          a * a + a,
          a * a - a + 1,
          a * a + 2 * a,
          3 * a,
          a * a + a + 2,
          a * a * a,
          ans + 2,
          Math.max(1, ans - 2),
        ];
      }

      const { options, correctIndex } = U.buildNumericOptions(ans, distractors, {
        nonNegative: true,
        minVal: 1,
        maxVal: 10000,
      });

      const stemTex =
        `$$\\frac{${numeratorTex}}{${a}^{${n}}}$$ ` +
        `işleminin sonucu kaçtır?`;

      const solutionTex =
        `1. Paydaki tüm terimler ortak çarpan olan $${a}^{${n}}$ parantezine alınır:\n` +
        `$$\\frac{${numeratorTex}}{${a}^{${n}}} = \\frac{${a}^{${n}} \\cdot (${factoredInnerTex})}{${a}^{${n}}}$$\n` +
        `2. Pay ve paydadaki $${a}^{${n}}$ ifadeleri sadeleştirilir:\n` +
        `$$${factoredInnerTex} = ${evalInnerTex} = ${ans}$$`;

      return {
        id: U.makeId('tyt_uslu_exp1'),
        topicId,
        templateId: 'tyt_uslu_expert_1',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    }

    // 2) Aralarında Asal Tabanlı Üslü Denklem
    function tytUsluExpert2() {
      const [b1, b2] = U.pick([
        [2, 3],
        [3, 5],
        [2, 5],
        [5, 7],
        [3, 7],
        [2, 7],
      ]);

      const nonZeroInts = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8];
      const x = U.pick(nonZeroInts);
      const y = U.pick(nonZeroInts);

      const p = U.pick([1, 2, 3, 4]);
      const r = U.pick([1, 2, 3, 4]);

      const q = -p * x;
      const s = -r * y;

      const exp1Tex = U.formatPoly([p, q], 'x');
      const exp2Tex = U.formatPoly([r, s], 'y');

      const ans = x + y;

      const distractors = [
        x - y,
        y - x,
        -x - y,
        -x + y,
        ans + 1,
        ans - 1,
        ans + 2,
        ans - 2,
        x * y,
      ];

      const { options, correctIndex } = U.buildNumericOptions(ans, distractors, {
        minVal: -100,
        maxVal: 100,
      });

      const stemTex =
        `$x$ ve $y$ birer tam sayı olmak üzere, ` +
        `$$${b1}^{${exp1Tex}} = ${b2}^{${exp2Tex}}$$ ` +
        `eşitliği sağlandığına göre $x + y$ toplamı kaçtır?`;

      const xStepTex =
        p === 1
          ? `${exp1Tex} = 0 \\Rightarrow x = ${x}`
          : `${exp1Tex} = 0 \\Rightarrow ${p}x = ${-q} \\Rightarrow x = ${x}`;
      const yStepTex =
        r === 1
          ? `${exp2Tex} = 0 \\Rightarrow y = ${y}`
          : `${exp2Tex} = 0 \\Rightarrow ${r}y = ${-s} \\Rightarrow y = ${y}`;
      const yDisplay = y < 0 ? `(${y})` : `${y}`;

      const solutionTex =
        `1. Tabanlar olan $${b1}$ ve $${b2}$ aralarında asal pozitif tam sayılar, $x$ ve $y$ tam sayı olduğundan üsler de birer tam sayıdır. Bu eşitlik yalnızca her iki üs de $0$ olduğunda sağlanır.\n` +
        `2. Birinci üssü $0$'a eşitleyelim:\n` +
        `$$${xStepTex}$$\n` +
        `3. İkinci üssü $0$'a eşitleyelim:\n` +
        `$$${yStepTex}$$\n` +
        `4. İstenen toplam:\n` +
        `$$x + y = ${x} + ${yDisplay} = ${ans}$$`;

      return {
        id: U.makeId('tyt_uslu_exp2'),
        topicId,
        templateId: 'tyt_uslu_expert_2',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    }

    // 3) Basamak Sayısı — k * 2^m * 5^n
    function tytUsluExpert3() {
      const t = U.randInt(6, 18);
      const twoIsLarger = U.pick([true, false]);

      let m;
      let n;
      let k;
      let diff;
      let leftoverBase;
      let leftoverVal;

      if (twoIsLarger) {
        diff = U.randInt(1, 4);
        m = t + diff;
        n = t;
        leftoverBase = 2;
        leftoverVal = 2 ** diff;
        k = U.pick([3, 6, 7, 9, 11, 12, 13, 14, 15, 17, 18, 19, 21, 24]);
      } else {
        diff = U.randInt(1, 3);
        m = t;
        n = t + diff;
        leftoverBase = 5;
        leftoverVal = 5 ** diff;
        // Tek k seçerek k * 5^diff çarpımının sonunda fazladan 0 oluşmamasını sağla
        k = U.pick([3, 7, 9, 11, 13, 15, 17, 19, 21, 23, 27, 29]);
      }

      const lead = k * leftoverVal;
      const leadDigits = String(lead).length;
      const ans = leadDigits + t;

      const distractors = [
        t,
        ans - 1,
        ans + 1,
        ans + 2,
        Math.max(1, ans - 2),
        Math.max(m, n) + leadDigits,
        m + n,
        t + 1,
      ];

      const { options, correctIndex } = U.buildNumericOptions(ans, distractors, {
        nonNegative: true,
        minVal: 1,
        maxVal: 10000,
      });

      const stemTex =
        `$$${k} \\cdot 2^{${m}} \\cdot 5^{${n}}$$ ` +
        `sayısı kaç basamaklıdır?`;

      const splitFactorTex =
        diff === 1 ? `${leftoverBase}` : `${leftoverBase}^{${diff}}`;
      const splitExprTex = twoIsLarger
        ? `${k} \\cdot ${splitFactorTex} \\cdot 2^{${t}} \\cdot 5^{${t}}`
        : `${k} \\cdot ${splitFactorTex} \\cdot 2^{${t}} \\cdot 5^{${t}}`;

      const solutionTex =
        `1. $10$ tabanını oluşturmak için $2$ ve $5$'in ortak en küçük kuvveti olan $${t}$ ayrılır:\n` +
        `$$${k} \\cdot 2^{${m}} \\cdot 5^{${n}} = ${splitExprTex} = ${k} \\cdot ${leftoverVal} \\cdot 10^{${t}}$$\n` +
        `2. Öndeki katsayı hesaplanır:\n` +
        `$$${k} \\cdot ${leftoverVal} = ${lead} \\Rightarrow ${lead} \\cdot 10^{${t}}$$\n` +
        `3. $${lead}$ sayısı $${leadDigits}$ basamaklı olup sonuna $${t}$ tane sıfır eklendiğinden toplam basamak sayısı:\n` +
        `$$${leadDigits} + ${t} = ${ans}$$`;

      return {
        id: U.makeId('tyt_uslu_exp3'),
        topicId,
        templateId: 'tyt_uslu_expert_3',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    }

    return [tytUsluExpert1, tytUsluExpert2, tytUsluExpert3];
  },
};

globalThis.__EXPERT_AYT_POLINOM__ = {
  topicId: 'ayt_polinomlar',
  createTemplates(U) {
    const TOPIC_ID = 'ayt_polinomlar';

    function makeId(templateId) {
      if (typeof U.makeId === 'function') {
        return U.makeId(templateId);
      }
      return `${templateId}_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000)}`;
    }

    function fmtPoly(coeffs, varName = 'x') {
      return U.formatPoly(coeffs, varName);
    }

    function fmtSigned(n, isFirst = false) {
      return U.formatSigned(n, isFirst);
    }

    function fmtParen(n) {
      return n < 0 ? `(${n})` : `${n}`;
    }

    function fmtLinearCoeff(coeff, varName) {
      if (coeff === 1) return varName;
      if (coeff === -1) return `-${varName}`;
      return `${coeff}${varName}`;
    }

    // 1) Baş Katsayılı Polinom Kurma — ÖSYM Klasiği
    // P(x) = (x - r1)(x - r2) + k, P(r1) = P(r2) = k => P(t) = ?
    function ayt_polinom_expert_1() {
      const templateId = 'ayt_polinom_expert_1';
      const rootPool = [-4, -3, -2, -1, 1, 2, 3, 4, 5];
      const kPool = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8];

      let r1 = 1;
      let r2 = 3;
      let k = 2;
      let t = 5;
      let ans = 10;

      for (let attempt = 0; attempt < 100; attempt++) {
        const a = U.pick(rootPool);
        const b = U.pick(rootPool);
        if (a === b) continue;
        const candR1 = Math.min(a, b);
        const candR2 = Math.max(a, b);
        const candK = U.pick(kPool);
        const candT = U.randInt(-4, 6);
        if (candT === candR1 || candT === candR2) continue;

        const d1 = candT - candR1;
        const d2 = candT - candR2;
        const candAns = d1 * d2 + candK;

        if (Math.abs(candAns) <= 90 && candAns !== candK) {
          r1 = candR1;
          r2 = candR2;
          k = candK;
          t = candT;
          ans = candAns;
          break;
        }
      }

      const d1 = t - r1;
      const d2 = t - r2;
      const prod = d1 * d2;

      const factor1Tex = fmtPoly([1, -r1], 'x');
      const factor2Tex = fmtPoly([1, -r2], 'x');
      const kSignedTex = fmtSigned(k);

      const sub1Tex = `${t} ${fmtSigned(-r1)}`;
      const sub2Tex = `${t} ${fmtSigned(-r2)}`;

      const stemTex =
        `Baş katsayısı $1$ olan ikinci dereceden bir $P(x)$ polinomu için ` +
        `$P(${r1}) = P(${r2}) = ${k}$ olduğuna göre, $P(${t})$ değeri kaçtır?`;

      const solutionTex =
        `Baş katsayısı $1$ olan ikinci dereceden bir $P(x)$ polinomu ` +
        `$P(${r1}) = P(${r2}) = ${k}$ eşitliğini sağladığından polinomu şu biçimde kurabiliriz:\n` +
        `$$P(x) = (${factor1Tex})(${factor2Tex}) ${kSignedTex}$$\n` +
        `Şimdi $x = ${t}$ yazarak $P(${t})$ değerini hesaplayalım:\n` +
        `$$P(${t}) = (${sub1Tex})(${sub2Tex}) ${kSignedTex} = ${d1} \\cdot ${fmtParen(d2)} ${kSignedTex} = ${prod} ${kSignedTex} = ${ans}$$`;

      const distractors = [
        prod,
        prod - k,
        (t + r1) * (t + r2) + k,
        -prod + k,
        ans + 2,
        ans - 2
      ];

      const { options, correctIndex } = U.buildNumericOptions(ans, distractors);

      return {
        id: makeId(templateId),
        topicId: TOPIC_ID,
        templateId,
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex
      };
    }

    // 2) Çift / Tek Dereceli Terimlerin Katsayılar Toplamı
    // P(x) = (ax + b)^k veya P(x) = (ax^2 + bx + c)^2 için (P(1) +- P(-1)) / 2
    function ayt_polinom_expert_2() {
      const templateId = 'ayt_polinom_expert_2';
      const askEven = U.pick([true, false]);
      const useQuadraticBase = U.pick([true, false]);

      let polyExprTex = '';
      let p1EvalTex = '';
      let pm1EvalTex = '';
      let p1 = 0;
      let pm1 = 0;
      let ans = 0;

      if (!useQuadraticBase) {
        // P(x) = (a x + b)^k
        let a = 2;
        let b = -1;
        let k = 3;

        for (let attempt = 0; attempt < 100; attempt++) {
          const candA = U.pick([1, 2, 3]);
          const candB = U.pick([-3, -2, -1, 1, 2, 3]);
          const candK = U.pick([3, 4]);

          const v1 = candA + candB;
          const vm1 = -candA + candB;
          if (Math.abs(v1) > 4 || Math.abs(vm1) > 4) continue;

          const cp1 = Math.pow(v1, candK);
          const cpm1 = Math.pow(vm1, candK);
          const sum = cp1 + cpm1;
          const diff = cp1 - cpm1;
          if (sum % 2 !== 0 || diff % 2 !== 0) continue;

          const candAns = askEven ? sum / 2 : diff / 2;
          if (candAns !== 0 && cp1 !== cpm1 && Math.abs(candAns) <= 250) {
            a = candA;
            b = candB;
            k = candK;
            p1 = cp1;
            pm1 = cpm1;
            ans = candAns;
            break;
          }
        }

        const innerTex = fmtPoly([a, b], 'x');
        polyExprTex = `(${innerTex})^${k}`;

        const v1 = a + b;
        const vm1 = -a + b;
        const a1Tex = a === 1 ? '1' : `${a} \\cdot 1`;
        const am1Tex = a === 1 ? '(-1)' : `${a} \\cdot (-1)`;

        p1EvalTex = `(${a1Tex} ${fmtSigned(b)})^${k} = ${fmtParen(v1)}^${k} = ${p1}`;
        pm1EvalTex = `(${am1Tex} ${fmtSigned(b)})^${k} = ${fmtParen(vm1)}^${k} = ${pm1}`;
      } else {
        // P(x) = (a x^2 + b x + c)^2
        let a = 1;
        let b = 2;
        let c = -1;

        for (let attempt = 0; attempt < 100; attempt++) {
          const candA = U.pick([1, 2]);
          const candB = U.pick([-3, -2, -1, 1, 2, 3]);
          const candC = U.pick([-3, -2, -1, 1, 2, 3]);

          const v1 = candA + candB + candC;
          const vm1 = candA - candB + candC;
          if (Math.abs(v1) > 8 || Math.abs(vm1) > 8) continue;

          const cp1 = v1 * v1;
          const cpm1 = vm1 * vm1;
          const sum = cp1 + cpm1;
          const diff = cp1 - cpm1;
          if (sum % 2 !== 0 || diff % 2 !== 0) continue;

          const candAns = askEven ? sum / 2 : diff / 2;
          if (candAns !== 0 && cp1 !== cpm1 && Math.abs(candAns) <= 250) {
            a = candA;
            b = candB;
            c = candC;
            p1 = cp1;
            pm1 = cpm1;
            ans = candAns;
            break;
          }
        }

        const innerTex = fmtPoly([a, b, c], 'x');
        polyExprTex = `(${innerTex})^2`;

        const v1 = a + b + c;
        const vm1 = a - b + c;

        p1EvalTex = `(${a} ${fmtSigned(b)} ${fmtSigned(c)})^2 = ${fmtParen(v1)}^2 = ${p1}`;
        pm1EvalTex = `(${a} ${fmtSigned(-b)} ${fmtSigned(c)})^2 = ${fmtParen(vm1)}^2 = ${pm1}`;
      }

      const parityWord = askEven ? 'çift' : 'tek';
      const opTex = askEven ? '+' : '-';
      const numerator = askEven ? p1 + pm1 : p1 - pm1;
      const otherAns = askEven ? (p1 - pm1) / 2 : (p1 + pm1) / 2;

      const stemTex =
        `$P(x) = ${polyExprTex}$ polinomunun ${parityWord} dereceli terimlerinin katsayılar toplamı kaçtır?`;

      const solutionTex =
        `Bir $P(x)$ polinomunun ${parityWord} dereceli terimlerinin katsayılar toplamı ` +
        `$\\frac{P(1) ${opTex} P(-1)}{2}$ formülüyle bulunur.\n` +
        `Önce $P(1)$ ve $P(-1)$ değerlerini hesaplayalım:\n` +
        `$$P(1) = ${p1EvalTex}$$\n` +
        `$$P(-1) = ${pm1EvalTex}$$\n` +
        `Bulduğumuz değerleri formülde yerine yazalım:\n` +
        `$$\\frac{P(1) ${opTex} P(-1)}{2} = \\frac{${p1} ${opTex} ${fmtParen(pm1)}}{2} = \\frac{${numerator}}{2} = ${ans}$$`;

      const distractors = [
        otherAns,
        numerator,
        p1,
        pm1,
        -ans,
        ans + 2,
        ans - 2
      ];

      const { options, correctIndex } = U.buildNumericOptions(ans, distractors);

      return {
        id: makeId(templateId),
        topicId: TOPIC_ID,
        templateId,
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex
      };
    }

    // 3) x^2 - a^2 ile Bölümünden Kalan (Tersine Kurulum)
    // K(x) = mx + n seç -> k1 = ma + n, k2 = -ma + n -> m + n veya K(t) sor
    function ayt_polinom_expert_3() {
      const templateId = 'ayt_polinom_expert_3';

      const a = U.pick([1, 2, 3, 4]);
      const m = U.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
      const n = U.pick([-7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7]);

      const k1 = m * a + n;
      const k2 = -m * a + n;

      const askSumMN = U.pick([true, false]);
      const tChoices = [-3, -2, 2, 3, 4].filter((v) => v !== a && v !== -a);
      const t = U.pick(tChoices);

      const ans = askSumMN ? m + n : m * t + n;

      const div1Tex = fmtPoly([1, -a], 'x');
      const div2Tex = fmtPoly([1, a], 'x');
      const divSqTex = fmtPoly([1, 0, -(a * a)], 'x');
      const remPolyTex = fmtPoly([m, n], 'x');

      const eq1Lhs = `${fmtLinearCoeff(a, 'm')} + n`;
      const eq2Lhs = `${fmtLinearCoeff(-a, 'm')} + n`;

      const solveMStepTex =
        a === 1
          ? `$$m ${fmtSigned(n)} = ${k1} \\Rightarrow m = ${m}$$`
          : `$$${fmtLinearCoeff(a, 'm')} ${fmtSigned(n)} = ${k1} \\Rightarrow ${fmtLinearCoeff(a, 'm')} = ${k1 - n} \\Rightarrow m = ${m}$$`;

      const stemTex = askSumMN
        ? `Bir $P(x)$ polinomunun $${div1Tex}$ ile bölümünden kalan $${k1}$, $${div2Tex}$ ile bölümünden kalan $${k2}$ olduğuna göre, $P(x)$ polinomunun $${divSqTex}$ ile bölümünden kalan $K(x) = mx + n$ polinomunda $m + n$ toplamı kaçtır?`
        : `Bir $P(x)$ polinomunun $${div1Tex}$ ile bölümünden kalan $${k1}$, $${div2Tex}$ ile bölümünden kalan $${k2}$ olduğuna göre, $P(x)$ polinomunun $${divSqTex}$ ile bölümünden kalan $K(x)$ polinomu için $K(${t})$ değeri kaçtır?`;

      const finalStepTex = askSumMN
        ? `Buradan $K(x) = ${remPolyTex}$ olduğundan:\n$$m + n = ${m} ${fmtSigned(n)} = ${ans}$$`
        : `Buradan $K(x) = ${remPolyTex}$ elde edilir. Şimdi $x = ${t}$ yazalım:\n$$K(${t}) = ${m} \\cdot ${fmtParen(t)} ${fmtSigned(n)} = ${m * t} ${fmtSigned(n)} = ${ans}$$`;

      const solutionTex =
        `Kalan teoremine göre $P(${a}) = ${k1}$ ve $P(${-a}) = ${k2}$ olur.\n` +
        `$${divSqTex} = (${div1Tex})(${div2Tex})$ ifadesi 2. dereceden olduğundan bölümünden kalan en fazla 1. dereceden $K(x) = mx + n$ biçimindedir:\n` +
        `$$P(x) = (${divSqTex}) \\cdot B(x) + mx + n$$\n` +
        `Eşitlikte $x = ${a}$ ve $x = ${-a}$ değerlerini yerine yazalım:\n` +
        `$$P(${a}) = ${eq1Lhs} = ${k1}$$\n` +
        `$$P(${-a}) = ${eq2Lhs} = ${k2}$$\n` +
        `İki denklemi taraf tarafa toplarsak:\n` +
        `$$2n = ${k1} ${fmtSigned(k2)} = ${k1 + k2} \\Rightarrow n = ${n}$$\n` +
        `İlk denklemde $n = ${n}$ yazarsak:\n` +
        `${solveMStepTex}\n` +
        `${finalStepTex}`;

      const distractors = askSumMN
        ? [m - n, -m + n, n - m, 2 * m + n, k1 + k2, ans + 2]
        : [m * t - n, -m * t + n, n * t + m, m + n, m * -t + n, ans + 2];

      const { options, correctIndex } = U.buildNumericOptions(ans, distractors);

      return {
        id: makeId(templateId),
        topicId: TOPIC_ID,
        templateId,
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex
      };
    }

    return [ayt_polinom_expert_1, ayt_polinom_expert_2, ayt_polinom_expert_3];
  }
};

(function () {
  'use strict';

  globalThis.__EXPERT_AYT_IKINCI__ = {
    topicId: 'ayt_ikinci_derece',

    createTemplates(U) {
      const NONZERO_ROOTS = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6];
      const POS_ROOTS = [1, 2, 3, 4, 5, 6];
      const NEG_ROOTS = [-6, -5, -4, -3, -2, -1];
      const SHIFTS = [-4, -3, -2, -1, 1, 2, 3, 4];
      const RATIOS = [-3, -2, 2, 3];

      const paren = (n) => (n < 0 ? `(${n})` : `${n}`);

      const fmtShiftVar = (varTex, k) =>
        k > 0 ? `${varTex} + ${k}` : `${varTex} - ${Math.abs(k)}`;

      const fmtLinearFactor = (r) =>
        r > 0 ? `(x - ${r})` : `(x + ${Math.abs(r)})`;

      const fmtSumExpr = (a, b) => `${a} ${U.formatSigned(b)}`;

      const fmtQuad = (a, b, c) => U.formatPoly([a, b, c], 'x');

      // 1) ayt_ikinci_expert_1: Kök Dönüşümü — Yeni Denklem Kurma
      function fn1() {
        let r1, r2, k, b, c, y1, y2, p, q;
        for (let attempt = 0; attempt < 200; attempt++) {
          r1 = U.pick(NONZERO_ROOTS);
          r2 = U.pick(NONZERO_ROOTS);
          k = U.pick(SHIFTS);
          if (r1 === r2) continue;
          if (r1 + r2 === 0) continue;
          y1 = r1 + k;
          y2 = r2 + k;
          if (y1 === 0 || y2 === 0 || y1 + y2 === 0) continue;
          b = -(r1 + r2);
          c = r1 * r2;
          p = -(y1 + y2); // b - 2k
          q = y1 * y2;    // c - bk + k^2
          if (Math.abs(p) <= 30 && Math.abs(q) <= 100 && p !== 0 && q !== 0) {
            break;
          }
        }

        const S = r1 + r2;
        const P = r1 * r2;
        const newS = y1 + y2;
        const newP = y1 * y2;
        const eq1Tex = fmtQuad(1, b, c);
        const shift1Tex = fmtShiftVar('x_1', k);
        const shift2Tex = fmtShiftVar('x_2', k);
        const askSum = U.pick([true, false]);

        let stemTex;
        let correct;
        let distractors;
        let finalStepTex;

        if (askSum) {
          correct = p + q;
          stemTex =
            `$${eq1Tex} = 0$ denkleminin kökleri $x_1$ ve $x_2$'dir. ` +
            `Kökleri $${shift1Tex}$ ve $${shift2Tex}$ olan ikinci dereceden denklem ` +
            `$x^2 + px + q = 0$ olduğuna göre $p + q$ kaçtır?`;
          distractors = [
            -p + q,
            p - q,
            (b + 2 * k) + (c + b * k + k * k),
            p + (c + b * k + k * k),
            b + c + k,
            p + q + 2 * k,
            p + q - 2 * k
          ];
          finalStepTex =
            `Buradan $p = ${p}$ ve $q = ${q}$ bulunur. ` +
            `Sonuç olarak $p + q = ${fmtSumExpr(p, q)} = ${correct}$ elde edilir.`;
        } else {
          correct = q;
          stemTex =
            `$${eq1Tex} = 0$ denkleminin kökleri $x_1$ ve $x_2$'dir. ` +
            `Kökleri $${shift1Tex}$ ve $${shift2Tex}$ olan ikinci dereceden denklem ` +
            `$x^2 + px + q = 0$ olduğuna göre $q$ kaçtır?`;
          distractors = [
            c + b * k + k * k,
            c - b * k - k * k,
            c + k * k,
            c - b * k,
            -q,
            q + 2 * k,
            q - 2 * k
          ];
          finalStepTex =
            `Yeni denklemin sabit terimi yeni köklerin çarpımına eşit olduğundan $q = ${correct}$ bulunur.`;
        }

        const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

        const solutionTex =
          `Verilen $${eq1Tex} = 0$ denklemi için Vieta bağıntılarından ` +
          `$x_1 + x_2 = ${S}$ ve $x_1 \\cdot x_2 = ${P}$ bulunur. ` +
          `Yeni kökler toplamı $T = (${shift1Tex}) + (${shift2Tex}) = (x_1 + x_2) ${U.formatSigned(2 * k)} = ${fmtSumExpr(S, 2 * k)} = ${newS}$ olur; ` +
          `bu nedenle $p = -T = ${p}$ elde edilir. ` +
          `Yeni kökler çarpımı ise ` +
          `$$q = (${shift1Tex})(${shift2Tex}) = x_1 x_2 ${U.formatSigned(k)}(x_1 + x_2) + ${paren(k)}^2 = ${P} ${U.formatSigned(k * S)} + ${k * k} = ${newP}$$ ` +
          `olarak hesaplanır. ${finalStepTex}`;

        return {
          id: U.makeId('ayt_ikinci_expert_1'),
          topicId: 'ayt_ikinci_derece',
          templateId: 'ayt_ikinci_expert_1',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }

      // 2) ayt_ikinci_expert_2: Kökler Oranı / Simetrik Rasyonel Değer — Tam Sayı Garantili
      function fn2() {
        const variant = U.pick(['cubic_over_sum', 'root_ratio', 'sym_reciprocal_sq']);

        if (variant === 'root_ratio') {
          let r1, t, r2;
          for (let attempt = 0; attempt < 200; attempt++) {
            t = U.pick(RATIOS);
            const maxR1 = Math.floor(6 / Math.abs(t));
            const pool = [];
            for (let v = -maxR1; v <= maxR1; v++) {
              if (v !== 0) pool.push(v);
            }
            r1 = U.pick(pool);
            r2 = t * r1;
            if (r1 !== 0 && r2 !== 0 && r1 !== r2 && r1 + r2 !== 0) break;
          }

          const b = -(r1 + r2);
          const m = r1 * r2;
          const eqPrefix = U.formatPoly([1, b, 0], 'x');
          const ratioTex = `x_2 = ${t}x_1`;

          const stemTex =
            `$${eqPrefix} + m = 0$ denkleminin sıfırdan farklı kökleri $x_1$ ve $x_2$'dir. ` +
            `$${ratioTex}$ olduğuna göre $m$ kaçtır?`;

          const distractors = [
            -m,
            r1 * r1,
            r2 * r2,
            (r1 + r2) * t,
            m + t,
            m - t,
            2 * m
          ];
          const { options, correctIndex } = U.buildNumericOptions(m, distractors);

          const coefSum = 1 + t;
          const negB = -b;
          const solutionTex =
            `Vieta bağıntısından $x_1 + x_2 = ${negB}$ olur. ` +
            `$${ratioTex}$ eşitliği yerine yazılırsa ` +
            `$$x_1 ${U.formatSigned(t)}x_1 = ${negB} \\implies ${U.formatTerm(coefSum, 'x_1', true)} = ${negB} \\implies x_1 = ${r1}$$ ` +
            `bulunur. Buradan $x_2 = ${t} \\cdot ${paren(r1)} = ${r2}$ olur. ` +
            `Kökler çarpımından $m = x_1 \\cdot x_2 = ${paren(r1)} \\cdot ${paren(r2)} = ${m}$ elde edilir.`;

          return {
            id: U.makeId('ayt_ikinci_expert_2'),
            topicId: 'ayt_ikinci_derece',
            templateId: 'ayt_ikinci_expert_2',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex
          };
        }

        // Simetrik rasyonel değerler (tam sayı garantili)
        let r1, r2;
        for (let attempt = 0; attempt < 200; attempt++) {
          r1 = U.pick(NONZERO_ROOTS);
          r2 = U.pick(NONZERO_ROOTS);
          if (r1 !== r2 && r1 + r2 !== 0) break;
        }

        const S = r1 + r2;
        const P = r1 * r2;
        const b = -S;
        const c = P;
        const eqTex = fmtQuad(1, b, c);

        if (variant === 'cubic_over_sum') {
          const correct = S * S - 3 * P;
          const stemTex =
            `$${eqTex} = 0$ denkleminin kökleri $x_1$ ve $x_2$ olduğuna göre ` +
            `$$\\frac{x_1^3 + x_2^3}{x_1 + x_2}$$ ` +
            `ifadesinin değeri kaçtır?`;

          const distractors = [
            S * S - 2 * P,
            S * S + 3 * P,
            S * S - P,
            S * S + P,
            S * S + 2 * P,
            correct + 2,
            correct - 2
          ];
          const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

          const solutionTex =
            `Vieta bağıntılarından $x_1 + x_2 = ${S}$ ve $x_1 \\cdot x_2 = ${P}$ bulunur. ` +
            `İki küp toplamı özdeşliği kullanılırsa ` +
            `$$\\frac{x_1^3 + x_2^3}{x_1 + x_2} = \\frac{(x_1 + x_2)(x_1^2 - x_1 x_2 + x_2^2)}{x_1 + x_2} = x_1^2 - x_1 x_2 + x_2^2$$ ` +
            `elde edilir. Bu ifade $(x_1 + x_2)^2 - 3x_1 x_2$ biçiminde yazılırsa ` +
            `$$${paren(S)}^2 - 3 \\cdot ${paren(P)} = ${S * S} ${U.formatSigned(-3 * P)} = ${correct}$$ ` +
            `bulunur.`;

          return {
            id: U.makeId('ayt_ikinci_expert_2'),
            topicId: 'ayt_ikinci_derece',
            templateId: 'ayt_ikinci_expert_2',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex
          };
        }

        // variant === 'sym_reciprocal_sq': x_1^2 * x_2^2 * (1/x_1^2 + 1/x_2^2) + x_1 * x_2 * (1/x_1 + 1/x_2)
        const sqSum = S * S - 2 * P;
        const correct = sqSum + S;
        const stemTex =
          `$${eqTex} = 0$ denkleminin kökleri $x_1$ ve $x_2$ olduğuna göre ` +
          `$$x_1^2 x_2^2 \\left(\\frac{1}{x_1^2} + \\frac{1}{x_2^2}\\right) + x_1 x_2 \\left(\\frac{1}{x_1} + \\frac{1}{x_2}\\right)$$ ` +
          `ifadesinin değeri kaçtır?`;

        const distractors = [
          sqSum,
          sqSum - S,
          S * S + 2 * P + S,
          S * S - P + S,
          S * S + S,
          correct + 2,
          correct - 2
        ];
        const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

        const solutionTex =
          `Önce parantezler dağıtılırsa verilen ifade ` +
          `$$(x_2^2 + x_1^2) + (x_2 + x_1) = (x_1 + x_2)^2 - 2x_1 x_2 + (x_1 + x_2)$$ ` +
          `biçimine dönüşür. Vieta bağıntılarından $x_1 + x_2 = ${S}$ ve $x_1 \\cdot x_2 = ${P}$ olduğundan ` +
          `$$${paren(S)}^2 - 2 \\cdot ${paren(P)} ${U.formatSigned(S)} = ${S * S} ${U.formatSigned(-2 * P)} ${U.formatSigned(S)} = ${correct}$$ ` +
          `bulunur.`;

        return {
          id: U.makeId('ayt_ikinci_expert_2'),
          topicId: 'ayt_ikinci_derece',
          templateId: 'ayt_ikinci_expert_2',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }

      // 3) ayt_ikinci_expert_3: Ortak Kök Problemi — ÖSYM Klasiği (Benzersiz m Garantili)
      function fn3() {
        const commonIsPositive = U.pick([true, false]);
        let r0, r1, r2, k;

        for (let attempt = 0; attempt < 200; attempt++) {
          if (commonIsPositive) {
            r0 = U.pick(POS_ROOTS);
            r1 = U.pick(NEG_ROOTS);
          } else {
            r0 = U.pick(NEG_ROOTS);
            r1 = U.pick(POS_ROOTS);
          }
          r2 = U.pick(NONZERO_ROOTS);
          k = U.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);

          if (r2 === r0 || r2 === r1) continue;
          if (r0 + r1 === 0 || r0 + r2 === 0) continue;
          break;
        }

        const b1 = -(r0 + r1);
        const c1 = r0 * r1;
        const b2 = -(r0 + r2);
        const c2 = r0 * r2;
        const m = c2 - k;

        const eq1Tex = fmtQuad(1, b1, c1);
        const eq2Prefix = U.formatPoly([1, b2, 0], 'x');
        const mGroupTex = k > 0 ? `(m + ${k})` : `(m - ${Math.abs(k)})`;
        const signWord = commonIsPositive ? 'pozitif' : 'negatif';

        const stemTex =
          `$${eq1Tex} = 0$ ve $${eq2Prefix} + ${mGroupTex} = 0$ ` +
          `denklemlerinin ${signWord} birer kökü ortak olduğuna göre $m$ kaçtır?`;

        const wrongRootM = -(r1 * r1 + b2 * r1) - k;
        const distractors = [
          c2 + k,
          c2,
          wrongRootM,
          -c2 - k,
          m + 2,
          m - 2,
          m + k
        ];
        const { options, correctIndex } = U.buildNumericOptions(m, distractors);

        const factor1 = fmtLinearFactor(r0);
        const factor2 = fmtLinearFactor(r1);
        const r0Sq = r0 * r0;
        const b2r0 = b2 * r0;
        const lhsConst = r0Sq + b2r0 + k;

        const solutionTex =
          `İlk denklem çarpanlarına ayrılırsa $${eq1Tex} = ${factor1}${factor2} = 0$ elde edilir; ` +
          `kökleri $x_1 = ${r0}$ ve $x_2 = ${r1}$ bulunur. ` +
          `İki denklemin ortak kökü ${signWord} olduğundan ortak kök kesinlikle $x = ${r0}$ değeridir. ` +
          `Bu kök ikinci denklemde yerine yazılırsa ` +
          `$$${paren(r0)}^2 ${U.formatSigned(b2)} \\cdot ${paren(r0)} + ${mGroupTex} = 0$$ ` +
          `$$${r0Sq} ${U.formatSigned(b2r0)} + m ${U.formatSigned(k)} = 0 \\implies m ${U.formatSigned(lhsConst)} = 0 \\implies m = ${m}$$ ` +
          `bulunur.`;

        return {
          id: U.makeId('ayt_ikinci_expert_3'),
          topicId: 'ayt_ikinci_derece',
          templateId: 'ayt_ikinci_expert_3',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }

      return [fn1, fn2, fn3];
    }
  };
})();

globalThis.__EXPERT_AYT_LOG__ = {
  topicId: 'ayt_logaritma',

  createTemplates(U) {
    const randInt = (min, max) => {
      if (U && typeof U.randInt === 'function') return U.randInt(min, max);
      return Math.floor(Math.random() * (max - min + 1)) + min;
    };

    const pick = (arr) => {
      if (U && typeof U.pick === 'function') return U.pick(arr);
      return arr[randInt(0, arr.length - 1)];
    };

    const shuffle = (arr) => {
      const copy = arr.slice();
      if (U && typeof U.shuffle === 'function') return U.shuffle(copy);
      for (let i = copy.length - 1; i > 0; i--) {
        const j = randInt(0, i);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    let localSeq = 0;
    const makeId = (templateId) => {
      if (U && typeof U.makeId === 'function') return U.makeId(templateId);
      if (U && typeof U.uid === 'function') return U.uid(templateId);
      localSeq += 1;
      return `${templateId}_${Date.now()}_${localSeq}`;
    };

    const buildIntOptions = (correct, candidates = [], { positiveOnly = false } = {}) => {
      const set = new Set([correct]);
      for (const c of candidates) {
        if (Number.isInteger(c) && (!positiveOnly || c > 0)) {
          set.add(c);
          if (set.size === 5) break;
        }
      }
      const offsets = shuffle([-4, -3, -2, -1, 1, 2, 3, 4, 5, -5, 6, -6, 7, 8]);
      for (const off of offsets) {
        if (set.size === 5) break;
        const val = correct + off;
        if (!positiveOnly || val > 0) set.add(val);
      }
      let extra = 1;
      while (set.size < 5) {
        const val = correct + extra;
        if (!positiveOnly || val > 0) set.add(val);
        extra += 1;
      }
      const ordered = shuffle(Array.from(set).slice(0, 5));
      const correctIndex = ordered.indexOf(correct);
      const options = ordered.map((v) => `$${v}$`);
      return { options, correctIndex };
    };

    const formatLinear = (p, q) => {
      const xTerm = p === 1 ? 'x' : `${p}x`;
      if (q === 0) return xTerm;
      return q > 0 ? `${xTerm} + ${q}` : `${xTerm} - ${Math.abs(q)}`;
    };

    const formatPow = (baseSymbol, exp) => (exp === 1 ? baseSymbol : `${baseSymbol}^{${exp}}`);

    const formatCoeffLog = (coeff, a, sym) =>
      coeff === 1 ? `\\log_{${a}} ${sym}` : `${coeff}\\log_{${a}} ${sym}`;

    const wrapSigned = (n) => (n < 0 ? `(${n})` : `${n}`);

    // 1. Taban Değiştirme Zinciri: log_a(b^m) * log_b(c) * log_c(a^k) = m * k
    const ayt_log_expert_1 = () => {
      const bases = shuffle([2, 3, 5, 7]);
      const a = bases[0];
      const b = bases[1];
      const c = bases[2];

      const maxExp = (base) => {
        if (base === 2) return 5;
        if (base === 3) return 4;
        if (base === 5) return 3;
        return 2; // base === 7
      };

      const k = randInt(2, maxExp(a));
      const useSecondPower = randInt(0, 1) === 1;
      const m = useSecondPower ? randInt(2, Math.min(3, maxExp(b))) : 1;

      const bPowM = Math.pow(b, m);
      const aPowK = Math.pow(a, k);

      // Tanım kümesi doğrulaması
      if (!(a > 0 && a !== 1 && b > 0 && b !== 1 && c > 0 && c !== 1)) {
        throw new Error('Geçersiz logaritma tabanı.');
      }
      if (!(bPowM > 0 && c > 0 && aPowK > 0)) {
        throw new Error('Geçersiz logaritma argümanı.');
      }

      const ans = k * m;
      const firstTerm = `\\log_{${a}} ${bPowM}`;
      const secondTerm = `\\log_{${b}} ${c}`;
      const thirdTerm = `\\log_{${c}} ${aPowK}`;

      const stemTex = `$$${firstTerm} \\cdot ${secondTerm} \\cdot ${thirdTerm}$$ ifadesinin değeri kaçtır?`;

      const { options, correctIndex } = buildIntOptions(
        ans,
        [k + m, ans + 1, ans - 1, ans + 2, 2 * ans, k, m + 2],
        { positiveOnly: true }
      );

      const powerStep =
        m > 1
          ? `$${bPowM} = ${b}^{${m}}$ ve $${aPowK} = ${a}^{${k}}$ olduğundan ifadeyi kuvvet kuralıyla düzenleyelim:\n` +
            `$$\\log_{${a}} (${b}^{${m}}) \\cdot \\log_{${b}} ${c} \\cdot \\log_{${c}} (${a}^{${k}}) = ${m} \\cdot ${k} \\cdot \\left(\\log_{${a}} ${b} \\cdot \\log_{${b}} ${c} \\cdot \\log_{${c}} ${a}\\right)$$`
          : `$${aPowK} = ${a}^{${k}}$ olduğundan kuvvet kuralıyla düzenleyelim:\n` +
            `$$\\log_{${a}} ${b} \\cdot \\log_{${b}} ${c} \\cdot \\log_{${c}} (${a}^{${k}}) = ${k} \\cdot \\left(\\log_{${a}} ${b} \\cdot \\log_{${b}} ${c} \\cdot \\log_{${c}} ${a}\\right)$$`;

      const solutionTex =
        `${powerStep}\n` +
        `Taban değiştirme zinciri kuralına göre $\\log_{${a}} ${b} \\cdot \\log_{${b}} ${c} \\cdot \\log_{${c}} ${a} = \\log_{${a}} ${a} = 1$ olur.\n` +
        `Buradan sonuç $${m > 1 ? `${m} \\cdot ${k} \\cdot 1 = ${ans}` : `${k} \\cdot 1 = ${ans}`}$ bulunur.`;

      return {
        id: makeId('ayt_log_expert_1'),
        topicId: 'ayt_logaritma',
        templateId: 'ayt_log_expert_1',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    };

    // 2. Üstel-Logaritma Ters Özdeşliği: a^(log_a(px + q)) = r
    const ayt_log_expert_2 = () => {
      const a = pick([2, 3, 5, 7]);
      const p = randInt(2, 5);
      const x = pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7]);

      let r = randInt(3, 15);
      let q = r - p * x;
      if (q === 0) {
        r = r < 15 ? r + 1 : r - 1;
        q = r - p * x;
      }

      // Üretim anında tanım kümesi doğrulaması
      const argVal = p * x + q;
      if (!(a > 0 && a !== 1)) {
        throw new Error('Geçersiz üstel/logaritma tabanı.');
      }
      if (!(argVal > 0 && argVal === r)) {
        throw new Error('Logaritma argümanı pozitif olmalıdır.');
      }

      const linearExpr = formatLinear(p, q);
      const stemTex = `$$${a}^{\\log_{${a}}(${linearExpr})} = ${r}$$ denklemini sağlayan $x$ gerçek sayısı kaçtır?`;

      const { options, correctIndex } = buildIntOptions(x, [
        x + 1,
        x - 1,
        x + 2,
        -x,
        Math.round((r + q) / p),
        x - 2,
      ]);

      const rhsAfterMove = r - q;
      const moveDesc =
        q > 0
          ? `$${p}x = ${r} - ${q} = ${rhsAfterMove}$`
          : `$${p}x = ${r} + ${Math.abs(q)} = ${rhsAfterMove}$`;

      const solutionTex =
        `Taban $${a} > 0$, $${a} \\neq 1$ ve logaritma içi pozitif olmak üzere $a^{\\log_a f(x)} = f(x)$ ters özdeşliği geçerlidir.\n` +
        `Buna göre denklem $${linearExpr} = ${r}$ biçimine dönüşür.\n` +
        `${moveDesc} ve buradan $x = \\dfrac{${rhsAfterMove}}{${p}} = ${x}$ elde edilir.\n` +
        `Tanım kümesi kontrolü: $x = ${x}$ için $${linearExpr} = ${r} > 0$ sağlandığından çözüm $x = ${x}$ olur.`;

      return {
        id: makeId('ayt_log_expert_2'),
        topicId: 'ayt_logaritma',
        templateId: 'ayt_log_expert_2',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    };

    // 3. Logaritmik Değer Yerine Koyma — ÖSYM Klasiği
    const ayt_log_expert_3 = () => {
      const a = pick([2, 3, 5]);
      const pPool = [-3, -2, -1, 2, 3, 4, 5];
      const p = pick(pPool);
      const q = pick(pPool.filter((v) => v !== p));

      let r = randInt(1, 4);
      let s = randInt(1, 4);
      if (r === 1 && s === 1) {
        r = randInt(2, 4);
      }

      const isDivision = randInt(0, 1) === 1;

      if (!(a > 0 && a !== 1)) {
        throw new Error('Geçersiz logaritma tabanı.');
      }

      const ans = isDivision ? r * p - s * q : r * p + s * q;
      const xPow = formatPow('x', r);
      const yPow = formatPow('y', s);

      const targetExpr = isDivision
        ? `\\log_{${a}}\\left(\\dfrac{${xPow}}{${yPow}}\\right)`
        : `\\log_{${a}}\\left(${xPow} \\cdot ${yPow}\\right)`;

      const stemTex =
        `$x$ ve $y$ pozitif gerçel sayılar olmak üzere, $\\log_{${a}} x = ${p}$ ve $\\log_{${a}} y = ${q}$ olduğuna göre\n` +
        `$$${targetExpr}$$\n` +
        `ifadesinin değeri kaçtır?`;

      const { options, correctIndex } = buildIntOptions(ans, [
        isDivision ? r * p + s * q : r * p - s * q,
        isDivision ? s * p - r * q : s * p + r * q,
        p + q,
        ans + 1,
        ans - 1,
        ans + 2,
      ]);

      const opSign = isDivision ? '-' : '+';
      const expandLine = `${formatCoeffLog(r, a, 'x')} ${opSign} ${formatCoeffLog(s, a, 'y')}`;
      const term1 = r === 1 ? `${wrapSigned(p)}` : `${r} \\cdot ${wrapSigned(p)}`;
      const term2 = s === 1 ? `${wrapSigned(q)}` : `${s} \\cdot ${wrapSigned(q)}`;
      const substLine = `${term1} ${opSign} ${term2}`;
      const rp = r * p;
      const sq = s * q;
      const finalCalc = `${rp} ${opSign} ${wrapSigned(sq)} = ${ans}`;

      const ruleName = isDivision ? 'bölüm ve kuvvet' : 'çarpım ve kuvvet';
      const solutionTex =
        `Logaritmanın ${ruleName} kurallarını uygulayalım:\n` +
        `$$${targetExpr} = ${expandLine}$$\n` +
        `Verilen $\\log_{${a}} x = ${p}$ ve $\\log_{${a}} y = ${q}$ değerlerini yerine koyarsak:\n` +
        `$$${substLine} = ${finalCalc}$$\n` +
        `bulunur.`;

      return {
        id: makeId('ayt_log_expert_3'),
        topicId: 'ayt_logaritma',
        templateId: 'ayt_log_expert_3',
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    };

    return [ayt_log_expert_1, ayt_log_expert_2, ayt_log_expert_3];
  },
};


  // --- FULL YKS CURRICULUM MODULES (15 NEW UNLOCKED TOPICS) ---
'use strict';

globalThis.__TYT_NEW_4_5__ = {
  createTopics(U) {
    function formatLinear(a, b, varName = 'x') {
      const aPart = U.formatTerm(a, varName, true);
      if (b === 0) return aPart;
      return `${aPart} ${U.formatSigned(b, false)}`;
    }

    function formatAbsShift(xShift) {
      if (xShift === 0) return 'x';
      return `x ${U.formatSigned(-xShift, false)}`;
    }

    function buildKokluSayilar() {
      const topicId = 'tyt_koklu';

      const templates = [
        // 1) Kök dışına çıkarma ve toplama-çıkarma / oran
        function kokluDisariCikarma() {
          const p = U.pick([2, 3, 5, 7]);
          const mode = U.pick(['katsayi', 'oran']);

          if (mode === 'katsayi') {
            let a, b, c, k;
            do {
              a = U.randInt(2, 8);
              b = U.randInt(2, 8);
              c = U.randInt(2, 6);
              k = a + b - c;
            } while (a === b || a === c || b === c || k < 2);

            const A = a * a * p;
            const B = b * b * p;
            const C = c * c * p;

            const distractors = [
              a + b + c,
              Math.abs(a - b) + c,
              k + 1,
              k - 1,
              k + 2,
              a + b,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              k,
              distractors,
              { minVal: 1, nonNegative: true }
            );

            const stemTex =
              `$$\\sqrt{${A}} + \\sqrt{${B}} - \\sqrt{${C}} = k\\sqrt{${p}}$$ ` +
              `eşitliğini sağlayan $k$ tam sayısı kaçtır?`;

            const solutionTex =
              `1. Her köklü ifade içindeki tam kare çarpan dışarı çıkarılır:\n` +
              `$$\\sqrt{${A}} = \\sqrt{${a}^2 \\cdot ${p}} = ${a}\\sqrt{${p}}, \\quad ` +
              `\\sqrt{${B}} = \\sqrt{${b}^2 \\cdot ${p}} = ${b}\\sqrt{${p}}, \\quad ` +
              `\\sqrt{${C}} = \\sqrt{${c}^2 \\cdot ${p}} = ${c}\\sqrt{${p}}$$\n` +
              `2. Kök içleri aynı olan terimlerin katsayıları toplanıp çıkarılır:\n` +
              `$$(${a} + ${b} - ${c})\\sqrt{${p}} = ${k}\\sqrt{${p}}$$\n` +
              `3. Eşitlikten $k = ${k}$ olur.`;

            return {
              id: U.makeId('kok_dc'),
              topicId,
              templateId: 'koklu_disari_cikarma',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          } else {
            const c = U.randInt(2, 4);
            const k = c === 2 ? U.randInt(4, 6) : U.randInt(3, 4);
            const total = k * c;
            const validPairs = [];
            for (let a = 2; a <= Math.min(11, total - 2); a++) {
              const b = total - a;
              if (b >= 2 && b <= 11 && a !== b && a !== c && b !== c) {
                validPairs.push([a, b]);
              }
            }
            const [a, b] = U.pick(validPairs);
            const A = a * a * p;
            const B = b * b * p;
            const C = c * c * p;

            const distractors = [
              k + 1,
              k - 1,
              k + 2,
              a + b,
              k * p,
              k + c,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              k,
              distractors,
              { minVal: 1, nonNegative: true }
            );

            const stemTex =
              `$$\\frac{\\sqrt{${A}} + \\sqrt{${B}}}{\\sqrt{${C}}}$$ ` +
              `işleminin sonucu kaçtır?`;

            const solutionTex =
              `1. Her köklü ifade $k\\sqrt{${p}}$ biçiminde yazılır:\n` +
              `$$\\sqrt{${A}} = ${a}\\sqrt{${p}}, \\quad \\sqrt{${B}} = ${b}\\sqrt{${p}}, \\quad \\sqrt{${C}} = ${c}\\sqrt{${p}}$$\n` +
              `2. Paydaki terimler toplanıp paydadaki ifadeye bölünür:\n` +
              `$$\\frac{${a}\\sqrt{${p}} + ${b}\\sqrt{${p}}}{${c}\\sqrt{${p}}} = \\frac{${a + b}\\sqrt{${p}}}{${c}\\sqrt{${p}}} = \\frac{${a + b}}{${c}} = ${k}$$\n` +
              `3. İşlemin sonucu $${k}$ olur.`;

            return {
              id: U.makeId('kok_dc'),
              topicId,
              templateId: 'koklu_disari_cikarma',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }
        },

        // 2) İç içe kök (geriye doğru tam kare kurarak temiz tam sayı)
        function kokluIcIce() {
          const r = U.randInt(3, 9);
          const m = U.randInt(3, 7);
          const s = U.randInt(2, 7);
          const outerPlus = U.pick([true, false]);

          const c = s * s;
          const b = m * m - s;
          const a = outerPlus ? r * r - m : r * r + m;
          const signStr = outerPlus ? '+' : '-';

          const distractors = [
            r + 1,
            r - 1,
            r + 2,
            r - 2,
            m,
            s,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            r,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const stemTex =
            `$$\\sqrt{${a} ${signStr} \\sqrt{${b} + \\sqrt{${c}}}}$$ ` +
            `işleminin sonucu kaçtır?`;

          const solutionTex =
            `1. En içteki kökten dışa doğru sırayla işlem yapılır:\n` +
            `$$\\sqrt{${c}} = ${s}$$\n` +
            `2. Ortadaki kök hesaplanır:\n` +
            `$$\\sqrt{${b} + ${s}} = \\sqrt{${m * m}} = ${m}$$\n` +
            `3. En dıştaki kök hesaplandığında sonuç bulunur:\n` +
            `$$\\sqrt{${a} ${signStr} ${m}} = \\sqrt{${r * r}} = ${r}$$`;

          return {
            id: U.makeId('kok_ii'),
            topicId,
            templateId: 'koklu_ic_ice',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 3) Eşlenik sadeleştirme (köklerin sadeleşip tam sayı kaldığı ÖSYM tarzı)
        function kokluEslenik() {
          const mode = U.pick(['tek_eslenik', 'iki_eslenik']);

          if (mode === 'tek_eslenik') {
            const t = U.randInt(2, 7);
            const d = U.pick([1, 2, 3]);
            const c = U.randInt(2, 6);
            const m = t * t + d;
            const k = c * d;
            const ans = c * t;

            const distractors = [
              ans + c,
              ans - c,
              ans + t,
              ans + 1,
              ans - 1,
              k * t,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 1, nonNegative: true }
            );

            const stemTex =
              `$$\\frac{${k}}{\\sqrt{${m}} - ${t}} - ${c}\\sqrt{${m}}$$ ` +
              `işleminin sonucu kaçtır?`;

            const solutionTex =
              `1. Kesirli ifade paydanın eşleniği olan $\\sqrt{${m}} + ${t}$ ile genişletilir:\n` +
              `$$\\frac{${k}(\\sqrt{${m}} + ${t})}{(\\sqrt{${m}} - ${t})(\\sqrt{${m}} + ${t})} = ` +
              `\\frac{${k}(\\sqrt{${m}} + ${t})}{${m} - ${t * t}} = ` +
              `\\frac{${k}(\\sqrt{${m}} + ${t})}{${d}} = ${c}\\sqrt{${m}} + ${ans}$$\n` +
              `2. İfadeler birleştirildiğinde $${c}\\sqrt{${m}}$ terimleri birbirini götürür:\n` +
              `$$${c}\\sqrt{${m}} + ${ans} - ${c}\\sqrt{${m}} = ${ans}$$`;

            return {
              id: U.makeId('kok_es'),
              topicId,
              templateId: 'koklu_eslenik',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          } else {
            const t = U.randInt(3, 8);
            const d = U.pick([1, 2, 3]);
            const c = U.randInt(1, 5);
            const n = t * t - d;
            const k = c * d;
            const ans = 2 * c * t;

            const distractors = [
              c * t,
              ans + 2,
              ans - 2,
              ans + t,
              ans - t,
              2 * k * t,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 1, nonNegative: true }
            );

            const cPrefix = c === 1 ? '' : String(c);
            const ctVal = c * t;

            const stemTex =
              `$$\\frac{${k}}{${t} - \\sqrt{${n}}} + \\frac{${k}}{${t} + \\sqrt{${n}}}$$ ` +
              `işleminin sonucu kaçtır?`;

            const solutionTex =
              `1. Her kesir paydasının eşleniği ile genişletilir ($${t}^2 - ${n} = ${d}$):\n` +
              `$$\\frac{${k}(${t} + \\sqrt{${n}})}{${d}} + \\frac{${k}(${t} - \\sqrt{${n}})}{${d}} = ` +
              `(${ctVal} + ${cPrefix}\\sqrt{${n}}) + (${ctVal} - ${cPrefix}\\sqrt{${n}})$$\n` +
              `2. Köklü terimler sadeleşir ve sonuç bulunur:\n` +
              `$$${ctVal} + ${ctVal} = ${ans}$$`;

            return {
              id: U.makeId('kok_es'),
              topicId,
              templateId: 'koklu_eslenik',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }
        },

        // 4) Köklü denklem: \sqrt{ax + b} + d = e (ax + b = c^2 > 0 kesin sağlanır)
        function kokluDenklem() {
          const xChoices = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
          const x = U.pick(xChoices);
          const a = U.randInt(2, 6);
          let c = U.randInt(3, 9);
          let b = c * c - a * x;
          if (b === 0) {
            c += 1;
            b = c * c - a * x;
          }
          const d = U.pick([0, 0, 2, 3, 4, 5]);
          const e = c + d;

          const insideTex = formatLinear(a, b, 'x');
          const lhsTex = d === 0 ? `\\sqrt{${insideTex}}` : `\\sqrt{${insideTex}} + ${d}`;

          const distractors = [
            x + 1,
            x - 1,
            x + 2,
            x - 2,
            -x,
            c,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            x,
            distractors,
            {}
          );

          const stemTex =
            `$$${lhsTex} = ${e}$$ ` +
            `denklemini sağlayan $x$ gerçel sayısı kaçtır?`;

          const step1 =
            d === 0
              ? `1. Köklü ifade yalnız olduğundan her iki tarafın karesi alınır:\n$$${insideTex} = ${c}^2 = ${c * c}$$`
              : `1. Önce köklü ifade eşitliğin sol tarafında yalnız bırakılır:\n$$\\sqrt{${insideTex}} = ${e} - ${d} = ${c}$$\nHer iki tarafın karesi alınır:\n$$${insideTex} = ${c}^2 = ${c * c}$$`;

          const rhsAfterB = c * c - b;
          const solutionTex =
            `${step1}\n` +
            `2. Denklem $x$ için çözülür:\n` +
            `$$${a}x = ${c * c} ${U.formatSigned(-b, false)} = ${rhsAfterB} \\Rightarrow x = \\frac{${rhsAfterB}}{${a}} = ${x}$$\n` +
            `3. Kontrol: $x = ${x}$ için kök içi $${a} \\cdot (${x}) ${U.formatSigned(b, false)} = ${c * c} > 0$ olduğundan kök geçerli olur.`;

          return {
            id: U.makeId('kok_dnk'),
            topicId,
            templateId: 'koklu_denklem',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },
      ];

      return {
        id: topicId,
        examId: 'tyt',
        number: 4,
        title: 'Köklü Sayılar',
        subtitle: 'Kök dışına çıkarma, iç içe kök, eşlenik ve köklü denklemler',
        osymWeight: '1-2 Soru',
        lockedPreview: false,
        summary: {
          rules: [
            {
              title: 'Kök Dışına Çıkarma ve Toplama-Çıkarma',
              tex: 'Çift dereceli köklerde $\\sqrt[2n]{a^{2n}} = |a|$, tek dereceli köklerde $\\sqrt[2n+1]{a^{2n+1}} = a$ olur. $a \\ge 0$ ve $b \\ge 0$ için $\\sqrt{a^2 \\cdot b} = a\\sqrt{b}$ şeklinde dışarı çıkarılır. Derecesi ve içi aynı olan köklü terimler katsayıları üzerinden toplanıp çıkarılır: $$m\\sqrt{p} \\pm n\\sqrt{p} = (m \\pm n)\\sqrt{p}$$',
            },
            {
              title: 'İç İçe Kökler ve Özel Özdeşlik',
              tex: 'İç içe köklerde işlem daima en içteki kökten dışa doğru sırayla yapılır. Ayrıca $a + b = m$ ve $a \\cdot b = n$ ($a \\ge b \\ge 0$) olmak üzere: $$\\sqrt{m \\pm 2\\sqrt{n}} = \\sqrt{a} \\pm \\sqrt{b}$$',
            },
            {
              title: 'Paydayı Rasyonel Yapma (Eşlenik)',
              tex: 'İki kare farkı kullanılarak paydadaki kök kaldırılır. $\\sqrt{a} - \\sqrt{b}$ ifadesinin eşleniği $\\sqrt{a} + \\sqrt{b}$ olur: $$\\frac{k}{\\sqrt{a} - \\sqrt{b}} = \\frac{k(\\sqrt{a} + \\sqrt{b})}{a - b}$$',
            },
            {
              title: 'Köklü Denklemler ve Tanım Kümesi',
              tex: 'Çift dereceli kökün içi negatif olamaz ($f(x) \\ge 0$) ve sonucu negatif olamaz ($\\sqrt{f(x)} \\ge 0$). $\\sqrt{f(x)} = c$ ($c \\ge 0$) denkleminde her iki tarafın karesi alınarak $f(x) = c^2$ çözülür ve bulunan değerin tanım kümesini sağladığı kontrol edilir.',
            },
          ],
          example: {
            questionTex:
              '$\\sqrt{12 + \\sqrt{11 + \\sqrt{25}}} + \\frac{6}{\\sqrt{7} - 2} - 2\\sqrt{7}$ işleminin sonucu kaçtır?',
            stepsTex: [
              'İç içe kökte en içten başlanır: $\\sqrt{25} = 5$, ardından $\\sqrt{11 + 5} = \\sqrt{16} = 4$ ve $\\sqrt{12 + 4} = \\sqrt{16} = 4$ elde edilir.',
              'Kesirli ifade paydanın eşleniği olan $\\sqrt{7} + 2$ ile genişletilir: $$\\frac{6(\\sqrt{7} + 2)}{7 - 4} = \\frac{6(\\sqrt{7} + 2)}{3} = 2\\sqrt{7} + 4$$',
              'Sonuçlar birleştirildiğinde $2\\sqrt{7}$ terimleri sadeleşir: $$4 + 2\\sqrt{7} + 4 - 2\\sqrt{7} = 8$$',
            ],
            answerTex: '$8$',
          },
        },
        templates,
      };
    }

    function buildMutlakEsitsizlik() {
      const topicId = 'tyt_mutlak_esitsizlik';

      const templates = [
        // 1) Basit eşitsizlik: a < x < b ve c < y < d için px - qy en büyük / en küçük tam sayı
        function meBasitEsitsizlik() {
          const a = U.randInt(-5, 2);
          const b = a + U.randInt(3, 7);
          const c = U.randInt(-4, 3);
          const d = c + U.randInt(3, 6);
          const p = U.randInt(2, 5);
          const q = U.randInt(2, 5);
          const askMax = U.pick([true, false]);

          const lower = p * a - q * d;
          const upper = p * b - q * c;
          const ans = askMax ? upper - 1 : lower + 1;
          const askWord = askMax ? 'en büyük' : 'en küçük';

          const trapIntVal = askMax
            ? p * (b - 1) - q * (c + 1)
            : p * (a + 1) - q * (d - 1);

          const distractors = [
            askMax ? upper : lower,
            askMax ? upper - 2 : lower + 2,
            trapIntVal,
            ans + 1,
            ans - 1,
            ans + 2,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            ans,
            distractors,
            {}
          );

          const stemTex =
            `$x, y \\in \\mathbb{R}$ olmak üzere, $${a} < x < ${b}$ ve $${c} < y < ${d}$ olduğuna göre ` +
            `$${p}x - ${q}y$ ifadesinin alabileceği ${askWord} tam sayı değeri kaçtır?`;

          const solutionTex =
            `1. $x$ ve $y$ gerçel sayı olduğundan değer verilmez, istenen ifadenin aralığı oluşturulur. İlk eşitsizlik $${p}$ ile çarpılır:\n` +
            `$$${p * a} < ${p}x < ${p * b}$$\n` +
            `2. İkinci eşitsizlik $-${q}$ ile çarpıldığında eşitsizlik yön değiştirir:\n` +
            `$$${-q * d} < -${q}y < ${-q * c}$$\n` +
            `3. İki eşitsizlik taraf tarafa toplanır:\n` +
            `$$${lower} < ${p}x - ${q}y < ${upper}$$\n` +
            `4. Bu açık aralıktaki ${askWord} tam sayı $${ans}$ olur.`;

          return {
            id: U.makeId('me_be'),
            topicId,
            templateId: 'me_basit_esitsizlik',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 2) Mutlak değer denklemi: |ax + b| = c veya ||x - a| - b| = c kökler toplamı
        function meMutlakDenklem() {
          const mode = U.pick(['tek_mutlak', 'ic_ice_mutlak']);

          if (mode === 'tek_mutlak') {
            const a = U.randInt(2, 4);
            const hChoices = [-7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7];
            const h = U.pick(hChoices);
            const r = U.randInt(2, 8);
            const b = -a * h;
            const c = a * r;

            const x1 = h + r;
            const x2 = h - r;
            const ans = 2 * h;

            const distractors = [
              h,
              -ans,
              ans + 2,
              ans - 2,
              x1,
              x2,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              {}
            );

            const insideTex = formatLinear(a, b, 'x');
            const stemTex =
              `$$|${insideTex}| = ${c}$$ ` +
              `denklemini sağlayan $x$ değerlerinin toplamı kaçtır?`;

            const solutionTex =
              `1. Mutlak değer tanımı gereği ifade $${c}$ veya $-${c}$ değerine eşit olur:\n` +
              `$$${insideTex} = ${c} \\Rightarrow ${a}x = ${c - b} \\Rightarrow x_1 = ${x1}$$\n` +
              `$$${insideTex} = -${c} \\Rightarrow ${a}x = ${-c - b} \\Rightarrow x_2 = ${x2}$$\n` +
              `2. Köklerin toplamı:\n` +
              `$$x_1 + x_2 = (${x1}) + (${x2}) = ${ans}$$`;

            return {
              id: U.makeId('me_dnk'),
              topicId,
              templateId: 'me_mutlak_denklem',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          } else {
            const aChoices = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7];
            const a = U.pick(aChoices);
            const c = U.randInt(1, 5);
            const b = c + U.randInt(1, 6);

            const s1 = b + c;
            const s2 = b - c;
            const ans = 4 * a;

            const distractors = [
              2 * a,
              -ans,
              ans + 2,
              ans - 2,
              a + b + c,
              2 * a + 2 * b,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              {}
            );

            const innerShift = formatAbsShift(a);
            const stemTex =
              `$$\\big||${innerShift}| - ${b}\\big| = ${c}$$ ` +
              `denklemini sağlayan farklı $x$ gerçel sayılarının toplamı kaçtır?`;

            const solutionTex =
              `1. Dıştaki mutlak değer açılır:\n` +
              `$$|${innerShift}| - ${b} = ${c} \\Rightarrow |${innerShift}| = ${s1}$$\n` +
              `$$|${innerShift}| - ${b} = -${c} \\Rightarrow |${innerShift}| = ${s2}$$\n` +
              `2. Her iki denklemin sağ tarafı pozitif ($${s1} > ${s2} > 0$) olduğundan toplam $4$ farklı kök oluşur:\n` +
              `$|${innerShift}| = ${s1}$ için kökler $${a + s1}$ ve $${a - s1}$ (toplamı $${2 * a}$),\n` +
              `$|${innerShift}| = ${s2}$ için kökler $${a + s2}$ ve $${a - s2}$ (toplamı $${2 * a}$) olur.\n` +
              `3. Tüm köklerin toplamı:\n` +
              `$$${2 * a} + (${2 * a}) = ${ans}$$`;

            return {
              id: U.makeId('me_dnk'),
              topicId,
              templateId: 'me_mutlak_denklem',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }
        },

        // 3) Mutlak değer eşitsizliği: |x - a| <= b (veya < b) kaç farklı tam sayı sağlar?
        function meMutlakEsitsizlik() {
          const aChoices = [-9, -8, -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9];
          const a = U.pick(aChoices);
          const b = U.randInt(3, 14);
          const isInclusive = U.pick([true, false]);

          const leftBound = a - b;
          const rightBound = a + b;
          const ans = isInclusive ? 2 * b + 1 : 2 * b - 1;
          const ineqTex = isInclusive ? '\\le' : '<';

          const distractors = [
            2 * b,
            ans + 2,
            ans - 2,
            ans + 1,
            ans - 1,
            b + 1,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            ans,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const innerShift = formatAbsShift(a);
          const stemTex =
            `$$|${innerShift}| ${ineqTex} ${b}$$ ` +
            `eşitsizliğini sağlayan kaç farklı $x$ tam sayısı vardır?`;

          const firstInt = isInclusive ? leftBound : leftBound + 1;
          const lastInt = isInclusive ? rightBound : rightBound - 1;

          const solutionTex =
            `1. Mutlak değer eşitsizliği iki taraflı eşitsizlik olarak yazılır:\n` +
            `$$-${b} ${ineqTex} ${innerShift} ${ineqTex} ${b}$$\n` +
            `2. Her tarafa $${a}$ eklenerek $x$ yalnız bırakılır:\n` +
            `$$${leftBound} ${ineqTex} x ${ineqTex} ${rightBound}$$\n` +
            `3. Bu aralıktaki en küçük tam sayı $${firstInt}$, en büyük tam sayı $${lastInt}$ olduğundan tam sayı adedi:\n` +
            `$$${lastInt} - (${firstInt}) + 1 = ${ans}$$`;

          return {
            id: U.makeId('me_es'),
            topicId,
            templateId: 'me_mutlak_esitsizlik',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 4) İşaret analiziyle mutlak değer dışına çıkarma (tam sayı sabit sonuç)
        function meIsaretAnalizi() {
          const a = U.randInt(-5, 3);
          const b = a + U.randInt(3, 8);
          const p = a - U.randInt(0, 3);
          const q = b + U.randInt(0, 3);
          const k = U.pick([1, 1, 2, 3]);

          const ans = k * (q - p);
          const expr1 = formatLinear(k, -k * p, 'x');
          const expr2 = formatLinear(k, -k * q, 'x');
          const negExpr2 = formatLinear(-k, k * q, 'x');

          const distractors = [
            q - p,
            k * (b - a),
            ans + 2,
            ans - 2,
            ans + k,
            Math.abs(k * (p + q)) + 1,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            ans,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const stemTex =
            `$${a} < x < ${b}$ olmak üzere, ` +
            `$$|${expr1}| + |${expr2}|$$ ` +
            `ifadesinin eşiti kaçtır?`;

          const solutionTex =
            `1. $${a} < x < ${b}$ aralığında her bir mutlak değerin içinin işareti incelenir:\n` +
            `$x > ${a} \\ge ${p}$ olduğundan $${expr1} > 0$ olur ve dışarı aynen çıkar: $|${expr1}| = ${expr1}$.\n` +
            `2. $x < ${b} \\le ${q}$ olduğundan $${expr2} < 0$ olur ve önüne eksi alarak dışarı çıkar: $|${expr2}| = ${negExpr2}$.\n` +
            `3. İfadeler toplandığında $x$'li terimler sadeleşir:\n` +
            `$$(${expr1}) + (${negExpr2}) = ${ans}$$`;

          return {
            id: U.makeId('me_ia'),
            topicId,
            templateId: 'me_isaret_analizi',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },
      ];

      return {
        id: topicId,
        examId: 'tyt',
        number: 5,
        title: 'Basit Eşitsizlikler & Mutlak Değer',
        subtitle: 'Aralık analizi, mutlak değer denklemleri ve eşitsizlikleri',
        osymWeight: '2-3 Soru',
        lockedPreview: false,
        summary: {
          rules: [
            {
              title: 'Basit Eşitsizlik İşlemleri ve Aralık Oluşturma',
              tex: 'Bir eşitsizliğin her iki tarafı pozitif bir sayı ile çarpıldığında eşitsizlik yön değiştirmez; negatif bir sayı ile çarpıldığında veya bölündüğünde yön değiştirir. Gerçel sayılarda $a < x < b$ ve $c < y < d$ iken $px - qy$ aralığı, önce $px$ ve $-qy$ aralıkları ayrı ayrı bulunup taraf tarafa toplanarak elde edilir.',
            },
            {
              title: 'Mutlak Değerin Tanımı ve İşaret Analizi',
              tex: 'Bir sayının sıfıra olan uzaklığına mutlak değeri denir: $$|u| = \\begin{cases} u, & u \\ge 0 \\\\ -u, & u < 0 \\end{cases}$$ Verilen aralığa göre mutlak değerin içinin işareti belirlenir; içi pozitifse aynen, negatifse önüne eksi alarak dışarı çıkar.',
            },
            {
              title: 'Mutlak Değer Denklemleri',
              tex: '$c > 0$ olmak üzere $|ax + b| = c$ denklemi $ax + b = c$ veya $ax + b = -c$ şeklinde iki ayrı denkleme ayrılır. Bu iki kökün toplamı doğrudan $-\\frac{2b}{a}$ olur.',
            },
            {
              title: 'Mutlak Değer Eşitsizlikleri',
              tex: '$b \\ge 0$ olmak üzere $|x - a| \\le b$ eşitsizliği $-b \\le x - a \\le b$, yani $a - b \\le x \\le a + b$ aralığına denktir. Bu aralıktaki tam sayı adedi $(a + b) - (a - b) + 1 = 2b + 1$ olur.',
            },
          ],
          example: {
            questionTex:
              '$x, y \\in \\mathbb{R}$ olmak üzere, $-2 < x < 5$ ve $1 < y < 4$ olduğuna göre $3x - 2y$ ifadesinin alabileceği en büyük tam sayı değeri kaçtır?',
            stepsTex: [
              '$x$ ve $y$ gerçel sayı olduğu için değer verilmez, istenen ifadenin aralığı oluşturulur. İlk eşitsizlik $3$ ile çarpılır: $$-6 < 3x < 15$$',
              'İkinci eşitsizlik $-2$ ile çarpıldığında eşitsizlik yön değiştirir: $$-8 < -2y < -2$$',
              'Elde edilen iki eşitsizlik taraf tarafa toplanır: $$-14 < 3x - 2y < 13$$ Bu aralıktaki en büyük tam sayı $12$ olur.',
            ],
            answerTex: '$12$',
          },
        },
        templates,
      };
    }

    const topic4 = buildKokluSayilar();
    const topic5 = buildMutlakEsitsizlik();
    return [topic4, topic5];
  },
};


globalThis.__TYT_NEW_6_7__ = {
  createTopics(U) {
    const util = U || {};
    const rng = typeof util.random === 'function' ? () => util.random() : () => Math.random();

    const randInt = typeof util.randInt === 'function'
      ? (min, max) => util.randInt(min, max)
      : (min, max) => Math.floor(rng() * (max - min + 1)) + min;

    const pick = typeof util.pick === 'function'
      ? (arr) => util.pick(arr)
      : (arr) => arr[randInt(0, arr.length - 1)];

    const shuffle = typeof util.shuffle === 'function'
      ? (arr) => util.shuffle(arr)
      : (arr) => {
          const copy = arr.slice();
          for (let i = copy.length - 1; i > 0; i -= 1) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
          }
          return copy;
        };

    let seq = 0;
    function makeId(templateId) {
      seq += 1;
      if (typeof util.uid === 'function') {
        return `${templateId}_${util.uid()}`;
      }
      return `${templateId}_${seq}_${randInt(1000, 9999)}`;
    }

    function buildNumericOptions(correct, candidates, opts) {
      const nonNegative = Boolean(opts && opts.nonNegative);
      const minVal = nonNegative ? 1 : -999999;
      const set = new Set([correct]);
      const pool = Array.isArray(candidates) ? shuffle(candidates) : [];

      for (let i = 0; i < pool.length && set.size < 5; i += 1) {
        const val = Math.round(pool[i]);
        if (Number.isFinite(val) && val !== correct && val >= minVal) {
          set.add(val);
        }
      }

      const step = Math.max(1, Math.min(10, Math.round(Math.abs(correct) * 0.1) || 1));
      let offset = 1;
      while (set.size < 5) {
        const up = correct + offset * step;
        const down = correct - offset * step;
        if (up >= minVal) set.add(up);
        if (set.size < 5 && down >= minVal) set.add(down);
        offset += 1;
      }

      const values = shuffle(Array.from(set).slice(0, 5));
      const correctIndex = values.indexOf(correct);
      const options = values.map((v) => `$${v}$`);
      return { options, correctIndex };
    }

    // -------------------------------------------------------------------------
    // KONU 6: ORAN VE ORANTI
    // -------------------------------------------------------------------------
    const topic6 = {
      id: 'tyt_oran_oranti',
      examId: 'tyt',
      number: 6,
      title: 'Oran ve Orantı',
      subtitle: 'Orantı sabiti, doğru-ters orantı ve aritmetik ortalama',
      osymWeight: '1-2 Soru',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Orantı Sabiti ve Temel Özellik',
            tex: '$\\frac{a}{m} = \\frac{b}{n} = \\frac{c}{p} = k \\implies a = mk,\\; b = nk,\\; c = pk$ olur. Payların toplamının paydaların toplamına oranı yine orantı sabitini verir: $\\frac{a + b + c}{m + n + p} = k$.'
          },
          {
            title: 'Doğru Orantı ve Paylaşım',
            tex: '$x$ ile $y$ doğru orantılı ise $\\frac{x}{y} = k$ sabittir. Bir $T$ miktarı $m, n, p$ sayılarıyla doğru orantılı paylaştırıldığında paylar $mk, nk, pk$ alınarak $(m + n + p)k = T$ denklemi çözülür.'
          },
          {
            title: 'Ters Orantı',
            tex: '$x$ ile $y$ ters orantılı ise $x \\cdot y = k$ sabittir. Aynı kapasitedeki işçi-süre sorularında $\\text{İşçi sayısı} \\times \\text{Süre} = \\text{Sabit}$ eşitliği kullanılır.'
          },
          {
            title: 'Aritmetik Ortalama',
            tex: '$n$ sayının toplamı $T$ ise aritmetik ortalama $M = \\frac{T}{n}$ ve $T = n \\cdot M$ olur. Gruba bir $x$ sayısı eklendiğinde yeni ortalama $M_{\\text{yeni}} = \\frac{n \\cdot M + x}{n + 1}$ biçiminde hesaplanır.'
          }
        ],
        example: {
          questionTex: '$\\frac{a}{2} = \\frac{b}{3} = \\frac{c}{5}$ ve $a + b + c = 80$ olduğuna göre $c - a$ farkı kaçtır?',
          stepsTex: [
            'Orantı sabiti $k$ seçilerek $a = 2k$, $b = 3k$ ve $c = 5k$ yazılır.',
            'Verilen toplamda yerine konursa $2k + 3k + 5k = 80 \\implies 10k = 80 \\implies k = 8$ bulunur.',
            'İstenen fark $c - a = 5k - 2k = 3k = 3 \\cdot 8 = 24$ olarak elde edilir.'
          ],
          answerTex: '$24$'
        }
      },
      templates: [
        // Şablon 1: Orantı sabiti
        function tytOranOrantiT1() {
          const templateId = 'tyt_oran_oranti_t1';
          const triples = [
            [2, 3, 5],
            [2, 4, 5],
            [3, 4, 5],
            [2, 3, 7],
            [3, 5, 7],
            [2, 5, 8],
            [3, 4, 8],
            [4, 5, 6],
            [3, 5, 8],
            [2, 5, 7]
          ];
          const [m, n, p] = pick(triples);
          const k = randInt(3, 14);
          const sumRatio = m + n + p;
          const S = k * sumRatio;
          const a = k * m;
          const b = k * n;
          const c = k * p;
          const askDiff = pick([true, false]);

          const ans = askDiff ? (c - a) : b;
          const targetTex = askDiff ? '$c - a$ farkı' : '$b$ değeri';

          const stemTex = `$\\frac{a}{${m}} = \\frac{b}{${n}} = \\frac{c}{${p}}$ ve $a + b + c = ${S}$ olduğuna göre ${targetTex} kaçtır?`;

          const distractors = askDiff
            ? [b, a, k * (p - n), k * (n - m), ans + k, ans - k, ans + 2]
            : [a, c, c - a, b + k, b - k, k * (m + n), b + 2];

          const { options, correctIndex } = buildNumericOptions(ans, distractors, { nonNegative: true });

          const finalStep = askDiff
            ? `İstenen fark $c - a = ${p}k - ${m}k = ${p - m}k = ${p - m} \\cdot ${k} = ${ans}$ bulunur.`
            : `Buradan $b = ${n}k = ${n} \\cdot ${k} = ${ans}$ bulunur.`;

          const solutionTex = `Orantı sabiti $k$ olsun. Bu durumda $a = ${m}k$, $b = ${n}k$ ve $c = ${p}k$ yazılır. Toplam eşitliğinden $${m}k + ${n}k + ${p}k = ${S} \\implies ${sumRatio}k = ${S} \\implies k = ${k}$ elde edilir. ${finalStep}`;

          return {
            id: makeId(templateId),
            topicId: 'tyt_oran_oranti',
            templateId,
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex
          };
        },

        // Şablon 2: Doğru orantı paylaşımı (nonNegative: true)
        function tytOranOrantiT2() {
          const templateId = 'tyt_oran_oranti_t2';
          const triples = [
            [2, 3, 5],
            [2, 5, 7],
            [3, 4, 5],
            [3, 4, 8],
            [2, 3, 4],
            [3, 5, 7],
            [4, 5, 6],
            [2, 4, 9]
          ];
          const [m, n, p] = pick(triples);
          const displayOrder = shuffle([m, n, p]);
          const k = pick([15, 20, 25, 30, 40, 50, 60, 75, 80, 100, 120]);
          const sumRatio = m + n + p;
          const T = k * sumRatio;
          const ans = k * p;

          const contexts = [
            `Bir yarışmada kazanılan $${T}$ TL para ödülü üç yarışmacıya sırasıyla $${displayOrder[0]}$, $${displayOrder[1]}$ ve $${displayOrder[2]}$ sayılarıyla doğru orantılı olarak paylaştırılıyor. Buna göre en fazla ödül alan yarışmacı kaç TL alır?`,
            `Bir aile bütçesinden ayrılan $${T}$ TL harçlık üç kardeşe yaşları olan $${displayOrder[0]}$, $${displayOrder[1]}$ ve $${displayOrder[2]}$ ile doğru orantılı olarak dağıtılıyor. Buna göre en fazla harçlık alan kardeş kaç TL alır?`,
            `Toplam $${T}$ TL tutarındaki bir prim üç çalışana performans puanları olan $${displayOrder[0]}$, $${displayOrder[1]}$ ve $${displayOrder[2]}$ sayılarıyla doğru orantılı olarak veriliyor. Buna göre en fazla prim alan çalışan kaç TL alır?`
          ];
          const stemTex = pick(contexts);

          const distractors = [
            k * n,
            k * m,
            k * (p + 1),
            k * (p - 1),
            Math.round(T / 3),
            ans + k,
            ans - k
          ];
          const { options, correctIndex } = buildNumericOptions(ans, distractors, { nonNegative: true });

          const solutionTex = `Alınan paylar sırasıyla $${displayOrder[0]}k$, $${displayOrder[1]}k$ ve $${displayOrder[2]}k$ olsun. Toplam tutardan $${displayOrder[0]}k + ${displayOrder[1]}k + ${displayOrder[2]}k = ${T} \\implies ${sumRatio}k = ${T} \\implies k = ${k}$ bulunur. En büyük oran $${p}$ olduğundan en fazla alan kişi $${p}k = ${p} \\cdot ${k} = ${ans}$ TL alır.`;

          return {
            id: makeId(templateId),
            topicId: 'tyt_oran_oranti',
            templateId,
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex
          };
        },

        // Şablon 3: Ters orantı (nonNegative: true)
        function tytOranOrantiT3() {
          const templateId = 'tyt_oran_oranti_t3';
          const setups = [
            { a: 6, t: 12, b: 9, ans: 8 },
            { a: 8, t: 15, b: 12, ans: 10 },
            { a: 10, t: 12, b: 15, ans: 8 },
            { a: 12, t: 10, b: 8, ans: 15 },
            { a: 9, t: 16, b: 12, ans: 12 },
            { a: 6, t: 20, b: 15, ans: 8 },
            { a: 14, t: 9, b: 6, ans: 21 },
            { a: 15, t: 8, b: 10, ans: 12 },
            { a: 18, t: 10, b: 12, ans: 15 },
            { a: 8, t: 21, b: 14, ans: 12 },
            { a: 12, t: 14, b: 21, ans: 8 },
            { a: 16, t: 9, b: 12, ans: 12 },
            { a: 20, t: 9, b: 15, ans: 12 },
            { a: 9, t: 20, b: 12, ans: 15 },
            { a: 10, t: 18, b: 12, ans: 15 },
            { a: 15, t: 12, b: 20, ans: 9 }
          ];
          const { a, t, b, ans } = pick(setups);
          const W = a * t;

          const stemTex = `Aynı çalışma hızına sahip $${a}$ işçi bir işi birlikte $${t}$ günde bitirebilmektedir. Buna göre aynı nitelikteki $${b}$ işçi bu işi birlikte kaç günde bitirir?`;

          const directTrap = Math.max(1, Math.round((t * b) / a));
          const distractors = [directTrap, ans + 2, ans - 2, ans + 3, ans - 1, ans + 1, t];
          const { options, correctIndex } = buildNumericOptions(ans, distractors, { nonNegative: true });

          const solutionTex = `İşçi sayısı ile işin bitme süresi ters orantılıdır. İstenen süre $x$ gün olsun. Bu durumda $${a} \\cdot ${t} = ${b} \\cdot x \\implies ${W} = ${b}x \\implies x = \\frac{${W}}{${b}} = ${ans}$ gün bulunur.`;

          return {
            id: makeId(templateId),
            topicId: 'tyt_oran_oranti',
            templateId,
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex
          };
        },

        // Şablon 4: Aritmetik ortalama
        function tytOranOrantiT4() {
          const templateId = 'tyt_oran_oranti_t4';
          const n = randInt(4, 14);
          const M = randInt(12, 40);
          const d = pick([-4, -3, -2, -1, 1, 2, 3, 4, 5]);
          const newM = M + d;
          const oldSum = n * M;
          const newSum = (n + 1) * newM;
          const ans = newSum - oldSum;

          const stemTex = `Aritmetik ortalaması $${M}$ olan $${n}$ sayıdan oluşan bir veri grubuna hangi sayı eklenirse yeni grubun aritmetik ortalaması $${newM}$ olur?`;

          const distractors = [
            M + n * d,
            M + (n - 1) * d,
            ans + d,
            ans - d,
            ans + 2,
            ans - 2,
            newM
          ];
          const { options, correctIndex } = buildNumericOptions(ans, distractors, { nonNegative: false });

          const solutionTex = `Başlangıçtaki $${n}$ sayının toplamı $T_1 = ${n} \\cdot ${M} = ${oldSum}$ olur. Gruba $x$ sayısı eklendiğinde toplam $${n + 1}$ sayı olacağından yeni toplam $T_2 = ${n + 1} \\cdot ${newM} = ${newSum}$ bulunur. Dolayısıyla eklenen sayı $x = ${newSum} - ${oldSum} = ${ans}$ olarak hesaplanır.`;

          return {
            id: makeId(templateId),
            topicId: 'tyt_oran_oranti',
            templateId,
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex
          };
        }
      ]
    };

    // -------------------------------------------------------------------------
    // KONU 7: SAYI, KESİR VE YAŞ PROBLEMLERİ
    // -------------------------------------------------------------------------
    const topic7 = {
      id: 'tyt_problemler_sayi',
      examId: 'tyt',
      number: 7,
      title: 'Sayı, Kesir ve Yaş Problemleri',
      subtitle: 'Denklem kurma, kalanın kesri ve yeni nesil yaş problemleri',
      osymWeight: '6-7 Soru',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Sayı Problemlerinde İki Durum Eşitleme',
            tex: 'Aynı toplamı ifade eden iki farklı yerleşim tek değişkene bağlı yazılır. Örneğin $s$ sıraya $2$\'şer oturunca $a$ kişi ayakta, $3$\'er oturunca $b$ sıra boş kalıyorsa $2s + a = 3(s - b)$ denklemi kurulur.'
          },
          {
            title: 'Kesir Problemlerinde Kalanın Kesri',
            tex: 'Bir bütünün önce $\\frac{1}{a}$\'i, ardından kalanın $\\frac{1}{b}$\'i kullanıldığında bütünü $a \\cdot b \\cdot x$ seçmek işlemi kolaylaştırır. Geriye kalan miktar $(a - 1)(b - 1)x$ olur.'
          },
          {
            title: 'Yaş Problemlerinde Sabit Yaş Farkı',
            tex: 'İki kişinin yaşları farkı yıllar geçse de değişmez. $t$ yıl sonra her bireyin yaşı $t$ artar; $2$ kişinin yaşları toplamı ise $2t$ kadar artar.'
          },
          {
            title: 'Sınav Puanı ve Denklem Kurma',
            tex: 'Boş soru olmayan $N$ soruluk bir testte doğru sayısı $d$ ise yanlış sayısı $N - d$ olur. Her doğru $+p$, her yanlış $-q$ puan getiriyorsa toplam puan $P = p \\cdot d - q(N - d)$ denklemiyle çözülür.'
          }
        ],
        example: {
          questionTex: 'Bir sınıftaki öğrenciler sıralara $2$\'şer oturduklarında $7$ öğrenci ayakta kalıyor, $3$\'er oturduklarında ise $4$ sıra boş kalıyor. Buna göre sınıfta toplam kaç öğrenci vardır?',
          stepsTex: [
            'Sınıftaki sıra sayısı $s$ olsun. İki durum da aynı öğrenci sayısını verir.',
            'İlk durumda öğrenci sayısı $2s + 7$, ikinci durumda $3(s - 4)$ şeklinde yazılır.',
            'Eşitlikten $2s + 7 = 3s - 12 \\implies s = 19$ sıra bulunur.',
            'Toplam öğrenci sayısı $2 \\cdot 19 + 7 = 45$ olarak hesaplanır.'
          ],
          answerTex: '$45$'
        }
      },
      templates: [
        // Şablon 1: Sayı problemi (sıra yerleşimi - tersine kurulum, nonNegative: true)
        function tytProblemlerSayiT1() {
          const templateId = 'tyt_problemler_sayi_t1';
          const b = randInt(2, 6);
          const s = randInt(3 * b + 3, 3 * b + 12);
          const a = s - 3 * b;
          const ans = 3 * (s - b);

          const venues = [
            `Bir okulun etüt salonundaki öğrenciler sıralara $2$'şer oturduklarında $${a}$ öğrenci ayakta kalıyor. Öğrenciler sıralara $3$'er oturduklarında ise $${b}$ sıra tamamen boş kalıyor. Buna göre bu salonda toplam kaç öğrenci vardır?`,
            `Bir kültür merkezindeki tiyatro atölyesine katılan öğrenciler banklara $2$'şer oturunca $${a}$ öğrenci ayakta kalıyor, $3$'er oturunca ise $${b}$ bank boş kalıyor. Buna göre atölyeye katılan toplam öğrenci sayısı kaçtır?`,
            `Bir sınıf gezisinde öğrenciler otobüsteki koltuk sıralarına $2$'şer oturduklarında $${a}$ öğrenci ayakta kalıyor, $3$'er oturduklarında ise $${b}$ sıra boş kalıyor. Buna göre geziye katılan toplam öğrenci sayısı kaçtır?`
          ];
          const stemTex = pick(venues);

          const distractors = [s, ans + 3, ans - 3, ans + 2, ans - 2, 2 * s, 3 * s];
          const { options, correctIndex } = buildNumericOptions(ans, distractors, { nonNegative: true });

          const solutionTex = `Toplam sıra sayısı $s$ olsun. İki yerleşim de aynı öğrenci sayısını verir: $2s + ${a} = 3(s - ${b})$. Denklem düzenlenirse $2s + ${a} = 3s - ${3 * b} \\implies s = ${s}$ sıra bulunur. Öğrenci sayısı $2 \\cdot ${s} + ${a} = ${ans}$ olarak elde edilir.`;

          return {
            id: makeId(templateId),
            topicId: 'tyt_problemler_sayi',
            templateId,
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex
          };
        },

        // Şablon 2: Kesir problemi (kalanın kesri - tersine kurulum, nonNegative: true)
        function tytProblemlerSayiT2() {
          const templateId = 'tyt_problemler_sayi_t2';
          const pairs = [
            [3, 4],
            [3, 5],
            [4, 5],
            [4, 3],
            [5, 3],
            [5, 4],
            [3, 7],
            [4, 7],
            [5, 6],
            [6, 5]
          ];
          const [a, b] = pick(pairs);
          const mult = randInt(2, 9);
          const total = a * b * mult;
          const afterFirst = (a - 1) * b * mult;
          const R = (a - 1) * (b - 1) * mult;
          const ans = total;

          const scenarios = [
            {
              stem: `Tamamen dolu bir yakıt deposundaki benzinin önce $\\frac{1}{${a}}$'i, sonra kalan benzinin $\\frac{1}{${b}}$'i harcanıyor. Depoda geriye $${R}$ litre benzin kaldığına göre deponun tamamı kaç litre benzin alır?`,
              unit: 'litre'
            },
            {
              stem: `Bir bisikletli iki şehir arasındaki yolun önce $\\frac{1}{${a}}$'ini, mola verdikten sonra ise kalan yolun $\\frac{1}{${b}}$'ini gidiyor. Geriye gitmesi gereken $${R}$ km yol kaldığına göre yolun tamamı kaç km'dir?`,
              unit: 'km'
            },
            {
              stem: `Bir sulama deposundaki suyun sabah $\\frac{1}{${a}}$'i, öğleden sonra ise kalan suyun $\\frac{1}{${b}}$'i kullanılıyor. Depoda geriye $${R}$ litre su kaldığına göre başlangıçta depoda kaç litre su vardır?`,
              unit: 'litre'
            }
          ];
          const sc = pick(scenarios);

          const distractors = [
            afterFirst,
            ans + a * mult,
            ans - b * mult,
            R * a,
            R * b,
            ans + mult * 3,
            ans - mult * 3
          ];
          const { options, correctIndex } = buildNumericOptions(ans, distractors, { nonNegative: true });

          const solutionTex = `Tamamı $${a * b}x$ seçilsin. İlk aşamada $\\frac{1}{${a}} \\cdot ${a * b}x = ${b}x$ harcanır ve geriye $${(a - 1) * b}x$ kalır. İkinci aşamada kalanın $\\frac{1}{${b}}$'i yani $${a - 1}x$ harcanır; geriye $${(a - 1) * (b - 1)}x$ kalır. Buradan $${(a - 1) * (b - 1)}x = ${R} \\implies x = ${mult}$ bulunur. Dolayısıyla tamamı $${a * b} \\cdot ${mult} = ${ans}$ ${sc.unit} olur.`;

          return {
            id: makeId(templateId),
            topicId: 'tyt_problemler_sayi',
            templateId,
            answerType: 'numeric',
            stemTex: sc.stem,
            options,
            correctIndex,
            solutionTex
          };
        },

        // Şablon 3: Yaş problemi (tersine kurulum, nonNegative: true)
        function tytProblemlerSayiT3() {
          const templateId = 'tyt_problemler_sayi_t3';
          const k = pick([2, 3, 4]);
          let cFut;
          if (k === 2) cFut = randInt(16, 24);
          else if (k === 3) cFut = randInt(11, 17);
          else cFut = randInt(9, 13);

          const pFut = k * cFut;
          const t = randInt(2, Math.min(8, cFut - 4));
          const c0 = cFut - t;
          const p0 = pFut - t;
          const S = c0 + p0;
          const ans = c0;

          const pairLabel = pick([
            { pair: 'Bir anne ile kızının', big: 'annenin', small: 'kızının', ask: 'kızın' },
            { pair: 'Bir baba ile oğlunun', big: 'babanın', small: 'oğlunun', ask: 'oğlun' }
          ]);

          const stemTex = `${pairLabel.pair} bugünkü yaşları toplamı $${S}$'dir. $${t}$ yıl sonra ${pairLabel.big} yaşı ${pairLabel.small} yaşının $${k}$ katı olacağına göre ${pairLabel.ask} bugünkü yaşı kaçtır?`;

          const distractors = [cFut, ans + 1, ans - 1, ans + 2, ans - 2, ans + t + 1, Math.max(1, ans - 3)];
          const { options, correctIndex } = buildNumericOptions(ans, distractors, { nonNegative: true });

          const futureSum = S + 2 * t;
          const solutionTex = `Küçüğün bugünkü yaşı $x$ olsun. $${t}$ yıl sonra iki kişinin yaşları toplamı $2 \\cdot ${t} = ${2 * t}$ artarak $${S} + ${2 * t} = ${futureSum}$ olur. $${t}$ yıl sonra küçüğün yaşı $x + ${t}$, büyüğün yaşı $${k}(x + ${t})$ olacağından $(x + ${t}) + ${k}(x + ${t}) = ${futureSum} \\implies ${k + 1}(x + ${t}) = ${futureSum} \\implies x + ${t} = ${cFut} \\implies x = ${ans}$ bulunur.`;

          return {
            id: makeId(templateId),
            topicId: 'tyt_problemler_sayi',
            templateId,
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex
          };
        },

        // Şablon 4: Denklem kurma (test neti / puan, nonNegative: true)
        function tytProblemlerSayiT4() {
          const templateId = 'tyt_problemler_sayi_t4';
          const N = pick([20, 25, 30, 40, 50]);
          const [p, q] = pick([
            [4, 1],
            [5, 1],
            [5, 2],
            [3, 1],
            [4, 2]
          ]);
          const minCorrect = Math.max(Math.ceil((q * N) / (p + q)) + 2, Math.floor(N * 0.45));
          const maxCorrect = N - 3;
          const d = randInt(minCorrect, maxCorrect);
          const y = N - d;
          const P = p * d - q * y;
          const ans = d;

          const examNames = [
            'Bir deneme sınavındaki',
            'Bir bursluluk sınavındaki',
            'Bir genel kültür yarışmasındaki'
          ];
          const stemTex = `${pick(examNames)} $${N}$ sorunun her doğru cevabına $+${p}$ puan verilmekte, her yanlış cevabından ise $${q}$ puan silinmektedir. Sınavdaki tüm soruları işaretleyerek toplam $${P}$ puan alan bir öğrenci kaç soruyu doğru cevaplamıştır?`;

          const naiveTrap = Math.max(1, Math.round(P / p));
          const distractors = [y, naiveTrap, ans + 1, ans - 1, ans + 2, ans - 2, ans + 3];
          const { options, correctIndex } = buildNumericOptions(ans, distractors, { nonNegative: true });

          const rhs = P + q * N;
          const solutionTex = `Öğrencinin doğru sayısı $d$ olsun. Boş bırakılan soru olmadığından yanlış sayısı $${N} - d$ olur. Toplam puan denkleminden $${p}d - ${q}(${N} - d) = ${P} \\implies ${p}d - ${q * N} + ${q}d = ${P} \\implies ${p + q}d = ${rhs} \\implies d = ${ans}$ bulunur.`;

          return {
            id: makeId(templateId),
            topicId: 'tyt_problemler_sayi',
            templateId,
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex
          };
        }
      ]
    };

    return [topic6, topic7];
  }
};


'use strict';

globalThis.__TYT_NEW_8_9__ = {
  createTopics(U) {
    function buildYuzdeHareket() {
      const topicId = 'tyt_yuzde_hareket';

      const templates = [
        // 1) Kâr-Zarar: Etiket fiyatı ve indirimli satış fiyatı (numeric, nonNegative)
        function yhKarZarar() {
          const m = U.randInt(2, 12);
          const cost = m * 100;
          const profitPct = U.pick([20, 30, 40, 50, 60, 80]);
          const discountPct = U.pick([10, 20, 30, 40, 50]);

          const labelPrice = (cost * (100 + profitPct)) / 100;
          const salePrice = (labelPrice * (100 - discountPct)) / 100;

          const naiveNet = Math.round((cost * (100 + profitPct - discountPct)) / 100);
          const discountOnly = (cost * (100 - discountPct)) / 100;
          const distractors = [
            naiveNet,
            labelPrice,
            discountOnly,
            salePrice + m * 10,
            salePrice - m * 10,
            salePrice + m * 5,
            salePrice + 20,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            salePrice,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const item = U.pick(['gömlek', 'ayakkabı', 'çanta', 'mont', 'saat', 'kazak']);
          const stemTex =
            `Maliyeti $${cost}$ TL olan bir ${item} $\\%${profitPct}$ kârla etiketleniyor. ` +
            `Ardından etiket fiyatı üzerinden $\\%${discountPct}$ indirim yapıldığında ` +
            `bu ürünün satış fiyatı kaç TL olur?`;

          const solutionTex =
            `1. Maliyete $\\%${profitPct}$ kâr eklenerek etiket fiyatı bulunur:\n` +
            `$$\\text{Etiket Fiyatı} = ${cost} \\cdot \\frac{${100 + profitPct}}{100} = ${labelPrice}\\text{ TL}$$\n` +
            `2. Etiket fiyatı üzerinden $\\%${discountPct}$ indirim uygulanır:\n` +
            `$$\\text{Satış Fiyatı} = ${labelPrice} \\cdot \\frac{${100 - discountPct}}{100} = ${salePrice}\\text{ TL}$$`;

          return {
            id: U.makeId('yh_kz'),
            topicId,
            templateId: 'yh_kar_zarar',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 2) Art arda zam ve indirim sonrası net yüzde değişim (numeric, nonNegative)
        function yhArtArdaDegisim() {
          const a = U.pick([10, 20, 30, 40, 50, 60]);
          const b = U.pick([10, 20, 30, 40, 50]);

          const afterRaise = 100 + a;
          const finalVal = (afterRaise * (100 - b)) / 100;
          const netDiff = finalVal - 100;
          const isIncrease = netDiff > 0;
          const ans = Math.abs(netDiff);

          const naiveDiff = Math.abs(a - b);
          const productTerm = (a * b) / 100;
          const distractors = [
            naiveDiff,
            productTerm,
            ans + 2,
            ans + 4,
            ans + 6,
            ans - 2,
            a + b,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            ans,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const changeWord = isIncrease ? 'artmıştır' : 'azalmıştır';
          const changeNoun = isIncrease ? 'artış' : 'azalış';

          const stemTex =
            `Bir ürünün fiyatına önce $\\%${a}$ zam yapılıyor, ardından oluşan yeni fiyat üzerinden ` +
            `$\\%${b}$ indirim uygulanıyor. Buna göre ürünün son fiyatı başlangıç fiyatına göre ` +
            `net yüzde kaç ${changeWord}?`;

          const solutionTex =
            `1. Ürünün başlangıç fiyatını $100$ TL kabul edelim.\n` +
            `2. $\\%${a}$ zam sonrası fiyat $100 + ${a} = ${afterRaise}$ TL olur.\n` +
            `3. Yeni fiyat üzerinden $\\%${b}$ indirim yapıldığında son fiyat:\n` +
            `$$${afterRaise} \\cdot \\frac{${100 - b}}{100} = ${finalVal}\\text{ TL}$$\n` +
            `4. Başlangıçtaki $100$ TL ile karşılaştırıldığında net $\\%${ans}$ ${changeNoun} gerçekleşir.`;

          return {
            id: U.makeId('yh_aa'),
            topicId,
            templateId: 'yh_art_arda_degisim',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 3) Zıt yönlü karşılaşma problemi (numeric, nonNegative)
        function yhZitYonKarsilasma() {
          const t = U.randInt(2, 8);
          const v1 = U.pick([45, 50, 55, 60, 65, 70, 75, 80, 85, 90]);
          const v2Pool = [35, 40, 45, 50, 55, 60, 65, 70, 75, 80].filter((v) => v !== v1);
          const v2 = U.pick(v2Pool);
          const vSum = v1 + v2;
          const dist = vSum * t;

          const distractors = [
            t + 1,
            t - 1,
            t + 2,
            t + 3,
            t - 2,
            t + 4,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            t,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const stemTex =
            `Aralarında $${dist}$ km mesafe bulunan $A$ ve $B$ kentlerinden iki araç aynı anda ` +
            `birbirine doğru saatte $${v1}$ km ve $${v2}$ km hızlarla hareket ediyor. ` +
            `Buna göre bu iki araç kaç saat sonra karşılaşır?`;

          const solutionTex =
            `1. Zıt yönde birbirine doğru hareket eden araçların hızları toplanır:\n` +
            `$$v_1 + v_2 = ${v1} + ${v2} = ${vSum}\\text{ km/sa}$$\n` +
            `2. Karşılaşma süresi $D = (v_1 + v_2) \\cdot t$ bağıntısından bulunur:\n` +
            `$$t = \\frac{${dist}}{${vSum}} = ${t}\\text{ saat}$$`;

          return {
            id: U.makeId('yh_zk'),
            topicId,
            templateId: 'yh_zit_yon_karsilasma',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 4) Aynı yönlü yakalama problemi (numeric, nonNegative)
        function yhAyniYonYakalama() {
          const t = U.randInt(2, 9);
          const v2 = U.pick([40, 45, 50, 55, 60, 65, 70]);
          const vDiff = U.pick([15, 20, 25, 30, 35, 40]);
          const v1 = v2 + vDiff;
          const dist = vDiff * t;

          const distractors = [
            t + 1,
            t - 1,
            t + 2,
            t + 3,
            t - 2,
            t + 4,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            t,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const stemTex =
            `Aralarında $${dist}$ km mesafe bulunan $A$ ve $B$ noktalarından iki araç aynı anda ` +
            `aynı yöne doğru hareket ediyor. Arkadaki aracın hızı saatte $${v1}$ km, öndeki aracın hızı ` +
            `saatte $${v2}$ km olduğuna göre, hızlı olan araç yavaş olanı kaç saat sonra yakalar?`;

          const solutionTex =
            `1. Aynı yöne hareket eden araçlarda hızların farkı alınır:\n` +
            `$$v_1 - v_2 = ${v1} - ${v2} = ${vDiff}\\text{ km/sa}$$\n` +
            `2. Yakalama süresi $D = (v_1 - v_2) \\cdot t$ formülüyle hesaplanır:\n` +
            `$$t = \\frac{${dist}}{${vDiff}} = ${t}\\text{ saat}$$`;

          return {
            id: U.makeId('yh_ay'),
            topicId,
            templateId: 'yh_ayni_yon_yakalama',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },
      ];

      return {
        id: topicId,
        examId: 'tyt',
        number: 8,
        title: 'Yüzde, Kâr-Zarar & Hareket',
        subtitle: 'Etiket fiyatı, art arda indirim, karşılaşma ve ortalama hız',
        osymWeight: '4-5 Soru',
        lockedPreview: false,
        summary: {
          rules: [
            {
              title: 'Yüzde Çarpanı',
              tex: 'Bir $A$ sayısının $\\%p$ fazlası $A \\cdot \\frac{100 + p}{100}$, $\\%p$ eksiği ise $A \\cdot \\frac{100 - p}{100}$ şeklinde tek adımda yazılır.',
            },
            {
              title: 'Maliyet, Etiket ve Satış Fiyatı',
              tex: 'Maliyeti $M$ olan ürün $\\%k$ kârla etiketlenip etiket fiyatı üzerinden $\\%d$ indirimle satılırsa satış fiyatı $$S = M \\cdot \\frac{100 + k}{100} \\cdot \\frac{100 - d}{100}$$ olur.',
            },
            {
              title: 'Art Arda Zam ve İndirim',
              tex: 'Önce $\\%a$ zam, ardından yeni fiyat üzerinden $\\%b$ indirim uygulandığında net yüzde değişim $$a - b - \\frac{a \\cdot b}{100}$$ bağıntısıyla bulunur; $100$ TL üzerinden ilerlemek işlem hatasını önler.',
            },
            {
              title: 'Karşılaşma, Yakalama ve Ortalama Hız',
              tex: 'Zıt yönlü karşılaşmada $D = (v_1 + v_2) \\cdot t$, aynı yönlü yakalamada ($v_1 > v_2$) $D = (v_1 - v_2) \\cdot t$ geçerlidir. Ortalama hız daima $$v_{\\text{ort}} = \\frac{\\text{Toplam Yol}}{\\text{Toplam Zaman}}$$ oranına eşittir.',
            },
          ],
          example: {
            questionTex:
              'Maliyeti $400$ TL olan bir ceket $\\%30$ kârla etiketleniyor. Etiket fiyatı üzerinden $\\%20$ indirim yapıldığında ceketin satış fiyatı kaç TL olur?',
            stepsTex: [
              'Maliyete $\\%30$ kâr eklenerek etiket fiyatı bulunur: $$400 \\cdot \\frac{130}{100} = 520\\text{ TL}$$',
              'Etiket fiyatı üzerinden $\\%20$ indirim uygulanır: $$520 \\cdot \\frac{80}{100} = 416\\text{ TL}$$',
              'Böylece ceketin indirimli satış fiyatı $416$ TL olarak bulunur.',
            ],
            answerTex: '$416$',
          },
        },
        templates,
      };
    }

    function buildMantikKume() {
      const topicId = 'tyt_mantik_kume';

      const templates = [
        // 1) Bileşik önermeler ve doğruluk değeri (categorical)
        function mkMantikBilesik() {
          const premise = U.pick([
            {
              tex: '$(p \\Rightarrow q) \\equiv 0$',
              p: true,
              q: false,
              excludeTex: '$p \\Rightarrow q$',
              reason: '$p \\Rightarrow q \\equiv 0$ olabilmesi için yalnızca $p \\equiv 1$ ve $q \\equiv 0$ olmalıdır.',
            },
            {
              tex: '$(p \\lor q) \\equiv 0$',
              p: false,
              q: false,
              excludeTex: '$p \\lor q$',
              reason: '$p \\lor q \\equiv 0$ olabilmesi için hem $p \\equiv 0$ hem de $q \\equiv 0$ olmalıdır.',
            },
            {
              tex: '$(p\' \\Rightarrow q) \\equiv 0$',
              p: false,
              q: false,
              excludeTex: '$p\' \\Rightarrow q$',
              reason: '$p\' \\Rightarrow q \\equiv 0$ için $p\' \\equiv 1$ (yani $p \\equiv 0$) ve $q \\equiv 0$ olmalıdır.',
            },
            {
              tex: '$(p \\land q\') \\equiv 1$',
              p: true,
              q: false,
              excludeTex: '$p \\land q\'$',
              reason: '$p \\land q\' \\equiv 1$ için $p \\equiv 1$ ve $q\' \\equiv 1$ (yani $q \\equiv 0$) olmalıdır.',
            },
          ]);

          const p = premise.p;
          const q = premise.q;
          const targetBool = U.pick([true, false]);
          const targetVal = targetBool ? '1' : '0';

          const pool = [
            { tex: '$p \\land q$', val: p && q },
            { tex: '$p \\lor q$', val: p || q },
            { tex: '$p\' \\land q$', val: !p && q },
            { tex: '$p \\land q\'$', val: p && !q },
            { tex: '$p\' \\land q\'$', val: !p && !q },
            { tex: '$p\' \\lor q$', val: !p || q },
            { tex: '$p \\lor q\'$', val: p || !q },
            { tex: '$p\' \\lor q\'$', val: !p || !q },
            { tex: '$p \\Rightarrow q$', val: !p || q },
            { tex: '$q \\Rightarrow p$', val: !q || p },
            { tex: '$p\' \\Rightarrow q$', val: p || q },
            { tex: '$p \\Rightarrow q\'$', val: !p || !q },
            { tex: '$p \\Leftrightarrow q$', val: p === q },
            { tex: '$p\' \\Leftrightarrow q$', val: !p === q },
          ].filter((item) => item.tex !== premise.excludeTex);

          const matching = pool.filter((item) => item.val === targetBool);
          const nonMatching = pool.filter((item) => item.val !== targetBool);

          const chosen = U.pick(matching);
          const distractors = U.shuffle(nonMatching)
            .slice(0, 4)
            .map((item) => item.tex);

          const { options, correctIndex } = U.buildCategoricalOptions(
            chosen.tex,
            distractors
          );

          const pNum = p ? 1 : 0;
          const qNum = q ? 1 : 0;
          const stemTex =
            `${premise.tex} olduğuna göre, aşağıdaki bileşik önermelerden hangisinin ` +
            `doğruluk değeri $${targetVal}$'dir?`;

          const solutionTex =
            `1. ${premise.reason}\n` +
            `2. $p \\equiv ${pNum}$ ve $q \\equiv ${qNum}$ değerleri seçeneklerde yerine yazılır.\n` +
            `3. Bu değerler için ${chosen.tex} önermesinin doğruluk değeri $${targetVal}$ bulunur.`;

          return {
            id: U.makeId('mk_mn'),
            topicId,
            templateId: 'mk_mantik_bilesik',
            answerType: 'categorical',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 2) Venn Şeması: Dil bilen öğrenciler sınıf problemi (numeric, nonNegative)
        function mkVennSemasi() {
          const langPair = U.pick([
            ['İngilizce', 'Almanca', 'İ', 'A'],
            ['İngilizce', 'Fransızca', 'İ', 'F'],
            ['Almanca', 'İspanyolca', 'A', 'İ'],
          ]);
          const [lang1, lang2, sym1, sym2] = langPair;

          const both = U.randInt(4, 14);
          const only1 = U.randInt(6, 18);
          const only2 = U.randInt(6, 18);
          const neither = U.pick([0, 0, 3, 4, 5, 6]);

          const n1 = only1 + both;
          const n2 = only2 + both;
          const union = only1 + only2 + both;
          const total = union + neither;

          const askBoth = U.pick([true, false]);

          if (askBoth) {
            const ans = both;
            const distractors = [
              both + 2,
              both - 2,
              both + 3,
              Math.abs(n1 - n2),
              only1,
              only2,
              neither > 0 ? both + neither : both + 4,
            ];
            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 1, nonNegative: true }
            );

            const extraClause =
              neither === 0
                ? 'Her öğrenci bu iki dilden en az birini bildiğine göre'
                : `Bu iki dilden hiçbirini bilmeyen $${neither}$ öğrenci olduğuna göre`;

            const stemTex =
              `$${total}$ kişilik bir sınıfta $${n1}$ öğrenci ${lang1}, $${n2}$ öğrenci ${lang2} bilmektedir. ` +
              `${extraClause}, her iki dili de bilen kaç öğrenci vardır?`;

            const stepUnion =
              neither === 0
                ? `1. Her öğrenci en az bir dil bildiğinden $s(${sym1} \\cup ${sym2}) = ${union}$ olur.`
                : `1. Hiçbirini bilmeyen $${neither}$ öğrenci çıkarılınca $s(${sym1} \\cup ${sym2}) = ${total} - ${neither} = ${union}$ olur.`;

            const solutionTex =
              `${stepUnion}\n` +
              `2. Birleşim formülü $s(${sym1} \\cup ${sym2}) = s(${sym1}) + s(${sym2}) - s(${sym1} \\cap ${sym2})$ uygulanır:\n` +
              `$$${union} = ${n1} + ${n2} - s(${sym1} \\cap ${sym2}) \\implies s(${sym1} \\cap ${sym2}) = ${n1 + n2} - ${union} = ${ans}$$`;

            return {
              id: U.makeId('mk_vn'),
              topicId,
              templateId: 'mk_venn_semasi',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }

          const ans = total;
          const distractors = [
            n1 + n2,
            n1 + n2 + neither,
            total + both,
            total - 2,
            total + 2,
            union - both,
          ];
          const { options, correctIndex } = U.buildNumericOptions(
            ans,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const extraClause =
            neither === 0
              ? 'her öğrenci bu iki dilden en az birini bilmektedir'
              : `bu iki dilden hiçbirini bilmeyen $${neither}$ öğrenci vardır`;

          const stemTex =
            `Bir sınıfta $${n1}$ öğrenci ${lang1}, $${n2}$ öğrenci ${lang2}, $${both}$ öğrenci ise her iki dili de bilmektedir. ` +
            `Sınıfta ${extraClause}. Buna göre bu sınıfın mevcudu kaçtır?`;

          const stepFinal =
            neither === 0
              ? `2. Her öğrenci en az bir dil bildiğinden sınıf mevcudu $${union}$ olur.`
              : `2. Hiçbirini bilmeyen $${neither}$ öğrenci de eklenince sınıf mevcudu $${union} + ${neither} = ${total}$ olur.`;

          const solutionTex =
            `1. En az bir dil bilen öğrenci sayısı:\n` +
            `$$s(${sym1} \\cup ${sym2}) = ${n1} + ${n2} - ${both} = ${union}$$\n` +
            `${stepFinal}`;

          return {
            id: U.makeId('mk_vn'),
            topicId,
            templateId: 'mk_venn_semasi',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 3) Alt Küme: Belirli elemanı içeren/içermeyen alt küme sayısı (numeric, nonNegative)
        function mkAltKume() {
          const n = U.randInt(5, 9);
          const allElems = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'k'];
          const elems = allElems.slice(0, n);
          const setTex = `A = \\{${elems.join(', ')}\\}`;
          const e1 = elems[0];
          const e2 = elems[1];

          const mode = U.pick(['include1', 'exclude1', 'inc1exc2', 'incBoth']);
          let exp;
          let condText;
          let reasonText;

          if (mode === 'include1') {
            exp = n - 1;
            condText = `$${e1}$ elemanı bulunur`;
            reasonText = `$${e1}$ elemanının bulunması kesin olduğundan geriye kalan $${n} - 1 = ${exp}$ elemanla alt kümeler oluşturulur`;
          } else if (mode === 'exclude1') {
            exp = n - 1;
            condText = `$${e1}$ elemanı bulunmaz`;
            reasonText = `$${e1}$ elemanı kümeden atıldığında geriye kalan $${n} - 1 = ${exp}$ elemanla alt kümeler oluşturulur`;
          } else if (mode === 'inc1exc2') {
            exp = n - 2;
            condText = `$${e1}$ elemanı bulunur fakat $${e2}$ elemanı bulunmaz`;
            reasonText = `$${e1}$ ve $${e2}$ elemanlarının durumu belli olduğundan geriye kalan $${n} - 2 = ${exp}$ elemanla alt kümeler oluşturulur`;
          } else {
            exp = n - 2;
            condText = `$${e1}$ ve $${e2}$ elemanları birlikte bulunur`;
            reasonText = `$${e1}$ ve $${e2}$ elemanları kesin bulunacağından geriye kalan $${n} - 2 = ${exp}$ elemanla alt kümeler oluşturulur`;
          }

          const ans = 2 ** exp;
          const distractors = [
            2 ** n,
            2 ** (n - 1),
            2 ** (n - 2),
            2 ** Math.max(1, n - 3),
            2 ** n - 1,
            ans - 1,
            ans + 4,
            2 * exp,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            ans,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const stemTex =
            `$${setTex}$ kümesinin alt kümelerinin kaç tanesinde ${condText}?`;

          const solutionTex =
            `1. $A$ kümesinin eleman sayısı $s(A) = ${n}$'dir.\n` +
            `2. ${reasonText}.\n` +
            `3. İstenen koşulu sağlayan alt küme sayısı:\n` +
            `$$2^{${exp}} = ${ans}$$`;

          return {
            id: U.makeId('mk_ak'),
            topicId,
            templateId: 'mk_alt_kume',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },

        // 4) Basit Olasılık ve Sayma (numeric, nonNegative)
        function mkSaymaOlasilik() {
          const variant = U.pick(['bag', 'dice']);

          if (variant === 'bag') {
            const subMode = U.pick(['oneEach', 'sameColor']);
            if (subMode === 'oneEach') {
              const r = U.randInt(4, 10);
              const b = U.randInt(4, 10);
              const ans = r * b;
              const distractors = [
                r + b,
                2 * (r + b),
                ans + r,
                ans - b,
                ans + 2,
                (r * (r - 1)) / 2 + (b * (b - 1)) / 2,
              ];

              const { options, correctIndex } = U.buildNumericOptions(
                ans,
                distractors,
                { minVal: 1, nonNegative: true }
              );

              const stemTex =
                `Bir torbada birbirinden farklı $${r}$ kırmızı ve $${b}$ mavi top bulunmaktadır. ` +
                `Bu torbadan $1$ kırmızı ve $1$ mavi top kaç farklı şekilde seçilebilir?`;

              const solutionTex =
                `1. Kırmızı toplar arasından $1$ top $${r}$ farklı şekilde, mavi toplar arasından $1$ top $${b}$ farklı şekilde seçilir.\n` +
                `2. Çarpma yoluyla sayma kuralı uygulanır:\n` +
                `$$${r} \\cdot ${b} = ${ans}$$`;

              return {
                id: U.makeId('mk_so'),
                topicId,
                templateId: 'mk_sayma_olasilik',
                answerType: 'numeric',
                stemTex,
                options,
                correctIndex,
                solutionTex,
              };
            }

            const r = U.randInt(4, 8);
            const b = U.randInt(4, 8);
            const cR = (r * (r - 1)) / 2;
            const cB = (b * (b - 1)) / 2;
            const ans = cR + cB;

            const distractors = [
              r * b,
              cR * cB,
              ans + 2,
              ans - 2,
              ((r + b) * (r + b - 1)) / 2,
              r + b,
            ];

            const { options, correctIndex } = U.buildNumericOptions(
              ans,
              distractors,
              { minVal: 1, nonNegative: true }
            );

            const stemTex =
              `Bir torbada birbirinden farklı $${r}$ kırmızı ve $${b}$ mavi top bulunmaktadır. ` +
              `Bu torbadan aynı renkte $2$ top kaç farklı şekilde seçilebilir?`;

            const solutionTex =
              `1. İki kırmızı top $\\binom{${r}}{2} = \\frac{${r} \\cdot ${r - 1}}{2} = ${cR}$ farklı şekilde seçilir.\n` +
              `2. İki mavi top $\\binom{${b}}{2} = \\frac{${b} \\cdot ${b - 1}}{2} = ${cB}$ farklı şekilde seçilir.\n` +
              `3. Ayrık durumlar toplama yoluyla birleştirilir:\n` +
              `$$${cR} + ${cB} = ${ans}$$`;

            return {
              id: U.makeId('mk_so'),
              topicId,
              templateId: 'mk_sayma_olasilik',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          }

          // İki zar atıldığında toplamı S gelen durum sayısı
          const targetSum = U.randInt(4, 10);
          const pairs = [];
          for (let i = 1; i <= 6; i++) {
            const j = targetSum - i;
            if (j >= 1 && j <= 6) {
              pairs.push(`(${i}, ${j})`);
            }
          }
          const ans = pairs.length;
          const distractors = [
            ans + 1,
            ans - 1,
            ans + 2,
            ans + 3,
            Math.max(1, ans - 2),
            targetSum,
          ];

          const { options, correctIndex } = U.buildNumericOptions(
            ans,
            distractors,
            { minVal: 1, nonNegative: true }
          );

          const stemTex =
            `İki hilesiz zar aynı anda atıldığında üst yüze gelen sayıların toplamının ` +
            `$${targetSum}$ olduğu kaç farklı durum vardır?`;

          const solutionTex =
            `1. Toplamı $${targetSum}$ olan sıralı ikililer yazılır:\n` +
            `$$\\{${pairs.join(', ')}\\}$$\n` +
            `2. Buna göre istenen koşulu sağlayan toplam $${ans}$ farklı durum vardır.`;

          return {
            id: U.makeId('mk_so'),
            topicId,
            templateId: 'mk_sayma_olasilik',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex,
          };
        },
      ];

      return {
        id: topicId,
        examId: 'tyt',
        number: 9,
        title: 'Mantık, Kümeler & Olasılık',
        subtitle: 'Bileşik önermeler, Venn şeması, alt küme ve basit olasılık',
        osymWeight: '3-4 Soru',
        lockedPreview: false,
        summary: {
          rules: [
            {
              title: 'İse ve Veya Bağlaçları',
              tex: '$p \\Rightarrow q \\equiv 0$ yalnızca $p \\equiv 1$ ve $q \\equiv 0$ iken gerçekleşir. Ayrıca $p \\Rightarrow q \\equiv p\' \\lor q$ ve $p \\lor q \\equiv 0 \\iff p \\equiv 0, \\, q \\equiv 0$ denklikleri temel çözüm anahtarıdır.',
            },
            {
              title: 'Birleşim ve Venn Şeması',
              tex: 'İki kümenin birleşiminin eleman sayısı $$s(A \\cup B) = s(A) + s(B) - s(A \\cap B)$$ formülüyle hesaplanır. Evrensel kümede dışarıda eleman varsa $s(E) = s(A \\cup B) + s((A \\cup B)\')$ olur.',
            },
            {
              title: 'Koşullu Alt Küme Sayısı',
              tex: '$n$ elemanlı bir kümenin $2^n$ alt kümesi vardır. Belirli $k$ elemanın alt kümede bulunması veya bulunmaması şartı verildiğinde bu elemanlar ayrılır ve sonuç $2^{n - k}$ olarak bulunur.',
            },
            {
              title: 'Sayma Kuralları ve Basit Olasılık',
              tex: 'Ayrık seçimler toplanır, art arda yapılan bağımsız seçimler çarpılır. Eş olası örnek uzayda bir $A$ olayının olasılığı $$P(A) = \\frac{s(A)}{s(E)}$$ ile bulunur.',
            },
          ],
          example: {
            questionTex:
              'Bir sınıftaki $32$ öğrencinin $19$\'u İngilizce, $18$\'i Almanca bilmekte ve her öğrenci bu iki dilden en az birini bilmektedir. Buna göre her iki dili de bilen kaç öğrenci vardır?',
            stepsTex: [
              'Her öğrenci en az bir dil bildiğinden $s(\\text{İ} \\cup A) = 32$ olur.',
              'Birleşim formülü yazılır: $$s(\\text{İ} \\cup A) = s(\\text{İ}) + s(A) - s(\\text{İ} \\cap A)$$',
              'Verilenler yerine konulduğunda $$32 = 19 + 18 - s(\\text{İ} \\cap A) \\implies s(\\text{İ} \\cap A) = 5$$ bulunur.',
            ],
            answerTex: '$5$',
          },
        },
        templates,
      };
    }

    return [buildYuzdeHareket(), buildMantikKume()];
  },
};


'use strict';

globalThis.__TYT_NEW_10__ = {
  createTopics(U) {
    const topicId = 'tyt_fonksiyonlar';

    function fmtParen(n) {
      return n < 0 ? `(${n})` : String(n);
    }

    const templates = [
      // 1) İçten Değer Hesaplama: f(px + q) = rx + s -> f(k)
      function fnIctenDeger() {
        const p = U.pick([2, 3, 4, -2, -3]);
        const q = U.pick([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7]);
        let x0 = U.pick([-4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
        let k = p * x0 + q;
        if (k === x0) {
          x0 = x0 >= 5 ? x0 - 1 : x0 + 1;
          k = p * x0 + q;
        }

        const rPool = [2, 3, 4, 5, -2, -3, -4].filter((v) => v !== p);
        const r = U.pick(rPool);
        const s = U.pick([-9, -7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7, 9]);

        const ans = r * x0 + s;
        const innerTex = U.formatPoly([p, q]);
        const rhsTex = U.formatPoly([r, s]);
        const rhsStep = k - q;

        const distractors = [
          r * k + s,        // k değerini doğrudan x yerine yazma hatası
          r * -x0 + s,      // x0 işaret hatası
          r * x0 - s,       // sabit terim işaret hatası
          ans + r,          // x0 hesabında +1 sapma
          ans - r,          // x0 hesabında -1 sapma
          p * k + q,        // iç ifadeye k yazma hatası
        ];

        const { options, correctIndex } = U.buildNumericOptions(ans, distractors);

        const stemTex =
          `Gerçel sayılarda tanımlı $f$ fonksiyonu için ` +
          `$$f(${innerTex}) = ${rhsTex}$$ ` +
          `olduğuna göre $f(${k})$ değeri kaçtır?`;

        const solutionTex =
          `1. Parantez içindeki ifadeyi $${k}$ değerine eşitleyerek uygun $x$ değerini bulalım:\n` +
          `$$${innerTex} = ${k} \\implies ${U.formatPoly([p, 0])} = ${k} ${U.formatSigned(-q)} = ${rhsStep} \\implies x = \\frac{${rhsStep}}{${p}} = ${x0}$$\n` +
          `2. Bulunan $x = ${x0}$ değerini eşitliğin sağ tarafında yerine yazalım:\n` +
          `$$f(${k}) = ${r} \\cdot ${fmtParen(x0)} ${U.formatSigned(s)} = ${r * x0} ${U.formatSigned(s)} = ${ans}$$`;

        return {
          id: U.makeId('fn_icten'),
          topicId,
          templateId: 'fn_icten_deger',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex,
        };
      },

      // 2) Bileşke Fonksiyon: f(x) = ax + b, g(x) = cx + d -> (f o g)(k)
      function fnBileske() {
        const a = U.pick([2, 3, 4, -2, -3]);
        let b = U.pick([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7]);
        const c = U.pick([2, 3, 4, -2, -3]);
        const d = U.pick([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7]);
        const k = U.pick([-3, -2, -1, 1, 2, 3, 4, 5]);

        let gk = c * k + d;
        let ans = a * gk + b;
        let fk = a * k + b;
        let gof = c * fk + d;

        // Pedagojik çeldirici (g o f)(k) değerinin doğru cevaptan farklı olmasını garantile
        if (ans === gof) {
          b = b === 7 ? 5 : b + 2;
          if (b === 0) b = 1;
          ans = a * gk + b;
          fk = a * k + b;
          gof = c * fk + d;
        }

        const fTex = U.formatPoly([a, b]);
        const gTex = U.formatPoly([c, d]);

        const distractors = [
          gof,              // (g o f)(k) sıra hatası — ana pedagojik çeldirici
          fk + gk,          // f(k) + g(k) toplama hatası
          a * gk - b,       // b işaret hatası
          ans + a,          // iç değerde +1 işlem hatası
          ans - a,          // iç değerde -1 işlem hatası
          a * -gk + b,      // g(k) işaret hatası
        ];

        const { options, correctIndex } = U.buildNumericOptions(ans, distractors);

        const stemTex =
          `Gerçel sayılarda tanımlı $f(x) = ${fTex}$ ve $g(x) = ${gTex}$ fonksiyonları veriliyor. ` +
          `Buna göre $(f \\circ g)(${k})$ değeri kaçtır?`;

        const solutionTex =
          `1. Bileşke fonksiyon tanımı gereği $(f \\circ g)(${k}) = f(g(${k}))$ olduğundan önce içteki $g(${k})$ değerini hesaplayalım:\n` +
          `$$g(${k}) = ${c} \\cdot ${fmtParen(k)} ${U.formatSigned(d)} = ${c * k} ${U.formatSigned(d)} = ${gk}$$\n` +
          `2. Bulunan $g(${k}) = ${gk}$ değerini $f(x)$ fonksiyonunda yerine yazalım:\n` +
          `$$f(${gk}) = ${a} \\cdot ${fmtParen(gk)} ${U.formatSigned(b)} = ${a * gk} ${U.formatSigned(b)} = ${ans}$$\n` +
          `3. Dolayısıyla $(f \\circ g)(${k}) = ${ans}$ bulunur. (Not: Sıra karıştırılarak hesaplanan $(g \\circ f)(${k}) = ${gof}$ değeri çeldiricidir.)`;

        return {
          id: U.makeId('fn_bil'),
          topicId,
          templateId: 'fn_bileske',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex,
        };
      },

      // 3) Ters Fonksiyon: f(x) = ax + b (a in {2,3,4}) -> f^{-1}(k)
      function fnTers() {
        const a = U.pick([2, 3, 4]);
        const b = U.pick([-9, -7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7, 9]);
        let x0 = U.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8]);
        let k = a * x0 + b;
        if (k === x0) {
          x0 = x0 >= 7 ? x0 - 1 : x0 + 1;
          k = a * x0 + b;
        }

        const ans = x0;
        const fTex = U.formatPoly([a, b]);
        const diff = k - b;

        const distractors = [
          a * k + b,        // f^{-1}(k) yerine f(k) hesaplama hatası
          -x0,              // işaret hatası
          k - b,            // a sayısına bölmeyi unutma hatası
          x0 + 1,           // işlem hatası (+1)
          x0 - 1,           // işlem hatası (-1)
          x0 + 2,           // yakın çeldirici
        ];
        if ((k + b) % a === 0) {
          distractors.unshift((k + b) / a); // b işaretini ters çevirmeden bölme hatası
        }

        const { options, correctIndex } = U.buildNumericOptions(ans, distractors);

        const stemTex =
          `Gerçel sayılarda bire bir ve örten $f(x) = ${fTex}$ fonksiyonu veriliyor. ` +
          `Buna göre $f^{-1}(${k})$ değeri kaçtır?`;

        const solutionTex =
          `1. Ters fonksiyon özelliğinden $f^{-1}(${k}) = x_0 \\iff f(x_0) = ${k}$ eşitliğini yazalım:\n` +
          `$$${U.formatPoly([a, b], 'x_0')} = ${k}$$\n` +
          `2. Denklemi $x_0$ için çözelim:\n` +
          `$$${a}x_0 = ${k} ${U.formatSigned(-b)} = ${diff} \\implies x_0 = \\frac{${diff}}{${a}} = ${ans}$$\n` +
          `3. Doğrulama: $f^{-1}(x) = \\frac{x ${U.formatSigned(-b)}}{${a}}$ olduğundan $f^{-1}(${k}) = \\frac{${k} ${U.formatSigned(-b)}}{${a}} = ${ans}$ elde edilir.`;

        return {
          id: U.makeId('fn_ters'),
          topicId,
          templateId: 'fn_ters',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex,
        };
      },

      // 4) Parçalı Fonksiyon: x < c için ax + b, x >= c için dx + e -> f(x1) + f(x2)
      function fnParcali() {
        const c = U.randInt(-2, 5);
        const x1 = c - U.randInt(1, 4);
        const x2 = c + U.randInt(0, 4);

        const a = U.pick([2, 3, 4, -2, -3]);
        const b = U.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
        const d = U.pick([2, 3, 4, -2, -3]);
        let e = U.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
        if (a === d && b === e) {
          e = e === 6 ? 4 : e + 1;
          if (e === 0) e = 2;
        }

        const fx1 = a * x1 + b;
        const fx2 = d * x2 + e;
        const ans = fx1 + fx2;

        const branch1Tex = U.formatPoly([a, b]);
        const branch2Tex = U.formatPoly([d, e]);

        const distractors = [
          (d * x1 + e) + (a * x2 + b), // dalları ters seçme hatası
          (a * x1 + b) + (a * x2 + b), // iki değer için de ilk dalı kullanma hatası
          (d * x1 + e) + (d * x2 + e), // iki değer için de ikinci dalı kullanma hatası
          fx1 - fx2,                   // toplama yerine çıkarma hatası
          ans + 2,                     // yakın çeldirici
          ans - 2,                     // yakın çeldirici
        ];

        const { options, correctIndex } = U.buildNumericOptions(ans, distractors);

        const stemTex =
          `Gerçel sayılarda tanımlı ` +
          `$$f(x) = \\begin{cases} ${branch1Tex}, & x < ${c} \\\\ ${branch2Tex}, & x \\ge ${c} \\end{cases}$$ ` +
          `fonksiyonu veriliyor. Buna göre $f(${x1}) + f(${x2})$ toplamının değeri kaçtır?`;

        const solutionTex =
          `1. $x_1 = ${x1} < ${c}$ olduğundan $f(${x1})$ değeri üstteki $${branch1Tex}$ kuralıyla hesaplanır:\n` +
          `$$f(${x1}) = ${a} \\cdot ${fmtParen(x1)} ${U.formatSigned(b)} = ${a * x1} ${U.formatSigned(b)} = ${fx1}$$\n` +
          `2. $x_2 = ${x2} \\ge ${c}$ olduğundan $f(${x2})$ değeri alttaki $${branch2Tex}$ kuralıyla hesaplanır:\n` +
          `$$f(${x2}) = ${d} \\cdot ${fmtParen(x2)} ${U.formatSigned(e)} = ${d * x2} ${U.formatSigned(e)} = ${fx2}$$\n` +
          `3. Bulunan değerleri toplayalım:\n` +
          `$$f(${x1}) + f(${x2}) = ${fx1} ${U.formatSigned(fx2)} = ${ans}$$`;

        return {
          id: U.makeId('fn_parc'),
          topicId,
          templateId: 'fn_parcali',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex,
        };
      },
    ];

    const topic10 = {
      id: topicId,
      examId: 'tyt',
      number: 10,
      title: 'Fonksiyonlar',
      subtitle: 'Doğrusal fonksiyon, bileşke, ters fonksiyon ve parçalı tanım',
      osymWeight: '2 Soru',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Doğrusal Fonksiyon ve İçten Değer Hesaplama',
            tex: 'Doğrusal fonksiyon $f(x) = ax + b$ biçimindedir. $f(px + q) = rx + s$ eşitliğinde $f(k)$ sorulduğunda $x$ yerine doğrudan $k$ yazılmaz; önce $$px + q = k$$ denklemi çözülerek $x$ bulunur, ardından eşitliğin sağ tarafında yerine konulur.',
          },
          {
            title: 'Bileşke Fonksiyon ve İşlem Sırası',
            tex: 'Bileşke işleminde sağdan sola doğru ilerlenir: $$(f \\circ g)(x) = f(g(x))$$ Önce içteki $g(x)$ hesaplanır, çıkan sonuç $f$ fonksiyonuna girdi olarak verilir. Genel olarak $(f \\circ g)(x) \\neq (g \\circ f)(x)$ olur.',
          },
          {
            title: 'Ters Fonksiyon ve Pratik Eşdeğerlik',
            tex: 'Bire bir ve örten $f$ fonksiyonu için $$f(a) = b \\iff f^{-1}(b) = a$$ geçerlidir. Özellikle $f(x) = ax + b$ ($a \\neq 0$) için $f^{-1}(x) = \\frac{x - b}{a}$ olur; sayısal sorularda $f^{-1}(k) = x_0 \\iff f(x_0) = k$ eşitliği en hızlı yoldur.',
          },
          {
            title: 'Parçalı Tanımlı Fonksiyon ve Kritik Nokta',
            tex: 'Parçalı fonksiyonlarda her girdi önce kritik nokta $c$ ile karşılaştırılır. $x < c$ veya $x \\ge c$ koşullarından hangisi sağlanıyorsa yalnızca o satırdaki kural uygulanır; sınır değerinde ($x = c$) eşitlik içeren dal ($\\ge$ veya $\\le$) seçilir.',
          },
        ],
        example: {
          questionTex:
            'Gerçel sayılarda tanımlı $f(2x - 1) = 3x + 4$ ve $g(x) = 2x - 5$ fonksiyonları veriliyor. Buna göre $(f \\circ g)(4)$ değeri kaçtır?',
          stepsTex: [
            'Bileşke tanımından $(f \\circ g)(4) = f(g(4))$ olduğundan önce $g(4)$ değerini hesaplayalım: $$g(4) = 2 \\cdot 4 - 5 = 8 - 5 = 3$$',
            'Şimdi $f(3)$ değerini bulmak için parantez içini $3$ sayısına eşitleyelim: $$2x - 1 = 3 \\implies 2x = 4 \\implies x = 2$$',
            'Bulunan $x = 2$ değerini $f(2x - 1) = 3x + 4$ eşitliğinde yerine yazalım: $$f(3) = 3 \\cdot 2 + 4 = 6 + 4 = 10$$',
          ],
          answerTex: '$10$',
        },
      },
      templates,
    };

    return [topic10];
  },
};


(function () {
  'use strict';

  globalThis.__AYT_NEW_4_5__ = {
    createTopics(U) {
      const paren = (n) => (n < 0 ? `(${n})` : `${n}`);

      const fmtComplex = (re, im) => {
        if (re === 0 && im === 0) return '0';
        if (re === 0) {
          if (im === 1) return 'i';
          if (im === -1) return '-i';
          return `${im}i`;
        }
        if (im === 0) return `${re}`;
        const absIm = Math.abs(im);
        const imPart = absIm === 1 ? 'i' : `${absIm}i`;
        return im > 0 ? `${re} + ${imPart}` : `${re} - ${imPart}`;
      };

      const fmtShiftX = (r) => {
        if (r === 0) return 'x';
        return r > 0 ? `(x - ${r})` : `(x + ${Math.abs(r)})`;
      };

      const fmtShiftXPlain = (r) => {
        if (r === 0) return 'x';
        return r > 0 ? `x - ${r}` : `x + ${Math.abs(r)}`;
      };

      const fmtLinearFactor = (r) => {
        if (r === 0) return 'x';
        return r > 0 ? `(x - ${r})` : `(x + ${Math.abs(r)})`;
      };

      const fmtSignedInline = (n) => (n >= 0 ? `+ ${n}` : `- ${Math.abs(n)}`);

      const fmtSignedVar = (coeff, sym) => {
        const abs = Math.abs(coeff);
        const body = abs === 1 ? sym : `${abs}${sym}`;
        return coeff >= 0 ? `+ ${body}` : `- ${body}`;
      };

      const fmtVarMinusConst = (varName, c) => {
        if (c === 0) return varName;
        return c > 0 ? `${varName} - ${c}` : `${varName} + ${Math.abs(c)}`;
      };

      // =========================================================================
      // KONU 4: PARABOL (ayt_parabol)
      // =========================================================================

      // 1) Tepe noktası T(r, k) -> r + k
      function parabolT1() {
        const a = U.pick([-2, -1, 1, 2]);
        const r = U.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
        const k = U.pick([-9, -8, -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

        const b = -2 * a * r;
        const c = a * r * r + k;
        const polyTex = U.formatPoly([a, b, c], 'x');
        const correct = r + k;

        const distractors = [
          -r + k,
          r - k,
          2 * r + k,
          r + c,
          -r - k,
          correct + 2,
          correct - 2
        ];

        const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

        const stemTex =
          `$f(x) = ${polyTex}$ parabolünün tepe noktası $T(r, k)$ olduğuna göre $r + k$ toplamı kaçtır?`;

        const solutionTex =
          `Parabolde $a = ${a}$, $b = ${b}$ ve $c = ${c}$ olduğundan tepe noktası apsisi ` +
          `$r = -\\frac{b}{2a} = -\\frac{${paren(b)}}{2 \\cdot ${paren(a)}} = ${r}$ bulunur.\n` +
          `Ordinat değeri $k = f(${r}) = ${a} \\cdot ${paren(r)}^2 ${fmtSignedInline(b)} \\cdot ${paren(r)} ${fmtSignedInline(c)} = ${k}$ olur.\n` +
          `Buradan $r + k = ${r} ${fmtSignedInline(k)} = ${correct}$ elde edilir.`;

        return {
          id: U.makeId('ayt_parabol_t1'),
          topicId: 'ayt_parabol',
          templateId: 'ayt_parabol_t1',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }
      parabolT1.templateId = 'ayt_parabol_t1';

      // 2) En küçük / en büyük değer
      function parabolT2() {
        const a = U.pick([-3, -2, -1, 1, 2, 3]);
        const r = U.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
        const k = U.randInt(-12, 12);

        const b = -2 * a * r;
        const c = a * r * r + k;
        const polyTex = U.formatPoly([a, b, c], 'x');
        const extremumWord = a > 0 ? 'en küçük' : 'en büyük';
        const dirText =
          a > 0
            ? '$a > 0$ olduğu için kollar yukarı bakar ve parabol en küçük değerini'
            : '$a < 0$ olduğu için kollar aşağı bakar ve parabol en büyük değerini';
        const correct = k;

        const wrongNegR = a * (-r) * (-r) + b * (-r) + c;
        const distractors = [
          r,
          c,
          -k,
          wrongNegR,
          k + a * r,
          k + 2,
          k - 2
        ];

        const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

        const stemTex =
          `$f(x) = ${polyTex}$ fonksiyonunun alabileceği ${extremumWord} değer kaçtır?`;

        const solutionTex =
          `${dirText} $x = r$ noktasında alır.\n` +
          `Tepe noktası apsisi $r = -\\frac{b}{2a} = -\\frac{${paren(b)}}{2 \\cdot ${paren(a)}} = ${r}$ olarak bulunur.\n` +
          `Bu değer fonksiyonda yerine yazılırsa $k = f(${r}) = ${a} \\cdot ${paren(r)}^2 ${fmtSignedInline(b)} \\cdot ${paren(r)} ${fmtSignedInline(c)} = ${correct}$ elde edilir.`;

        return {
          id: U.makeId('ayt_parabol_t2'),
          topicId: 'ayt_parabol',
          templateId: 'ayt_parabol_t2',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }
      parabolT2.templateId = 'ayt_parabol_t2';

      // 3) Tepe noktası ve bir noktası verilen parabolde f(x2)
      function parabolT3() {
        const a = U.pick([-2, -1, 1, 2]);
        const r = U.randInt(-4, 4);
        const k = U.randInt(-8, 8);
        const d1 = U.pick([-3, -2, -1, 1, 2, 3]);
        const d2Candidates = [-4, -3, -2, -1, 1, 2, 3, 4].filter(
          (d) => Math.abs(d) !== Math.abs(d1)
        );
        const d2 = U.pick(d2Candidates);

        const x1 = r + d1;
        const y1 = a * d1 * d1 + k;
        const x2 = r + d2;
        const y2 = a * d2 * d2 + k;
        const correct = y2;

        const wrongSignA = -a * d2 * d2 + k;
        const wrongSignK = a * d2 * d2 - k;
        const wrongShift = a * (x2 + r) * (x2 + r) + k;
        const distractors = [
          wrongSignA,
          wrongSignK,
          wrongShift,
          y1,
          y2 + a,
          y2 - a,
          y2 + 2
        ];

        const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

        const stemTex =
          `Tepe noktası $T(${r}, ${k})$ olan ve $A(${x1}, ${y1})$ noktasından geçen $f(x)$ parabolü için $f(${x2})$ değeri kaçtır?`;

        const vertexFormTex =
          k === 0
            ? `a${fmtShiftX(r)}^2`
            : `a${fmtShiftX(r)}^2 ${fmtSignedInline(k)}`;
        const d1Sq = d1 * d1;
        const aCoeffEq = d1Sq === 1 ? 'a' : `${d1Sq}a`;
        const kSuffix = k === 0 ? '' : ` ${fmtSignedInline(k)}`;

        const solutionTex =
          `Tepe noktası $T(${r}, ${k})$ olan parabol $f(x) = ${vertexFormTex}$ biçiminde yazılır.\n` +
          `Parabol $A(${x1}, ${y1})$ noktasından geçtiği için $${y1} = a \\cdot (${fmtShiftXPlain(r).replace('x', `${x1}`)})^2${kSuffix}$ eşitliğinden ` +
          `$${y1 - k} = ${aCoeffEq} \\Rightarrow a = ${a}$ bulunur.\n` +
          `Buna göre $f(${x2}) = ${a} \\cdot ${paren(d2)}^2${kSuffix} = ${a * d2 * d2}${kSuffix} = ${correct}$ elde edilir.`;

        return {
          id: U.makeId('ayt_parabol_t3'),
          topicId: 'ayt_parabol',
          templateId: 'ayt_parabol_t3',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }
      parabolT3.templateId = 'ayt_parabol_t3';

      // 4) Parabol-Doğru Teğetliği: y = x^2 + bx + m ile y = dx + e teğet -> m kaçtır?
      function parabolT4() {
        let t, d, e, b;
        for (let attempt = 0; attempt < 100; attempt++) {
          t = U.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
          d = U.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
          e = U.pick([-8, -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8]);
          b = d + 2 * t;
          if (b !== 0) break;
        }

        const m = e + t * t;
        const correct = m;
        const parabPrefixTex = U.formatPoly([1, b, 0], 'x');
        const lineTex = U.formatPoly([d, e], 'x');
        const commonPrefixTex = U.formatPoly([1, 2 * t, 0], 'x');
        const mMinusE = fmtVarMinusConst('m', e);

        const distractors = [
          t * t - e,
          4 * t * t + e,
          e - t * t,
          Math.round((b * b) / 4),
          m + 2,
          m - 2,
          -m
        ];

        const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

        const stemTex =
          `$y = ${parabPrefixTex} + m$ parabolü $y = ${lineTex}$ doğrusuna teğet olduğuna göre $m$ değeri kaçtır?`;

        const solutionTex =
          `Ortak çözüm için denklemler eşitlenir: $${parabPrefixTex} + m = ${lineTex} \\Rightarrow ${commonPrefixTex} + (${mMinusE}) = 0$.\n` +
          `Doğru parabole teğet olduğundan diskriminant sıfır olmalıdır: $\\Delta = ${paren(2 * t)}^2 - 4 \\cdot 1 \\cdot (${mMinusE}) = 0$.\n` +
          `Buradan $${4 * t * t} = 4(${mMinusE}) \\Rightarrow ${mMinusE} = ${t * t} \\Rightarrow m = ${e} + ${t * t} = ${correct}$ bulunur.`;

        return {
          id: U.makeId('ayt_parabol_t4'),
          topicId: 'ayt_parabol',
          templateId: 'ayt_parabol_t4',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }
      parabolT4.templateId = 'ayt_parabol_t4';

      const topic4 = {
        id: 'ayt_parabol',
        examId: 'ayt',
        number: 4,
        title: 'Parabol',
        subtitle: 'Tepe noktası, en küçük-en büyük değer, simetri ekseni ve teğetlik',
        osymWeight: '1-2 Soru',
        lockedPreview: false,
        summary: {
          rules: [
            {
              title: 'Tepe Noktası ve Simetri Ekseni',
              tex: '$f(x) = ax^2 + bx + c$ ($a \\neq 0$) parabolünün tepe noktası $T(r, k)$ olmak üzere $r = -\\frac{b}{2a}$ ve $k = f(r)$ olur. $x = r$ doğrusu simetri eksenidir ve her $t \\in \\mathbb{R}$ için $f(r - t) = f(r + t)$ sağlanır.'
            },
            {
              title: 'En Küçük ve En Büyük Değer',
              tex: '$a > 0$ ise parabolün kolları yukarı bakar ve fonksiyonun alabileceği en küçük değer $k = f(r)$ olur. $a < 0$ ise kollar aşağı bakar ve en büyük değer $k = f(r)$ olur.'
            },
            {
              title: 'Tepe Noktası Bilinen Parabol Denklemi',
              tex: 'Tepe noktası $T(r, k)$ olan parabol $f(x) = a(x - r)^2 + k$ şeklinde yazılır. Parabolün geçtiği başka bir $A(x_1, y_1)$ noktası denklemde yerine konularak $a$ katsayısı bulunur.'
            },
            {
              title: 'Parabol ile Doğrunun Teğetliği',
              tex: '$y = ax^2 + bx + c$ parabolü ile $y = dx + e$ doğrusunun ortak çözüm denklemi $ax^2 + (b - d)x + (c - e) = 0$ olur. Teğetlik şartı $\\Delta = (b - d)^2 - 4a(c - e) = 0$ eşitliğidir.'
            }
          ],
          example: {
            questionTex: '$f(x) = 2x^2 - 12x + 11$ parabolünün tepe noktası $T(r, k)$ olduğuna göre $r + k$ toplamı kaçtır?',
            stepsTex: [
              'Parabolde $a = 2$, $b = -12$ ve $c = 11$ olduğundan tepe noktası apsisi $r = -\\frac{-12}{2 \\cdot 2} = 3$ bulunur.',
              'Ordinat değeri $k = f(3) = 2 \\cdot 3^2 - 12 \\cdot 3 + 11 = 18 - 36 + 11 = -7$ olur.',
              'İstenen toplam $r + k = 3 + (-7) = -4$ olarak elde edilir.'
            ],
            answerTex: '$-4$'
          }
        },
        templates: [parabolT1, parabolT2, parabolT3, parabolT4]
      };

      // =========================================================================
      // KONU 5: EŞİTSİZLİKLER & KARMAŞIK SAYILAR (ayt_esitsizlik_karmasik)
      // =========================================================================

      // 1) 2. derece eşitsizlik: x^2 - (r1+r2)x + r1*r2 <= 0 kaç farklı tam sayı?
      function esitsizlikT1() {
        const r1 = U.randInt(-7, 3);
        const span = U.randInt(2, 8);
        const r2 = r1 + span;

        const b = -(r1 + r2);
        const c = r1 * r2;
        const polyTex = U.formatPoly([1, b, c], 'x');
        const correct = r2 - r1 + 1;

        const distractors = [
          r2 - r1,
          Math.max(0, r2 - r1 - 1),
          r2 - r1 + 2,
          r2 - r1 + 3,
          Math.abs(r1) + Math.abs(r2)
        ];

        const { options, correctIndex } = U.buildNumericOptions(correct, distractors, {
          nonNegative: true
        });

        const stemTex =
          `$${polyTex} \\le 0$ eşitsizliğini sağlayan kaç farklı $x$ tam sayısı vardır?`;

        const solutionTex =
          `İfade çarpanlarına ayrılırsa $${fmtLinearFactor(r1)}${fmtLinearFactor(r2)} \\le 0$ olur.\n` +
          `Denklemin kökleri $x_1 = ${r1}$ ve $x_2 = ${r2}$ olup başkatsayı pozitif ($a = 1 > 0$) olduğundan işaret tablosuna göre çözüm kümesi $[${r1}, ${r2}]$ kapalı aralığıdır.\n` +
          `Bu aralıktaki tam sayı adedi $${r2} - ${paren(r1)} + 1 = ${correct}$ olarak bulunur.`;

        return {
          id: U.makeId('ayt_esitsizlik_karmasik_t1'),
          topicId: 'ayt_esitsizlik_karmasik',
          templateId: 'ayt_esitsizlik_karmasik_t1',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }
      esitsizlikT1.templateId = 'ayt_esitsizlik_karmasik_t1';

      // 2) Karmaşık sayı eşlenik çarpımı: z * z_bar + Re(z) - Im(z)
      function karmasikT2() {
        const a = U.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
        const b = U.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);

        const zTex = fmtComplex(a, b);
        const zBarTex = fmtComplex(a, -b);
        const zzBar = a * a + b * b;
        const correct = zzBar + a - b;

        const distractors = [
          a * a - b * b + a - b,
          zzBar + a + b,
          zzBar - a + b,
          zzBar,
          zzBar + a - Math.abs(b),
          correct + 2,
          correct - 2
        ];

        const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

        const stemTex =
          `$z = ${zTex}$ karmaşık sayısı için $z \\cdot \\bar{z} + \\text{Re}(z) - \\text{Im}(z)$ ifadesinin değeri kaçtır?`;

        const solutionTex =
          `$z = ${zTex}$ için $\\text{Re}(z) = ${a}$, $\\text{Im}(z) = ${b}$ ve eşleniği $\\bar{z} = ${zBarTex}$ olur.\n` +
          `Eşlenik çarpımı $z \\cdot \\bar{z} = ${paren(a)}^2 + ${paren(b)}^2 = ${a * a} + ${b * b} = ${zzBar}$ bulunur.\n` +
          `İstenen değer $${zzBar} ${fmtSignedInline(a)} - ${paren(b)} = ${correct}$ olarak hesaplanır.`;

        return {
          id: U.makeId('ayt_esitsizlik_karmasik_t2'),
          topicId: 'ayt_esitsizlik_karmasik',
          templateId: 'ayt_esitsizlik_karmasik_t2',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }
      karmasikT2.templateId = 'ayt_esitsizlik_karmasik_t2';

      // 3) i^n kuvvet döngüsü ve (1 ± i)^(2n) sadeleşmesi
      function karmasikT3() {
        const mode = U.pick(['binom_power', 'cycle_sum']);

        if (mode === 'binom_power') {
          const sign = U.pick([1, -1]);
          const k = U.pick([1, 2, 3]);
          const exp = 4 * k;
          const baseTex = sign === 1 ? '1 + i' : '1 - i';
          const sqTex = sign === 1 ? '2i' : '-2i';
          const powerVal = Math.pow(-4, k); // -4, 16, -64

          const q = U.randInt(5, 24);
          const rem = U.pick([0, 2]);
          const p = 4 * q + rem;
          const iPowVal = rem === 0 ? 1 : -1;
          const m = U.randInt(2, 8);
          const opSign = U.pick([1, -1]);
          const opChar = opSign === 1 ? '+' : '-';

          const correct = powerVal + opSign * m * iPowVal;

          const distractors = [
            -powerVal + opSign * m * iPowVal,
            powerVal - opSign * m * iPowVal,
            Math.pow(2, 2 * k) + opSign * m * iPowVal,
            powerVal,
            correct + 2 * m,
            correct - 2 * m,
            correct + 4
          ];

          const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

          const stemTex =
            `$(${baseTex})^{${exp}} ${opChar} ${m}i^{${p}}$ işleminin sonucu kaçtır?`;

          const solutionTex =
            `$(${baseTex})^2 = ${sqTex}$ olduğundan $(${baseTex})^{${exp}} = (${sqTex})^{${2 * k}} = (-4)^{${k}} = ${powerVal}$ bulunur.\n` +
            `$${p} = 4 \\cdot ${q} + ${rem}$ olduğundan $i^{${p}} = i^{${rem}} = ${iPowVal}$ olur.\n` +
            `Sonuç olarak $${powerVal} ${opChar} ${m} \\cdot ${paren(iPowVal)} = ${correct}$ elde edilir.`;

          return {
            id: U.makeId('ayt_esitsizlik_karmasik_t3'),
            topicId: 'ayt_esitsizlik_karmasik',
            templateId: 'ayt_esitsizlik_karmasik_t3',
            answerType: 'numeric',
            stemTex,
            options,
            correctIndex,
            solutionTex
          };
        }

        // cycle_sum: z = c + i + i^2 + ... + i^N -> Re(z) + Im(z)
        const c = U.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8]);
        const q = U.randInt(5, 25);
        const rem = U.pick([0, 1, 2, 3]);
        const N = 4 * q + rem;

        let sumRe = 0;
        let sumIm = 0;
        let remExplain = '';
        if (rem === 0) {
          sumRe = 0;
          sumIm = 0;
          remExplain = `$${N}$ sayısı $4$'ün tam katı olduğundan $i + i^2 + \\dots + i^{${N}} = 0$ olur.`;
        } else if (rem === 1) {
          sumRe = 0;
          sumIm = 1;
          remExplain = `$${N} = 4 \\cdot ${q} + 1$ olduğundan geriye yalnızca $i^1 = i$ kalır.`;
        } else if (rem === 2) {
          sumRe = -1;
          sumIm = 1;
          remExplain = `$${N} = 4 \\cdot ${q} + 2$ olduğundan geriye $i + i^2 = i - 1$ kalır.`;
        } else {
          sumRe = -1;
          sumIm = 0;
          remExplain = `$${N} = 4 \\cdot ${q} + 3$ olduğundan geriye $i + i^2 + i^3 = i - 1 - i = -1$ kalır.`;
        }

        const re = c + sumRe;
        const im = sumIm;
        const correct = re + im;

        const distractors = [
          c,
          c + 1,
          c - 1,
          c + 2,
          c - 2,
          re - im,
          -correct
        ];

        const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

        const stemTex =
          `$z = ${c} + i + i^2 + i^3 + \\dots + i^{${N}}$ karmaşık sayısı için $\\text{Re}(z) + \\text{Im}(z)$ toplamı kaçtır?`;

        const solutionTex =
          `Ardışık dört $i$ kuvvetinin toplamı $i^1 + i^2 + i^3 + i^4 = 0$ olduğundan terimler dörderli sıfırlanır.\n` +
          `${remExplain} Bu durumda $z = ${fmtComplex(re, im)}$ bulunur.\n` +
          `Buradan $\\text{Re}(z) + \\text{Im}(z) = ${re} + ${im} = ${correct}$ elde edilir.`;

        return {
          id: U.makeId('ayt_esitsizlik_karmasik_t3'),
          topicId: 'ayt_esitsizlik_karmasik',
          templateId: 'ayt_esitsizlik_karmasik_t3',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }
      karmasikT3.templateId = 'ayt_esitsizlik_karmasik_t3';

      // 4) Karmaşık çarpım ve eşitlik: (a + bi)(c + di) -> Re(z) + Im(z)
      function karmasikT4() {
        const NONZERO = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
        let a, b, c, d, re, im;
        for (let attempt = 0; attempt < 100; attempt++) {
          a = U.pick(NONZERO);
          b = U.pick(NONZERO);
          c = U.pick(NONZERO);
          d = U.pick(NONZERO);
          re = a * c - b * d;
          im = a * d + b * c;
          if (re !== 0 && im !== 0) break;
        }

        const z1Tex = fmtComplex(a, b);
        const z2Tex = fmtComplex(c, d);
        const zProdTex = fmtComplex(re, im);
        const correct = re + im;

        const wrongPlusBd = (a * c + b * d) + (a * d + b * c);
        const wrongImSign = re + (a * d - b * c);
        const distractors = [
          wrongPlusBd,
          re - im,
          wrongImSign,
          a + b + c + d,
          re,
          im,
          correct + 2
        ];

        const { options, correctIndex } = U.buildNumericOptions(correct, distractors);

        const stemTex =
          `$z = (${z1Tex})(${z2Tex})$ karmaşık sayısı için $\\text{Re}(z) + \\text{Im}(z)$ toplamı kaçtır?`;

        const solutionTex =
          `Dağılma özelliği ve $i^2 = -1$ kullanılarak çarpım açılır:\n` +
          `$z = ${a * c} ${fmtSignedVar(a * d, 'i')} ${fmtSignedVar(b * c, 'i')} ${fmtSignedVar(b * d, 'i^2')} = (${a * c} ${fmtSignedInline(-b * d)}) + (${a * d} ${fmtSignedInline(b * c)})i = ${zProdTex}$.\n` +
          `Buradan $\\text{Re}(z) = ${re}$ ve $\\text{Im}(z) = ${im}$ olup $\\text{Re}(z) + \\text{Im}(z) = ${re} ${fmtSignedInline(im)} = ${correct}$ bulunur.`;

        return {
          id: U.makeId('ayt_esitsizlik_karmasik_t4'),
          topicId: 'ayt_esitsizlik_karmasik',
          templateId: 'ayt_esitsizlik_karmasik_t4',
          answerType: 'numeric',
          stemTex,
          options,
          correctIndex,
          solutionTex
        };
      }
      karmasikT4.templateId = 'ayt_esitsizlik_karmasik_t4';

      const topic5 = {
        id: 'ayt_esitsizlik_karmasik',
        examId: 'ayt',
        number: 5,
        title: 'Eşitsizlikler & Karmaşık Sayılar',
        subtitle: 'İşaret tablosu, i kuvvetleri, eşlenik ve karmaşık işlemler',
        osymWeight: '2-3 Soru',
        lockedPreview: false,
        summary: {
          rules: [
            {
              title: 'İkinci Dereceden Eşitsizlik ve İşaret Tablosu',
              tex: '$ax^2 + bx + c = 0$ denkleminin reel kökleri $x_1 < x_2$ iken işaret tablosuna en sağdan $a$ başkatsayısının işaretiyle başlanır. $a > 0$ için $ax^2 + bx + c \\le 0$ eşitsizliğinin çözüm kümesi $[x_1, x_2]$ aralığıdır.'
            },
            {
              title: 'Sanal Birim ve Kuvvet Döngüsü',
              tex: '$i^2 = -1$ olmak üzere $i^1 = i$, $i^2 = -1$, $i^3 = -i$, $i^4 = 1$ şeklinde $4$\'lü döngü oluşur. Genel olarak $i^n = i^{n \\bmod 4}$ ve ardışık dört kuvvetin toplamı $i^k + i^{k+1} + i^{k+2} + i^{k+3} = 0$ olur.'
            },
            {
              title: 'Karmaşık Sayı ve Eşlenik Çarpımı',
              tex: '$z = a + bi$ ($a, b \\in \\mathbb{R}$) için $\\text{Re}(z) = a$, $\\text{Im}(z) = b$ ve eşlenik $\\bar{z} = a - bi$ olur. Eşlenik çarpımı $z \\cdot \\bar{z} = a^2 + b^2$ şeklinde her zaman reel sayıdır.'
            },
            {
              title: 'Karmaşık Çarpım ve Özel Kuvvetler',
              tex: '$(a + bi)(c + di) = (ac - bd) + (ad + bc)i$ eşitliği $i^2 = -1$ kuralından elde edilir. Yüksek kuvvetlerde $(1 + i)^2 = 2i$ ve $(1 - i)^2 = -2i$ özdeşlikleri kullanılır.'
            }
          ],
          example: {
            questionTex: '$z = 3 - 4i$ karmaşık sayısı için $z \\cdot \\bar{z} + \\text{Re}(z) - \\text{Im}(z)$ değeri kaçtır?',
            stepsTex: [
              '$z = 3 - 4i$ sayısında $\\text{Re}(z) = 3$, $\\text{Im}(z) = -4$ ve eşlenik $\\bar{z} = 3 + 4i$ olur.',
              'Eşlenik çarpımı $z \\cdot \\bar{z} = 3^2 + (-4)^2 = 9 + 16 = 25$ bulunur.',
              'İstenen ifade $25 + 3 - (-4) = 25 + 3 + 4 = 32$ olarak hesaplanır.'
            ],
            answerTex: '$32$'
          }
        },
        templates: [esitsizlikT1, karmasikT2, karmasikT3, karmasikT4]
      };

      return [topic4, topic5];
    }
  };
})();


globalThis.__AYT_NEW_6_7__ = {
  createTopics(U) {
    const randInt = (min, max) =>
      U && typeof U.randInt === 'function'
        ? U.randInt(min, max)
        : Math.floor(Math.random() * (max - min + 1)) + min;

    const pick = (arr) =>
      U && typeof U.pick === 'function'
        ? U.pick(arr)
        : arr[Math.floor(Math.random() * arr.length)];

    const fact = (n) => {
      let res = 1;
      for (let i = 2; i <= n; i++) res *= i;
      return res;
    };

    const comb = (n, r) => {
      if (r < 0 || r > n) return 0;
      const k = Math.min(r, n - r);
      let res = 1;
      for (let i = 1; i <= k; i++) {
        res = (res * (n - k + i)) / i;
      }
      return Math.round(res);
    };

    const positiveDivisors = (n) => {
      const absN = Math.abs(n);
      const divs = [];
      for (let i = 1; i * i <= absN; i++) {
        if (absN % i === 0) {
          divs.push(i);
          if (i * i !== absN) divs.push(absN / i);
        }
      }
      return divs.sort((a, b) => a - b);
    };

    const makeDistractors = (answer, candidates, nonNegative) => {
      const seen = new Set([answer]);
      const result = [];
      for (const c of candidates) {
        if (
          Number.isInteger(c) &&
          !seen.has(c) &&
          Math.abs(c) <= 10000 &&
          (!nonNegative || c >= 0)
        ) {
          seen.add(c);
          result.push(c);
          if (result.length === 4) return result;
        }
      }
      const offsets = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 10, -10];
      for (const off of offsets) {
        const c = answer + off;
        if (!seen.has(c) && Math.abs(c) <= 10000 && (!nonNegative || c >= 0)) {
          seen.add(c);
          result.push(c);
          if (result.length === 4) return result;
        }
      }
      return result;
    };

    const signedTerm = (val) => (val >= 0 ? `+ ${val}` : `- ${Math.abs(val)}`);

    const topic6 = {
      id: 'ayt_pko',
      examId: 'ayt',
      number: 6,
      title: 'Permütasyon, Kombinasyon & Binom',
      subtitle: 'Sıralama, seçme, kombinasyon eşitlikleri ve binom katsayıları',
      osymWeight: '2-3 Soru',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Permütasyon ve Yan Yana Dizilim',
            tex: '$n$ farklı nesnenin düz bir sıradaki diziliş sayısı $n!$ olur. Belirli $k$ nesnenin yan yana olması istendiğinde bu $k$ nesne tek bir blok sayılır ve diziliş sayısı $k! \\cdot (n - k + 1)!$ olarak bulunur.'
          },
          {
            title: 'Kombinasyon ve Çarpım Kuralı',
            tex: '$n$ elemanlı bir kümenin $r$ elemanlı alt küme sayısı $\\binom{n}{r} = \\frac{n!}{r!(n-r)!}$ ile hesaplanır. İki bağımsız gruptan yapılan seçimler çarpım kuralı gereği $\\binom{a}{k} \\cdot \\binom{b}{m}$ şeklinde çarpılır.'
          },
          {
            title: 'Kombinasyon Eşitliği Özelliği',
            tex: '$\\binom{n}{a} = \\binom{n}{b}$ eşitliği sağlandığında iki durum vardır: $a = b$ veya $a + b = n$. Simetri özelliği gereği her $0 \\le r \\le n$ için $\\binom{n}{r} = \\binom{n}{n-r}$ geçerlidir.'
          },
          {
            title: 'Binom Açılımında Genel Terim',
            tex: '$(x + a)^n$ açılımında $x$ in azalan kuvvetlerine göre baştan $(r+1).$ terim $\\binom{n}{r} \\cdot x^{n-r} \\cdot a^r$ biçimindedir. $x^k$ terimini bulmak için $n - r = k$ eşitliğinden $r = n - k$ yazılır.'
          }
        ],
        example: {
          questionTex: '$(x + 2)^5$ ifadesinin açılımında $x^3$ teriminin katsayısı kaçtır?',
          stepsTex: [
            'Binom genel terimi $\\binom{n}{r} \\cdot x^{n-r} \\cdot a^r$ formülünde $n = 5$ ve $a = 2$ alınır.',
            '$x^3$ terimi için $5 - r = 3 \\implies r = 2$ bulunur.',
            'Terim $\\binom{5}{2} \\cdot x^3 \\cdot 2^2 = 10 \\cdot 4 \\cdot x^3 = 40x^3$ olur.',
            'Dolayısıyla $x^3$ teriminin katsayısı $40$ olarak bulunur.'
          ],
          answerTex: '$40$'
        }
      },
      templates: [
        // 1) Kombinasyon seçimi: a kız ve b erkek arasından k kız ve m erkekten oluşan ekip
        function templatePkoSelection() {
          const a = randInt(4, 7);
          const b = randInt(4, 7);
          const k = randInt(2, Math.min(3, a - 1));
          const m = randInt(2, Math.min(3, b - 1));
          const cGirls = comb(a, k);
          const cBoys = comb(b, m);
          const answer = cGirls * cBoys;

          return {
            questionTex: `Bir sınıftaki $${a}$ kız ve $${b}$ erkek öğrenci arasından $${k}$ kız ve $${m}$ erkekten oluşan kaç farklı çalışma ekibi seçilebilir?`,
            answer,
            answerTex: `$${answer}$`,
            answerType: 'numeric',
            nonNegative: true,
            distractors: makeDistractors(
              answer,
              [cGirls + cBoys, comb(a + b, k + m), cGirls * comb(b, m - 1), comb(a, k - 1) * cBoys, answer + cGirls],
              true
            ),
            stepsTex: [
              `$${a}$ kız arasından $${k}$ kız $\\binom{${a}}{${k}} = ${cGirls}$ farklı şekilde seçilebilir.`,
              `$${b}$ erkek arasından $${m}$ erkek $\\binom{${b}}{${m}} = ${cBoys}$ farklı şekilde seçilebilir.`,
              `Seçimler birbirinden bağımsız olduğundan çarpım kuralıyla toplam ekip sayısı $${cGirls} \\cdot ${cBoys} = ${answer}$ bulunur.`
            ]
          };
        },

        // 2) Kombinasyon eşitliği: C(n, a) = C(n, b) (a != b) -> n veya C(n, 2)
        function templatePkoEquality() {
          const a = randInt(2, 6);
          const b = randInt(a + 1, a + 5);
          const n = a + b;
          const askComb2 = pick([true, false]);
          const answer = askComb2 ? comb(n, 2) : n;

          if (askComb2) {
            return {
              questionTex: `$\\binom{n}{${a}} = \\binom{n}{${b}}$ olduğuna göre $\\binom{n}{2}$ değeri kaçtır?`,
              answer,
              answerTex: `$${answer}$`,
              answerType: 'numeric',
              nonNegative: true,
              distractors: makeDistractors(
                answer,
                [n, comb(n - 1, 2), comb(n + 1, 2), n * (n - 1), comb(n, 2) + n],
                true
              ),
              stepsTex: [
                `$${a} \\neq ${b}$ olduğundan kombinasyon eşitliği özelliği gereği $n = ${a} + ${b} = ${n}$ olur.`,
                `İstenen değer $\\binom{${n}}{2} = \\frac{${n} \\cdot ${n - 1}}{2} = ${answer}$ olarak bulunur.`
              ]
            };
          }

          return {
            questionTex: `$\\binom{n}{${a}} = \\binom{n}{${b}}$ eşitliğini sağlayan $n$ doğal sayısı kaçtır?`,
            answer,
            answerTex: `$${answer}$`,
            answerType: 'numeric',
            nonNegative: true,
            distractors: makeDistractors(
              answer,
              [b - a, n + 1, n - 1, a * b, n + 2],
              true
            ),
            stepsTex: [
              `Kombinasyon eşitliğinde $\\binom{n}{a} = \\binom{n}{b}$ ve $a \\neq b$ ise $a + b = n$ olur.`,
              `Buradan $n = ${a} + ${b} = ${answer}$ bulunur.`
            ]
          };
        },

        // 3) Permütasyon / yan yana dizilim: 2 * (n-1)!, n in [4, 7]
        function templatePkoAdjacent() {
          const n = randInt(4, 7);
          const blockFact = fact(n - 1);
          const answer = 2 * blockFact;

          return {
            questionTex: `$${n}$ kişi düz bir sırada, aralarındaki belirli $2$ kişi yan yana olmak koşuluyla kaç farklı şekilde dizilebilir?`,
            answer,
            answerTex: `$${answer}$`,
            answerType: 'numeric',
            nonNegative: true,
            distractors: makeDistractors(
              answer,
              [blockFact, fact(n), 2 * fact(n - 2), 3 * blockFact, fact(n) - answer],
              true
            ),
            stepsTex: [
              `Yan yana olması istenen $2$ kişi tek bir blok gibi düşünülürse toplam $${n} - 2 + 1 = ${n - 1}$ birim elde edilir.`,
              `Bu $${n - 1}$ birim düz bir sırada $(${n - 1})! = ${blockFact}$ farklı şekilde sıralanabilir.`,
              `Blok içindeki $2$ kişi kendi aralarında $2! = 2$ farklı şekilde yer değiştirebileceğinden toplam diziliş sayısı $2! \\cdot ${n - 1}! = 2 \\cdot ${blockFact} = ${answer}$ olur.`
            ]
          };
        },

        // 4) Binom açılımı: (x + a)^n açılımında x^k teriminin katsayısı
        function templatePkoBinomial() {
          const n = randInt(4, 6);
          const a = randInt(1, 3);
          const r = randInt(1, n - 1);
          const k = n - r;
          const c = comb(n, r);
          const powA = Math.pow(a, r);
          const answer = c * powA;
          const xTerm = k === 1 ? 'x' : `x^{${k}}`;

          return {
            questionTex: `$(x + ${a})^{${n}}$ ifadesinin açılımında $${xTerm}$ teriminin katsayısı kaçtır?`,
            answer,
            answerTex: `$${answer}$`,
            answerType: 'numeric',
            nonNegative: true,
            distractors: makeDistractors(
              answer,
              [c, c * Math.pow(a, k), comb(n, Math.max(1, r - 1)) * powA, c * a * r, answer + c],
              true
            ),
            stepsTex: [
              `$(x + ${a})^{${n}}$ açılımında genel terim $\\binom{${n}}{r} \\cdot x^{${n}-r} \\cdot ${a}^r$ biçimindedir.`,
              `$${xTerm}$ terimini elde etmek için $${n} - r = ${k} \\implies r = ${r}$ alınır.`,
              `Katsayı $\\binom{${n}}{${r}} \\cdot ${a}^{${r}} = ${c} \\cdot ${powA} = ${answer}$ olarak bulunur.`
            ]
          };
        }
      ]
    };

    const topic7 = {
      id: 'ayt_diziler',
      examId: 'ayt',
      number: 7,
      title: 'Diziler',
      subtitle: 'Aritmetik dizi, geometrik dizi, ortak fark-çarpan ve ilk n terim toplamı',
      osymWeight: '1-2 Soru',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Aritmetik Dizi Genel Terimi',
            tex: 'Ortak farkı $d$ olan $(a_n)$ aritmetik dizisinde genel terim $a_n = a_1 + (n - 1)d$ olur. Herhangi iki terim arasındaki ilişki $a_q - a_p = (q - p)d$ biçimindedir.'
          },
          {
            title: 'Aritmetik Dizi İlk $n$ Terim Toplamı',
            tex: 'Bir aritmetik dizinin ilk $n$ teriminin toplamı $S_n = \\frac{n}{2}(a_1 + a_n) = \\frac{n}{2}[2a_1 + (n - 1)d]$ formülüyle hesaplanır.'
          },
          {
            title: 'Geometrik Dizi Genel Terimi',
            tex: 'Ortak çarpanı $r$ olan $(a_n)$ geometrik dizisinde $a_n = a_1 \\cdot r^{n - 1}$ ve herhangi iki terim arasında $\\frac{a_q}{a_p} = r^{q - p}$ bağıntısı geçerlidir.'
          },
          {
            title: 'Dizinin Tam Sayı Terimleri',
            tex: '$a_n = \\frac{kn + m}{n + 1}$ biçimindeki bir dizide polinom bölmesi yapılarak $a_n = k + \\frac{m - k}{n + 1}$ yazılır. İndis $n \\in \\mathbb{Z}^+$ olduğundan $n + 1 \\ge 2$ koşulunu sağlayan bölenler sayılır.'
          }
        ],
        example: {
          questionTex: '$(a_n)$ bir aritmetik dizi olmak üzere $a_3 = 11$ ve $a_7 = 27$ olduğuna göre $a_{10}$ kaçtır?',
          stepsTex: [
            'Aritmetik dizide $a_7 - a_3 = (7 - 3)d = 4d$ eşitliği yazılır.',
            '$27 - 11 = 4d \\implies 4d = 16 \\implies d = 4$ bulunur.',
            '$a_{10} = a_7 + (10 - 7)d = 27 + 3 \\cdot 4 = 39$ olarak hesaplanır.'
          ],
          answerTex: '$39$'
        }
      },
      templates: [
        // 1) Aritmetik dizi terim bulma: a_p ve a_q verilip a_r sorulsun
        function templateArithTerm() {
          const a1 = randInt(-5, 12);
          const d = pick([-4, -3, -2, 2, 3, 4, 5, 6]);
          const p = randInt(2, 5);
          const q = randInt(p + 2, p + 5);
          const r = randInt(q + 2, q + 6);
          const ap = a1 + (p - 1) * d;
          const aq = a1 + (q - 1) * d;
          const answer = a1 + (r - 1) * d;

          return {
            questionTex: `$(a_n)$ bir aritmetik dizi olmak üzere $a_{${p}} = ${ap}$ ve $a_{${q}} = ${aq}$ olduğuna göre $a_{${r}}$ terimi kaçtır?`,
            answer,
            answerTex: `$${answer}$`,
            answerType: 'numeric',
            nonNegative: false,
            distractors: makeDistractors(
              answer,
              [answer + d, answer - d, aq + (r - q - 1) * d, answer + 2 * d, aq + (r - p) * d],
              false
            ),
            stepsTex: [
              `Aritmetik dizide $a_{${q}} - a_{${p}} = (${q} - ${p})d$ olduğundan $${aq} - (${ap}) = ${q - p}d$ elde edilir.`,
              `Buradan $${aq - ap} = ${q - p}d \\implies d = ${d}$ bulunur.`,
              `$a_{${r}} = a_{${q}} + (${r} - ${q})d = ${aq} + ${r - q} \\cdot (${d}) = ${answer}$ olarak hesaplanır.`
            ]
          };
        },

        // 2) Aritmetik dizi toplamı: ilk terimi a_1, ortak farkı d, ilk n terim toplamı S_n (n çift)
        function templateArithSum() {
          const a1 = randInt(-4, 15);
          const d = pick([-3, -2, 2, 3, 4, 5]);
          const n = pick([8, 10, 12, 14, 16, 18, 20]);
          const an = a1 + (n - 1) * d;
          const answer = (n / 2) * (a1 + an);

          return {
            questionTex: `İlk terimi $a_1 = ${a1}$ ve ortak farkı $d = ${d}$ olan bir aritmetik dizinin ilk $${n}$ teriminin toplamı $S_{${n}}$ kaçtır?`,
            answer,
            answerTex: `$${answer}$`,
            answerType: 'numeric',
            nonNegative: false,
            distractors: makeDistractors(
              answer,
              [answer + n, answer - n, (n / 2) * (2 * a1 + n * d), n * (a1 + an), an],
              false
            ),
            stepsTex: [
              `Önce $${n}.$ terim $a_{${n}} = a_1 + (${n} - 1)d = ${a1} + ${n - 1} \\cdot (${d}) = ${an}$ bulunur.`,
              `İlk $${n}$ terim toplamı formülü $S_{${n}} = \\frac{${n}}{2}(a_1 + a_{${n}})$ uygulanır.`,
              `$S_{${n}} = ${n / 2} \\cdot (${a1} + (${an})) = ${n / 2} \\cdot (${a1 + an}) = ${answer}$ olarak hesaplanır.`
            ]
          };
        },

        // 3) Geometrik dizi: pozitif terimli (a_n) dizisinde a_p ve a_q verilip a_k veya ortak çarpan r sorulsun
        function templateGeomSequence() {
          const ratio = pick([2, 3]);
          const a1 = randInt(1, 5);
          const p = randInt(2, 3);
          const diff = pick([2, 3]);
          const q = p + diff;
          const ap = a1 * Math.pow(ratio, p - 1);
          const aq = a1 * Math.pow(ratio, q - 1);
          const askRatio = pick([true, false]);

          if (askRatio) {
            const answer = ratio;
            return {
              questionTex: `Pozitif terimli $(a_n)$ geometrik dizisinde $a_{${p}} = ${ap}$ ve $a_{${q}} = ${aq}$ olduğuna göre bu dizinin ortak çarpanı $r$ kaçtır?`,
              answer,
              answerTex: `$${answer}$`,
              answerType: 'numeric',
              nonNegative: true,
              distractors: makeDistractors(
                answer,
                [ratio + 1, ratio + 2, ratio === 2 ? 4 : 9, ratio === 2 ? 3 : 2, ratio + 3],
                true
              ),
              stepsTex: [
                `Geometrik dizide $\\frac{a_{${q}}}{a_{${p}}} = r^{${q} - ${p}} = r^{${diff}}$ eşitliği yazılır.`,
                `$r^{${diff}} = \\frac{${aq}}{${ap}} = ${Math.pow(ratio, diff)}$ bulunur.`,
                `Dizi pozitif terimli olduğundan $r > 0$ alınır ve $r = ${answer}$ elde edilir.`
              ]
            };
          }

          const stepUp = ratio === 3 && q >= 5 ? 1 : pick([1, 2]);
          const k = q + stepUp;
          const answer = a1 * Math.pow(ratio, k - 1);

          return {
            questionTex: `Pozitif terimli $(a_n)$ geometrik dizisinde $a_{${p}} = ${ap}$ ve $a_{${q}} = ${aq}$ olduğuna göre $a_{${k}}$ terimi kaçtır?`,
            answer,
            answerTex: `$${answer}$`,
            answerType: 'numeric',
            nonNegative: true,
            distractors: makeDistractors(
              answer,
              [answer * ratio, Math.max(1, Math.round(answer / ratio)), aq + (aq - ap), answer + aq, a1 * Math.pow(ratio, k)],
              true
            ),
            stepsTex: [
              `Geometrik dizide $\\frac{a_{${q}}}{a_{${p}}} = r^{${q} - ${p}}$ olduğundan $r^{${diff}} = \\frac{${aq}}{${ap}} = ${Math.pow(ratio, diff)}$ olur.`,
              `Dizi pozitif terimli olduğu için ortak çarpan $r = ${ratio}$ bulunur.`,
              `$a_{${k}} = a_{${q}} \\cdot r^{${k} - ${q}} = ${aq} \\cdot ${ratio}^{${stepUp}} = ${answer}$ olarak hesaplanır.`
            ]
          };
        },

        // 4) Genel terim: a_n = (kn + m) / (n + 1) dizisinin kaç terimi tam sayıdır?
        function templateIntegerTerms() {
          const k = randInt(2, 6);
          const D = pick([12, 16, 18, 20, 24, 28, 30, 32, 36, 40, 42, 48, 54, 60]);
          const m = k + D;
          const divs = positiveDivisors(D);
          const validDivs = divs.filter((v) => v >= 2);
          const answer = validDivs.length;

          return {
            questionTex: `Genel terimi $a_n = \\frac{${k}n ${signedTerm(m)}}{n + 1}$ olan $(a_n)$ dizisinin kaç terimi tam sayıdır?`,
            answer,
            answerTex: `$${answer}$`,
            answerType: 'numeric',
            nonNegative: true,
            distractors: makeDistractors(
              answer,
              [divs.length, answer - 1, answer + 2, Math.max(1, answer - 2), divs.length + 1],
              true
            ),
            stepsTex: [
              `Polinom bölmesi yapılarak $a_n = \\frac{${k}(n + 1) + ${D}}{n + 1} = ${k} + \\frac{${D}}{n + 1}$ yazılır.`,
              `$a_n$ ifadesinin tam sayı olması için $n + 1$ sayısı $${D}$ sayısının pozitif bir böleni olmalıdır.`,
              `$${D}$ sayısının pozitif tam bölenleri $\\{${divs.join(', ')}\\}$ olup toplam $${divs.length}$ tanedir.`,
              `Dizi indisi $n \\ge 1$ olduğundan $n + 1 \\ge 2$ olmalıdır. Dolayısıyla $n + 1 = 1$ değeri elenir ve geriye $${divs.length} - 1 = ${answer}$ tam sayı terim kalır.`
            ]
          };
        }
      ]
    };

    return [topic6, topic7];
  }
};


'use strict';

globalThis.__AYT_NEW_8__ = {
  createTopics(U) {
    const randInt = (min, max) => {
      if (U && typeof U.randInt === 'function') return U.randInt(min, max);
      return Math.floor(Math.random() * (max - min + 1)) + min;
    };

    const pick = (arr) => {
      if (U && typeof U.pick === 'function') return U.pick(arr);
      return arr[randInt(0, arr.length - 1)];
    };

    const shuffle = (arr) => {
      const copy = arr.slice();
      if (U && typeof U.shuffle === 'function') return U.shuffle(copy);
      for (let i = copy.length - 1; i > 0; i--) {
        const j = randInt(0, i);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    let localSeq = 0;
    const makeId = (templateId) => {
      if (U && typeof U.makeId === 'function') return U.makeId(templateId);
      localSeq += 1;
      return `${templateId}_${Date.now()}_${localSeq}`;
    };

    const buildIntOptions = (correct, candidates = [], { positiveOnly = false } = {}) => {
      if (!Number.isInteger(correct)) {
        throw new Error(`Tam sayı olmayan sonuç üretildi: ${correct}`);
      }
      const set = new Set([correct]);
      for (const c of candidates) {
        if (Number.isInteger(c) && Math.abs(c) <= 10000 && (!positiveOnly || c > 0)) {
          set.add(c);
          if (set.size === 5) break;
        }
      }
      const offsets = shuffle([-4, -3, -2, -1, 1, 2, 3, 4, 5, -5, 6, -6, 8, -8, 10, -10]);
      for (const off of offsets) {
        if (set.size === 5) break;
        const val = correct + off;
        if (Math.abs(val) <= 10000 && (!positiveOnly || val > 0)) {
          set.add(val);
        }
      }
      let extra = 1;
      while (set.size < 5) {
        const val = correct + extra;
        if (!positiveOnly || val > 0) set.add(val);
        extra += 1;
      }
      const ordered = shuffle(Array.from(set).slice(0, 5));
      const correctIndex = ordered.indexOf(correct);
      const options = ordered.map((v) => `$${v}$`);
      return { options, correctIndex };
    };

    const signedTerm = (coeff, exprTex) => {
      const absC = Math.abs(coeff);
      const sign = coeff < 0 ? '-' : '+';
      const body = absC === 1 && exprTex ? exprTex : `${absC}${exprTex}`;
      return `${sign} ${body}`;
    };

    const signedConst = (c) => (c < 0 ? `- ${Math.abs(c)}` : `+ ${c}`);

    const signedVal = (v, isFirst = false) => {
      if (isFirst) return `${v}`;
      return v < 0 ? `- ${Math.abs(v)}` : `+ ${v}`;
    };

    const topic8 = {
      id: 'ayt_trigonometri',
      examId: 'ayt',
      number: 8,
      title: 'Trigonometri',
      subtitle: 'Özdeşlikler, özel açılar, dik üçgen oranları ve iki kat açı',
      osymWeight: '4-5 Soru',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Temel Pisagor Özdeşliği',
            formulaTex: '$$\\sin^2 x + \\cos^2 x = 1$$',
            note: 'Her $x \\in \\mathbb{R}$ için geçerlidir; sadeleştirmelerde $\\sin^2 x = 1 - \\cos^2 x$ ve $\\cos^2 x = 1 - \\sin^2 x$ biçimleri sıkça kullanılır.',
          },
          {
            title: 'Tanjant ve Kotanjant Özdeşliği',
            formulaTex: '$$\\tan x \\cdot \\cot x = 1$$',
            note: 'Tanımlı olduğu her $x$ açısı için $\\tan x = \\dfrac{\\sin x}{\\cos x}$ ve $\\cot x = \\dfrac{\\cos x}{\\sin x}$ olduğundan çarpımları $1$ olur.',
          },
          {
            title: 'Özel Açıların Trigonometrik Değerleri',
            formulaTex: '$$\\sin 30^\\circ = \\cos 60^\\circ = \\frac{1}{2}, \\quad \\sin 45^\\circ = \\cos 45^\\circ = \\frac{\\sqrt{2}}{2}, \\quad \\sin 60^\\circ = \\cos 30^\\circ = \\frac{\\sqrt{3}}{2}$$',
            note: 'Ayrıca $\\tan 45^\\circ = \\cot 45^\\circ = 1$, $\\tan 30^\\circ = \\cot 60^\\circ = \\dfrac{\\sqrt{3}}{3}$ ve $\\tan 60^\\circ = \\cot 30^\\circ = \\sqrt{3}$ değerleri bilinmelidir.',
          },
          {
            title: 'İki Kat Açı Formülleri',
            formulaTex: '$$\\sin 2x = 2\\sin x \\cos x, \\qquad \\cos 2x = \\cos^2 x - \\sin^2 x$$',
            note: 'Kosinüs iki kat açı özdeşliği $\\cos 2x = 2\\cos^2 x - 1 = 1 - 2\\sin^2 x$ biçimlerinde de yazılabilir; $(\\sin x + \\cos x)^2 = 1 + \\sin 2x$ eşitliği sık kullanılır.',
          },
        ],
        example: {
          title: 'Adım Adım Çözümlü Örnek',
          questionTex: '$x$ bir dar açı ve $\\sin x = \\dfrac{3}{5}$ olduğuna göre $25\\sin 2x + 5\\cos x$ ifadesinin değeri kaçtır?',
          stepsTex: [
            '$x$ dar açı olduğundan $3$-$4$-$5$ dik üçgeninde karşı dik kenar $3$, hipotenüs $5$ ve komşu dik kenar $4$ olur.',
            'Buradan $\\cos x = \\dfrac{4}{5}$ bulunur.',
            'İki kat açı formülünden $\\sin 2x = 2\\sin x \\cos x = 2 \\cdot \\dfrac{3}{5} \\cdot \\dfrac{4}{5} = \\dfrac{24}{25}$ elde edilir.',
            'Verilen ifadede yerine yazalım: $25 \\cdot \\dfrac{24}{25} + 5 \\cdot \\dfrac{4}{5} = 24 + 4 = 28$.',
          ],
          answerTex: '$28$',
        },
      },
      templates: [
        // 1) Özel Açılar Değer Hesabı
        {
          id: 'ayt_trig_special_angles',
          title: 'Özel Açılar Değer Hesabı',
          answerType: 'numeric',
          difficulty: 'kolay',
          generate() {
            const variant = randInt(1, 3);
            let stemTex = '';
            let ans = 0;
            let distractors = [];
            let solutionTex = '';

            if (variant === 1) {
              // a * sin^2(60) ± b * cos(60) ± c * tan(45)
              const k = randInt(1, 5);
              const m = randInt(1, 6);
              const a = 4 * k;
              const b = 2 * m;
              const s2 = pick([1, -1]);
              const c = randInt(2, 7);
              const s3 = pick([1, -1]);

              const t1 = 3 * k;
              const t2 = s2 * m;
              const t3 = s3 * c;
              ans = t1 + t2 + t3;

              const expr = `${a}\\sin^2 60^\\circ ${signedTerm(s2 * b, '\\cos 60^\\circ')} ${signedTerm(s3 * c, '\\tan 45^\\circ')}`;
              stemTex = `$$${expr}$$ ifadesinin değeri kaçtır?`;

              distractors = [
                t1 - t2 + t3,
                t1 + t2 - t3,
                2 * k + t2 + t3,
                k + t2 + t3,
                ans + 2,
                ans - 2,
                ans + 1,
                ans - 1,
              ];

              solutionTex =
                `Özel açı değerlerini yerine yazalım: $\\sin 60^\\circ = \\dfrac{\\sqrt{3}}{2}$, $\\cos 60^\\circ = \\dfrac{1}{2}$ ve $\\tan 45^\\circ = 1$ olur.\n` +
                `Buradan $\\sin^2 60^\\circ = \\left(\\dfrac{\\sqrt{3}}{2}\\right)^2 = \\dfrac{3}{4}$ elde edilir.\n` +
                `İfadeyi hesaplayalım: $${a} \\cdot \\dfrac{3}{4} ${s2 > 0 ? '+' : '-'} ${b} \\cdot \\dfrac{1}{2} ${s3 > 0 ? '+' : '-'} ${c} \\cdot 1 = ${signedVal(t1, true)} ${signedVal(t2)} ${signedVal(t3)} = ${ans}$.`;
            } else if (variant === 2) {
              // a * cos^2(45) ± b * sin(30) ± c * cot(45)
              const k = randInt(2, 7);
              const m = randInt(1, 6);
              const a = 2 * k;
              const b = 2 * m;
              const s2 = pick([1, -1]);
              const c = randInt(2, 7);
              const s3 = pick([1, -1]);

              const t1 = k;
              const t2 = s2 * m;
              const t3 = s3 * c;
              ans = t1 + t2 + t3;

              const expr = `${a}\\cos^2 45^\\circ ${signedTerm(s2 * b, '\\sin 30^\\circ')} ${signedTerm(s3 * c, '\\cot 45^\\circ')}`;
              stemTex = `$$${expr}$$ ifadesinin değeri kaçtır?`;

              distractors = [
                t1 - t2 + t3,
                t1 + t2 - t3,
                2 * k + t2 + t3,
                ans + 2,
                ans - 2,
                ans + 1,
                ans - 1,
              ];

              solutionTex =
                `Özel açı değerlerini yerine yazalım: $\\cos 45^\\circ = \\dfrac{\\sqrt{2}}{2}$, $\\sin 30^\\circ = \\dfrac{1}{2}$ ve $\\cot 45^\\circ = 1$ olur.\n` +
                `Buradan $\\cos^2 45^\\circ = \\left(\\dfrac{\\sqrt{2}}{2}\\right)^2 = \\dfrac{1}{2}$ elde edilir.\n` +
                `İfadeyi hesaplayalım: $${a} \\cdot \\dfrac{1}{2} ${s2 > 0 ? '+' : '-'} ${b} \\cdot \\dfrac{1}{2} ${s3 > 0 ? '+' : '-'} ${c} \\cdot 1 = ${signedVal(t1, true)} ${signedVal(t2)} ${signedVal(t3)} = ${ans}$.`;
            } else {
              // a * cos^2(30) ± b * sin^2(45) ± c * tan(45)
              const k = randInt(1, 5);
              const m = randInt(1, 6);
              const a = 4 * k;
              const b = 2 * m;
              const s2 = pick([1, -1]);
              const c = randInt(2, 7);
              const s3 = pick([1, -1]);

              const t1 = 3 * k;
              const t2 = s2 * m;
              const t3 = s3 * c;
              ans = t1 + t2 + t3;

              const expr = `${a}\\cos^2 30^\\circ ${signedTerm(s2 * b, '\\sin^2 45^\\circ')} ${signedTerm(s3 * c, '\\tan 45^\\circ')}`;
              stemTex = `$$${expr}$$ ifadesinin değeri kaçtır?`;

              distractors = [
                t1 - t2 + t3,
                t1 + t2 - t3,
                k + t2 + t3,
                t1 + 2 * t2 + t3,
                ans + 2,
                ans - 2,
                ans + 1,
                ans - 1,
              ];

              solutionTex =
                `Özel açı değerlerinden $\\cos^2 30^\\circ = \\left(\\dfrac{\\sqrt{3}}{2}\\right)^2 = \\dfrac{3}{4}$, $\\sin^2 45^\\circ = \\left(\\dfrac{\\sqrt{2}}{2}\\right)^2 = \\dfrac{1}{2}$ ve $\\tan 45^\\circ = 1$ olur.\n` +
                `Değerleri yerine yazalım: $${a} \\cdot \\dfrac{3}{4} ${s2 > 0 ? '+' : '-'} ${b} \\cdot \\dfrac{1}{2} ${s3 > 0 ? '+' : '-'} ${c} \\cdot 1 = ${signedVal(t1, true)} ${signedVal(t2)} ${signedVal(t3)} = ${ans}$.`;
            }

            const { options, correctIndex } = buildIntOptions(ans, distractors);
            return {
              id: makeId('ayt_trig_special_angles'),
              topicId: 'ayt_trigonometri',
              templateId: 'ayt_trig_special_angles',
              difficulty: 'kolay',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          },
        },

        // 2) Temel Özdeşlik Sadeleştirme
        {
          id: 'ayt_trig_identities',
          title: 'Temel Özdeşlik Sadeleştirme',
          answerType: 'numeric',
          difficulty: 'orta',
          generate() {
            const variant = randInt(1, 2);
            let stemTex = '';
            let ans = 0;
            let distractors = [];
            let solutionTex = '';

            if (variant === 1) {
              // a*sin^2(x) ± b*tan(x)*cot(x) + a*cos^2(x) ± c
              const a = randInt(2, 9);
              const b = randInt(2, 8);
              const s2 = pick([1, -1]);
              const c = pick([-7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8]);

              ans = a + s2 * b + c;

              const expr = `${a}\\sin^2 x ${signedTerm(s2 * b, '\\tan x \\cdot \\cot x')} + ${a}\\cos^2 x ${signedConst(c)}`;
              stemTex = `Tanımlı olduğu $x$ gerçek sayıları için $$${expr}$$ ifadesinin değeri kaçtır?`;

              distractors = [
                a - s2 * b + c,
                2 * a + s2 * b + c,
                a + s2 * b - c,
                s2 * b + c,
                ans + 1,
                ans - 1,
                ans + 2,
              ];

              solutionTex =
                `Aynı katsayılı terimleri gruplayalım: $${a}(\\sin^2 x + \\cos^2 x) ${signedTerm(s2 * b, '(\\tan x \\cdot \\cot x)')} ${signedConst(c)}$.\n` +
                `Temel özdeşliklerden $\\sin^2 x + \\cos^2 x = 1$ ve $\\tan x \\cdot \\cot x = 1$ olduğundan:\n` +
                `$${a} \\cdot 1 ${s2 > 0 ? '+' : '-'} ${b} \\cdot 1 ${signedConst(c)} = ${a} ${signedVal(s2 * b)} ${signedVal(c)} = ${ans}$ bulunur.`;
            } else {
              // k*(sin x + cos x)^2 - k*sin(2x) ± b*tan(x)*cot(x) ± c
              // veya k*(sin x - cos x)^2 + k*sin(2x) ± b*tan(x)*cot(x) ± c
              const plusForm = pick([true, false]);
              const k = randInt(2, 6);
              const b = randInt(2, 7);
              const s2 = pick([1, -1]);
              const c = pick([-6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7]);

              ans = k + s2 * b + c;

              const sqPart = plusForm
                ? `${k}(\\sin x + \\cos x)^2 - ${k}\\sin 2x`
                : `${k}(\\sin x - \\cos x)^2 + ${k}\\sin 2x`;
              const expr = `${sqPart} ${signedTerm(s2 * b, '\\tan x \\cdot \\cot x')} ${signedConst(c)}`;
              stemTex = `Tanımlı olduğu $x$ gerçek sayıları için $$${expr}$$ ifadesinin değeri kaçtır?`;

              distractors = [
                k - s2 * b + c,
                2 * k + s2 * b + c,
                s2 * b + c,
                k + s2 * b - c,
                ans + 1,
                ans - 1,
                ans + 2,
              ];

              const expandStep = plusForm
                ? `$(\\sin x + \\cos x)^2 = \\sin^2 x + 2\\sin x \\cos x + \\cos^2 x = 1 + \\sin 2x$ olduğundan $(\\sin x + \\cos x)^2 - \\sin 2x = 1$ olur.`
                : `$(\\sin x - \\cos x)^2 = \\sin^2 x - 2\\sin x \\cos x + \\cos^2 x = 1 - \\sin 2x$ olduğundan $(\\sin x - \\cos x)^2 + \\sin 2x = 1$ olur.`;

              solutionTex =
                `${expandStep}\n` +
                `Ayrıca $\\tan x \\cdot \\cot x = 1$ özdeşliğini kullanırsak ifade $${k} \\cdot 1 ${s2 > 0 ? '+' : '-'} ${b} \\cdot 1 ${signedConst(c)}$ biçimine dönüşür.\n` +
                `Buradan sonuç $${k} ${signedVal(s2 * b)} ${signedVal(c)} = ${ans}$ elde edilir.`;
            }

            const { options, correctIndex } = buildIntOptions(ans, distractors);
            return {
              id: makeId('ayt_trig_identities'),
              topicId: 'ayt_trigonometri',
              templateId: 'ayt_trig_identities',
              difficulty: 'orta',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          },
        },

        // 3) Dik Üçgen Oranları (Pisagor Üçlüleri: 3-4-5, 5-12-13, 8-15-17)
        {
          id: 'ayt_trig_right_triangle',
          title: 'Dik Üçgen ve Pisagor Üçlüleri',
          answerType: 'numeric',
          difficulty: 'orta',
          generate() {
            const triples = [
              { a: 3, b: 4, c: 5 },
              { a: 4, b: 3, c: 5 },
              { a: 5, b: 12, c: 13 },
              { a: 12, b: 5, c: 13 },
              { a: 8, b: 15, c: 17 },
              { a: 15, b: 8, c: 17 },
            ];
            const { a, b, c } = pick(triples);
            if (a * a + b * b !== c * c) {
              throw new Error('Pisagor üçlüsü doğrulaması başarısız.');
            }

            const mode = pick(['cos_tan', 'cos_cot']);
            const p = pick([1, 2]);
            const q = pick([1, 2]);
            const sign = pick([1, -1]);

            const coeff1 = p * c;
            let coeff2 = 0;
            let term2Tex = '';
            let val1 = p * b;
            let val2 = 0;
            let ans = 0;
            let ratioDesc = '';
            let subStep = '';
            let distractors = [];

            if (mode === 'cos_tan') {
              // (p*c)*cos x ± (q*b)*tan x = p*b ± q*a
              coeff2 = q * b;
              term2Tex = '\\tan x';
              val2 = sign * q * a;
              ans = val1 + val2;
              ratioDesc = `$\\cos x = \\dfrac{${b}}{${c}}$ ve $\\tan x = \\dfrac{${a}}{${b}}$`;
              subStep = `$${coeff1} \\cdot \\dfrac{${b}}{${c}} ${sign > 0 ? '+' : '-'} ${coeff2} \\cdot \\dfrac{${a}}{${b}} = ${val1} ${signedVal(val2)} = ${ans}$`;
              distractors = [
                val1 - val2,
                p * a + sign * q * b,
                b + a,
                c + a,
                ans + 2,
                ans - 2,
                ans + 1,
                ans - 1,
              ];
            } else {
              // (p*c)*cos x ± (q*a)*cot x = p*b ± q*b
              // Avoid trivial 0 when p === q and sign === -1
              const safeSign = p === q && sign === -1 ? 1 : sign;
              coeff2 = q * a;
              term2Tex = '\\cot x';
              val2 = safeSign * q * b;
              ans = val1 + val2;
              ratioDesc = `$\\cos x = \\dfrac{${b}}{${c}}$ ve $\\cot x = \\dfrac{${b}}{${a}}$`;
              subStep = `$${coeff1} \\cdot \\dfrac{${b}}{${c}} ${safeSign > 0 ? '+' : '-'} ${coeff2} \\cdot \\dfrac{${b}}{${a}} = ${val1} ${signedVal(val2)} = ${ans}$`;
              distractors = [
                p * a + safeSign * q * a,
                p * b + safeSign * q * a,
                b + c,
                ans + 2,
                ans - 2,
                ans + 1,
                ans - 1,
              ];
              const expr = `${coeff1}\\cos x ${signedTerm(safeSign * coeff2, term2Tex)}`;
              const stemTex = `$x$ bir dar açı ve $\\sin x = \\dfrac{${a}}{${c}}$ olduğuna göre $$${expr}$$ ifadesinin değeri kaçtır?`;
              const solutionTex =
                `$x$ dar açısı için bir dik üçgen çizelim: karşı dik kenar $${a}$, hipotenüs $${c}$ olduğundan Pisagor teoremiyle komşu dik kenar $\\sqrt{${c}^2 - ${a}^2} = ${b}$ bulunur.\n` +
                `Dik üçgenden ${ratioDesc} oranları elde edilir.\n` +
                `Verilen ifadede yerine yazıp sadeleştirelim: ${subStep}.`;

              const { options, correctIndex } = buildIntOptions(ans, distractors);
              return {
                id: makeId('ayt_trig_right_triangle'),
                topicId: 'ayt_trigonometri',
                templateId: 'ayt_trig_right_triangle',
                difficulty: 'orta',
                answerType: 'numeric',
                stemTex,
                options,
                correctIndex,
                solutionTex,
              };
            }

            const expr = `${coeff1}\\cos x ${signedTerm(sign * coeff2, term2Tex)}`;
            const stemTex = `$x$ bir dar açı ve $\\sin x = \\dfrac{${a}}{${c}}$ olduğuna göre $$${expr}$$ ifadesinin değeri kaçtır?`;
            const solutionTex =
              `$x$ dar açısı için bir dik üçgen çizelim: karşı dik kenar $${a}$, hipotenüs $${c}$ olduğundan Pisagor teoremiyle komşu dik kenar $\\sqrt{${c}^2 - ${a}^2} = ${b}$ bulunur.\n` +
              `Dik üçgenden ${ratioDesc} oranları elde edilir.\n` +
              `Verilen ifadede yerine yazıp sadeleştirelim: ${subStep}.`;

            const { options, correctIndex } = buildIntOptions(ans, distractors);
            return {
              id: makeId('ayt_trig_right_triangle'),
              topicId: 'ayt_trigonometri',
              templateId: 'ayt_trig_right_triangle',
              difficulty: 'orta',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          },
        },

        // 4) İki Kat Açı (sin 2x ve cos 2x)
        {
          id: 'ayt_trig_double_angle',
          title: 'İki Kat Açı Formülleri',
          answerType: 'numeric',
          difficulty: 'zor',
          generate() {
            const triples = [
              { a: 3, b: 4, c: 5 },
              { a: 4, b: 3, c: 5 },
              { a: 5, b: 12, c: 13 },
              { a: 12, b: 5, c: 13 },
            ];
            const { a, b, c } = pick(triples);
            const cSq = c * c;
            if (a * a + b * b !== cSq) {
              throw new Error('İki kat açı Pisagor üçlüsü doğrulaması başarısız.');
            }

            const askSin = pick([true, false]);
            let stemTex = '';
            let ans = 0;
            let distractors = [];
            let solutionTex = '';

            if (askSin) {
              // c^2 * sin(2x) = 2 * a * b
              ans = 2 * a * b;
              stemTex = `$x$ bir dar açı ve $\\sin x = \\dfrac{${a}}{${c}}$ olduğuna göre $$${cSq} \\cdot \\sin 2x$$ ifadesinin değeri kaçtır?`;

              distractors = [
                a * b,
                Math.abs(b * b - a * a),
                2 * a * c,
                ans + 2,
                ans - 2,
                ans + 4,
                ans - 4,
              ];

              solutionTex =
                `$x$ dar açı olduğundan $${a}$-$${b}$-$${c}$ dik üçgeninden $\\cos x = \\dfrac{${b}}{${c}}$ bulunur.\n` +
                `İki kat açı formülünden $\\sin 2x = 2\\sin x \\cos x = 2 \\cdot \\dfrac{${a}}{${c}} \\cdot \\dfrac{${b}}{${c}} = \\dfrac{${ans}}{${cSq}}$ elde edilir.\n` +
                `Buradan $${cSq} \\cdot \\sin 2x = ${cSq} \\cdot \\dfrac{${ans}}{${cSq}} = ${ans}$ bulunur.`;
            } else {
              // c^2 * cos(2x) = b^2 - a^2
              ans = b * b - a * a;
              stemTex = `$x$ bir dar açı ve $\\sin x = \\dfrac{${a}}{${c}}$ olduğuna göre $$${cSq} \\cdot \\cos 2x$$ ifadesinin değeri kaçtır?`;

              distractors = [
                -ans,
                2 * a * b,
                b * b + a * a,
                ans + 2,
                ans - 2,
                ans + 4,
                ans - 4,
              ];

              solutionTex =
                `$x$ dar açı olduğundan $${a}$-$${b}$-$${c}$ dik üçgeninden $\\cos x = \\dfrac{${b}}{${c}}$ bulunur.\n` +
                `İki kat açı formülünden $\\cos 2x = \\cos^2 x - \\sin^2 x = \\left(\\dfrac{${b}}{${c}}\\right)^2 - \\left(\\dfrac{${a}}{${c}}\\right)^2 = \\dfrac{${b * b} - ${a * a}}{${cSq}} = \\dfrac{${ans}}{${cSq}}$ elde edilir.\n` +
                `Buradan $${cSq} \\cdot \\cos 2x = ${cSq} \\cdot \\dfrac{${ans}}{${cSq}} = ${ans}$ bulunur.`;
            }

            const { options, correctIndex } = buildIntOptions(ans, distractors, {
              positiveOnly: askSin,
            });

            return {
              id: makeId('ayt_trig_double_angle'),
              topicId: 'ayt_trigonometri',
              templateId: 'ayt_trig_double_angle',
              difficulty: 'zor',
              answerType: 'numeric',
              stemTex,
              options,
              correctIndex,
              solutionTex,
            };
          },
        },
      ],
    };

    return [topic8];
  },
};


'use strict';

globalThis.__AYT_NEW_9__ = {
  createTopics(U) {
    const NONZERO_SMALL = [-7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7];
    const NONZERO_MID = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
    const COEFFS_NONUNIT = [-5, -4, -3, -2, 2, 3, 4, 5];
    const POS_COEFFS = [2, 3, 4, 5, 6, 7, 8, 9];

    function fmtParen(n) {
      return n < 0 ? `(${n})` : `${n}`;
    }

    function fmtApproach(a, side) {
      const base = a < 0 ? `(${a})` : `${a}`;
      if (side === '+') return `${base}^{+}`;
      if (side === '-') return `${base}^{-}`;
      return `${a}`;
    }

    function fmtLinearFactor(r) {
      return `(${U.formatPoly([1, -r], 'x')})`;
    }

    function fmtSignedVal(n) {
      return U.formatSigned(n, false);
    }

    function fmtFuncCombo(p, q, r) {
      const first = U.formatTerm(p, 'f(x)', true);
      const second = U.formatTerm(q, 'g(x)', false);
      const third = U.formatSigned(r, false);
      return `${first} ${second} ${third}`;
    }

    function buildNumericQuestion({
      templateId,
      stemTex,
      answer,
      distractors,
      solutionTex,
    }) {
      if (!Number.isSafeInteger(answer) || Math.abs(answer) > 10000) {
        throw new Error(`Geçersiz tam sayı cevap (${templateId}): ${answer}`);
      }
      const { options, correctIndex } = U.buildNumericOptions(answer, distractors);
      return {
        id: U.makeId(templateId),
        topicId: 'ayt_limit',
        templateId,
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    }

    const topic9 = {
      id: 'ayt_limit',
      examId: 'ayt',
      number: 9,
      title: 'Limit ve Süreklilik',
      subtitle: 'Polinom limiti, 0/0 belirsizliği, sağ-sol limit ve süreklilik',
      osymWeight: '2-3 Soru',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Sağdan ve Soldan Limit Eşitliği',
            formulaTex: '$$\\lim_{x \\to a^{-}} f(x) = \\lim_{x \\to a^{+}} f(x) = L \\iff \\lim_{x \\to a} f(x) = L$$',
            bodyTex:
              'Bir $f$ fonksiyonunun $x = a$ noktasında limitinin var olması için sağdan ve soldan limit değerlerinin sonlu bir gerçek sayıya eşit olması gerekir. Parçalı ve mutlak değerli fonksiyonlarda kritik nokta mutlaka sağdan ve soldan ayrı incelenir.',
          },
          {
            title: 'Sıfır Bölü Sıfır Belirsizliğinde Çarpanlara Ayırma',
            formulaTex: '$$\\lim_{x \\to a} \\frac{P(x)}{Q(x)} = \\frac{0}{0} \\implies \\text{Ortak } (x - a) \\text{ çarpanı sadeleştirilir}$$',
            bodyTex:
              '$x = a$ değeri doğrudan yazıldığında $\\frac{0}{0}$ belirsizliği oluşuyorsa pay ve payda çarpanlara ayrılır. İki kare farkı veya üç terimli ayrıştırma ile belirsizliğe yol açan $(x - a)$ çarpanı sadeleştirildikten sonra $x = a$ yerine konur.',
          },
          {
            title: 'Bir Noktada Süreklilik Şartı',
            formulaTex: '$$\\lim_{x \\to a^{-}} f(x) = \\lim_{x \\to a^{+}} f(x) = f(a)$$',
            bodyTex:
              'Fonksiyonun $x = a$ noktasında sürekli olması için o noktada tanımlı olması, limitinin bulunması ve limit değerinin $f(a)$ görüntü değerine eşit olması şarttır. Sürekli olan her fonksiyon o noktada limitlidir ancak limitli her fonksiyon sürekli olmak zorunda değildir.',
          },
          {
            title: 'Limitin Temel Özellikleri ve Polinom Limiti',
            formulaTex: '$$\\lim_{x \\to a} \\big(p \\cdot f(x) + q \\cdot g(x) + r\\big) = p \\cdot L_{1} + q \\cdot L_{2} + r$$',
            bodyTex:
              '$\\lim_{x \\to a} f(x) = L_{1}$ ve $\\lim_{x \\to a} g(x) = L_{2}$ sonlu gerçek sayılar ise limit toplama, çıkarma, sabit katsayı ile çarpma ve çarpım işlemlerine dağılır. Polinom fonksiyonlar her gerçek sayıda sürekli olduğundan limitleri doğrudan $x = a$ yazılarak hesaplanır.',
          },
        ],
        example: {
          title: 'Çözümlü Örnek — Çarpanlara Ayırma ve Süreklilik',
          questionTex:
            '$f(x) = \\begin{cases} \\dfrac{x^2 - 5x + 6}{x - 3}, & x < 3 \\\\ 2x + k, & x \\ge 3 \\end{cases}$ parçalı fonksiyonu $x = 3$ noktasında sürekli olduğuna göre $k$ değeri kaçtır?',
          stepsTex: [
            'Süreklilik şartına göre $x = 3$ noktasında soldan limit, sağdan limit ve $f(3)$ değeri birbirine eşit olmalıdır: $\\lim_{x \\to 3^{-}} f(x) = \\lim_{x \\to 3^{+}} f(x) = f(3)$.',
            'Soldan limitte $x = 3$ yazıldığında $\\frac{9 - 15 + 6}{3 - 3} = \\frac{0}{0}$ belirsizliği gelir. Pay çarpanlara ayrılırsa $x^2 - 5x + 6 = (x - 3)(x - 2)$ olur.',
            'Belirsizliği üreten $(x - 3)$ çarpanı sadeleştirilirse $\\lim_{x \\to 3^{-}} \\frac{(x - 3)(x - 2)}{x - 3} = \\lim_{x \\to 3^{-}} (x - 2) = 3 - 2 = 1$ bulunur.',
            'Sağdan limit ve fonksiyon değeri $\\lim_{x \\to 3^{+}} (2x + k) = f(3) = 6 + k$ olduğundan $6 + k = 1 \\implies k = -5$ elde edilir.',
          ],
          answerTex: '$-5$',
          solutionTex:
            'Soldan limitte $\\frac{0}{0}$ belirsizliğini gidermek için payı $x^2 - 5x + 6 = (x - 3)(x - 2)$ biçiminde ayırıp $(x - 3)$ çarpanını sadeleştiririz: $\\lim_{x \\to 3^{-}} (x - 2) = 1$. Sağdan limit ve görüntü değeri $f(3) = 2 \\cdot 3 + k = 6 + k$ olur. Süreklilikten $6 + k = 1 \\implies k = -5$ bulunur.',
        },
      },
      templates: [
        // 1) 0/0 Belirsizliği (İki Kare Farkı / Çarpanlara Ayırma)
        {
          id: 'ayt_limit_zero_over_zero',
          title: '0/0 Belirsizliği (Çarpanlara Ayırma)',
          difficulty: 'kolay',
          answerType: 'numeric',
          generate() {
            const isDiffOfSquares = U.randInt(1, 10) <= 3;
            let r1;
            let r2;

            if (isDiffOfSquares) {
              r1 = U.pick(NONZERO_SMALL);
              r2 = -r1;
            } else {
              r1 = U.pick(NONZERO_SMALL);
              const r2Pool = NONZERO_SMALL.filter((v) => v !== r1 && v !== -r1);
              r2 = U.pick(r2Pool);
            }

            const b = -(r1 + r2);
            const c = r1 * r2;
            const numTex = U.formatPoly([1, b, c], 'x');
            const denTex = U.formatPoly([1, -r1], 'x');
            const reducedTex = U.formatPoly([1, -r2], 'x');
            const answer = r1 - r2;

            const stemTex =
              `Aşağıdaki limitin değeri kaçtır? ` +
              `$$\\lim_{x \\to ${r1}} \\frac{${numTex}}{${denTex}}$$`;

            const factorNote =
              r1 + r2 === 0
                ? `Paydaki $${numTex}$ ifadesi iki kare farkı özdeşliğiyle $${fmtLinearFactor(r1)}${fmtLinearFactor(r2)}$ biçiminde çarpanlara ayrılır.`
                : `Paydaki $${numTex}$ üç terimlisi, çarpımları $${c}$ ve toplamları $${b}$ olan sayılar kullanılarak $${fmtLinearFactor(r1)}${fmtLinearFactor(r2)}$ biçiminde çarpanlara ayrılır.`;

            const solutionTex =
              `İfadede $x = ${r1}$ doğrudan yazıldığında $\\frac{0}{0}$ belirsizliği oluşur. ` +
              `${factorNote} ` +
              `Belirsizliğe yol açan $${fmtLinearFactor(r1)}$ çarpanı sadeleştirilirse ` +
              `$$\\lim_{x \\to ${r1}} \\frac{${fmtLinearFactor(r1)}${fmtLinearFactor(r2)}}{${denTex}} = \\lim_{x \\to ${r1}} (${reducedTex}) = ${r1} ${fmtSignedVal(-r2)} = ${answer}$$ ` +
              `sonucu elde edilir.`;

            return buildNumericQuestion({
              templateId: 'ayt_limit_zero_over_zero',
              stemTex,
              answer,
              distractors: [
                r1 + r2,
                r2 - r1,
                -r2,
                r1 * r2,
                answer + 1,
                answer - 1,
                2 * r1,
              ],
              solutionTex,
            });
          },
        },

        // 2) Süreklilikte Bilinmeyen k Bulma (Parçalı Fonksiyon)
        {
          id: 'ayt_limit_continuity_k',
          title: 'Parçalı Fonksiyonda Süreklilik',
          difficulty: 'orta',
          answerType: 'numeric',
          generate() {
            const a = U.pick(NONZERO_MID);
            const p = U.pick(NONZERO_MID);
            const qPool = [];
            for (let v = -12; v <= 12; v++) {
              if (v !== 0) qPool.push(v);
            }
            const q = U.pick(qPool);

            const rightVal = a * a + q;
            const leftCoeffPart = p * a;
            const answer = rightVal - leftCoeffPart;

            const leftPieceTex = `${U.formatPoly([p, 0], 'x')} + k`;
            const rightPieceTex = U.formatPoly([1, 0, q], 'x');

            const stemTex =
              `Gerçek sayılar kümesinde tanımlı ` +
              `$$f(x) = \\begin{cases} ${leftPieceTex}, & x < ${a} \\\\ ${rightPieceTex}, & x \\ge ${a} \\end{cases}$$ ` +
              `fonksiyonu $x = ${a}$ noktasında sürekli olduğuna göre $k$ kaçtır?`;

            const solutionTex =
              `$f$ fonksiyonunun $x = ${a}$ noktasında sürekli olması için soldan limit, sağdan limit ve $f(${a})$ değerinin birbirine eşit olması gerekir. ` +
              `Soldan limit $\\lim_{x \\to ${fmtApproach(a, '-')}} (${leftPieceTex}) = ${p} \\cdot ${fmtParen(a)} + k = ${leftCoeffPart} + k$ olur. ` +
              `Sağdan limit ve fonksiyon değeri $\\lim_{x \\to ${fmtApproach(a, '+')}} (${rightPieceTex}) = f(${a}) = ${fmtParen(a)}^2 ${fmtSignedVal(q)} = ${a * a} ${fmtSignedVal(q)} = ${rightVal}$ olarak bulunur. ` +
              `Süreklilik eşitliğinden $$${leftCoeffPart} + k = ${rightVal} \\implies k = ${rightVal} ${fmtSignedVal(-leftCoeffPart)} = ${answer}$$ elde edilir.`;

            return buildNumericQuestion({
              templateId: 'ayt_limit_continuity_k',
              stemTex,
              answer,
              distractors: [
                rightVal + leftCoeffPart,
                -answer,
                a * a - q - leftCoeffPart,
                leftCoeffPart - rightVal,
                answer + a,
                answer - a,
                answer + 2,
              ],
              solutionTex,
            });
          },
        },

        // 3) Mutlak Değerli Sağdan/Soldan Limit
        {
          id: 'ayt_limit_abs_one_sided',
          title: 'Mutlak Değerli Sağdan-Soldan Limit',
          difficulty: 'orta',
          answerType: 'numeric',
          generate() {
            const a = U.pick(NONZERO_SMALL);
            const bPool = NONZERO_SMALL.filter((v) => v !== a);
            const b = U.pick(bPool);
            const p = U.pick(POS_COEFFS);
            const qPool = POS_COEFFS.filter((v) => v !== p);
            const q = U.pick(qPool);

            const linA = U.formatPoly([1, -a], 'x');
            const linB = U.formatPoly([1, -b], 'x');
            const answer = p - q;

            const stemTex =
              `Aşağıdaki limit toplamının değeri kaçtır? ` +
              `$$\\lim_{x \\to ${fmtApproach(a, '+')}} \\frac{|${linA}|}{${linA}} \\cdot ${p} + \\lim_{x \\to ${fmtApproach(b, '-')}} \\frac{|${linB}|}{${linB}} \\cdot ${q}$$`;

            const solutionTex =
              `İlk terimde $x \\to ${fmtApproach(a, '+')}$ iken $x > ${a}$ olduğundan $${linA} > 0$ olur; dolayısıyla $|${linA}| = ${linA}$ ve $\\frac{|${linA}|}{${linA}} = 1$ bulunur. ` +
              `İkinci terimde $x \\to ${fmtApproach(b, '-')}$ iken $x < ${b}$ olduğundan $${linB} < 0$ olur; dolayısıyla $|${linB}| = -(${linB})$ ve $\\frac{|${linB}|}{${linB}} = -1$ bulunur. ` +
              `Bu değerler yerine yazıldığında ` +
              `$$1 \\cdot ${p} + (-1) \\cdot ${q} = ${p} - ${q} = ${answer}$$ ` +
              `sonucu elde edilir.`;

            return buildNumericQuestion({
              templateId: 'ayt_limit_abs_one_sided',
              stemTex,
              answer,
              distractors: [
                p + q,
                q - p,
                -p - q,
                answer + 2,
                answer - 2,
                a - b,
                p,
              ],
              solutionTex,
            });
          },
        },

        // 4) Bileşik Limit Hesabı
        {
          id: 'ayt_limit_composite_props',
          title: 'Limit Özellikleri ile Bileşik Hesap',
          difficulty: 'kolay',
          answerType: 'numeric',
          generate() {
            const a = U.randInt(-5, 5);
            const L1 = U.pick(NONZERO_SMALL);
            const L2 = U.pick(NONZERO_SMALL);
            const p = U.pick(COEFFS_NONUNIT);
            const q = U.pick(COEFFS_NONUNIT);
            const rPool = [];
            for (let v = -9; v <= 9; v++) {
              if (v !== 0) rPool.push(v);
            }
            const r = U.pick(rPool);

            const term1 = p * L1;
            const term2 = q * L2;
            const answer = term1 + term2 + r;
            const comboTex = fmtFuncCombo(p, q, r);

            const stemTex =
              `$\\lim_{x \\to ${a}} f(x) = ${L1}$ ve $\\lim_{x \\to ${a}} g(x) = ${L2}$ olduğuna göre ` +
              `$$\\lim_{x \\to ${a}} \\big(${comboTex}\\big)$$ ` +
              `limitinin değeri kaçtır?`;

            const solutionTex =
              `Limitin toplama, çıkarma ve sabit katsayı ile çarpma özellikleri kullanıldığında ` +
              `$$\\lim_{x \\to ${a}} \\big(${comboTex}\\big) = ${p} \\cdot \\lim_{x \\to ${a}} f(x) ${fmtSignedVal(q)} \\cdot \\lim_{x \\to ${a}} g(x) ${fmtSignedVal(r)}$$ ` +
              `yazılır. Verilen $\\lim_{x \\to ${a}} f(x) = ${L1}$ ve $\\lim_{x \\to ${a}} g(x) = ${L2}$ değerleri yerine konursa ` +
              `$$${p} \\cdot ${fmtParen(L1)} ${fmtSignedVal(q)} \\cdot ${fmtParen(L2)} ${fmtSignedVal(r)} = ${term1} ${fmtSignedVal(term2)} ${fmtSignedVal(r)} = ${answer}$$ ` +
              `olarak bulunur.`;

            return buildNumericQuestion({
              templateId: 'ayt_limit_composite_props',
              stemTex,
              answer,
              distractors: [
                term1 - term2 + r,
                term1 + term2 - r,
                p * L2 + q * L1 + r,
                term1 + term2,
                (p + q) * (L1 + L2) + r,
                answer + p,
                answer - q,
              ],
              solutionTex,
            });
          },
        },
      ],
    };

    return [topic9];
  },
};


'use strict';

globalThis.__AYT_NEW_10_11__ = {
  createTopics(U) {
    function evalPoly(coeffs, x) {
      let acc = 0;
      for (let i = 0; i < coeffs.length; i++) {
        acc = acc * x + coeffs[i];
      }
      return acc;
    }

    function fmtNum(n) {
      return n < 0 ? `(${n})` : String(n);
    }

    function appendPolyTail(coeffs, varName = 'x') {
      const deg = coeffs.length - 1;
      const parts = [];
      for (let i = 0; i < coeffs.length; i++) {
        const c = coeffs[i];
        if (c === 0) continue;
        const power = deg - i;
        let varStr = '';
        if (power === 1) varStr = varName;
        else if (power > 1) varStr = `${varName}^${power}`;
        parts.push(U.formatTerm(c, varStr, false));
      }
      return parts.length > 0 ? ' ' + parts.join(' ') : '';
    }

    function pickNonZero(min, max) {
      let v = 0;
      while (v === 0) {
        v = U.randInt(min, max);
      }
      return v;
    }

    function makeNumericQuestion({
      topicId,
      templateId,
      stemTex,
      answer,
      distractors,
      solutionTex,
      optionOpts = {},
    }) {
      const { options, correctIndex } = U.buildNumericOptions(answer, distractors, optionOpts);
      return {
        id: U.makeId(templateId),
        topicId,
        templateId,
        answerType: 'numeric',
        stemTex,
        options,
        correctIndex,
        solutionTex,
      };
    }

    /* ========================================================================
     * KONU 10: TÜREV (AYT - 4 Soru)
     * ======================================================================== */

    function aytTurevPolyValue() {
      const a = U.pick([-3, -2, -1, 1, 2, 3]);
      const b = pickNonZero(-5, 5);
      const c = pickNonZero(-6, 6);
      const d = pickNonZero(-9, 9);
      const x0 = U.pick([-3, -2, -1, 1, 2, 3]);

      const polyTex = U.formatPoly([a, b, c, d], 'x');
      const derivCoeffs = [3 * a, 2 * b, c];
      const derivTex = U.formatPoly(derivCoeffs, 'x');

      const answer = evalPoly(derivCoeffs, x0);
      const fVal = evalPoly([a, b, c, d], x0);

      const distractors = [
        answer + d,
        a * x0 * x0 + b * x0 + c,
        3 * a * x0 * x0 - 2 * b * x0 + c,
        fVal,
        answer + (x0 > 0 ? 2 * b : -2 * b),
      ];

      const stemTex = `$f(x) = ${polyTex}$ fonksiyonu veriliyor. Buna göre $f'(${x0})$ değeri kaçtır?`;
      const term1 = 3 * a * x0 * x0;
      const term2 = 2 * b * x0;

      const solutionTex = [
        `Kuvvet kuralı ile türev alalım: $f'(x) = ${derivTex}$.`,
        `$x = ${x0}$ yazarsak: $f'(${x0}) = ${3 * a} \\cdot ${fmtNum(x0)}^2 ${U.formatSigned(2 * b)} \\cdot ${fmtNum(x0)} ${U.formatSigned(c)}$.`,
        `İşlemi tamamlarsak: $f'(${x0}) = ${term1} ${U.formatSigned(term2)} ${U.formatSigned(c)} = ${answer}$.`,
      ].join('\n');

      return makeNumericQuestion({
        topicId: 'ayt_turev',
        templateId: 'ayt_turev_poly_value',
        stemTex,
        answer,
        distractors,
        solutionTex,
      });
    }

    function aytTurevTangentSlope() {
      const a = U.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
      const b = pickNonZero(-7, 7);
      const c = pickNonZero(-9, 9);
      const x0 = U.pick([-4, -3, -2, -1, 1, 2, 3, 4]);

      const polyTex = U.formatPoly([a, b, c], 'x');
      const derivTex = U.formatPoly([2 * a, b], 'x');

      const answer = 2 * a * x0 + b;
      const yVal = evalPoly([a, b, c], x0);

      const distractors = [
        a * x0 + b,
        2 * a * x0 - b,
        answer + c,
        yVal,
        -answer,
      ];

      const stemTex = `$y = ${polyTex}$ eğrisine $x = ${x0}$ apsisli noktasından çizilen teğetin eğimi kaçtır?`;
      const solutionTex = [
        `Teğetin eğimi $m_{\\text{teğet}} = f'(${x0})$ değerine eşittir.`,
        `Eğrinin türevini alalım: $f'(x) = ${derivTex}$.`,
        `$x = ${x0}$ için $m_{\\text{teğet}} = ${2 * a} \\cdot ${fmtNum(x0)} ${U.formatSigned(b)} = ${2 * a * x0} ${U.formatSigned(b)} = ${answer}$ bulunur.`,
      ].join('\n');

      return makeNumericQuestion({
        topicId: 'ayt_turev',
        templateId: 'ayt_turev_tangent_slope',
        stemTex,
        answer,
        distractors,
        solutionTex,
      });
    }

    function aytTurevExtremumParam() {
      const useCubic = U.randInt(1, 10) <= 6;

      if (useCubic) {
        let x0 = U.pick([-3, -2, -1, 1, 2, 3]);
        let m = pickNonZero(-5, 5);
        let b = -3 * x0 * x0 - 2 * m * x0;
        // f''(x0) = 6*x0 + 2*m !== 0 guarantees a genuine local extremum (not an inflection point)
        let guard = 0;
        while ((3 * x0 + m === 0 || b === 0) && guard < 30) {
          x0 = U.pick([-3, -2, -1, 1, 2, 3]);
          m = pickNonZero(-5, 5);
          b = -3 * x0 * x0 - 2 * m * x0;
          guard += 1;
        }
        const c = pickNonZero(-8, 8);
        const tailTex = appendPolyTail([b, c], 'x');
        const rhs = -(3 * x0 * x0 + b);
        const coeffM = 2 * x0;
        const answer = m;

        const distractors = [
          -m,
          m + 2,
          m - 2,
          Math.trunc(rhs / x0),
          m + x0,
        ];

        const stemTex = `$f(x) = x^3 + mx^2${tailTex}$ fonksiyonunun $x = ${x0}$ apsisli noktasında yerel ekstremumu olduğuna göre $m$ kaçtır?`;
        const solutionTex = [
          `Polinom fonksiyonun $x = ${x0}$ noktasında yerel ekstremumu varsa $f'(${x0}) = 0$ olur.`,
          `Türev alalım: $f'(x) = 3x^2 + 2mx ${U.formatSigned(b)}$.`,
          `$f'(${x0}) = 3 \\cdot ${fmtNum(x0)}^2 + 2m \\cdot ${fmtNum(x0)} ${U.formatSigned(b)} = 0 \\implies ${coeffM}m = ${rhs}$.`,
          `Buradan $m = ${answer}$ bulunur. İkinci türev $f''(${x0}) = ${6 * x0 + 2 * m} \\neq 0$ olduğundan $x = ${x0}$ gerçek bir yerel ekstremum noktasıdır.`,
        ].join('\n');

        return makeNumericQuestion({
          topicId: 'ayt_turev',
          templateId: 'ayt_turev_extremum_m',
          stemTex,
          answer,
          distractors,
          solutionTex,
        });
      }

      const a = U.pick([-3, -2, -1, 1, 2, 3]);
      const x0 = U.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
      const c = pickNonZero(-9, 9);
      const m = -2 * a * x0;
      const answer = m;

      const leadTex = U.formatTerm(a, 'x^2', true);
      const constTex = ` ${U.formatSigned(c)}`;
      const derivLead = U.formatTerm(2 * a, 'x', true);

      const distractors = [
        -m,
        -a * x0,
        a * x0,
        m + 2 * a,
        m - 2 * a,
      ];

      const stemTex = `$f(x) = ${leadTex} + mx${constTex}$ fonksiyonunun $x = ${x0}$ apsisli noktasında yerel ekstremumu olduğuna göre $m$ kaçtır?`;
      const solutionTex = [
        `Fonksiyonun $x = ${x0}$ noktasında yerel ekstremumu olduğundan $f'(${x0}) = 0$ olmalıdır.`,
        `Türev alalım: $f'(x) = ${derivLead} + m$.`,
        `$f'(${x0}) = ${2 * a} \\cdot ${fmtNum(x0)} + m = 0 \\implies ${2 * a * x0} + m = 0$.`,
        `Buradan $m = ${answer}$ elde edilir.`,
      ].join('\n');

      return makeNumericQuestion({
        topicId: 'ayt_turev',
        templateId: 'ayt_turev_extremum_m',
        stemTex,
        answer,
        distractors,
        solutionTex,
      });
    }

    function aytTurevProductRule() {
      const a = U.pick([-3, -2, -1, 1, 2, 3, 4]);
      const fa = pickNonZero(-6, 6);
      const fpa = pickNonZero(-6, 6);
      const ga = pickNonZero(-6, 6);
      const gpa = pickNonZero(-6, 6);

      const part1 = fpa * ga;
      const part2 = fa * gpa;
      const answer = part1 + part2;

      const distractors = [
        fpa * gpa,
        part1 - part2,
        fa * ga,
        -answer,
        fpa * fa + gpa * ga,
      ];

      const stemTex = `Gerçel sayılarda türevlenebilir $f$ ve $g$ fonksiyonları için $f(${a}) = ${fa}$, $f'(${a}) = ${fpa}$, $g(${a}) = ${ga}$ ve $g'(${a}) = ${gpa}$ veriliyor. Buna göre $(f \\cdot g)'(${a})$ değeri kaçtır?`;
      const solutionTex = [
        `Çarpım kuralına göre $(f \\cdot g)'(x) = f'(x) \\cdot g(x) + f(x) \\cdot g'(x)$ yazılır.`,
        `$x = ${a}$ için değerleri yerine koyalım: $(f \\cdot g)'(${a}) = ${fmtNum(fpa)} \\cdot ${fmtNum(ga)} + ${fmtNum(fa)} \\cdot ${fmtNum(gpa)}$.`,
        `Hesaplarsak: $(f \\cdot g)'(${a}) = ${part1} ${U.formatSigned(part2)} = ${answer}$.`,
      ].join('\n');

      return makeNumericQuestion({
        topicId: 'ayt_turev',
        templateId: 'ayt_turev_product_rule',
        stemTex,
        answer,
        distractors,
        solutionTex,
      });
    }

    const topic10 = {
      id: 'ayt_turev',
      examId: 'ayt',
      number: 10,
      title: 'Türev',
      subtitle: 'Türev kuralları, teğet eğimi, ekstremum ve artan-azalanlık',
      osymWeight: '4 Soru',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Kuvvet ve Polinom Türevi Kuralı',
            tex: 'Sabit sayının türevi $0$ olur: $(c)\' = 0$. Kuvvet fonksiyonunda üs başa katsayı olarak iner ve $1$ azalır: $$(x^n)\' = n \\cdot x^{n-1}$$',
          },
          {
            title: 'Çarpım ve Zincir Kuralı',
            tex: 'İki fonksiyonun çarpımının türevi: $$(f \\cdot g)\'(x) = f\'(x) \\cdot g(x) + f(x) \\cdot g\'(x)$$ Bileşke fonksiyonlarda zincir kuralı: $$(f(g(x)))\' = f\'(g(x)) \\cdot g\'(x)$$',
          },
          {
            title: 'Türevin Geometrik Yorumu (Teğet Eğimi)',
            tex: '$y = f(x)$ eğrisine $x = x_0$ apsisli noktasından çizilen teğetin eğimi, fonksiyonun o noktadaki türevine eşittir: $$m_{\\text{teğet}} = f\'(x_0)$$',
          },
          {
            title: 'Artan-Azalanlık ve Yerel Ekstremum',
            tex: '$f\'(x) > 0$ olan aralıkta $f$ artan, $f\'(x) < 0$ olan aralıkta $f$ azalandır. Türevlenebilir $f$ fonksiyonunun $x = x_0$ noktasında yerel ekstremumu varsa $$f\'(x_0) = 0$$ olur ve $f\'(x)$ bu noktada işaret değiştirir.',
          },
        ],
        example: {
          questionTex: '$f(x) = x^3 - 3x^2 - 9x + 5$ fonksiyonunun yerel ekstremum noktalarının apsisleri toplamı kaçtır?',
          stepsTex: [
            'Önce $f(x)$ fonksiyonunun türevini alalım: $f\'(x) = 3x^2 - 6x - 9$.',
            'Yerel ekstremum noktalarında $f\'(x) = 0$ olduğundan $3x^2 - 6x - 9 = 0$ denklemini kuralım.',
            'Denklemi $3$ ile sadeleştirirsek $x^2 - 2x - 3 = 0 \\implies (x - 3)(x + 1) = 0$ bulunur.',
            'Kökler tek katlı olduğu için $f\'(x)$ her iki noktada işaret değiştirir. Ekstremum apsisleri toplamı $-1 + 3 = 2$ olur.',
          ],
          answerTex: '$2$',
        },
      },
      templates: [
        aytTurevPolyValue,
        aytTurevTangentSlope,
        aytTurevExtremumParam,
        aytTurevProductRule,
      ],
    };

    /* ========================================================================
     * KONU 11: İNTEGRAL (AYT - 3 Soru)
     * ======================================================================== */

    function aytIntegralIndefiniteIvp() {
      const a = U.pick([-2, -1, 1, 2]);
      const b = pickNonZero(-4, 4);
      const c = pickNonZero(-5, 5);
      const C = pickNonZero(-8, 8);

      const x1 = U.pick([-2, -1, 0, 1, 2]);
      const x2Choices = [-2, -1, 0, 1, 2, 3].filter((v) => v !== x1);
      const x2 = U.pick(x2Choices);

      const derivTex = U.formatPoly([3 * a, 2 * b, c], 'x');
      const primNoCTex = U.formatPoly([a, b, c, 0], 'x');
      const fullPolyTex = U.formatPoly([a, b, c, C], 'x');

      const y1 = evalPoly([a, b, c, C], x1);
      const base1 = evalPoly([a, b, c, 0], x1);
      const base2 = evalPoly([a, b, c, 0], x2);
      const answer = base2 + C;

      const distractors = [
        base2,
        base2 - C,
        evalPoly([3 * a, 2 * b, c], x2),
        answer + C,
        answer - 2 * C,
      ];

      const stemTex = `$f'(x) = ${derivTex}$ ve $f(${x1}) = ${y1}$ olduğuna göre $f(${x2})$ değeri kaçtır?`;
      const solutionTex = [
        `Her iki tarafın belirsiz integralini alalım: $f(x) = \\int (${derivTex})\\,dx = ${primNoCTex} + C$.`,
        `$f(${x1}) = ${y1}$ koşulunu uygularsak: $${base1} + C = ${y1} \\implies C = ${C}$ bulunur.`,
        `Böylece $f(x) = ${fullPolyTex}$ olur. $x = ${x2}$ için $f(${x2}) = ${base2} ${U.formatSigned(C)} = ${answer}$ elde edilir.`,
      ].join('\n');

      return makeNumericQuestion({
        topicId: 'ayt_integral',
        templateId: 'ayt_integral_indefinite_ivp',
        stemTex,
        answer,
        distractors,
        solutionTex,
      });
    }

    function aytIntegralDefinitePoly() {
      const p = U.pick([-2, -1, 1, 2]);
      const q = pickNonZero(-4, 4);
      const r = pickNonZero(-6, 6);
      const a = U.pick([-2, -1, 0, 1]);
      const b = a + U.pick([1, 2, 3]);

      const integrandTex = U.formatPoly([3 * p, 2 * q, r], 'x');
      const primTex = U.formatPoly([p, q, r, 0], 'x');

      const Fb = evalPoly([p, q, r, 0], b);
      const Fa = evalPoly([p, q, r, 0], a);
      const answer = Fb - Fa;

      const distractors = [
        Fa - Fb,
        Fb + Fa,
        Fb,
        answer + r * (b - a),
        evalPoly([3 * p, 2 * q, r], b) - evalPoly([3 * p, 2 * q, r], a),
      ];

      const stemTex = `$$\\int_{${a}}^{${b}} (${integrandTex})\\,dx$$ belirli integralinin değeri kaçtır?`;
      const solutionTex = [
        `İntegrandın bir ilkel fonksiyonu $F(x) = ${primTex}$ olur.`,
        `Newton-Leibniz formülünden $F(${b}) = ${Fb}$ ve $F(${a}) = ${Fa}$ hesaplanır.`,
        `Sonuç: $F(${b}) - F(${a}) = ${Fb} - ${fmtNum(Fa)} = ${answer}$.`,
      ].join('\n');

      return makeNumericQuestion({
        topicId: 'ayt_integral',
        templateId: 'ayt_integral_definite_poly',
        stemTex,
        answer,
        distractors,
        solutionTex,
      });
    }

    function aytIntegralFundamentalTheorem() {
      const useFtc = U.randInt(1, 10) <= 5;

      if (useFtc) {
        const a = U.pick([-2, -1, 0, 1, 2]);
        const b = a + U.pick([2, 3, 4]);
        const fa = U.randInt(-8, 10);
        const fb = U.randInt(-8, 12);
        const m = U.pick([1, 2, 3]);
        const k = U.pick([-3, -2, -1, 0, 1, 2, 3]);

        const diffF = fb - fa;
        const constPart = k * (b - a);
        const answer = m * diffF + constPart;

        const mTerm = m === 1 ? "f'(x)" : `${m}f'(x)`;
        const kTerm = k === 0 ? '' : ` ${U.formatSigned(k)}`;
        const exprTex = `${mTerm}${kTerm}`;

        const distractors = [
          m * (fa - fb) + constPart,
          m * (fb + fa) + constPart,
          m * diffF + k,
          diffF + constPart,
          -answer,
        ];

        const stemTex = `Türevlenebilir $f$ fonksiyonu için $f(${a}) = ${fa}$ ve $f(${b}) = ${fb}$ olduğuna göre $$\\int_{${a}}^{${b}} (${exprTex})\\,dx$$ integralinin değeri kaçtır?`;
        const solutionTex = [
          `Temel teoreme göre $\\int_{${a}}^{${b}} f'(x)\\,dx = f(${b}) - f(${a}) = ${fb} - ${fmtNum(fa)} = ${diffF}$ olur.`,
          k === 0
            ? `Sabit katsayıyı başa alırsak: $${m} \\cdot ${fmtNum(diffF)} = ${answer}$.`
            : `Sabit terimin integrali $\\int_{${a}}^{${b}} ${k}\\,dx = ${k} \\cdot (${b} - ${fmtNum(a)}) = ${constPart}$ olduğundan toplam $${m} \\cdot ${fmtNum(diffF)} ${U.formatSigned(constPart)} = ${answer}$ bulunur.`,
        ].join('\n');

        return makeNumericQuestion({
          topicId: 'ayt_integral',
          templateId: 'ayt_integral_fundamental_theorem',
          stemTex,
          answer,
          distractors,
          solutionTex,
        });
      }

      // Parçalama kuralı: int_a^c f(x)dx = int_a^b f(x)dx + int_b^c f(x)dx
      const a = U.pick([-3, -2, -1, 0, 1]);
      const b = a + U.pick([2, 3, 4]);
      const c = b + U.pick([2, 3, 4]);
      const I1 = pickNonZero(-10, 14);
      const I2 = pickNonZero(-10, 14);
      const Itotal = I1 + I2;
      const askReversed = U.randInt(1, 10) <= 4;

      if (askReversed) {
        const answer = -I2;
        const distractors = [
          I2,
          Itotal + I1,
          -(Itotal + I1),
          I1 - Itotal + 2,
          answer + 2,
        ];

        const stemTex = `$\\int_{${a}}^{${c}} f(x)\\,dx = ${Itotal}$ ve $\\int_{${a}}^{${b}} f(x)\\,dx = ${I1}$ olduğuna göre $\\int_{${c}}^{${b}} f(x)\\,dx$ değeri kaçtır?`;
        const solutionTex = [
          `Parçalama özelliğinden $\\int_{${a}}^{${c}} f(x)\\,dx = \\int_{${a}}^{${b}} f(x)\\,dx + \\int_{${b}}^{${c}} f(x)\\,dx$ yazılır.`,
          `Buradan $\\int_{${b}}^{${c}} f(x)\\,dx = ${Itotal} - ${fmtNum(I1)} = ${I2}$ bulunur.`,
          `Sınırlar yer değiştirdiğinde işaret değişir: $\\int_{${c}}^{${b}} f(x)\\,dx = -\\int_{${b}}^{${c}} f(x)\\,dx = ${answer}$.`,
        ].join('\n');

        return makeNumericQuestion({
          topicId: 'ayt_integral',
          templateId: 'ayt_integral_fundamental_theorem',
          stemTex,
          answer,
          distractors,
          solutionTex,
        });
      }

      const answer = I2;
      const distractors = [
        -I2,
        Itotal + I1,
        I1 - Itotal,
        answer + 3,
        answer - 3,
      ];

      const stemTex = `$\\int_{${a}}^{${c}} f(x)\\,dx = ${Itotal}$ ve $\\int_{${a}}^{${b}} f(x)\\,dx = ${I1}$ olduğuna göre $\\int_{${b}}^{${c}} f(x)\\,dx$ değeri kaçtır?`;
      const solutionTex = [
        `İntegralde aralık parçalama kuralına göre $\\int_{${a}}^{${c}} f(x)\\,dx = \\int_{${a}}^{${b}} f(x)\\,dx + \\int_{${b}}^{${c}} f(x)\\,dx$ olur.`,
        `Verilenleri yerine yazalım: $${Itotal} = ${I1} + \\int_{${b}}^{${c}} f(x)\\,dx$.`,
        `Buradan $\\int_{${b}}^{${c}} f(x)\\,dx = ${Itotal} - ${fmtNum(I1)} = ${answer}$ bulunur.`,
      ].join('\n');

      return makeNumericQuestion({
        topicId: 'ayt_integral',
        templateId: 'ayt_integral_fundamental_theorem',
        stemTex,
        answer,
        distractors,
        solutionTex,
      });
    }

    function aytIntegralAreaUnderCurve() {
      const p = U.pick([1, 2]);
      const q = U.pick([0, 1, 2, 3]);
      const r = q === 0 ? U.pick([1, 2, 3, 4]) : U.pick([0, 1, 2, 3, 4]);
      const a = U.pick([0, 1, 2]);
      const b = a + U.pick([1, 2, 3]);

      const curveTex = U.formatPoly([3 * p, 2 * q, r], 'x');
      const primTex = U.formatPoly([p, q, r, 0], 'x');

      const Fb = evalPoly([p, q, r, 0], b);
      const Fa = evalPoly([p, q, r, 0], a);
      const area = Fb - Fa;

      const distractors = [
        Fb + Fa,
        Fb,
        area + (b - a),
        Math.max(1, area - (b - a)),
        Math.max(1, area + 2 * p),
      ];

      const stemTex = `$y = ${curveTex}$ eğrisi, $x$ ekseni, $x = ${a}$ ve $x = ${b}$ doğruları arasında kalan kapalı bölgenin alanı kaç birimkaredir?`;
      const solutionTex = [
        `$[${a}, ${b}]$ aralığında $y = ${curveTex} \\ge 0$ olduğundan alan doğrudan belirli integral ile hesaplanır.`,
        `İlkel fonksiyon $F(x) = ${primTex}$ olup $A = \\int_{${a}}^{${b}} (${curveTex})\\,dx = F(${b}) - F(${a})$ yazılır.`,
        `$F(${b}) = ${Fb}$ ve $F(${a}) = ${Fa}$ olduğundan alan $A = ${Fb} - ${Fa} = ${area}$ birimkare bulunur.`,
      ].join('\n');

      return makeNumericQuestion({
        topicId: 'ayt_integral',
        templateId: 'ayt_integral_area',
        stemTex,
        answer: area,
        distractors,
        solutionTex,
        optionOpts: { nonNegative: true, minVal: 1 },
      });
    }

    const topic11 = {
      id: 'ayt_integral',
      examId: 'ayt',
      number: 11,
      title: 'İntegral',
      subtitle: 'Belirsiz integral, belirli integral, Newton-Leibniz ve alan hesabı',
      osymWeight: '3 Soru',
      lockedPreview: false,
      summary: {
        rules: [
          {
            title: 'Belirsiz İntegral ve Kuvvet Kuralı',
            tex: '$n \\neq -1$ olmak üzere kuvvet fonksiyonunun integrali alınırken üs $1$ artırılır, yeni üsse bölünür ve integral sabiti $C$ eklenir: $$\\int x^n\\,dx = \\frac{x^{n+1}}{n+1} + C$$',
          },
          {
            title: 'Belirli İntegral (Newton-Leibniz Formülü)',
            tex: '$F\'(x) = f(x)$ olmak üzere $f$ fonksiyonunun $[a, b]$ aralığındaki belirli integrali: $$\\int_a^b f(x)\\,dx = \\Big[F(x)\\Big]_a^b = F(b) - F(a)$$',
          },
          {
            title: 'Temel Teorem ve Aralık Parçalama',
            tex: 'Türevin belirli integrali fonksiyonun uç değer farkını verir: $$\\int_a^b f\'(x)\\,dx = f(b) - f(a)$$ Ayrıca $a < b < c$ için: $$\\int_a^c f(x)\\,dx = \\int_a^b f(x)\\,dx + \\int_b^c f(x)\\,dx$$',
          },
          {
            title: 'Eğri Altında Kalan Alan',
            tex: '$[a, b]$ aralığında $f(x) \\ge 0$ olmak üzere $y = f(x)$ eğrisi, $x$ ekseni, $x = a$ ve $x = b$ doğruları arasında kalan bölgenin alanı: $$A = \\int_a^b f(x)\\,dx$$',
          },
        ],
        example: {
          questionTex: '$$\\int_1^3 (3x^2 - 2x + 4)\\,dx$$ belirli integralinin değeri kaçtır?',
          stepsTex: [
            'İntegrandın bir ilkel fonksiyonunu bulalım: $F(x) = x^3 - x^2 + 4x$.',
            'Newton-Leibniz formülünden $\\Big[x^3 - x^2 + 4x\\Big]_1^3 = F(3) - F(1)$ yazılır.',
            '$F(3) = 3^3 - 3^2 + 4 \\cdot 3 = 30$ ve $F(1) = 1^3 - 1^2 + 4 \\cdot 1 = 4$ hesaplanır.',
            'Fark alındığında integralin değeri $30 - 4 = 26$ bulunur.',
          ],
          answerTex: '$26$',
        },
      },
      templates: [
        aytIntegralIndefiniteIvp,
        aytIntegralDefinitePoly,
        aytIntegralFundamentalTheorem,
        aytIntegralAreaUnderCurve,
      ],
    };

    return [topic10, topic11];
  },
};


  const U = __g.__TYT_PART2__.Utils;

  function ensureDollarMath(str, display) {
    if (!str) return '';
    const s = String(str).trim();
    if (!s) return '';
    if (s.includes('$')) return s;
    return display ? '$$' + s + '$$' : '$' + s + '$';
  }

  function sanitizeTex(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/\*\*/g, '')
      .replace(/\+\s*-/g, '- ')
      .replace(/-\s*\+/g, '- ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function looksLikeRawLatex(str) {
    if (!str || str.includes('$')) return false;
    return /\\[a-zA-Z{;,]|[\^_][0-9a-zA-Z{]/.test(str);
  }

  // Converts raw LaTeX sentences (which may mix math and \text{...}) into mobile-wrapping prose + $...$ math
  function formatMixedTex(rawStr, preferDisplay) {
    const s = sanitizeTex(rawStr);
    if (!s) return '';
    if (s.includes('$')) return s;

    // Fix bare \Delta inequalities inside Turkish prose notes
    if (!s.includes('\\text{') && /\\Delta\s*[><=]\s*0/.test(s) && /\bise\b/.test(s)) {
      return s.replace(/\\Delta\s*([><=])\s*0/g, '$\\Delta $1 0$');
    }

    if (!looksLikeRawLatex(s)) return s;

    // If it contains \text{...} segments (e.g. from Polinomlar / İkinci Derece / Logaritma),
    // split out the \text{...} prose so Turkish text wraps naturally on mobile, while math stays in $...$
    if (s.includes('\\text{')) {
      let out = '';
      let i = 0;
      let mathBuf = '';
      const flushMath = () => {
        const m = mathBuf.trim();
        if (m) {
          out += (out && !out.endsWith(' ') ? ' ' : '') + '$' + m + '$';
        }
        mathBuf = '';
      };
      while (i < s.length) {
        if (s.startsWith('\\text{', i)) {
          // Keep \text{der} inside math mode as a math operator!
          if (s.startsWith('\\text{der}', i)) {
            mathBuf += '\\text{der}';
            i += 10;
            continue;
          }
          flushMath();
          i += 6;
          let depth = 1;
          let txt = '';
          while (i < s.length && depth > 0) {
            if (s[i] === '{') depth++;
            else if (s[i] === '}') {
              depth--;
              if (depth === 0) { i++; break; }
            }
            txt += s[i++];
          }
          out += (out && !out.endsWith(' ') && !txt.startsWith(' ') && !/^[,.;:?!']/.test(txt) ? ' ' : '') + txt;
        } else {
          mathBuf += s[i++];
        }
      }
      flushMath();
      return out.replace(/\s{2,}/g, ' ').trim();
    }

    return preferDisplay ? '$$' + s + '$$' : '$' + s + '$';
  }

  function normalizeSummary(summary) {
    if (!summary) return null;
    const rawRules = Array.isArray(summary.rules) ? summary.rules : [];
    const rules = rawRules.map((r, idx) => {
      if (typeof r === 'string') {
        const t = formatMixedTex(r, false);
        return { title: 'Kural ' + (idx + 1), bodyTex: t, formulaTex: '', tex: t };
      }
      const title = r.title || ('Kural ' + (idx + 1));
      const formulaRaw = r.formulaTex || r.formula || '';
      const formulaTex = formulaRaw ? ensureDollarMath(formulaRaw, true) : '';
      const noteRaw = r.note || r.bodyTex || r.text || '';
      const noteFormatted = formatMixedTex(noteRaw, false);
      const texRaw = r.tex || '';
      const texFormatted = formatMixedTex(texRaw, false);
      const combinedTex = texFormatted
        ? texFormatted + (noteFormatted ? ' ' + noteFormatted : '')
        : (formulaTex ? formulaTex + (noteFormatted ? ' ' + noteFormatted : '') : noteFormatted);
      return {
        title,
        formulaTex: formulaTex || (texFormatted && !noteFormatted ? texFormatted : ''),
        bodyTex: noteFormatted || (formulaTex ? '' : texFormatted),
        tex: combinedTex.trim()
      };
    });

    const ex = summary.example || null;
    let example = null;
    if (ex) {
      const qTex = formatMixedTex(ex.questionTex || ex.problemTex || ex.prompt || '', false);
      let steps = [];
      if (Array.isArray(ex.stepsTex) && ex.stepsTex.length) {
        steps = ex.stepsTex.map((st) => formatMixedTex(st, false));
      } else if (Array.isArray(ex.steps) && ex.steps.length) {
        steps = ex.steps.map((st) => formatMixedTex(st, false));
      } else if (ex.solution) {
        steps = String(ex.solution).split(/\n+/).map((st) => formatMixedTex(st, false)).filter(Boolean);
      }
      const ansTex = formatMixedTex(ex.answerTex || (steps.length ? steps[steps.length - 1] : ''), false);
      example = {
        title: ex.title || 'Adım Adım Çözümlü Örnek',
        questionTex: qTex,
        problemTex: qTex,
        stepsTex: steps,
        steps: steps,
        answerTex: ansTex,
        solutionTex: formatMixedTex(ex.solution || ansTex, false)
      };
    }

    return { rules, example };
  }

  function normalizeQuestion(raw, topicId, fallbackTplId) {
    if (!raw || typeof raw !== 'object') return null;
    const answerType = raw.answerType || raw.type || 'numeric';

    let stemTex = '';
    if (raw.stemTex) {
      stemTex = formatMixedTex(raw.stemTex, false);
    } else if (raw.prompt && raw.questionTex) {
      const promptClean = formatMixedTex(raw.prompt, false);
      const qClean = formatMixedTex(raw.questionTex, true);
      stemTex = promptClean + ' ' + qClean;
    } else if (raw.questionTex) {
      stemTex = formatMixedTex(raw.questionTex, false);
    } else if (raw.prompt) {
      stemTex = formatMixedTex(raw.prompt, false);
    }

    let solutionTex = '';
    if (raw.solutionTex) {
      solutionTex = formatMixedTex(raw.solutionTex, false);
    } else if (Array.isArray(raw.stepsTex) && raw.stepsTex.length) {
      solutionTex = raw.stepsTex.map((st) => formatMixedTex(st, false)).join('\n');
      if (raw.answerTex) {
        const ansClean = formatMixedTex(raw.answerTex, false);
        if (!solutionTex.includes(ansClean)) {
          solutionTex += '\nSonuç: ' + ansClean;
        }
      }
    } else if (raw.solution) {
      solutionTex = formatMixedTex(raw.solution, false);
    }

    let options = Array.isArray(raw.options) ? raw.options.map((o) => String(o)) : [];
    let correctIndex = Number(raw.correctIndex);
    if (options.length !== 5 && typeof raw.answer === 'number' && Number.isFinite(raw.answer)) {
      const built = U.buildNumericOptions(
        raw.answer,
        Array.isArray(raw.distractors) ? raw.distractors : [],
        { nonNegative: Boolean(raw.nonNegative) }
      );
      options = built.options.map((o) => String(o));
      correctIndex = built.correctIndex;
    }
    return {
      id: raw.id || U.makeId(topicId),
      topicId: raw.topicId || topicId,
      templateId: raw.templateId || fallbackTplId,
      answerType: answerType === 'categorical' ? 'categorical' : 'numeric',
      stemTex,
      options,
      correctIndex,
      solutionTex
    };
  }

  function normalizeTopic(topic) {
    const isPrev = Boolean(topic.lockedPreview || topic.isPreview);
    const rawTemplates = Array.isArray(topic.templates) ? topic.templates : [];
    const templates = rawTemplates.map((tpl, idx) => {
      const tplId = (tpl && typeof tpl === 'object' && tpl.id) ? tpl.id : (topic.id + '_t' + (idx + 1));
      const fn = function () {
        const raw = typeof tpl === 'function' ? tpl() : tpl.generate();
        return normalizeQuestion(raw, topic.id, tplId);
      };
      fn.templateId = tplId;
      return fn;
    });

    const DEFAULT_OSYM = {
      tyt_temel_kavramlar: '2-3 Soru',
      tyt_bolme: '1-2 Soru',
      tyt_uslu: '1-2 Soru',
      ayt_polinomlar: '1-2 Soru',
      ayt_ikinci_derece: '2 Soru',
      ayt_logaritma: '2 Soru'
    };
    return {
      id: topic.id,
      examId: topic.examId,
      number: topic.number,
      title: topic.title,
      subtitle: topic.subtitle || '',
      osymWeight: topic.osymWeight || DEFAULT_OSYM[topic.id] || '',
      lockedPreview: isPrev,
      isPreview: isPrev,
      summary: normalizeSummary(topic.summary),
      templates
    };
  }

  const expertModules = [
    __g.__EXPERT_TYT_TEMEL__,
    __g.__EXPERT_TYT_BOLME__,
    __g.__EXPERT_TYT_USLU__,
    __g.__EXPERT_AYT_POLINOM__,
    __g.__EXPERT_AYT_IKINCI__,
    __g.__EXPERT_AYT_LOG__
  ].filter(Boolean);

  function attachExpertTemplates(topic) {
    if (topic.lockedPreview || topic.isPreview) return topic;
    const extras = [];
    for (const mod of expertModules) {
      if (mod.topicId === topic.id && typeof mod.createTemplates === 'function') {
        extras.push(...mod.createTemplates(U));
      }
    }
    return {
      ...topic,
      templates: [...(Array.isArray(topic.templates) ? topic.templates : []), ...extras]
    };
  }

  const tytTopics = [
    ...__g.__TYT_PART1__.createTopics(U),
    ...__g.__TYT_PART2__.createTopics(U).filter((t) => !t.lockedPreview && !t.isPreview),
    ...__g.__TYT_NEW_4_5__.createTopics(U),
    ...__g.__TYT_NEW_6_7__.createTopics(U),
    ...__g.__TYT_NEW_8_9__.createTopics(U),
    ...__g.__TYT_NEW_10__.createTopics(U)
  ].map(attachExpertTemplates).map(normalizeTopic).sort((a, b) => a.number - b.number);

  const aytTopics = [
    ...__g.__AYT_PART1__.createTopics(U),
    ...__g.__AYT_PART2__.createTopics(U),
    ...__g.__AYT_PART3__.createTopics(U).filter((t) => !t.lockedPreview && !t.isPreview),
    ...__g.__AYT_NEW_4_5__.createTopics(U),
    ...__g.__AYT_NEW_6_7__.createTopics(U),
    ...__g.__AYT_NEW_8__.createTopics(U),
    ...__g.__AYT_NEW_9__.createTopics(U),
    ...__g.__AYT_NEW_10_11__.createTopics(U)
  ].map(attachExpertTemplates).map(normalizeTopic).sort((a, b) => a.number - b.number);

  const EXAMS = {
    tyt: {
      id: 'tyt',
      name: 'TYT Matematik',
      shortName: 'TYT',
      accentColor: '#2563EB',
      barajDurationSec: 450,
      denemeDurationSec: 900,
      storageKey: 'tyt_math_v1',
      topics: tytTopics
    },
    ayt: {
      id: 'ayt',
      name: 'AYT Matematik',
      shortName: 'AYT',
      accentColor: '#4338CA',
      barajDurationSec: 600,
      denemeDurationSec: 1200,
      storageKey: 'ayt_math_v1',
      topics: aytTopics
    }
  };

  const topicMap = new Map();
  const topicQueues = new Map();

  for (const examKey of Object.keys(EXAMS)) {
    for (const topic of EXAMS[examKey].topics) {
      topicMap.set(topic.id, topic);
      if (topic.templates.length > 0) {
        topicQueues.set(topic.id, new U.TemplateQueue(topic.templates));
      }
    }
  }

  function getExam(examId) {
    return EXAMS[examId] || EXAMS.tyt;
  }

  function getTopic(examIdOrTopicId, maybeTopicId) {
    if (maybeTopicId) {
      const exam = EXAMS[examIdOrTopicId];
      if (!exam) return null;
      return exam.topics.find((t) => t.id === maybeTopicId) || null;
    }
    return topicMap.get(examIdOrTopicId) || null;
  }

  function isValidQuestion(q) {
    if (!q || !q.stemTex || !q.solutionTex) return false;
    if (!Array.isArray(q.options) || q.options.length !== 5) return false;
    if (new Set(q.options).size !== 5) return false;
    if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 4) return false;
    const blob = q.stemTex + ' ' + q.solutionTex + ' ' + q.options.join(' ');
    if (/\bNaN\b|\bundefined\b|\bInfinity\b/.test(blob)) return false;
    return true;
  }

  function safeGenerateFromTemplate(fn, topicId) {
    for (let attempt = 0; attempt < 25; attempt++) {
      try {
        const q = fn();
        if (isValidQuestion(q)) return q;
      } catch (_e) {
        // Retry on transient generation error
      }
    }
    return fn();
  }

  function generateQuestion(topicId, templateIndex) {
    const topic = topicMap.get(topicId);
    if (!topic || topic.templates.length === 0) {
      throw new Error('Geçersiz veya şablonsuz konu: ' + topicId);
    }
    let fn;
    if (typeof templateIndex === 'number' && templateIndex >= 0 && templateIndex < topic.templates.length) {
      fn = topic.templates[templateIndex];
    } else {
      const queue = topicQueues.get(topicId);
      fn = queue ? queue.next() : topic.templates[0];
    }
    return safeGenerateFromTemplate(fn, topicId);
  }

  function generateSessionQuestions(examIdOrTopicIds, topicIdsOrCount, maybeCount) {
    let topicIds;
    let count;
    if (Array.isArray(examIdOrTopicIds)) {
      topicIds = examIdOrTopicIds;
      count = typeof topicIdsOrCount === 'number' ? topicIdsOrCount : 5;
    } else if (typeof examIdOrTopicIds === 'string' && topicMap.has(examIdOrTopicIds)) {
      topicIds = [examIdOrTopicIds];
      count = typeof topicIdsOrCount === 'number' ? topicIdsOrCount : 5;
    } else {
      topicIds = Array.isArray(topicIdsOrCount) ? topicIdsOrCount : (typeof topicIdsOrCount === 'string' ? [topicIdsOrCount] : []);
      count = typeof maybeCount === 'number' ? maybeCount : 5;
    }

    const validIds = topicIds.filter((id) => {
      const t = topicMap.get(id);
      return t && !t.lockedPreview && t.templates.length > 0;
    });
    if (validIds.length === 0) return [];

    const sessionQueues = new Map();
    for (const id of validIds) {
      sessionQueues.set(id, new U.TemplateQueue(topicMap.get(id).templates));
    }

    const topicOrder = [];
    while (topicOrder.length < count) {
      const batch = U.shuffle([...validIds]);
      if (topicOrder.length > 0 && batch.length > 1 && batch[0] === topicOrder[topicOrder.length - 1]) {
        const tmp = batch[0];
        batch[0] = batch[1];
        batch[1] = tmp;
      }
      for (const id of batch) {
        if (topicOrder.length < count) topicOrder.push(id);
      }
    }

    const results = [];
    for (const id of topicOrder) {
      const fn = sessionQueues.get(id).next();
      results.push(safeGenerateFromTemplate(fn, id));
    }
    return results;
  }

  const MathEngine = {
    EXAMS,
    Utils: U,
    TemplateQueue: U.TemplateQueue,
    getExam,
    getTopic,
    generateQuestion,
    generateSessionQuestions
  };

  __g.MathEngine = MathEngine;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MathEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
