// Breakdown fixes for grammar set 11: -는지 had been read as -(으)ㄴ 지 (since).
const P = (f, g) => ({ f, g });
module.exports = {
  parts: {},
  words: {
    '없는지': [P('없다', 'to not be there; to not have'), P('-는지', "whether, if (I don't know if …)")],
    '걸리려는지': [P('걸리다', 'to catch (a cold)'), P('-려는지', 'as if it is about to … (-려는지)')],
  },
  context: {},
};
