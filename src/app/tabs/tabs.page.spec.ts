import { smerPrechodu } from './tabs.page';

describe('smerPrechodu', () => {
  it('záložka vpravo přijede zprava, vlevo zleva', () => {
    expect(smerPrechodu('mapa', 'stromy')).toBe(1);
    expect(smerPrechodu('mapa', 'prehled')).toBe(1);
    expect(smerPrechodu('prehled', 'ukoly')).toBe(-1);
  });

  it('při startu ani na stejné záložce se nic neanimuje', () => {
    expect(smerPrechodu(null, 'mapa')).toBe(0);
    expect(smerPrechodu('stromy', 'stromy')).toBe(0);
    expect(smerPrechodu('mapa', 'neznama')).toBe(0);
  });
});
