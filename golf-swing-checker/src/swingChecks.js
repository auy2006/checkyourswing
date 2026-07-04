/**
 * Threshold config for iron vs driver swing checks.
 * Tweak numbers here without touching analysis logic.
 */

export const SWING_PHASES = [
  'address',
  'takeaway',
  'backswing',
  'downswing',
  'impact',
  'followThrough',
]

export const swingChecks = {
  iron: {
    address: [
      {
        id: 'fullBodyVisible',
        label: 'Full body visible',
        minVisibility: 0.5,
        landmarks: [11, 12, 23, 24, 27, 28],
      },
      {
        id: 'stanceWidth',
        label: 'Slightly narrower stance',
        minRatio: 0.85,
        maxRatio: 1.15,
        reference: 'shoulderWidth',
      },
      {
        id: 'ballPosition',
        label: 'Ball center-to-forward',
        minForwardRatio: -0.05,
        maxForwardRatio: 0.25,
      },
      {
        id: 'weightBalanced',
        label: 'Weight balanced',
        maxHipTiltDeg: 8,
      },
    ],
    takeaway: [
      {
        id: 'handsTogether',
        label: 'Hands together',
        maxWristSeparationRatio: 0.35,
      },
      {
        id: 'stableLowerBody',
        label: 'Stable lower body',
        maxHipShiftRatio: 0.08,
      },
    ],
    backswing: [
      {
        id: 'leadArmStraight',
        label: 'Lead arm relatively straight',
        minArmAngleDeg: 155,
      },
      {
        id: 'wristHinge',
        label: 'Wrists hinged at top',
        minWristHingeDeg: 25,
        maxWristHingeDeg: 75,
      },
      {
        id: 'shoulderTurn',
        label: 'Shoulder turn ~90°',
        minShoulderTurnDeg: 75,
        maxShoulderTurnDeg: 105,
      },
    ],
    downswing: [
      {
        id: 'hipsLead',
        label: 'Hips lead downswing',
        minHipLeadDeg: 8,
      },
      {
        id: 'maintainPosture',
        label: 'Maintain spine angle',
        maxSpineChangeDeg: 12,
      },
    ],
    impact: [
      {
        id: 'handsAhead',
        label: 'Hands ahead (shaft lean proxy)',
        minHandsAheadDeg: 5,
      },
      {
        id: 'hipOpen',
        label: 'Hips open at impact',
        minHipOpenDeg: 15,
      },
    ],
    followThrough: [
      {
        id: 'fullRotation',
        label: 'Full rotation',
        minShoulderTurnDeg: 60,
      },
      {
        id: 'weightForward',
        label: 'Weight on front foot',
        minWeightForwardRatio: 0.55,
      },
    ],
  },

  driver: {
    address: [
      {
        id: 'fullBodyVisible',
        label: 'Full body visible',
        minVisibility: 0.5,
        landmarks: [11, 12, 23, 24, 27, 28],
      },
      {
        id: 'widerStance',
        label: 'Wider stance',
        minRatio: 1.1,
        maxRatio: 1.6,
        reference: 'shoulderWidth',
      },
      {
        id: 'ballForward',
        label: 'Ball forward (front heel)',
        minForwardRatio: 0.15,
        maxForwardRatio: 0.45,
      },
      {
        id: 'spineTilt',
        label: 'Spine tilt away from target',
        minSpineTiltDeg: 5,
        maxSpineTiltDeg: 25,
      },
    ],
    takeaway: [
      {
        id: 'wideArc',
        label: 'Wide takeaway arc',
        minWristTravelRatio: 0.12,
      },
      {
        id: 'stableHead',
        label: 'Stable head',
        maxHeadShiftRatio: 0.06,
      },
    ],
    backswing: [
      {
        id: 'wideArcTop',
        label: 'Wide swing arc',
        minWristHeightRatio: 0.35,
      },
      {
        id: 'shoulderTurn',
        label: 'Shoulder turn ~90-100°',
        minShoulderTurnDeg: 80,
        maxShoulderTurnDeg: 110,
      },
      {
        id: 'moderateWristHinge',
        label: 'Moderate wrist hinge',
        minWristHingeDeg: 15,
        maxWristHingeDeg: 55,
      },
    ],
    downswing: [
      {
        id: 'hipsLead',
        label: 'Hips lead downswing',
        minHipLeadDeg: 8,
      },
      {
        id: 'upwardAttack',
        label: 'Upward attack angle proxy',
        minWristRiseRatio: 0.02,
      },
    ],
    impact: [
      {
        id: 'headStable',
        label: 'Head position stable',
        maxHeadShiftRatio: 0.08,
      },
      {
        id: 'handsHigh',
        label: 'Hands high through impact',
        minWristHeightRatio: 0.1,
      },
    ],
    followThrough: [
      {
        id: 'fullExtension',
        label: 'Full extension',
        minLeadArmAngleDeg: 160,
      },
      {
        id: 'balancedFinish',
        label: 'Balanced finish',
        minWeightForwardRatio: 0.5,
        maxLateralSwayRatio: 0.12,
      },
    ],
  },
}

export const POSE_CONNECTIONS = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
]

export const LANDMARKS = {
  NOSE: 0,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
}
