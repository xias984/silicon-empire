export interface ProtagonistStage {
  id: number;
  name: string;
  desc: string;
  /** Lifetime (all-time) earnings required. */
  threshold: number;
}

export const PROTAGONIST_NAME = 'Marco "Byte" Ferri';

export const PROTAGONIST_STAGES: ProtagonistStage[] = [
  { id: 0, name: 'Dev da Garage', desc: 'Felpa scura, cuffie e un monitor CRT che scalda più del termosifone.', threshold: 0 },
  { id: 1, name: 'Founder Indie', desc: 'T-shirt della startup, caffè perenne e occhiali da visionario.', threshold: 5e4 },
  { id: 2, name: 'CEO Startup', desc: 'Giacca smart, badge da conferenza e un\u2019aura cyan di sicurezza.', threshold: 1e9 },
  { id: 3, name: 'Magnate AI', desc: 'Completo futuristico, visore neurale e un\u2019aura al neon.', threshold: 1e14 },
  { id: 4, name: 'Visionario Orbitale', desc: 'Tuta spaziale executive. L\u2019ufficio ora ha vista sulla Terra.', threshold: 2e20 },
  { id: 5, name: 'Architetto della Sfera di Dyson', desc: 'Corona energetica e aura dorata. Le stelle gli danno del lei.', threshold: 1e24 },
  { id: 6, name: 'Navigatore Interstellare', desc: 'Visore a curvatura e relè quantici in orbita. Il suo pendolarismo si misura in parsec.', threshold: 1e36 },
  { id: 7, name: 'Mente Matrioshka', desc: 'Pelle di luce e pensieri concentrici. Ogni idea ne contiene una più piccola, e migliore.', threshold: 1e45 },
  { id: 8, name: 'Custode della Simulazione', desc: 'Corona di codice e sguardo da fuori del tempo. Ha ancora la felpa del garage, sotto.', threshold: 1e57 },
];

export function stageForEarnings(total: number): ProtagonistStage {
  let s = PROTAGONIST_STAGES[0];
  for (const st of PROTAGONIST_STAGES) if (total >= st.threshold) s = st;
  return s;
}
