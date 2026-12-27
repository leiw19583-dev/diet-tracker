import type { CompanionCharacterId, CompanionVisualState } from '../../domain/types';

import eggHappy from '../../assets/companion/egg_happy.webp';
import eggEvolved from '../../assets/companion/egg_evolved.webp';
import eggChubby from '../../assets/companion/egg_chubby.webp';
import eggWorkout from '../../assets/companion/egg_workout.webp';

import shibaHappy from '../../assets/companion/shiba_happy.webp';
import shibaEvolved from '../../assets/companion/shiba_evolved.webp';
import shibaChubby from '../../assets/companion/shiba_chubby.webp';
import shibaWorkout from '../../assets/companion/shiba_workout.webp';

export const COMPANION_ART: Record<
  CompanionCharacterId,
  Record<CompanionVisualState, string>
> = {
  egg: {
    happy: eggHappy,
    evolved: eggEvolved,
    chubby: eggChubby,
    workout: eggWorkout,
  },
  shiba: {
    happy: shibaHappy,
    evolved: shibaEvolved,
    chubby: shibaChubby,
    workout: shibaWorkout,
  },
};

export function getCompanionArtwork(
  characterId: CompanionCharacterId,
  state: CompanionVisualState,
): string {
  return COMPANION_ART[characterId][state];
}
