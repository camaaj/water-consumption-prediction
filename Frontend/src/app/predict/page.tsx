"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Droplets, TrendingUp, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { API_URL } from "@/lib/config";

type Meta = {
  branches: string[];
  branch_zones: Record<string, string[]>;
  zones: string[];
  target: string;
  final_model: string;
  models: string[];
  metrics: Record<string, number | string>;
};

type PredictionResult = {
  september: number;
  october: number;
  branch: string;
  zone: string;
  predicted_november: number;
  status: string;
  model_used: string;
  model_predictions: Record<string, number>;
};

const MODEL_LABELS: Record<string, string> = {
  linear_regression: "Linear Regression",
  decision_tree: "Decision Tree",
  gradient_boosting: "Gradient Boosting",
  xgboost: "XGBoost",
  tuned_xgboost: "Tuned XGBoost",
  tuned_random_forest: "Tuned Random Forest",
  final_model: "Final Model (selected)",
};

const STATUS_STYLES: Record<
  string,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  normal: {
    label: "Normal usage",
    className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400",
    Icon: CheckCircle2,
  },
  high: {
    label: "High usage",
    className: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
    Icon: TrendingUp,
  },
  anomaly: {
    label: "Possible anomaly",
    className: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400",
    Icon: AlertTriangle,
  },
};

export default function PublicPredictPage() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [metaError, setMetaError] = useState("");

  const [branch, setBranch] = useState("");
  const [zone, setZone] = useState("");
  const [september, setSeptember] = useState("");
  const [october, setOctober] = useState("");

  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`${API_URL}/public/meta`);
        if (!res.ok) throw new Error("Bad response");
        const data: Meta = await res.json();
        if (!cancelled) setMeta(data);
      } catch {
        if (!cancelled) {
          setMetaError("Cannot reach the prediction service. Please try again shortly.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Zones are scoped to the selected branch, matching how the data was collected.
  const zoneOptions = useMemo(() => {
    if (!meta) return [];
    if (branch && meta.branch_zones[branch]) return meta.branch_zones[branch];
    return meta.zones;
  }, [meta, branch]);

  const handleBranchChange = (value: string) => {
    setBranch(value);
    setZone("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResult(null);
    setIsLoading(true);

    try {
      const res = await fetch(`${API_URL}/public/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          september: Number(september),
          october: Number(october),
          branch,
          zone,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? "Prediction failed. Please check your inputs.");
        return;
      }
      setResult(data as PredictionResult);
    } catch {
      setError("Cannot reach the prediction service. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const status = result ? STATUS_STYLES[result.status] ?? STATUS_STYLES.normal : null;

  // Scale the comparison bars against the largest prediction in the set.
  const maxPrediction = result
    ? Math.max(...Object.values(result.model_predictions), 1)
    : 1;

  const metricCards = [
    { label: "R² Score", value: meta?.metrics?.["R² Score"], hint: "Variance explained" },
    { label: "MAE", value: meta?.metrics?.["MAE"], hint: "Mean absolute error (m³)" },
    { label: "RMSE", value: meta?.metrics?.["RMSE"], hint: "Root mean squared error (m³)" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur">
        <div className="mx-auto max-w-5xl px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Droplets className="h-7 w-7 text-primary" aria-hidden="true" />
            <div>
              <p className="font-heading font-semibold leading-tight">
                Water Consumption Prediction
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Machine Learning forecasting system
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="text-sm font-medium text-primary hover:underline whitespace-nowrap"
          >
            Staff login
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <div className="mb-8 text-center">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight">
            Predict {meta?.target ?? "November"} water consumption
          </h1>
          <p className="mt-3 text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Enter the previous two months of metered consumption for a customer, along with their
            branch and zone. The trained model estimates the next month&rsquo;s usage in cubic
            metres.
          </p>
        </div>

        {metaError && (
          <div className="mb-6 rounded-lg bg-red-50 dark:bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-400">
            {metaError}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="text-xl">Consumption details</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="branch" className="block text-sm font-medium mb-1.5">
                      Branch
                    </label>
                    <select
                      id="branch"
                      required
                      value={branch}
                      onChange={(e) => handleBranchChange(e.target.value)}
                      disabled={!meta}
                      className="w-full h-10 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm disabled:opacity-50"
                    >
                      <option value="">Select a branch</option>
                      {meta?.branches.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="zone" className="block text-sm font-medium mb-1.5">
                      Zone
                    </label>
                    <select
                      id="zone"
                      required
                      value={zone}
                      onChange={(e) => setZone(e.target.value)}
                      disabled={!meta || !branch}
                      className="w-full h-10 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm disabled:opacity-50"
                    >
                      <option value="">
                        {branch ? "Select a zone" : "Select a branch first"}
                      </option>
                      {zoneOptions.map((z) => (
                        <option key={z} value={z}>
                          {z}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="september" className="block text-sm font-medium mb-1.5">
                      September consumption (m&sup3;)
                    </label>
                    <input
                      id="september"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      required
                      value={september}
                      onChange={(e) => setSeptember(e.target.value)}
                      placeholder="e.g. 12.5"
                      className="w-full h-10 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="october" className="block text-sm font-medium mb-1.5">
                      October consumption (m&sup3;)
                    </label>
                    <input
                      id="october"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      required
                      value={october}
                      onChange={(e) => setOctober(e.target.value)}
                      placeholder="e.g. 14.0"
                      className="w-full h-10 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                    />
                  </div>
                </div>

                {error && (
                  <p className="rounded-lg bg-red-50 dark:bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-400">
                    {error}
                  </p>
                )}

                <Button type="submit" size="lg" disabled={isLoading || !meta} className="w-full">
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                      Predicting...
                    </>
                  ) : (
                    "Predict consumption"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-xl">Result</CardTitle>
            </CardHeader>
            <CardContent>
              {!result ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Fill in the form and submit to see the predicted consumption.
                </p>
              ) : (
                <div className="space-y-5">
                  <div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Predicted {meta?.target ?? "November"} consumption
                    </p>
                    <p className="mt-1 font-heading text-4xl font-bold text-primary">
                      {result.predicted_november.toFixed(2)}
                      <span className="ml-1.5 text-lg font-medium text-slate-500 dark:text-slate-400">
                        m&sup3;
                      </span>
                    </p>
                  </div>

                  {status && (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${status.className}`}
                    >
                      <status.Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {status.label}
                    </span>
                  )}

                  <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">
                      All models compared
                    </p>
                    <ul className="space-y-2.5">
                      {Object.entries(result.model_predictions).map(([key, value]) => (
                        <li key={key}>
                          <div className="flex items-baseline justify-between gap-2 text-sm">
                            <span
                              className={
                                key === "final_model"
                                  ? "font-semibold"
                                  : "text-slate-600 dark:text-slate-400"
                              }
                            >
                              {MODEL_LABELS[key] ?? key}
                            </span>
                            <span className="tabular-nums font-medium">{value.toFixed(2)}</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className={`h-1.5 rounded-full ${
                                key === "final_model"
                                  ? "bg-primary"
                                  : "bg-slate-300 dark:bg-slate-700"
                              }`}
                              style={{
                                width: `${Math.min(100, (value / maxPrediction) * 100)}%`,
                              }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {meta && (
          <section className="mt-8">
            <Card>
              <CardContent className="pt-6">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-4">
                  Selected model &mdash; {meta.final_model}
                </p>
                <dl className="grid gap-4 sm:grid-cols-3">
                  {metricCards.map((m) => (
                    <div key={m.label}>
                      <dt className="text-sm text-slate-500 dark:text-slate-400">{m.label}</dt>
                      <dd className="font-heading text-2xl font-semibold tabular-nums">
                        {typeof m.value === "number" ? m.value.toFixed(3) : "—"}
                      </dd>
                      <p className="text-xs text-slate-400 dark:text-slate-500">{m.hint}</p>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 mt-10">
        <div className="mx-auto max-w-5xl px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Water Consumption Prediction Using Machine Learning
        </div>
      </footer>
    </div>
  );
}
