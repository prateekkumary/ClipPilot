"use client";

import { useState } from "react";
import { useEffect } from "react";
import dynamic from "next/dynamic";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Eye,
  Heart,
  Instagram,
  MessageCircle,
  MousePointer2,
  Share2,
  Sparkles,
  TrendingUp,
  Youtube,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/page-header";
import { VideoThumbnail } from "@/components/dashboard/video-thumbnail";
import { useRuntime } from "@/components/runtime-provider";
import {
  analyticsData as demoAnalyticsData,
  clips as demoClips,
  performanceData as demoPerformanceData,
  platformData as demoPlatformData,
} from "@/lib/mock-data";
import type { Clip } from "@/lib/types";

const ResponsiveContainer = dynamic(
  () => import("recharts").then((module) => module.ResponsiveContainer),
  { ssr: false },
);

const chartTheme = {
  grid: "rgba(255,255,255,.055)",
  axis: "#555566",
  tooltip: {
    background: "#15151f",
    border: "1px solid rgba(255,255,255,.1)",
    borderRadius: "12px",
    fontSize: "10px",
  },
};

export default function AnalyticsPage() {
  const { demo } = useRuntime();
  const [range, setRange] = useState("Last 30 days");
  const [metric, setMetric] = useState<"views" | "engagement">("views");
  const [data, setData] = useState({
    summary: {
      generatedClips: demo ? 148 : 0,
      publishedClips: demo ? 96 : 0,
      views: demo ? 2_438_290 : 0,
      likes: demo ? 184_000 : 0,
      comments: demo ? 12_800 : 0,
      shares: demo ? 38_600 : 0,
    },
    timeSeries: demo ? demoAnalyticsData : [],
    platformBreakdown: demo ? demoPlatformData : [],
    scorePerformance: demo ? demoPerformanceData : [],
    engagementByPlatform: demo
      ? [
          { date: "May 18", TikTok: 5.2, Instagram: 4.8, YouTube: 3.9 },
          { date: "May 30", TikTok: 7.3, Instagram: 6.2, YouTube: 4.9 },
          { date: "Jun 13", TikTok: 8.4, Instagram: 7.5, YouTube: 5.8 },
        ]
      : [],
    bestClips: demo ? demoClips.filter((clip) => clip.status === "Posted") : [],
  });

  useEffect(() => {
    if (demo) return;
    const days = range === "Last 7 days" ? 7 : range === "Last 90 days" ? 90 : 30;
    let cancelled = false;
    fetch(`/api/analytics?days=${days}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Unable to load analytics.");
        if (!cancelled) setData(payload);
      })
      .catch(() => {
        if (!cancelled) {
          setData((current) => ({ ...current, timeSeries: [] }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [demo, range]);

  const analyticsData = data.timeSeries;
  const platformData = data.platformBreakdown;
  const performanceData = data.scorePerformance;
  const clips = data.bestClips as Clip[];
  const metrics = [
    ["Generated clips", data.summary.generatedClips, Sparkles],
    ["Published clips", data.summary.publishedClips, MousePointer2],
    ["Total views", data.summary.views, Eye],
    ["Total likes", data.summary.likes, Heart],
    ["Comments", data.summary.comments, MessageCircle],
    ["Shares", data.summary.shares, Share2],
  ].map(([label, value, icon]) => ({
    label: label as string,
    value: formatMetric(value as number),
    trend: "Current period",
    positive: true,
    icon: icon as typeof Sparkles,
  }));

  function downloadReport() {
    const rows = [
      ["Rank", "Title", "Platform", "Viral score", "Views"],
      ...clips
        .filter((clip) => clip.status === "Posted")
        .map((clip, index) => [
          String(index + 1),
          clip.title,
          clip.platform ?? "",
          String(clip.viralScore),
          String(clip.views ?? ""),
        ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `clipflow-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        eyebrow="Performance"
        title="Analytics"
        description="Connect AI predictions to real audience response and discover the patterns behind your highest-performing clips."
        actions={
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-600" />
            <select
              value={range}
              onChange={(event) => setRange(event.target.value)}
              className="h-9 appearance-none rounded-xl border border-white/[0.08] bg-white/[0.03] pl-9 pr-8 text-[10px] text-slate-400 outline-none"
            >
              <option>Last 7 days</option>
              <option>Last 30 days</option>
              <option>Last 90 days</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-3 -translate-y-1/2 text-slate-700" />
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {metrics.map((item) => (
          <Card key={item.label} className="p-4">
            <div className="flex items-center justify-between">
              <span className="grid size-8 place-items-center rounded-xl bg-white/[0.04] text-slate-500">
                <item.icon className="size-3.5" />
              </span>
              <span
                className={`flex items-center gap-0.5 text-[9px] font-semibold ${
                  item.positive ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {item.positive ? (
                  <ArrowUpRight className="size-3" />
                ) : (
                  <ArrowDownRight className="size-3" />
                )}
                {item.trend}
              </span>
            </div>
            <p className="mt-5 text-xl font-semibold tracking-tight">{item.value}</p>
            <p className="mt-1 text-[9px] text-slate-600">{item.label}</p>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.55fr_.75fr]">
        <Card className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold">Performance over time</h2>
              <p className="mt-1 text-[9px] text-slate-600">
                Combined performance across connected platforms
              </p>
            </div>
            <div className="flex rounded-xl border border-white/[0.07] bg-white/[0.025] p-1">
              {(["views", "engagement"] as const).map((item) => (
                <button
                  key={item}
                  onClick={() => setMetric(item)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-[9px] font-medium capitalize transition ${
                    metric === item
                      ? "bg-white/[0.08] text-white"
                      : "text-slate-600"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-6 h-[310px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={analyticsData}>
                <defs>
                  <linearGradient id="viewsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient
                    id="engagementGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke={chartTheme.grid}
                  vertical={false}
                  strokeDasharray="4 4"
                />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTheme.axis, fontSize: 9 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTheme.axis, fontSize: 9 }}
                  tickFormatter={(value) =>
                    metric === "views" ? `${value / 1000}K` : `${value}%`
                  }
                  width={38}
                />
                <Tooltip contentStyle={chartTheme.tooltip} />
                <Area
                  type="monotone"
                  dataKey={metric}
                  stroke={metric === "views" ? "#8b5cf6" : "#38bdf8"}
                  strokeWidth={2}
                  fill={
                    metric === "views"
                      ? "url(#viewsGradient)"
                      : "url(#engagementGradient)"
                  }
                  activeDot={{ r: 4, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div>
            <h2 className="text-sm font-semibold">Platform breakdown</h2>
            <p className="mt-1 text-[9px] text-slate-600">
              Share of total clip views
            </p>
          </div>
          <div className="relative mt-4 h-[220px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={platformData}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={82}
                  paddingAngle={4}
                  dataKey="value"
                  stroke="none"
                >
                  {platformData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={chartTheme.tooltip} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
              <p className="text-xl font-semibold">
                {formatMetric(data.summary.views)}
              </p>
              <p className="mt-1 text-[8px] text-slate-600">Total views</p>
            </div>
          </div>
          <div className="space-y-2.5">
            {platformData.map((item) => (
              <div key={item.name} className="flex items-center gap-2 text-[10px]">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="flex-1 text-slate-500">{item.name}</span>
                <span className="font-semibold text-slate-300">{item.value}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-sm font-semibold">
                Viral score vs. actual performance
              </h2>
              <p className="mt-1 text-[9px] text-slate-600">
                Higher-scored clips consistently drive more views
              </p>
            </div>
            <Badge variant="success">
              <TrendingUp className="size-3" />
              Current data
            </Badge>
          </div>
          <div className="mt-5 h-[260px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ScatterChart>
                <CartesianGrid stroke={chartTheme.grid} strokeDasharray="4 4" />
                <XAxis
                  dataKey="score"
                  type="number"
                  domain={[65, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTheme.axis, fontSize: 9 }}
                  name="Viral score"
                />
                <YAxis
                  dataKey="views"
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTheme.axis, fontSize: 9 }}
                  tickFormatter={(value) => `${value / 1000}K`}
                  width={40}
                  name="Views"
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  contentStyle={chartTheme.tooltip}
                />
                <Scatter data={performanceData} fill="#8b5cf6" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div>
            <h2 className="text-sm font-semibold">Engagement by platform</h2>
            <p className="mt-1 text-[9px] text-slate-600">
              Average engagement rate over the selected period
            </p>
          </div>
          <div className="mt-5 h-[260px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart
                data={data.engagementByPlatform}
              >
                <CartesianGrid
                  stroke={chartTheme.grid}
                  vertical={false}
                  strokeDasharray="4 4"
                />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTheme.axis, fontSize: 9 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTheme.axis, fontSize: 9 }}
                  tickFormatter={(value) => `${value}%`}
                  width={30}
                />
                <Tooltip contentStyle={chartTheme.tooltip} />
                <Line
                  type="monotone"
                  dataKey="TikTok"
                  stroke="#8b5cf6"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="Instagram"
                  stroke="#ec4899"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="YouTube"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="mt-5 overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold">Best-performing clips</h2>
            <p className="mt-1 text-[9px] text-slate-600">
              Ranked by total cross-platform views
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={downloadReport}
            disabled={clips.filter((clip) => clip.status === "Posted").length === 0}
          >
            Download report
          </Button>
        </div>
        <div className="divide-y divide-white/[0.06]">
          {clips
            .filter((clip) => clip.status === "Posted")
            .map((clip, index) => (
              <div
                key={clip.id}
                className="grid grid-cols-[26px_64px_1fr_auto] items-center gap-3 px-4 py-3.5 sm:grid-cols-[30px_74px_1fr_90px_90px_90px]"
              >
                <span className="text-center text-xs font-semibold text-slate-600">
                  {index + 1}
                </span>
                <VideoThumbnail
                  accent={clip.accent}
                  className="aspect-video w-full"
                />
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium text-slate-300">
                    {clip.title}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-[8px] text-slate-700">
                    {clip.platform === "TikTok" ? (
                      <span className="font-black">♪</span>
                    ) : clip.platform === "Instagram" ? (
                      <Instagram className="size-2.5" />
                    ) : (
                      <Youtube className="size-2.5" />
                    )}
                    {clip.createdAt}
                  </p>
                </div>
                <div className="hidden sm:block">
                  <p className="text-[8px] text-slate-700">Viral score</p>
                  <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-violet-300">
                    <Zap className="size-3 fill-violet-400" />
                    {clip.viralScore}
                  </p>
                </div>
                <div className="hidden sm:block">
                  <p className="text-[8px] text-slate-700">Engagement</p>
                  <p className="mt-1 text-[10px] font-semibold text-emerald-300">
                    {index === 0 ? "9.8%" : "8.4%"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[8px] text-slate-700">Views</p>
                  <p className="mt-1 text-[11px] font-semibold">{clip.views}</p>
                </div>
              </div>
            ))}
        </div>
      </Card>
    </div>
  );
}

function formatMetric(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: value >= 1000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}
