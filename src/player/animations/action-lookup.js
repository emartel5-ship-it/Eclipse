// Centralized lookup for the character's authored animation clips.
// Matching patterns and selection order are kept identical to the original.
export function createAnimationLookup(actions, getTrimmedRollAction = () => null) {
  function chooseAction(patterns) {
    const entries = Object.entries(actions);
    for (const pattern of patterns) {
      const found = entries.find(([name]) => pattern.test(name));
      if (found) return found[1];
    }
    return null;
  }

  return {
    idleAction: () => chooseAction([/idle/i, /stand/i]),
    walkAction: () => chooseAction([/walk/i, /walking/i]),
    runAction: () => chooseAction([/run/i, /jog/i]),
    jumpAction: () => chooseAction([/jump/i, /take.?off/i]),
    fallAction: () => chooseAction([/fall/i]),
    landAction: () => chooseAction([/land/i]),
    rollAction: () => getTrimmedRollAction() || chooseAction([/roll|dodge/i]),
    attackAction: () => chooseAction([/^attack$|attack(?!.*combo)|slash/i]),
    tripleComboAction: () => chooseAction([/triple.?combo|combo.?triple|attack.?combo/i]),
    hitReactionClip: () => chooseAction([/hit.?reaction|damage|hurt|hit.?react/i]),
    gatheringClip: () => chooseAction([/gather|harvest|collect|pickup|pick.?up/i]),
    miningClip: () => chooseAction([/^mining$/i, /mining/i, /mine/i]),
    swimmingClip: () => chooseAction([/^swimming$/i, /swimming/i, /swim/i]),
    climbingClip: () => chooseAction([/^climbing$/i, /climbing/i, /climb/i]),
    deathClip: () => chooseAction([/death|die|dead/i])
  };
}
