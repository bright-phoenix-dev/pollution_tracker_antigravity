import { IndoorHacks } from '../components/home/IndoorHacks.js';
import type { RuleEngineOutput } from '../schemas/index.js';

interface HomePageProps {
  ruleOutput: RuleEngineOutput;
}

/** Home tab: budget-aware indoor air quality hacks. */
export default function HomePage({ ruleOutput }: HomePageProps) {
  return <IndoorHacks hacks={ruleOutput.indoorHacks} />;
}
