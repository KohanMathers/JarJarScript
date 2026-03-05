import { Lexer } from '../src/lexer/lexer.js';
import { TokenType } from '../src/lexer/tokens.js';

const lexer = new Lexer();

test('tokenizes all keywords as KEYWORD', () => {
  const src = `Yousa Dat Bees Maken Gos Mesa Bombad Yesa Nosa Nutten NoKnow Wesa Okeeday Looky Disa Dalee Longo Tenska Doen HowWude Goen Hep Nutsen Tis Comen Frum Asa Selongabye Machineeks Biggen Whosa Bein Gongen Insa Offa Usen Halto Giben`;
  const tokens = lexer.tokenize(src).filter(t => t.type !== TokenType.EOF);
  expect(tokens.length).toBe(36);
  tokens.forEach(t => expect(t.type).toBe(TokenType.KEYWORD));
});

