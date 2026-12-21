import { newGameWithPreset } from '../../src/engine/game';
import { WRC } from '../../src/engine/rules';
import { DEV_PRESETS } from '../../src/teach/devPresets';

test('every dev preset builds a legal first hand', () => {
  for (const [name, d] of Object.entries(DEV_PRESETS)) {
    const g = newGameWithPreset(WRC, 1, d.players, d.preset, d.dealer);
    expect(g.round.awaiting, name).toEqual({ kind: 'turn', seat: d.dealer });
  }
});
