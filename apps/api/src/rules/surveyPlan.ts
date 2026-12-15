import type { SurveyPlanFields } from '../schemas/surveyPlan.js';
import { MISSING, isPresent, isSigned, type Rule } from './engine.js';

/** Survey plan rules (compare only). Order here is the order flags are returned. */
export const surveyPlanRules: Array<Rule<SurveyPlanFields>> = [
  {
    id: 'V-OWNER-MISSING',
    severity: 'high',
    docType: 'survey_plan',
    test: (f, cfg) => (!isPresent(f.ownerName, cfg) ? MISSING : null),
  },
  {
    id: 'V-PLAN-NUMBER-MISSING',
    severity: 'high',
    docType: 'survey_plan',
    test: (f, cfg) => (!isPresent(f.planNumber, cfg) ? MISSING : null),
  },
  {
    id: 'V-SIZE-MISSING',
    severity: 'medium',
    docType: 'survey_plan',
    test: (f, cfg) => (!isPresent(f.plotSize, cfg) ? MISSING : null),
  },
  {
    id: 'V-BEACONS-MISSING',
    severity: 'medium',
    docType: 'survey_plan',
    test: (f, cfg) => (!isPresent(f.beaconNumbers, cfg) && !isPresent(f.coordinates, cfg) ? MISSING : null),
  },
  {
    id: 'V-SIG-SURVEYOR',
    severity: 'medium',
    docType: 'survey_plan',
    test: (f, cfg) => (!isSigned(f.signatures.surveyor, cfg) ? MISSING : null),
  },
  {
    id: 'V-NOT-LODGED',
    severity: 'low',
    docType: 'survey_plan',
    test: (f, cfg) => (!isPresent(f.lodgementStamp, cfg) ? MISSING : null),
  },
];
