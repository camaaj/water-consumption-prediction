"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Droplets, TrendingUp, AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  BRANCHES,
  METRICS,
  MODEL_NAME,
  TARGET,
  classify,
  predictNovember,
  zonesForBranch,
  type PredictionStatus,
} from "@/lib/predict";

type Result = {
  value: number;
  status: PredictionStatus;
  september: number;
  october: number;
  branch: string;
  zone: string;
};

const STATUS_STYLES: Record<
  PredictionStatus,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  normal: {
    label: "Normal usage",
    className:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400",
    Icon: CheckCircle2,
  },
  high: {
    label: "High usage",
    className:
      "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
    Icon: TrendingUp,
  },
  anomaly: {
    label: "Possible anomaly",
    className: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400",
    Icon: AlertTriangle,
  },
};

const METRIC_CARDS = [
  { label: "R² Score", key: "R² Score", hint: "Variance explained" },
  { label: "MAE", key: "MAE", hint: "Mean absolute error (m³)" },
  { label: "RMSE", key: "RMSE", hint: "Root mean squared error (m³)" },
];

export default function PublicPredictPage() {
  const [branch, setBranch] = useState("");
  const [zone, setZone] = useState("");
  const [september, setSeptember] = useState("");
  const [october, setOctober] = useState("");

  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  const zoneOptions = useMemo(() => zonesForBranch(branch), [branch]);

  const handleBranchChange = (value: string) => {
    setBranch(value);
    setZone("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResult(null);

    const sep = Number(september);
    const oct = Number(october);

    if (!Number.isFinite(sep) || !Number.isFinite(oct)) {
      setError("Please enter both consumption readings as numbers.");
      return;
    }
    if (sep < 0 || oct < 0) {
      setError("Consumption cannot be negative.");
      return;
    }
    if (sep > 100000 || oct > 100000) {
      setError("That consumption value is unrealistically large.");
      return;
    }

    const value = predictNovember({
      september: sep,
      october: oct,
      branch,
      zone,
    });

    setResult({
      value,
      status: classify(value),
      september: sep,
      october: oct,
      branch,
      zone,
    });
  };

  const status = result ? STATUS_STYLES[result.status] : null;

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
            href="/login"
            prefetch={false}
            className="text-sm font-medium text-primary hover:underline whitespace-nowrap"
          >
            Staff login
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <div className="mb-8 text-center">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight">
            Predict {TARGET} water consumption
          </h1>
          <p className="mt-3 text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Enter the previous two months of metered consumption for a customer, along with
            their branch and zone. The trained model estimates the next month&rsquo;s usage
            in cubic metres.
          </p>
        </div>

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
                      className="w-full h-10 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                    >
                      <option value="">Select a branch</option>
                      {BRANCHES.map((b) => (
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
                      disabled={!branch}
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

                <Button type="submit" size="lg" className="w-full">
                  Predict consumption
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
                      Predicted {TARGET} consumption
                    </p>
                    <p className="mt-1 font-heading text-4xl font-bold text-primary">
                      {result.value.toFixed(2)}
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

                  <dl className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2 text-sm">
                    {[
                      ["Branch", result.branch],
                      ["Zone", result.zone],
                      ["September", `${result.september.toFixed(2)} m³`],
                      ["October", `${result.october.toFixed(2)} m³`],
                    ].map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-3">
                        <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                        <dd className="font-medium text-right">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <section className="mt-8">
          <Card>
            <CardContent className="pt-6">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-4">
                Selected model &mdash; {MODEL_NAME}
              </p>
              <dl className="grid gap-4 sm:grid-cols-3">
                {METRIC_CARDS.map((m) => {
                  const value = METRICS[m.key];
                  return (
                    <div key={m.label}>
                      <dt className="text-sm text-slate-500 dark:text-slate-400">
                        {m.label}
                      </dt>
                      <dd className="font-heading text-2xl font-semibold tabular-nums">
                        {typeof value === "number" ? value.toFixed(3) : "—"}
                      </dd>
                      <p className="text-xs text-slate-400 dark:text-slate-500">{m.hint}</p>
                    </div>
                  );
                })}
              </dl>
              <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
                Predictions are computed in your browser from the trained model&rsquo;s
                exported coefficients, so no data leaves this page. Results are verified
                identical to the scikit-learn model used in the study.
              </p>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 mt-10">
        <div className="mx-auto max-w-5xl px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Water Consumption Prediction Using Machine Learning
        </div>
      </footer>
    </div>
  );
}
