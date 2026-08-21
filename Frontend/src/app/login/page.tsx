"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Eye, EyeOff } from "lucide-react";
import { useEffect } from "react";
import { saveSession, getSession, clearSession } from "@/lib/session";
import { API_URL } from "@/lib/config";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Clear any stale session when landing on the login page
    clearSession();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const res = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? "Login failed");
        return;
      }

      saveSession(data.session_token, data.user); // ← matches what backend now returns
      router.push("/dashboard");
    } catch {
      // On the deployed site no backend exists, so API_URL falls back to
      // localhost and this always fails. "Cannot reach server" reads like an
      // outage; say what is actually going on instead.
      setError(
        API_URL.includes("127.0.0.1") || API_URL.includes("localhost")
          ? "The staff dashboard needs the backend running on this computer. Start it with `uvicorn main:app --port 8000` in the Backend folder — see DEPLOYMENT.md. The public prediction form works without it."
          : "Cannot reach server. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };


  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md animate-in fade-in zoom-in-95 duration-500">
        <div className="flex flex-col items-center mb-4">
          <img
            src="/logo.png"
            alt="Water Prediction Logo"
            className="w-45 h-45 object-contain drop-shadow-xl translate-y-18"
          />
          <h1 className="mt-2 text-2xl font-bold font-heading text-primary dark:text-white tracking-tight">
            Water Prediction
          </h1>
        </div>

        <Card className="border-0 shadow-xl shadow-slate-200/50 dark:shadow-none">
          <CardHeader className="space-y-2 text-center pt-8 pb-4">
            <CardTitle className="text-2xl font-bold font-heading">
              Welcome Back
            </CardTitle>
            <p className="text-slate-500 text-sm">
              Sign in to Water Consumption Prediction
            </p>
          </CardHeader>

          <CardContent className="p-8 pt-4">
            {/* The deployed build has no backend to point at, so API_URL falls
                back to localhost. Say so up front rather than letting someone
                type credentials into a form that cannot succeed. */}
            {(API_URL.includes("127.0.0.1") || API_URL.includes("localhost")) && (
              <div className="mb-5 px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-sm">
                The staff dashboard runs against a backend on your own computer and
                is not part of the public site.{" "}
                <Link href="/" className="font-medium underline">
                  Open the prediction form
                </Link>{" "}
                instead.
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
              {/* Error banner */}
              {error && (
                <div className="px-4 py-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-sm">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all text-sm"
                  placeholder="admin@gmail.com"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 pr-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all text-sm"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-12 text-base shadow-lg shadow-primary/25"
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Signing in...
                  </span>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Just want to try the model?{" "}
          <Link href="/" prefetch={false} className="font-medium text-primary hover:underline">
            Open the public prediction form
          </Link>
        </p>
      </div>
    </div>
  );
}
