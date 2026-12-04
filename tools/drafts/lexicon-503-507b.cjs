// Headword links for split words in Expert units 503–507.
const P = (f, g) => ({ f, g });
const PAST = P('-었', 'past tense'), POL = P('-어요', 'polite ending');
module.exports = { words: {
  '김샜어요': [P('김새다', 'to lose its thrill, be a let-down'), PAST, POL],
  '김새요': [P('김새다', 'to lose its thrill, be a let-down'), POL],
  '정떨어졌어요': [P('정떨어지다', 'to go off (someone)'), PAST, POL],
  '정떨어져요': [P('정떨어지다', 'to go off (someone)'), POL],
  '복비는': [P('복비', "estate agent's fee"), P('는', 'topic marker (as for …)')],
  '특약에': [P('특약', 'special clause'), P('에', 'at, in, to (place or time)')],
  '전용면적이': [P('전용면적', 'net floor area'), P('이', 'subject marker')],
  '전용면적을': [P('전용면적', 'net floor area'), P('을', 'object marker')],
  '전용면적은': [P('전용면적', 'net floor area'), P('은', 'topic marker (as for …)')],
  '가계약을': [P('가계약', 'provisional contract'), P('을', 'object marker')],
  '가계약부터': [P('가계약', 'provisional contract'), P('부터', 'from, since')],
  '깡통전세에': [P('깡통전세', "'tin-can' jeonse (risky rental)"), P('에', 'at, in, to (place or time)')],
  '깡통전세가': [P('깡통전세', "'tin-can' jeonse (risky rental)"), P('가', 'subject marker')],
  '깡통전세일': [P('깡통전세', "'tin-can' jeonse (risky rental)"), P('이다', 'to be'), P('-ㄹ', 'that will … (future, possibility)')],
  '뒤주예요': [P('뒤주', 'wooden rice chest'), P('예요', 'is (polite)')],
} };
