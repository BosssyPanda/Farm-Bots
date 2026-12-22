// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/screen.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The words on the screen while Signal Lighthouse is open (island 06). Set from JavaScript by ui.setIsland(); index.html is the Home Farm
// screen and is not edited. Code spans: c comment, k keyword, t type, m method, n number. The card carries the page's "Scripted demo" tag:
// the lines are a fixed demo, not the player's code. The demo is true Java and does what the lamp row on the island shows: 181 = 10110101.
// Words: the goal line is the brief's objective, the hint its "Lamp on = 1, off = 0" rule, the time buttons the brief's presets.

const option = new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('option') === 'B' ? 'B' : 'A';

export const LIGHTHOUSE_SCREEN = {
  kicker: 'Island 06',
  name: 'Signal Lighthouse',
  objective: 'Talk to ships in ones and zeros.',
  hint: 'A lamp that is on is a 1. A lamp that is off is a 0.',
  file: 'Strategy.java',
  // A slim banded tower with a lit lantern, in the palette's flat colours (28 x 28).
  icon: [
    '<rect x="4" y="23" width="20" height="3" fill="#6A6159"/>',
    '<rect x="9" y="11" width="10" height="3" fill="#F1E3C6"/>',
    '<rect x="9" y="14" width="10" height="3" fill="#2E4A78"/>',
    '<rect x="8" y="17" width="12" height="3" fill="#F1E3C6"/>',
    '<rect x="8" y="20" width="12" height="3" fill="#2E4A78"/>',
    '<rect x="8" y="9" width="12" height="1.5" fill="#C8962E"/>',
    '<rect x="10.5" y="5" width="7" height="4" fill="#FFF3C4"/>',
    '<rect x="10" y="3" width="8" height="2" fill="#46536B"/>',
    '<rect x="13.5" y="1" width="1" height="2" fill="#C8962E"/>',
  ].join(''),
  code: [
    '<span class="c">// Light the lamps for 181.</span>',
    '<span class="t">int</span> value = <span class="n">181</span>;',
    '<span class="k">for</span> (<span class="t">int</span> bit = <span class="n">7</span>; bit &gt;= <span class="n">0</span>; bit--) {',
    '    <span class="t">boolean</span> on = ((value &gt;&gt; bit) &amp; <span class="n">1</span>) == <span class="n">1</span>;',
    '    lamps.<span class="m">set</span>(bit, on);',
    '}',
  ],
  // The four time buttons. The first is the island's own opening light (the brief: "Opens at Dusk").
  times: [
    { value: option === 'B' ? 'lh_storm' : 'lh_teal', label: 'Dusk' },
    { value: 'day', label: 'Day' },
    { value: 'night', label: 'Night' },
    { value: 'golden', label: 'Golden hour' },
  ],
};
