export interface AxisMapping {
  axisIndex: number;
  invert: boolean;
}

export interface Rates {
  rcRate: number;
  superRate: number;
  expo: number;
}

export interface ControllerMapping {
  throttle: AxisMapping;
  yaw: AxisMapping;
  pitch: AxisMapping;
  roll: AxisMapping;
  throttleMode: 'centered' | 'full'; // -1 to 1 or 0 to 1
  rates: {
    yaw: Rates;
    pitch: Rates;
    roll: Rates;
  };
}

export const DEFAULT_RATES: Rates = {
  rcRate: 1.0,
  superRate: 0.7,
  expo: 0.0,
};

export const DEFAULT_MAPPING: ControllerMapping = {
  throttle: { axisIndex: 1, invert: true },
  yaw: { axisIndex: 0, invert: false },
  pitch: { axisIndex: 3, invert: true },
  roll: { axisIndex: 2, invert: false },
  throttleMode: 'centered',
  rates: {
    yaw: DEFAULT_RATES,
    pitch: DEFAULT_RATES,
    roll: DEFAULT_RATES,
  },
};

export interface NormalizedInput {
  throttle: number;
  yaw: number;
  pitch: number;
  roll: number;
}

/**
 * Betaflight/Actual-style Rate Formula
 * Applies expo and rates to a raw input [-1, 1]
 */
export const applyRates = (input: number, rates: Rates): number => {
  const absInput = Math.abs(input);
  
  // 1. Apply Expo
  let value = input;
  if (rates.expo !== 0) {
    value = input * Math.pow(absInput, 3) * rates.expo + input * (1 - rates.expo);
  }

  // 2. Apply RC Rate and Super Rate (Betaflight-style)
  // This is a simplified version of the BF formula
  // For a more accurate "Actual" rate model, we could use different math
  const rcRate = rates.rcRate;
  const superRate = rates.superRate;
  
  if (superRate > 0) {
    const pterm = 1 / (1 - absInput * superRate);
    value = value * rcRate * pterm;
  } else {
    value = value * rcRate;
  }

  return value;
};

/**
 * Calculates the max deg/s for a given rate set
 */
export const getMaxRate = (rates: Rates): number => {
  // Formula for Betaflight Legacy Rates:
  // (200 * rcRate) / (1 - absInput * superRate)
  // At full stick (input = 1.0):
  const max = (200 * rates.rcRate) / (1 - rates.superRate);
  return Math.round(max);
};

export const getNormalizedInput = (
  axes: number[],
  mapping: ControllerMapping
): NormalizedInput => {
  const getVal = (m: AxisMapping) => {
    const raw = axes[m.axisIndex] ?? 0;
    return m.invert ? -raw : raw;
  };

  const rawThrottle = getVal(mapping.throttle);
  const rawYaw = getVal(mapping.yaw);
  const rawPitch = getVal(mapping.pitch);
  const rawRoll = getVal(mapping.roll);

  // Normalize throttle based on mode
  let normalizedThrottle = rawThrottle;
  if (mapping.throttleMode === 'centered') {
    normalizedThrottle = (rawThrottle + 1) / 2;
  }
  // Clamp to 0..1
  normalizedThrottle = Math.max(0, Math.min(1, normalizedThrottle));

  return {
    throttle: normalizedThrottle,
    yaw: applyRates(rawYaw, mapping.rates.yaw),
    pitch: applyRates(rawPitch, mapping.rates.pitch),
    roll: applyRates(rawRoll, mapping.rates.roll),
  };
};
