import { CommuteAlternatives } from '../components/move/CommuteAlternatives.js';
import type { RuleEngineOutput } from '../schemas/index.js';

interface MovePageProps {
  ruleOutput: RuleEngineOutput;
}

/** Move tab: commute and sustainable daily alternatives. */
export default function MovePage({ ruleOutput }: MovePageProps) {
  return <CommuteAlternatives alternatives={ruleOutput.commuteAlternatives} />;
}
