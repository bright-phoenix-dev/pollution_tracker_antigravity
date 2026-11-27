import { CommunityView } from '../components/community/CommunityView.js';
import type {
  AiPlanResponse,
  AirQualityData,
  Profile,
  RuleEngineOutput,
} from '../schemas/index.js';

interface CommunityPageProps {
  profile: Profile;
  airQuality: AirQualityData;
  ruleOutput: RuleEngineOutput;
  aiPlan: AiPlanResponse | null;
}

/** Community tab: print-friendly bulletin and neighbourhood action checklist. */
export default function CommunityPage({
  profile,
  airQuality,
  ruleOutput,
  aiPlan,
}: CommunityPageProps) {
  return (
    <CommunityView
      profile={profile}
      airQuality={airQuality}
      ruleOutput={ruleOutput}
      aiCommunityActions={aiPlan?.communityActions}
    />
  );
}
