import { useRef, useState } from "react";
import { Layout } from "@/components/layout";
import {
  useGetStats, useGetCategoryStats, useGetDailyStats,
  useListSessions, useListHistoricalRph,
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ComposedChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend,
} from "recharts";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { AlertCircle, Download, FileBox, ScanBarcode, ArrowRight, Activity, Wrench, Paintbrush, Upload } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/auth";

const COLORS = ['#0055FF', '#FF5500', '#00B075', '#E6C200', '#8A2BE2', '#64748B', '#F56565'];
const MONTH_NAMES = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const RPH_LINES = [
  { key: "overallRph", label: "Overall RPH", color: "#0055FF" },
  { key: "v1PlusRph", label: "V1+ RPH", color: "#FF5500" },
  { key: "v1Rph", label: "V1 RPH", color: "#00B075" },
  { key: "v2Rph", label: "V2 RPH", color: "#E6C200" },
  { key: "assemblyRph", label: "Assembly RPH", color: "#8A2BE2" },
  { key: "paintRph", label: "Paint RPH", color: "#F56565" },
];

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetStats();
  const { data: categoryStats, isLoading: categoryLoading } = useGetCategoryStats();
  const { data: dailyStats, isLoading: dailyLoading } = useGetDailyStats();
  const { data: recentSessions, isLoading: sessionsLoading } = useListSessions();
  const { isAdmin } = useAuth();
  const { toast } = useToast();

  const [startMonth, setStartMonth] = useState<number>(1);
  const [endMonth, setEndMonth] = useState<number>(12);
  const [uploading, setUploading] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);

  const { data: historicalData, isLoading: histLoading, refetch: refetchHist } = useListHistoricalRph(
    { startMonth, endMonth },
    { query: { queryKey: ["historical-rph", startMonth, endMonth] } }
  );

  const handleExport = () => {
    window.open('/api/export', '_blank');
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/historical-rph/upload", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json() as { rphRows: number };
      toast({ title: "Historical data imported", description: `${data.rphRows} months loaded — old data replaced` });
      refetchHist();
    } catch {
      toast({ title: "Upload failed", description: "Check the file format and try again", variant: "destructive" });
    } finally {
      setUploading(false);
      if (uploadRef.current) uploadRef.current.value = "";
    }
  };

  const chartData = (historicalData ?? []).map((r) => ({
    month: MONTH_NAMES[r.month] ?? r.month,
    overallRph: r.overallRph,
    v1PlusRph: r.v1PlusRph ?? 0,
    v1Rph: r.v1Rph ?? 0,
    v2Rph: r.v2Rph ?? 0,
    assemblyRph: r.assemblyRph,
    paintRph: r.paintRph,
  }));

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto w-full flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground mt-1">Overview of defect tracking</p>
          </div>
          <div className="flex gap-3 flex-wrap">
            <Button variant="outline" onClick={handleExport} className="gap-2">
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
            <Link href="/sessions/new">
              <Button className="gap-2 shadow-sm">
                <ScanBarcode className="h-4 w-4" />
                New Defect
              </Button>
            </Link>
          </div>
        </div>

        <Tabs defaultValue="overview">
          <TabsList className="mb-2">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="historical">Historical Data</TabsTrigger>
          </TabsList>

          {/* ── OVERVIEW TAB ── */}
          <TabsContent value="overview" className="flex flex-col gap-6 mt-0">
            {/* Stats Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard title="Today's Tractors" value={stats?.todaySessions} subtitle={`${stats?.totalSessions ?? 0} total`} icon={FileBox} loading={statsLoading} />
              <StatCard title="Today's Defects" value={stats?.todayDefects} subtitle={`${stats?.totalDefects ?? 0} total`} icon={AlertCircle} loading={statsLoading} valueClassName={stats?.todayDefects && stats.todayDefects > 0 ? "text-destructive" : ""} />
              <StatCard title="Today's RPH" value={stats?.todayRph !== undefined ? stats.todayRph.toFixed(1) : undefined} subtitle={`Overall RPH: ${stats?.rph !== undefined ? stats.rph.toFixed(1) : '—'}`} icon={Activity} loading={statsLoading} valueClassName={stats?.todayRph && stats.todayRph > 50 ? "text-destructive" : stats?.todayRph && stats.todayRph > 20 ? "text-amber-500" : ""} />
              <StatCard title="Assembly RPH" value={stats?.assemblyRph !== undefined ? stats.assemblyRph.toFixed(1) : undefined} subtitle="Assembly defects per 100" icon={Wrench} loading={statsLoading} valueClassName="text-blue-600" />
              <StatCard title="Paint RPH" value={stats?.paintRph !== undefined ? stats.paintRph.toFixed(1) : undefined} subtitle="Paint defects per 100" icon={Paintbrush} loading={statsLoading} valueClassName="text-purple-600" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2 shadow-sm">
                <CardHeader><CardTitle>Defect Trend</CardTitle></CardHeader>
                <CardContent>
                  {dailyLoading ? <Skeleton className="h-[300px] w-full" /> : dailyStats && dailyStats.length > 0 ? (
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={dailyStats} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                          <XAxis dataKey="date" tickFormatter={(val) => format(new Date(val), 'MMM d')} fontSize={12} tickMargin={10} axisLine={false} tickLine={false} />
                          <YAxis fontSize={12} axisLine={false} tickLine={false} label={{ value: 'Defects', angle: -90, position: 'insideLeft', offset: 20, style: { fontSize: 11, fill: '#94a3b8' } }} />
                          <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} labelFormatter={(val) => format(new Date(val), 'MMM d, yyyy')} formatter={(value: number, name: string) => [value, name === 'defects' ? 'Defects' : name]} />
                          <Bar dataKey="defects" fill="var(--color-primary)" radius={[4, 4, 0, 0]} maxBarSize={40} name="defects" />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  ) : <div className="h-[300px] flex items-center justify-center text-muted-foreground border-2 border-dashed rounded-md">No data available</div>}
                </CardContent>
              </Card>

              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Defect Categories</CardTitle>
                  <CardDescription>Count and RPH per category</CardDescription>
                </CardHeader>
                <CardContent>
                  {categoryLoading ? <Skeleton className="h-[300px] w-full" /> : categoryStats && categoryStats.length > 0 ? (
                    <div className="flex flex-col gap-3">
                      <div className="h-[180px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={categoryStats} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="count">
                              {categoryStats.map((_, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                            </Pie>
                            <Tooltip formatter={(val: number, name: string) => [val, name === 'count' ? 'Defects' : name]} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 px-1 text-xs font-medium text-muted-foreground border-b pb-1">
                        <span>Category</span><span className="text-right">Count</span><span className="text-right">RPH</span>
                      </div>
                      <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
                        {categoryStats.map((stat, i) => (
                          <div key={stat.category} className="grid grid-cols-[1fr_auto_auto] gap-x-3 items-center px-1 py-0.5 rounded hover:bg-muted/50 transition-colors">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                              <span className="text-sm truncate" title={stat.category}>{stat.category}</span>
                            </div>
                            <span className="text-sm font-semibold text-right tabular-nums">{stat.count}</span>
                            <span className="text-sm font-semibold text-right tabular-nums text-orange-500">{(stat.rph ?? 0).toFixed(1)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : <div className="h-[300px] flex items-center justify-center text-muted-foreground border-2 border-dashed rounded-md">No categories found</div>}
                </CardContent>
              </Card>
            </div>

            <Card className="shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Recent Tractors</CardTitle>
                  <CardDescription>Latest scanned defect cards</CardDescription>
                </div>
                <Link href="/sessions">
                  <Button variant="ghost" size="sm" className="gap-1 text-primary">View all <ArrowRight className="h-4 w-4" /></Button>
                </Link>
              </CardHeader>
              <CardContent>
                {sessionsLoading ? (
                  <div className="space-y-3"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
                ) : recentSessions && recentSessions.length > 0 ? (
                  <div className="border rounded-md divide-y">
                    {recentSessions.slice(0, 5).map((session) => (
                      <div key={session.id} className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors">
                        <div className="flex flex-col gap-1">
                          <span className="font-semibold text-foreground">{session.barcode}</span>
                          <div className="text-sm text-muted-foreground">
                            {format(new Date(session.scannedAt), 'MMM d, h:mm a')}
                            {session.operatorName && <span> &bull; {session.operatorName}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right hidden sm:block"><div className="text-sm font-medium">{session.defectCount} Defects</div></div>
                          <Link href={`/sessions/${session.id}`}><Button variant="outline" size="sm">View</Button></Link>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center border-2 border-dashed rounded-md flex flex-col items-center">
                    <FileBox className="h-10 w-10 text-muted-foreground mb-2" />
                    <h3 className="text-lg font-medium">No tractors yet</h3>
                    <p className="text-muted-foreground mb-4">Start by scanning your first tractor serial number.</p>
                    <Link href="/sessions/new"><Button>Start Scan</Button></Link>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── HISTORICAL TAB ── */}
          <TabsContent value="historical" className="flex flex-col gap-6 mt-0">
            {/* Controls */}
            <Card className="shadow-sm">
              <CardContent className="p-4 flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex flex-col gap-1 flex-1">
                  <label className="text-xs font-medium text-muted-foreground">From Month</label>
                  <select
                    value={startMonth}
                    onChange={(e) => setStartMonth(Number(e.target.value))}
                    className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                  >
                    {MONTH_NAMES.slice(1).map((name, i) => (
                      <option key={i + 1} value={i + 1}>{name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1 flex-1">
                  <label className="text-xs font-medium text-muted-foreground">To Month</label>
                  <select
                    value={endMonth}
                    onChange={(e) => setEndMonth(Number(e.target.value))}
                    className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                  >
                    {MONTH_NAMES.slice(1).map((name, i) => (
                      <option key={i + 1} value={i + 1}>{name}</option>
                    ))}
                  </select>
                </div>
                {isAdmin && (
                  <>
                    <input
                      ref={uploadRef}
                      type="file"
                      accept=".xlsx,.xls"
                      className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); }}
                    />
                    <Button
                      variant="outline"
                      className="gap-2 sm:self-end"
                      disabled={uploading}
                      onClick={() => uploadRef.current?.click()}
                    >
                      <Upload className="h-4 w-4" />
                      {uploading ? "Importing…" : "Import Excel"}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Line Chart */}
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>RPH Trend by Month</CardTitle>
                <CardDescription>
                  Columns: Month | Overall RPH | V1+ RPH | V1 RPH | V2 RPH | Assembly RPH | Paint RPH
                </CardDescription>
              </CardHeader>
              <CardContent>
                {histLoading ? <Skeleton className="h-[320px] w-full" /> : chartData.length > 0 ? (
                  <div className="h-[320px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis dataKey="month" fontSize={12} tickMargin={8} axisLine={false} tickLine={false} />
                        <YAxis fontSize={12} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        {RPH_LINES.map((line) => (
                          <Line key={line.key} type="monotone" dataKey={line.key} name={line.label} stroke={line.color} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-[320px] flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-md text-muted-foreground">
                    <FileBox className="h-10 w-10 opacity-50" />
                    <p className="text-sm">No historical data for this period.</p>
                    {isAdmin && <p className="text-xs">Use "Import Excel" to upload data.</p>}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Data Table */}
            {chartData.length > 0 && (
              <Card className="shadow-sm">
                <CardHeader><CardTitle className="text-base">Data Table</CardTitle></CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/50">
                          <th className="text-left px-4 py-2 font-medium text-muted-foreground">Month</th>
                          {RPH_LINES.map((l) => (
                            <th key={l.key} className="text-right px-4 py-2 font-medium text-muted-foreground whitespace-nowrap">{l.label}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(historicalData ?? []).map((row) => (
                          <tr key={row.id} className="hover:bg-muted/30 transition-colors">
                            <td className="px-4 py-2 font-medium">{MONTH_NAMES[row.month]}</td>
                            <td className="px-4 py-2 text-right tabular-nums">{row.overallRph.toFixed(1)}</td>
                            <td className="px-4 py-2 text-right tabular-nums">{row.v1PlusRph != null ? row.v1PlusRph.toFixed(1) : "—"}</td>
                            <td className="px-4 py-2 text-right tabular-nums">{row.v1Rph != null ? row.v1Rph.toFixed(1) : "—"}</td>
                            <td className="px-4 py-2 text-right tabular-nums">{row.v2Rph != null ? row.v2Rph.toFixed(1) : "—"}</td>
                            <td className="px-4 py-2 text-right tabular-nums">{row.assemblyRph.toFixed(1)}</td>
                            <td className="px-4 py-2 text-right tabular-nums">{row.paintRph.toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}

function StatCard({ title, value, subtitle, icon: Icon, loading, valueClassName = "" }: {
  title: string;
  value: number | string | undefined;
  subtitle: string;
  icon: React.ElementType;
  loading: boolean;
  valueClassName?: string;
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-6">
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            {loading ? <Skeleton className="h-8 w-16" /> : (
              <p className={`text-3xl font-bold tracking-tight ${valueClassName}`}>{value !== undefined ? value : '—'}</p>
            )}
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
          <div className="p-2 bg-primary/10 rounded-md">
            <Icon className="h-5 w-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
