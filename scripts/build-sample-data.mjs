// Builds src/data/questions.json — INVENTED sample questions in the same shape as the
// real question-bank export. Replace questions.json with the real export; nothing else changes.
import { writeFileSync } from 'node:fs';
const r = String.raw;

const P = {
  jm25a: { exam: 'jee-main', year: 2025, paperDate: '2025-01-22', shift: 'Morning Shift' },
  jm25b: { exam: 'jee-main', year: 2025, paperDate: '2025-01-22', shift: 'Evening Shift' },
  jm25c: { exam: 'jee-main', year: 2025, paperDate: '2025-04-03', shift: 'Morning Shift' },
  jm24a: { exam: 'jee-main', year: 2024, paperDate: '2024-01-27', shift: 'Morning Shift' },
  jm24b: { exam: 'jee-main', year: 2024, paperDate: '2024-04-04', shift: 'Evening Shift' },
  jm23a: { exam: 'jee-main', year: 2023, paperDate: '2023-01-24', shift: 'Morning Shift' },
  jm23b: { exam: 'jee-main', year: 2023, paperDate: '2023-04-06', shift: '' },
  jm22: { exam: 'jee-main', year: 2022, paperDate: '2022-06-24', shift: '' },
  jmx: { exam: 'jee-main', year: null, paperDate: null, shift: '' },
  n25: { exam: 'neet', year: 2025, paperDate: '2025-05-04', shift: '' },
  n24: { exam: 'neet', year: 2024, paperDate: '2024-05-05', shift: '' },
  n23: { exam: 'neet', year: 2023, paperDate: '2023-05-07', shift: '' },
};
const CATEGORY = { 'jee-main': 'jee', neet: 'medical' };
const PASSAGE = {
  p1: {
    english: r`<p><b>Passage.</b> Let \(f(x)=\displaystyle\int_0^x (t^2-4)\,dt\) for all real \(x\). Answer the following two questions.</p>`,
    hindi: r`<p><b>अनुच्छेद.</b> सभी वास्तविक \(x\) के लिए \(f(x)=\displaystyle\int_0^x (t^2-4)\,dt\) है। निम्न दो प्रश्नों के उत्तर दीजिए।</p>`,
  },
};

let n = 1000;
const out = [];
function Q(paper, subject, chapter, topic, type, difficulty, en, opts, correct, sol, x = {}) {
  const p = P[paper];
  const id = 'q' + ++n;
  const mk = (list) => list && list.map((html, i) => ({ html, isCorrect: Array.isArray(correct) ? correct.includes(i) : correct === i }));
  const q = {
    id, exam: p.exam, category: CATEGORY[p.exam], year: p.year, shift: p.shift, paperDate: p.paperDate,
    subject, chapter, topic, type, difficulty, verified: x.verified !== false,
    marking: type === 'numerical' ? { correct: 4, wrong: p.exam === 'jee-main' ? -1 : 0 } : type === 'other' ? null : { correct: 4, wrong: -1 },
    content: { english: en }, options: {}, answer: null, solution: {},
  };
  if (x.hi) q.content.hindi = x.hi;
  if (opts) { q.options.english = mk(opts); if (x.optsHi) q.options.hindi = mk(x.optsHi); }
  if (type === 'numerical' || type === 'other') q.answer = correct == null ? null : String(correct);
  else if (correct != null) q.answer = (Array.isArray(correct) ? correct : [correct]).map((i) => 'ABCD'[i]).join(',');
  if (sol) q.solution.english = sol;
  if (x.solHi) q.solution.hindi = x.solHi;
  if (x.video) q.videoSolutionUrl = `https://videos.example.com/yespyq/solutions/${id}.mp4`;
  if (x.images) q.images = x.images;
  if (x.passage) { q.passageId = x.passage; q.passage = PASSAGE[x.passage]; }
  out.push(q);
}
const img = (f, alt) => `<p><img src="/sample-images/${f}" alt="${alt}"></p>`;

/* ───────────── PHYSICS · Kinematics ───────────── */
Q('jm25a', 'physics', 'kinematics', 'Motion in a straight line', 'mcq-single', 'easy',
  r`<p>A particle moves along the x-axis such that its position is \(x = 3t^2 - 2t + 5\) (in metres, \(t\) in seconds). Its velocity at \(t = 2\ \text{s}\) is</p>`,
  [r`\(8\ \text{m/s}\)`, r`\(10\ \text{m/s}\)`, r`\(12\ \text{m/s}\)`, r`\(14\ \text{m/s}\)`], 1,
  r`<p>Velocity is the time derivative of position: \[v = \frac{dx}{dt} = 6t - 2.\] At \(t = 2\ \text{s}\): \(v = 12 - 2 = 10\ \text{m/s}\).</p>`,
  { hi: r`<p>एक कण x-अक्ष के अनुदिश इस प्रकार गति करता है कि उसकी स्थिति \(x = 3t^2 - 2t + 5\) (मीटर में, \(t\) सेकंड में) है। \(t = 2\ \text{s}\) पर उसका वेग है</p>`,
    solHi: r`<p>वेग, स्थिति का समय के सापेक्ष अवकलज है: \[v = \frac{dx}{dt} = 6t - 2.\] \(t = 2\ \text{s}\) पर \(v = 10\ \text{m/s}\)।</p>`, video: true });
Q('jm25b', 'physics', 'kinematics', 'Motion under gravity', 'numerical', 'easy',
  r`<p>A ball is thrown vertically upward with a speed of \(20\ \text{m/s}\). Taking \(g = 10\ \text{m/s}^2\), the maximum height reached by the ball is ______ m.</p>`,
  null, '20', r`<p>At the top \(v = 0\). Using \(v^2 = u^2 - 2gh\): \[h = \frac{u^2}{2g} = \frac{400}{20} = 20\ \text{m}.\]</p>`);
Q('jm24a', 'physics', 'kinematics', 'Graphs', 'mcq-single', 'moderate',
  r`<p>The velocity–time graph of a body moving in a straight line is shown. The displacement of the body in the first 6 s is</p>` + img('vt-graph.svg', 'Velocity-time graph: rises to 4 m/s in 2 s, constant till 4 s, falls to zero at 6 s'),
  [r`\(12\ \text{m}\)`, r`\(16\ \text{m}\)`, r`\(20\ \text{m}\)`, r`\(24\ \text{m}\)`], 1,
  r`<p>Displacement = area under the \(v\)–\(t\) graph (a trapezium): \[\tfrac12(6 + 2)(4) = 16\ \text{m}.\]</p>`,
  { images: ['/sample-images/vt-graph.svg'] });
Q('jm23a', 'physics', 'kinematics', 'Projectile motion', 'mcq-multi', 'moderate',
  r`<p>A projectile is fired with speed \(u\) at \(45^\circ\) to the horizontal on level ground. Which of the following statements is/are correct?</p>`,
  [r`Its horizontal range is \(\dfrac{u^2}{g}\)`, r`Its maximum height is \(\dfrac{u^2}{4g}\)`, r`Its time of flight is \(\dfrac{u}{g}\)`, r`Its speed at the highest point is \(\dfrac{u}{\sqrt2}\)`], [0, 1, 3],
  r`<p>\(R = \dfrac{u^2\sin 90^\circ}{g} = \dfrac{u^2}{g}\); \(H = \dfrac{u^2\sin^2 45^\circ}{2g} = \dfrac{u^2}{4g}\); \(T = \dfrac{2u\sin45^\circ}{g} = \dfrac{\sqrt2\,u}{g}\); at the top only the horizontal component \(u\cos45^\circ = u/\sqrt2\) survives. So A, B and D are correct.</p>`, { video: true });
Q('jm22', 'physics', 'kinematics', 'Motion under gravity', 'mcq-single', 'moderate',
  r`<p>A stone dropped from a height \(h\) reaches the ground in time \(t\). The time it takes to fall through the first \(\dfrac{h}{4}\) is</p>`,
  [r`\(\dfrac{t}{4}\)`, r`\(\dfrac{t}{2}\)`, r`\(\dfrac{t}{\sqrt2}\)`, r`\(\dfrac{3t}{4}\)`], 1,
  r`<p>From rest, \(s \propto t^2\). For one quarter of the distance the time is \(\sqrt{1/4}\,t = t/2\).</p>`);
Q('n25', 'physics', 'kinematics', 'Motion in a straight line', 'mcq-single', 'easy',
  r`<p>A car starts from rest and accelerates uniformly at \(2\ \text{m/s}^2\) for 5 s. The distance covered is</p>`,
  ['10 m', '20 m', '25 m', '50 m'], 2, r`<p>\(s = ut + \tfrac12 at^2 = 0 + \tfrac12 (2)(25) = 25\ \text{m}\).</p>`,
  { hi: r`<p>एक कार विरामावस्था से चलकर \(2\ \text{m/s}^2\) के एकसमान त्वरण से 5 s तक चलती है। तय की गई दूरी है</p>`, optsHi: ['10 मी', '20 मी', '25 मी', '50 मी'] });
Q('n24', 'physics', 'kinematics', 'Relative motion', 'mcq-single', 'easy',
  r`<p>Two trains move on parallel tracks in opposite directions with speeds \(54\ \text{km/h}\) and \(36\ \text{km/h}\). The speed of one train relative to the other is</p>`,
  [r`\(5\ \text{m/s}\)`, r`\(15\ \text{m/s}\)`, r`\(18\ \text{m/s}\)`, r`\(25\ \text{m/s}\)`], 3,
  r`<p>\(54\ \text{km/h} = 15\ \text{m/s}\), \(36\ \text{km/h} = 10\ \text{m/s}\). Moving in opposite directions the relative speed adds: \(25\ \text{m/s}\).</p>`);

/* ───────────── PHYSICS · Laws of Motion ───────────── */
Q('jm25a', 'physics', 'laws-of-motion', 'Motion on an incline', 'mcq-single', 'easy',
  r`<p>A block of mass 2 kg is released on a smooth incline of angle \(30^\circ\) as shown. Taking \(g = 10\ \text{m/s}^2\), the acceleration of the block is</p>` + img('incline.svg', 'A 2 kg block on a smooth 30 degree incline'),
  [r`\(2.5\ \text{m/s}^2\)`, r`\(5\ \text{m/s}^2\)`, r`\(8.7\ \text{m/s}^2\)`, r`\(10\ \text{m/s}^2\)`], 1,
  r`<p>Along a smooth incline \(a = g\sin\theta = 10 \times \tfrac12 = 5\ \text{m/s}^2\), independent of mass.</p>`, { images: ['/sample-images/incline.svg'] });
Q('jm25c', 'physics', 'laws-of-motion', 'Friction', 'numerical', 'moderate',
  r`<p>A horizontal force of 10 N acts on a 2 kg block resting on a rough horizontal floor (\(\mu_k = 0.2\), \(g = 10\ \text{m/s}^2\)). The acceleration of the block is ______ \(\text{m/s}^2\).</p>`,
  null, '3', r`<p>Friction \(f = \mu_k mg = 0.2 \times 20 = 4\ \text{N}\). Net force \(= 10 - 4 = 6\ \text{N}\), so \(a = 6/2 = 3\ \text{m/s}^2\).</p>`, { video: true });
Q('jm24b', 'physics', 'laws-of-motion', 'Connected bodies', 'mcq-single', 'moderate',
  r`<p>Masses of 3 kg and 2 kg hang from the ends of a light string passing over a frictionless pulley. Taking \(g = 10\ \text{m/s}^2\), the acceleration of the system is</p>`,
  [r`\(1\ \text{m/s}^2\)`, r`\(2\ \text{m/s}^2\)`, r`\(4\ \text{m/s}^2\)`, r`\(5\ \text{m/s}^2\)`], 1,
  r`<p>\[a = \frac{(m_1 - m_2)g}{m_1 + m_2} = \frac{(3-2)(10)}{5} = 2\ \text{m/s}^2.\]</p>`);
Q('jm23b', 'physics', 'laws-of-motion', 'Apparent weight', 'mcq-single', 'easy',
  r`<p>A man of mass 50 kg stands on a weighing scale in a lift accelerating upward at \(2\ \text{m/s}^2\). Taking \(g = 10\ \text{m/s}^2\), the reading of the scale is</p>`,
  ['400 N', '500 N', '600 N', '700 N'], 2, r`<p>\(N = m(g + a) = 50 \times 12 = 600\ \text{N}\).</p>`,
  { hi: r`<p>50 kg द्रव्यमान का एक व्यक्ति \(2\ \text{m/s}^2\) के त्वरण से ऊपर जा रही लिफ्ट में रखी तौल मशीन पर खड़ा है। \(g = 10\ \text{m/s}^2\) लेने पर मशीन का पाठ्यांक है</p>`,
    solHi: r`<p>\(N = m(g + a) = 50 \times 12 = 600\ \text{N}\)।</p>` });
Q('jmx', 'physics', 'laws-of-motion', 'Frames of reference', 'mcq-single', 'easy',
  r`<p>Which of the following is a non-inertial frame of reference?</p>`,
  ['A train moving with constant velocity', 'A car taking a turn at constant speed', 'A lift moving down with constant speed', 'A stationary platform'], 1,
  null, { verified: false });
Q('n25', 'physics', 'laws-of-motion', 'Impulse and momentum', 'mcq-single', 'moderate',
  r`<p>A ball of mass 0.1 kg strikes a wall normally at \(10\ \text{m/s}\) and rebounds with the same speed. The magnitude of the impulse delivered to the ball is</p>`,
  [r`\(0\)`, r`\(1\ \text{N s}\)`, r`\(2\ \text{N s}\)`, r`\(4\ \text{N s}\)`], 2,
  r`<p>Impulse = change in momentum \(= m(v - (-v)) = 2mv = 2(0.1)(10) = 2\ \text{N s}\).</p>`);
Q('n23', 'physics', 'laws-of-motion', 'Conservation of momentum', 'mcq-single', 'easy',
  r`<p>A bullet of mass 20 g is fired with a speed of \(400\ \text{m/s}\) from a gun of mass 4 kg. The recoil speed of the gun is</p>`,
  [r`\(1\ \text{m/s}\)`, r`\(2\ \text{m/s}\)`, r`\(4\ \text{m/s}\)`, r`\(8\ \text{m/s}\)`], 1,
  r`<p>\(MV = mv \Rightarrow V = \dfrac{0.02 \times 400}{4} = 2\ \text{m/s}\).</p>`);

/* ───────────── PHYSICS · Current Electricity ───────────── */
Q('jm25b', 'physics', 'current-electricity', 'Combination of resistors', 'mcq-single', 'moderate',
  r`<p>In the circuit shown, the current drawn from the 12 V battery is</p>` + img('circuit.svg', '2 ohm in series with a parallel pair of 6 ohm and 3 ohm across a 12 V battery'),
  ['1 A', '2 A', '3 A', '6 A'], 2,
  r`<p>The parallel pair gives \(\dfrac{6 \times 3}{6 + 3} = 2\ \Omega\). In series with \(2\ \Omega\): \(R_{eq} = 4\ \Omega\). So \(I = 12/4 = 3\ \text{A}\).</p>`,
  { images: ['/sample-images/circuit.svg'], video: true });
Q('jm25a', 'physics', 'current-electricity', 'Resistance and resistivity', 'numerical', 'moderate',
  r`<p>A wire of resistance \(10\ \Omega\) is stretched uniformly to double its length. Its new resistance is ______ \(\Omega\).</p>`,
  null, '40', r`<p>Volume is constant, so doubling the length halves the area. \(R = \rho L/A\) becomes \(4R = 40\ \Omega\).</p>`);
Q('jm24a', 'physics', 'current-electricity', 'Drift velocity', 'mcq-single', 'easy',
  r`<p>The potential difference across a metallic conductor of fixed length is doubled at constant temperature. The drift velocity of the electrons</p>`,
  ['is halved', 'remains the same', 'is doubled', 'becomes four times'], 2,
  r`<p>\(v_d = \dfrac{eE\tau}{m} = \dfrac{eV\tau}{mL}\), so \(v_d \propto V\). Doubling \(V\) doubles \(v_d\).</p>`);
Q('jm23a', 'physics', 'current-electricity', 'Kirchhoff’s laws', 'mcq-multi', 'moderate',
  r`<p>Which of the following statements about Kirchhoff’s rules is/are correct?</p>`,
  ['The junction rule follows from conservation of charge', 'The loop rule follows from conservation of energy', 'The loop rule holds only for circuits containing a single cell', 'The junction rule fails when a capacitor is charging'], [0, 1],
  r`<p>The junction rule expresses charge conservation and the loop rule expresses energy conservation. Both hold for any lumped circuit, so C and D are false.</p>`);
Q('n24', 'physics', 'current-electricity', 'Electrical power', 'mcq-single', 'moderate',
  r`<p>A bulb rated 220 V, 100 W is connected to a 110 V supply. Assuming its resistance does not change, the power consumed is</p>`,
  ['25 W', '50 W', '75 W', '100 W'], 0, r`<p>\(P = V^2/R\). Halving \(V\) quarters the power: \(100/4 = 25\ \text{W}\).</p>`,
  { hi: r`<p>220 V, 100 W अंकित एक बल्ब को 110 V की सप्लाई से जोड़ा जाता है। प्रतिरोध अपरिवर्तित मानते हुए, व्यय शक्ति है</p>`,
    solHi: r`<p>\(P = V^2/R\)। वोल्टता आधी करने पर शक्ति एक-चौथाई हो जाती है: \(25\ \text{W}\)।</p>` });
Q('n23', 'physics', 'current-electricity', 'Cells and internal resistance', 'mcq-single', 'easy',
  r`<p>A cell of emf 2 V and internal resistance \(0.5\ \Omega\) is connected across a \(3.5\ \Omega\) resistor. The current in the circuit is</p>`,
  ['0.25 A', '0.5 A', '0.57 A', '4 A'], 1, r`<p>\(I = \dfrac{\varepsilon}{R + r} = \dfrac{2}{4} = 0.5\ \text{A}\).</p>`);

/* ───────────── CHEMISTRY · Chemical Bonding ───────────── */
Q('jm25a', 'chemistry', 'chemical-bonding', 'Hybridisation', 'mcq-single', 'easy',
  r`<p>The hybridisation of the central atom in \(\ce{XeF4}\) is</p>`,
  [r`\(sp^3\)`, r`\(sp^3d\)`, r`\(sp^3d^2\)`, r`\(dsp^2\)`], 2,
  r`<p>Xe has 8 valence electrons: 4 bond pairs + 2 lone pairs = 6 electron pairs, so the hybridisation is \(sp^3d^2\) and the shape is square planar.</p>`);
Q('jm25c', 'chemistry', 'chemical-bonding', 'Molecular orbital theory', 'mcq-single', 'moderate',
  r`<p>The bond order of \(\ce{O2^+}\) is</p>`, ['1.5', '2', '2.5', '3'], 2,
  r`<p>\(\ce{O2}\) has bond order 2. Removing one antibonding (\(\pi^*\)) electron gives \(\ce{O2^+}\): \[\text{B.O.} = \frac{10 - 5}{2} = 2.5.\]</p>`, { video: true });
Q('jm24a', 'chemistry', 'chemical-bonding', 'Molecular orbital theory', 'mcq-multi', 'hard',
  r`<p>Which of the following species is/are paramagnetic?</p>`,
  [r`\(\ce{O2}\)`, r`\(\ce{N2}\)`, r`\(\ce{B2}\)`, r`\(\ce{C2}\)`], [0, 2],
  r`<p>\(\ce{O2}\) has two unpaired electrons in \(\pi^*\) orbitals and \(\ce{B2}\) has two unpaired electrons in degenerate \(\pi\) orbitals. \(\ce{N2}\) and \(\ce{C2}\) have all electrons paired.</p>`);
Q('jm23b', 'chemistry', 'chemical-bonding', 'VSEPR theory', 'numerical', 'easy',
  r`<p>The number of lone pairs on the central atom of \(\ce{ClF3}\) is ______.</p>`, null, '2',
  r`<p>Cl has 7 valence electrons; 3 are used in bonds with F, leaving 4 electrons = 2 lone pairs (T-shaped molecule).</p>`);
Q('n25', 'chemistry', 'chemical-bonding', 'Dipole moment', 'mcq-single', 'easy',
  r`<p>Which of the following molecules has zero dipole moment?</p>`,
  [r`\(\ce{NH3}\)`, r`\(\ce{H2O}\)`, r`\(\ce{BF3}\)`, r`\(\ce{CHCl3}\)`], 2,
  r`<p>\(\ce{BF3}\) is trigonal planar and symmetric, so the three bond dipoles cancel.</p>`,
  { hi: r`<p>निम्न में से किस अणु का द्विध्रुव आघूर्ण शून्य है?</p>`, solHi: r`<p>\(\ce{BF3}\) त्रिकोणीय समतलीय एवं सममित है, अतः तीनों आबंध द्विध्रुव एक-दूसरे को निरस्त कर देते हैं।</p>` });
Q('n24', 'chemistry', 'chemical-bonding', 'VSEPR theory', 'mcq-single', 'moderate',
  r`<p>The shape of the \(\ce{SF4}\) molecule is</p>`, ['Tetrahedral', 'Square planar', 'See-saw', 'Trigonal bipyramidal'], 2,
  r`<p>S has 4 bond pairs and 1 lone pair (\(sp^3d\)); with the lone pair equatorial the shape is see-saw.</p>`);

/* ───────────── CHEMISTRY · Thermodynamics ───────────── */
Q('jm25b', 'chemistry', 'thermodynamics', 'First law', 'numerical', 'easy',
  r`<p>A system absorbs 500 J of heat and does 200 J of work on the surroundings. The change in internal energy of the system is ______ J.</p>`,
  null, '300', r`<p>\(\Delta U = q + w = 500 + (-200) = 300\ \text{J}\).</p>`);
Q('jm24b', 'chemistry', 'thermodynamics', 'Spontaneity', 'mcq-single', 'easy',
  r`<p>A reaction is spontaneous at all temperatures when</p>`,
  [r`\(\Delta H < 0,\ \Delta S > 0\)`, r`\(\Delta H > 0,\ \Delta S > 0\)`, r`\(\Delta H < 0,\ \Delta S < 0\)`, r`\(\Delta H > 0,\ \Delta S < 0\)`], 0,
  r`<p>\(\Delta G = \Delta H - T\Delta S\). With \(\Delta H < 0\) and \(\Delta S > 0\), \(\Delta G\) is negative at every temperature.</p>`);
Q('jm24a', 'chemistry', 'thermodynamics', 'Gibbs energy and equilibrium', 'mcq-single', 'moderate',
  r`<p>For a reaction at equilibrium the equilibrium constant is \(K = 1\). The standard Gibbs energy change \(\Delta G^\circ\) is</p>`,
  [r`\(-RT\)`, r`\(0\)`, r`\(+RT\)`, r`\(-2.303\,RT\)`], 1, r`<p>\(\Delta G^\circ = -RT\ln K = -RT\ln 1 = 0\).</p>`);
Q('jm23a', 'chemistry', 'thermodynamics', 'Work in expansion', 'mcq-single', 'hard',
  r`<p>One mole of an ideal gas expands isothermally and reversibly at 300 K from volume \(V\) to \(10V\). The work done on the gas is closest to (\(R = 8.314\ \text{J K}^{-1}\text{mol}^{-1}\))</p>`,
  [r`\(-2.49\ \text{kJ}\)`, r`\(-5.74\ \text{kJ}\)`, r`\(+5.74\ \text{kJ}\)`, r`\(-57.4\ \text{kJ}\)`], 1,
  r`<p>$$w = -2.303\,nRT\log\frac{V_2}{V_1} = -2.303(1)(8.314)(300)(1) \approx -5744\ \text{J} = -5.74\ \text{kJ}$$</p>`);
Q('n25', 'chemistry', 'thermodynamics', 'State functions and properties', 'mcq-single', 'easy',
  r`<p>Which of the following is an intensive property?</p>`, ['Volume', 'Enthalpy', 'Temperature', 'Internal energy'], 2,
  r`<p>Temperature does not depend on the amount of substance, so it is intensive. The others scale with the amount (extensive).</p>`,
  { hi: r`<p>निम्न में से कौन-सा एक गहन (intensive) गुणधर्म है?</p>`, optsHi: ['आयतन', 'एन्थैल्पी', 'ताप', 'आंतरिक ऊर्जा'] });
Q('n23', 'chemistry', 'thermodynamics', 'Enthalpy and internal energy', 'mcq-single', 'moderate',
  r`<p>For the reaction \(\ce{N2(g) + 3H2(g) -> 2NH3(g)}\), the value of \(\Delta H - \Delta U\) is</p>`,
  [r`\(-2RT\)`, r`\(-RT\)`, r`\(+RT\)`, r`\(+2RT\)`], 0,
  r`<p>\(\Delta H - \Delta U = \Delta n_g RT\), and \(\Delta n_g = 2 - 4 = -2\), giving \(-2RT\).</p>`);

/* ───────────── CHEMISTRY · Hydrocarbons ───────────── */
Q('jm25a', 'chemistry', 'hydrocarbons', 'Alkenes', 'mcq-single', 'easy',
  r`<p>The major product of the reaction \(\ce{CH3-CH=CH2 + HBr ->}\) (in the absence of peroxide) is</p>`,
  ['1-Bromopropane', '2-Bromopropane', '1,2-Dibromopropane', 'Propane'], 1,
  r`<p>Addition follows Markovnikov’s rule via the more stable secondary carbocation, giving \(\ce{CH3-CHBr-CH3}\) (2-bromopropane).</p>`);
Q('jm25c', 'chemistry', 'hydrocarbons', 'Alkenes', 'mcq-single', 'moderate',
  r`<p>Reductive ozonolysis of but-2-ene gives</p>`,
  ['Ethanal only', 'Propanone only', 'Methanal and propanal', 'Ethanal and propanone'], 0,
  r`<p>\(\ce{CH3-CH=CH-CH3 ->[O3][Zn/H2O] 2 CH3CHO}\). The symmetric alkene cleaves into two molecules of ethanal.</p>`);
Q('jm24b', 'chemistry', 'hydrocarbons', 'Isomerism', 'numerical', 'easy',
  r`<p>The number of structural isomers possible for \(\ce{C5H12}\) is ______.</p>`, null, '3',
  r`<p>Pentane, 2-methylbutane and 2,2-dimethylpropane: three chain isomers.</p>`);
Q('jm22', 'chemistry', 'hydrocarbons', 'Alkynes', 'mcq-single', 'easy',
  r`<p>Which of the following is the most acidic?</p>`, ['Ethane', 'Ethene', 'Ethyne', 'Propane'], 2,
  r`<p>The \(sp\) carbon of ethyne has 50% s-character, stabilising the conjugate base best. Acidity: ethyne &gt; ethene &gt; ethane.</p>`);
Q('n24', 'chemistry', 'hydrocarbons', 'Aromatic hydrocarbons', 'mcq-single', 'easy',
  r`<p>Benzene reacts with \(\ce{CH3Cl}\) in the presence of anhydrous \(\ce{AlCl3}\) to give</p>`,
  ['Chlorobenzene', 'Toluene', 'Benzyl chloride', 'Xylene'], 1,
  r`<p>This is Friedel–Crafts alkylation: \(\ce{C6H6 + CH3Cl ->[AlCl3] C6H5CH3 + HCl}\).</p>`,
  { hi: r`<p>बेंजीन निर्जल \(\ce{AlCl3}\) की उपस्थिति में \(\ce{CH3Cl}\) से अभिक्रिया करके देती है</p>`, optsHi: ['क्लोरोबेंजीन', 'टॉलूईन', 'बेंजिल क्लोराइड', 'ज़ाइलीन'] });
Q('n23', 'chemistry', 'hydrocarbons', 'Alkanes', 'other', 'moderate',
  r`<p><b>Assertion (A):</b> Boiling points of alkanes decrease with increase in branching.<br><b>Reason (R):</b> Branching reduces the surface area and hence the van der Waals forces. <br>Write whether A and R are true and whether R explains A.</p>`,
  null, 'Both A and R are true and R is the correct explanation of A.',
  r`<p>Branched isomers are more compact, with less surface contact, so dispersion forces are weaker and the boiling point falls. R correctly explains A.</p>`);

/* ───────────── MATHEMATICS · Quadratic Equations ───────────── */
Q('jm25a', 'mathematics', 'quadratic-equations', 'Relation between roots and coefficients', 'mcq-single', 'easy',
  r`<p>If \(\alpha\) and \(\beta\) are the roots of \(x^2 - 5x + 6 = 0\), then \(\alpha^2 + \beta^2\) equals</p>`, ['11', '13', '19', '25'], 1,
  r`<p>\(\alpha + \beta = 5,\ \alpha\beta = 6\). \[\alpha^2 + \beta^2 = (\alpha+\beta)^2 - 2\alpha\beta = 25 - 12 = 13.\]</p>`,
  { hi: r`<p>यदि \(\alpha\) तथा \(\beta\) समीकरण \(x^2 - 5x + 6 = 0\) के मूल हैं, तो \(\alpha^2 + \beta^2\) का मान है</p>`,
    solHi: r`<p>\(\alpha + \beta = 5,\ \alpha\beta = 6\)। अतः \(\alpha^2 + \beta^2 = 25 - 12 = 13\)।</p>` });
Q('jm25b', 'mathematics', 'quadratic-equations', 'Nature of roots', 'numerical', 'moderate',
  r`<p>The number of integral values of \(k\) for which the equation \(x^2 + kx + 4 = 0\) has no real root is ______.</p>`, null, '7',
  r`<p>No real root needs \(k^2 - 16 < 0 \Rightarrow -4 < k < 4\). Integers: \(-3, -2, \dots, 3\), i.e. 7 values.</p>`);
Q('jm24a', 'mathematics', 'quadratic-equations', 'Nature of roots', 'mcq-single', 'easy',
  r`<p>The equation \(x^2 - 6x + k = 0\) has equal roots when \(k\) equals</p>`, ['3', '6', '9', '36'], 2,
  r`<p>Equal roots: \(D = 36 - 4k = 0 \Rightarrow k = 9\).</p>`);
Q('jm23a', 'mathematics', 'quadratic-equations', 'Relation between roots and coefficients', 'mcq-multi', 'easy',
  r`<p>For the equation \(x^2 - 3x + 2 = 0\), which of the following is/are true?</p>`,
  ['Both roots are positive', 'The product of the roots is 2', r`The sum of the roots is \(-3\)`, 'The discriminant is 1'], [0, 1, 3],
  r`<p>The roots are 1 and 2: both positive, product 2, sum \(+3\) (not \(-3\)), and \(D = 9 - 8 = 1\).</p>`);
Q('jm22', 'mathematics', 'quadratic-equations', 'Relation between roots and coefficients', 'mcq-single', 'moderate',
  `<p>If <math><mi>α</mi></math> and <math><mi>β</mi></math> are the roots of <math><mrow><mn>2</mn><msup><mi>x</mi><mn>2</mn></msup><mo>−</mo><mn>7</mn><mi>x</mi><mo>+</mo><mn>3</mn><mo>=</mo><mn>0</mn></mrow></math>, then the value of <math><mrow><mfrac><mn>1</mn><mi>α</mi></mfrac><mo>+</mo><mfrac><mn>1</mn><mi>β</mi></mfrac></mrow></math> is</p>`,
  ['<math><mfrac><mn>3</mn><mn>7</mn></mfrac></math>', '<math><mfrac><mn>7</mn><mn>3</mn></mfrac></math>', '<math><mfrac><mn>7</mn><mn>2</mn></mfrac></math>', '<math><mfrac><mn>3</mn><mn>2</mn></mfrac></math>'], 1,
  `<p><math display="block"><mrow><mfrac><mn>1</mn><mi>α</mi></mfrac><mo>+</mo><mfrac><mn>1</mn><mi>β</mi></mfrac><mo>=</mo><mfrac><mrow><mi>α</mi><mo>+</mo><mi>β</mi></mrow><mrow><mi>α</mi><mi>β</mi></mrow></mfrac><mo>=</mo><mfrac><mrow><mn>7</mn><mo>/</mo><mn>2</mn></mrow><mrow><mn>3</mn><mo>/</mo><mn>2</mn></mrow></mfrac><mo>=</mo><mfrac><mn>7</mn><mn>3</mn></mfrac></mrow></math></p>`);

/* ───────────── MATHEMATICS · Definite Integration ───────────── */
Q('jm25a', 'mathematics', 'definite-integration', 'Standard integrals', 'mcq-single', 'easy',
  r`<p>The value of $$\int_0^{\pi/2} \sin^2 x \, dx$$ is</p>`, [r`\(\dfrac{\pi}{2}\)`, r`\(\dfrac{\pi}{4}\)`, r`\(\dfrac{\pi}{8}\)`, r`\(1\)`], 1,
  r`<p>Using \(\sin^2 x = \dfrac{1 - \cos 2x}{2}\): $$\int_0^{\pi/2}\frac{1-\cos 2x}{2}\,dx = \left[\frac{x}{2} - \frac{\sin 2x}{4}\right]_0^{\pi/2} = \frac{\pi}{4}.$$</p>`);
Q('jm25c', 'mathematics', 'definite-integration', 'Standard integrals', 'numerical', 'easy',
  r`<p>The value of \[\int_0^3 (2x + 1)\,dx\] is ______.</p>`, null, '12',
  r`<p>\(\left[x^2 + x\right]_0^3 = 9 + 3 = 12\).</p>`);
Q('jm24b', 'mathematics', 'definite-integration', 'Properties of definite integrals', 'mcq-single', 'moderate',
  r`<p>The value of \(\displaystyle\int_{-1}^{1} x^3 \cos x \, dx\) is</p>`, [r`\(-1\)`, r`\(0\)`, r`\(1\)`, r`\(2\sin 1\)`], 1,
  r`<p>\(x^3\cos x\) is an odd function, and the integral of an odd function over \([-a, a]\) is 0.</p>`,
  { hi: r`<p>\(\displaystyle\int_{-1}^{1} x^3 \cos x \, dx\) का मान है</p>`, solHi: r`<p>\(x^3\cos x\) एक विषम फलन है, तथा \([-a, a]\) पर विषम फलन का समाकल शून्य होता है।</p>` });
Q('jm23b', 'mathematics', 'definite-integration', 'Standard integrals', 'mcq-single', 'easy',
  r`<p>The value of \(\displaystyle\int_0^1 \frac{dx}{1 + x^2}\) is</p>`, [r`\(\dfrac{\pi}{6}\)`, r`\(\dfrac{\pi}{4}\)`, r`\(\dfrac{\pi}{3}\)`, r`\(\dfrac{\pi}{2}\)`], 1,
  r`<p>\(\left[\tan^{-1}x\right]_0^1 = \dfrac{\pi}{4}\).</p>`, { video: true });
Q('jm24a', 'mathematics', 'definite-integration', 'Leibniz rule', 'mcq-single', 'moderate',
  r`<p>The value of \(f'(3)\) is</p>`, ['0', '5', '9', '13'], 1,
  r`<p>By the fundamental theorem of calculus \(f'(x) = x^2 - 4\), so \(f'(3) = 5\).</p>`, { passage: 'p1' });
Q('jm24a', 'mathematics', 'definite-integration', 'Leibniz rule', 'mcq-single', 'hard',
  r`<p>The function \(f\) has a local minimum at</p>`, [r`\(x = -2\)`, r`\(x = 0\)`, r`\(x = 2\)`, r`\(x = 4\)`], 2,
  r`<p>\(f'(x) = x^2 - 4 = 0\) at \(x = \pm 2\); \(f''(x) = 2x\) is positive at \(x = 2\), so that is the local minimum.</p>`, { passage: 'p1' });

/* ───────────── MATHEMATICS · Matrices and Determinants ───────────── */
Q('jm25b', 'mathematics', 'matrices-and-determinants', 'Determinants', 'mcq-single', 'easy',
  r`<p>The value of the determinant \(\begin{vmatrix} 2 & 3 \\ 1 & 4 \end{vmatrix}\) is</p>`, ['5', '8', '11', '−5'], 0,
  r`<p>\(2 \cdot 4 - 3 \cdot 1 = 5\).</p>`);
Q('jm25a', 'mathematics', 'matrices-and-determinants', 'Properties of determinants', 'numerical', 'moderate',
  r`<p>If \(A\) is a \(3 \times 3\) matrix with \(|A| = 2\), then \(|3A|\) equals ______.</p>`, null, '54',
  r`<p>For an \(n \times n\) matrix \(|kA| = k^n|A|\). So \(|3A| = 3^3 \cdot 2 = 54\).</p>`, { video: true });
Q('jm24a', 'mathematics', 'matrices-and-determinants', 'Powers of a matrix', 'mcq-single', 'moderate',
  r`<p>If \(A = \begin{bmatrix} 0 & 1 \\ 1 & 0 \end{bmatrix}\), then \(A^{2025}\) equals</p>`,
  [r`\(I\)`, r`\(A\)`, r`\(-A\)`, r`\(O\)`], 1, r`<p>\(A^2 = I\), so \(A^{2025} = (A^2)^{1012}A = A\).</p>`);
Q('jm23a', 'mathematics', 'matrices-and-determinants', 'System of linear equations', 'mcq-single', 'moderate',
  r`<p>The system \(x + y = 2,\ 2x + ky = 4\) has infinitely many solutions when \(k\) equals</p>`, ['1', '2', '4', '−2'], 1,
  r`<p>The equations must be proportional: \(\dfrac{1}{2} = \dfrac{1}{k} = \dfrac{2}{4} \Rightarrow k = 2\).</p>`);
Q('jmx', 'mathematics', 'matrices-and-determinants', 'Types of matrices', 'mcq-single', 'easy',
  r`<p>The trace of the identity matrix of order 3 is</p>`, ['0', '1', '3', '9'], null, null, { verified: false });

writeFileSync(new URL('../src/data/questions.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(`wrote ${out.length} questions`);
