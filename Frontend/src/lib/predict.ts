/**
 * Browser-side implementation of the trained prediction pipeline.
 *
 * The selected model is Linear Regression, so the whole pipeline is arithmetic:
 * engineer five numeric features, one-hot encode branch and zone, standard-scale
 * the numeric columns, then take a dot product with 33 coefficients. Running it
 * here rather than calling an API keeps the public form working as a static site
 * with no backend to host.
 *
 * Parameters live in model.ts, exported from the .joblib artifacts by
 * scripts/export_model.py. Outputs were verified identical to scikit-learn
 * 1.6.1 across a range of inputs — see scripts/verify_parity.py.
 */
import { MODEL as model } from "./model.ts";

export type PredictionInput = {
  september: number;
  october: number;
  branch: string;
  zone: string;
};

export type PredictionStatus = "normal" | "high" | "anomaly";

export const MODEL_NAME: string = model.modelName;
export const TARGET: string = model.target;
/** Mixed on purpose: alongside MAE/RMSE/R² the export carries labels such as
 *  "Display Model": "Linear Regression", so consumers must narrow by type. */
export const METRICS: Record<string, number | string> = model.metrics;
export const BRANCHES: string[] = Object.keys(model.branchZones).sort();

const BRANCH_ZONES = model.branchZones as Record<string, string[]>;

export function zonesForBranch(branch: string): string[] {
  return BRANCH_ZONES[branch] ?? [];
}

/** Categorical values are matched case- and whitespace-insensitively, because
 *  the training columns contain entries like "Zone_Seebiyaano " with a trailing
 *  space that the form's own option values do not carry. */
function matchesCategory(column: string, prefix: string, value: string): boolean {
  if (!column.startsWith(`${prefix}_`)) return false;
  return (
    column.slice(prefix.length + 1).trim().toLowerCase() ===
    value.trim().toLowerCase()
  );
}

export function predictNovember({
  september,
  october,
  branch,
  zone,
}: PredictionInput): number {
  const engineered: Record<string, number> = {
    September: september,
    October: october,
    Average_Consumption: (september + october) / 2,
    Consumption_Difference: october - september,
    // The 0.1 guard mirrors the training-time feature and prevents a divide by
    // zero when September consumption is 0.
    Consumption_Growth_Rate: (october - september) / (september + 0.1),
  };

  const { featureOrder, numericFeatures, scaler, linear } = model;

  let total = linear.intercept;

  for (let i = 0; i < featureOrder.length; i++) {
    const column = featureOrder[i];
    let value: number;

    const numericIndex = numericFeatures.indexOf(column);
    if (numericIndex !== -1) {
      value =
        (engineered[column] - scaler.mean[numericIndex]) /
        scaler.scale[numericIndex];
    } else if (
      matchesCategory(column, "Branch", branch) ||
      matchesCategory(column, "Zone", zone)
    ) {
      value = 1;
    } else {
      value = 0;
    }

    total += linear.coefficients[i] * value;
  }

  return Math.round(total * 100) / 100;
}

/** Same thresholds the backend applies when recording a prediction. */
export function classify(value: number): PredictionStatus {
  if (value >= 15) return "high";
  if (value <= 3) return "anomaly";
  return "normal";
}
