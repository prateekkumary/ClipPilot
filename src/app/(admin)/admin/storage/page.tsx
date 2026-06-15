"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  CloudUpload,
  Copy,
  ExternalLink,
  HardDrive,
  Info,
  Loader2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type StorageStatus = {
  provider: string;
  configured: boolean;
  bucket?: string | null;
  projectId?: string | null;
  limitBytes: number | null;
  usedBytes: number | null;
  usageAvailable: boolean;
  publicUrl?: string | null;
  setupRequired: boolean;
  setupSteps: string[];
};

export default function AdminStoragePage() {
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/storage", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setStatus(data))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const fmtBytes = (bytes: number | null) => {
    if (bytes === null) return "Not tracked";
    if (bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
  };

  const copyEnvVars = () => {
    const text = [
      "GCS_PROJECT_ID=your-google-cloud-project-id",
      "GCS_BUCKET_NAME=your-bucket-name",
      "GCS_CLIENT_EMAIL=your-service-account@project.iam.gserviceaccount.com",
      'GCS_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"',
    ].join("\n");
    navigator.clipboard.writeText(text).then(() => toast.success("Copied to clipboard."));
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Storage Configuration</h1>
        <p className="mt-1 text-xs text-slate-500">
          Google Cloud Storage connection and usage
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="size-5 animate-spin text-slate-600" />
        </div>
      ) : status ? (
        <div className="space-y-4">
          {/* Status card */}
          <Card className="p-5">
            <div className="flex items-start gap-4">
              <span
                className={`grid size-10 place-items-center rounded-xl ${
                  status.configured ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
                }`}
              >
                {status.configured ? (
                  <CheckCircle2 className="size-5" />
                ) : (
                  <XCircle className="size-5" />
                )}
              </span>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold">Google Cloud Storage</h2>
                  {status.configured ? (
                    <Badge variant="success">Configured</Badge>
                  ) : (
                    <Badge variant="danger">Not configured</Badge>
                  )}
                </div>
                {status.configured ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div>
                      <p className="text-[9px] text-slate-600">Project ID</p>
                      <p className="mt-1 font-mono text-[11px] text-slate-300">
                        {status.projectId}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-600">Bucket</p>
                      <p className="mt-1 font-mono text-[11px] text-slate-300">
                        {status.bucket}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-600">Public URL</p>
                      <a
                        href={status.publicUrl ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 flex items-center gap-1 font-mono text-[11px] text-violet-400 hover:underline"
                      >
                        {status.publicUrl}
                        <ExternalLink className="size-2.5" />
                      </a>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-600">Capacity</p>
                      <p className="mt-1 text-[11px] text-slate-300">
                        {status.usageAvailable
                          ? `${fmtBytes(status.usedBytes)} of ${fmtBytes(status.limitBytes)}`
                          : "Usage metrics are not collected"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Object storage is required to save rendered clips and thumbnails.
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Storage usage bar */}
          {status.configured && status.usageAvailable && (
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <HardDrive className="size-6 text-indigo-400 shrink-0" />
                <div className="flex-1">
                  <div className="flex justify-between text-[10px] text-slate-500 mb-1.5">
                    <span>{fmtBytes(status.usedBytes)} used</span>
                    <span>{fmtBytes(status.limitBytes)} total</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                      style={{
                        width: `${Math.max(
                          status.limitBytes && status.usedBytes !== null
                            ? (status.usedBytes / status.limitBytes) * 100
                            : 0,
                          0.3,
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="mt-2 text-[9px] text-slate-700">
                    Usage stats are updated by the background sync job.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* Setup guide */}
          {status.setupRequired && (
            <Card className="overflow-hidden">
              <div className="border-b border-white/[0.07] px-5 py-4">
                <h2 className="text-sm font-semibold">Setup instructions</h2>
                <p className="mt-1 text-[9px] text-slate-600">
                  Connect your Google Cloud Storage bucket to enable file uploads
                </p>
              </div>
              <div className="p-5 space-y-4">
                <ol className="space-y-3">
                  {status.setupSteps.map((step, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-violet-500/15 text-[9px] font-bold text-violet-400">
                        {i + 1}
                      </span>
                      <p className="text-[11px] text-slate-400 pt-0.5">{step}</p>
                    </li>
                  ))}
                </ol>

                <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[10px] font-medium text-slate-400">
                      Environment variables to add to .env
                    </p>
                    <Button variant="ghost" size="sm" onClick={copyEnvVars}>
                      <Copy className="size-3.5" />
                      Copy
                    </Button>
                  </div>
                  <pre className="font-mono text-[10px] text-slate-500 whitespace-pre-wrap">
{`GCS_PROJECT_ID=your-google-cloud-project-id
GCS_BUCKET_NAME=your-bucket-name
GCS_CLIENT_EMAIL=your-service-account@project.iam.gserviceaccount.com
GCS_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"`}
                  </pre>
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-sky-400/15 bg-sky-500/[0.05] p-3.5">
                  <Info className="size-4 text-sky-400 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-sky-300">
                    You have 5 TB of Google storage. To use it for this app, create a free Google Cloud
                    project (separate from Google Drive), enable Cloud Storage, and create a bucket.
                    Google Cloud has a free tier and you only pay for usage beyond it.
                  </p>
                </div>

                <Button asChild variant="outline" size="sm">
                  <a
                    href="https://console.cloud.google.com/storage"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <CloudUpload className="size-3.5" />
                    Open Google Cloud Console
                    <ExternalLink className="size-3" />
                  </a>
                </Button>
              </div>
            </Card>
          )}
        </div>
      ) : (
        <p className="text-xs text-slate-600">Failed to load storage status.</p>
      )}
    </div>
  );
}
