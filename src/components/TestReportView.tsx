import React, { useMemo, useState } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { runComprehensiveTestSuite, type FullTestReport } from '../engine/testSuite';

export const TestReportView: React.FC = () => {
  const [report, setReport] = useState<FullTestReport>(() => runComprehensiveTestSuite());

  const grouped = useMemo(() => {
    const map = new Map<string, FullTestReport['results']>();
    for (const r of report.results) {
      const list = map.get(r.category) ?? [];
      list.push(r);
      map.set(r.category, list);
    }
    return Array.from(map.entries());
  }, [report]);

  return (
    <div className="min-h-[calc(100vh-57px)] bg-[#0d1117] px-4 py-6 md:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#11161f] p-5">
          <div>
            <div className="text-xs text-slate-400">
              Authoritative Engine &amp; Ability Verification
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-100 mt-0.5">
              Integration &amp; Balance Test Report
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right font-mono-tabular text-xs">
              <div className="text-emerald-400 font-semibold">
                {report.passedCount} / {report.total} Passed
              </div>
              <div className="text-slate-400">
                {report.failedCount === 0 ? 'All critical checks passing' : `${report.failedCount} failed`}
              </div>
            </div>
            <button
              onClick={() => setReport(runComprehensiveTestSuite())}
              className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Re-run Suite</span>
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {grouped.map(([category, cases]) => (
            <div
              key={category}
              className="rounded-xl border border-white/10 bg-[#11161f] overflow-hidden"
            >
              <div className="border-b border-white/10 bg-white/[0.02] px-5 py-3 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-slate-100">{category}</h2>
                <span className="font-mono-tabular text-xs text-slate-400">
                  {cases.filter((c) => c.passed).length}/{cases.length} passed
                </span>
              </div>
              <div className="divide-y divide-white/5">
                {cases.map((tc) => (
                  <div
                    key={tc.name}
                    className="flex items-start justify-between gap-4 px-5 py-3.5 text-xs"
                  >
                    <div className="flex items-start gap-3">
                      {tc.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold text-slate-100">{tc.name}</div>
                        <div className="text-slate-400 mt-0.5">{tc.details}</div>
                      </div>
                    </div>
                    <span
                      className={`font-mono-tabular font-semibold shrink-0 ${
                        tc.passed ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {tc.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
