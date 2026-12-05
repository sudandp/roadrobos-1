/// <reference lib="deno.ns" />
// Run: npm run test:ocr   (deno test src/utils/ocrParse_test.ts)
// Synthetic data only — never commit real ID documents or their OCR output.
import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import {
  addressLocality, bestAddress, columnAddress, formatAddress, joinAddressRows, mergePassWords,
  type OcrLine, type OcrWord,
} from './ocrParse.ts';

/** Lay out words left-to-right on a row: [text, confidence] pairs starting at x. */
const row = (y: number, x: number, items: Array<[string, number]>, h = 30): OcrWord[] => {
  let cx = x;
  return items.map(([text, confidence]) => {
    const w = { text, confidence, x0: cx, x1: cx + text.length * 14, y0: y, y1: y + h };
    cx = w.x1 + 12;
    return w;
  });
};
const lines = (...rows: OcrWord[][]): OcrLine[] => rows.map(words => ({ words }));

// Card back: regional-language column on the left (misread, mixed confidence), English on the right.
const cardBack = lines(
  [...row(200, 100, [['Ze', 30]]), ...row(200, 800, [['Address:', 95]])],
  [...row(260, 100, [['S/0', 40], ['oF', 20]]), ...row(260, 800, [['S/0,', 85], ['Ravi', 95], ['Kumar,', 94], ['Near', 96]])],
  [...row(315, 100, [['830,', 70], ['Bde', 10]]), ...row(315, 800, [['Primary', 95], ['School,', 93], ['Ganganagar,', 91]])],
  [...row(370, 100, [['756133', 92]]), ...row(370, 800, [['Bhadrak,', 92], ['Odisha,', 92]])],
  row(425, 800, [['756133', 97]]),
  row(700, 480, [['4146', 99], ['4238', 99], ['8053', 99]]),
  row(900, 600, [['help@uidai.gov.in', 90]]),
);

Deno.test('card back: keeps only the English column under "Address:"', () => {
  assertEquals(
    columnAddress(cardBack),
    'S/O Ravi Kumar, Near Primary School, Ganganagar, Bhadrak, Odisha - 756133',
  );
});

Deno.test('address on the same line as the heading, wrapped phrase, PIN after a dash', () => {
  const l = lines(
    row(100, 50, [['Address:', 95], ['41,', 90], ['1st', 90], ['Cross,', 92], ['Raja', 93], ['Layout,', 92]]),
    row(150, 50, [['39', 90], ['m', 80], ['from', 92], ['Rakesh', 91]]),
    row(200, 50, [['Kumar', 92], ['Fuel,', 90], ['PO:', 88], ['Doorvaninagar,', 90], ['DIST:', 90], ['Bengaluru,', 92]]),
    row(250, 50, [['Karnataka', 95], ['-', 90], ['560016', 96]]),
  );
  const addr = columnAddress(l);
  assertEquals(addr, '41, 1st Cross, Raja Layout, 39 m from Rakesh Kumar Fuel, Doorvaninagar, Bengaluru, Karnataka - 560016');
  assertEquals(addressLocality(addr), 'bangalore');
});

Deno.test('merging passes recovers a comma and a word one pass missed', () => {
  const pass1 = lines(row(100, 50, [['Address:', 95]]), row(150, 50, [['Naugoruda,', 91]]), row(200, 50, [['Ugratara,', 40], ['Odisha', 90]]), row(250, 50, [['756133', 61]]));
  const pass2 = lines(row(100, 50, [['Address:', 95]]), row(150, 50, [['Naugoruda', 92]]), row(200, 50, [['Ugratara,', 92], ['Odisha', 91]]), row(250, 50, [['756133', 97]]));
  assertEquals(columnAddress(pass2), 'Naugoruda Ugratara, Odisha - 756133');
  assertEquals(columnAddress(mergePassWords([pass1, pass2])), 'Naugoruda, Ugratara, Odisha - 756133');
});

Deno.test('no "Address:" heading → no column address (other parsers take over)', () => {
  assertEquals(columnAddress(lines(row(100, 50, [['Ravi', 95], ['Kumar', 95]]))), undefined);
});

Deno.test('formatAddress normalises S/0 and joins it with the name; strips labels', () => {
  assertEquals(formatAddress(['S/0, Ravi Kumar, VTC: Hebbal, District: Bengaluru, PIN Code: 560024']),
    'S/O Ravi Kumar, Hebbal, Bengaluru - 560024');
});

Deno.test('joinAddressRows: wrapped phrases join with a space, labelled rows start a new part', () => {
  assertEquals(joinAddressRows(['12, Near', 'Bus Stand', 'PO: Hebbal', '560024']), '12, Near Bus Stand, PO: Hebbal, 560024');
});

Deno.test('addressLocality: PIN decides; 561/562 need the city name; no PIN → city name', () => {
  assertEquals(addressLocality('12, 2nd Main, Indiranagar - 560038'), 'bangalore');
  assertEquals(addressLocality('Anekal, Bengaluru Urban, Karnataka - 562106'), 'bangalore');
  assertEquals(addressLocality('Chikkaballapur, Karnataka - 562101'), 'outside');
  assertEquals(addressLocality('Bangalore Road, Hosur, Tamil Nadu - 635109'), 'outside');
  assertEquals(addressLocality('Near Primary School, Bhadrak, Odisha - 756133'), 'outside');
  assertEquals(addressLocality('HSR Layout, Bengaluru'), 'bangalore');
  assertEquals(addressLocality('Kormangala, Bangalor'), 'bangalore'); // OCR slip
  assertEquals(addressLocality('12 MG Road'), 'unknown');
  assertEquals(addressLocality(''), 'unknown');
});

Deno.test('bestAddress prefers a complete address with a PIN over a noisy partial one', () => {
  assertEquals(
    bestAddress(['Ravi Kumar, Near Primary School', undefined, 'S/O Ravi Kumar, Near Primary School, Bhadrak, Odisha - 756133', 'Zx Qwr, Tf']),
    'S/O Ravi Kumar, Near Primary School, Bhadrak, Odisha - 756133',
  );
});
