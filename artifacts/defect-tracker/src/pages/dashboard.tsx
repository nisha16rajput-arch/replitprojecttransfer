import { useRef, useState } from "react";
import { Layout } from "@/components/layout";
import { useGetStats, useGetCategoryStats, useGetDailyStats, useListSessions } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ComposedChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { AlertCircle, Download, FileBox, ScanBarcode, ArrowRight, Activity, Wrench, Paintbrush, Upload, TrendingUp } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { useAuth } from "@/context/auth";
import { useToast } from "@/hooks/use-toast";

const COLORS = ['#0055FF', '#FF5500', '#00B075', '#E6C200', '#8A2BE2', '#64748B', '#F56565'];

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

interface HistoricalRphRow {
  id: number;
  year: number;
  month: number;
  day: number | null;
  overallRph: number;
  assemblyRph: number;
  paintRph: number;
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetStats();
  const { data: categoryStats, isLoading: categoryLoading } = useGetCategoryStats();
  const { data: dailyStats, isLoading: dailyLoading } = useGetDailyStats();
  const { data: recentSessions, isLoading: sessionsLoading } = useListSessions();
  const { isAdmin } = useAuth();
  const { toast } = useToast();

  const [histYear, setHistYear] = useState<number>(new Date().getFullYear());
  const [histMonth, setHistMonth] = useState<number>(new Date().getMonth() + 1);
  const [histDay, setHistDay] = useState<string>("");
  const [histData, setHistData] = useState<HistoricalRphRow[] | null>(null);
  const [histLoading, setHistLoading] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const fetchHistorical = async () => {
    setHistLoading(true);
    try {
      const params = new URLSearchParams({ year: String(histYear), month: String(histMonth) });
      if (histDay) params.set("day", histDay);
      const res = await fetch(`/api/historical-rph?${params}`, { credentials: "include" });
      const data = await res.json();
      setHistData(data);
    } catch {
      toast({ title: "Failed to load historical data", variant: "destructive" });
    } finally {
      setHistLoading(false);
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/historical-rph/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      toast({ title: `Excel imported: ${data.rphRows} RPH rows, ${data.libraryRows} defect library entries` });
    } catch (err: any) {
      toast({ title: err.message ?? "Upload failed", variant: "destructive" });
    } finally {
      setUploading(false);
      if (uploadRef.current) uploadRef.current.value = "";
    }
  };

  const handleExport = () => {
    window.open('/api/export', '_blank');
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto w-full flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground mt-1">Overview of factory floor defect tracking</p>
          </div>
          <div className="flex gap-3 flex-wrap">
            {isAdmin && (
              <>
                <input ref={uploadRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExcelUpload} />
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={() => uploadRef.current?.click()}
                  disabled={uploading}
                >
                  <Upload className="h-4 w-4" />
                  {uploading ? "Importing..." : "Import Excel"}
                </Button>
              </>
            )}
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

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            title="Today's Tractors"
            value={stats?.todaySessions}
            subtitle={`${stats?.totalSessions ?? 0} total`}
            icon={FileBox}
            loading={statsLoading}
          />
          <StatCard
            title="Today's Defects"
            value={stats?.todayDefects}
            subtitle={`${stats?.totalDefects ?? 0} total`}
            icon={AlertCircle}
            loading={statsLoading}
            valueClassName={stats?.todayDefects && stats.todayDefects > 0 ? "text-destructive" : ""}
          />
          <StatCard
            title="Today's RPH"
            value={stats?.todayRph !== undefined ? stats.todayRph.toFixed(1) : undefined}
            subtitle={`Overall RPH: ${stats?.rph !== undefined ? stats.rph.toFixed(1) : '—'}`}
            icon={Activity}
            loading={statsLoading}
            valueClassName={stats?.todayRph && stats.todayRph > 50 ? "text-destructive" : stats?.todayRph && stats.todayRph > 20 ? "text-amber-500" : ""}
          />
          <StatCard
            title="Assembly RPH"
            value={stats?.assemblyRph !== undefined ? stats.assemblyRph.toFixed(1) : undefined}
            subtitle="Assembly defects per 100"
            icon={Wrench}
            loading={statsLoading}
            valueClassName="text-blue-600"
          />
          <StatCard
            title="Paint RPH"
            value={stats?.paintRph !== undefined ? stats.paintRph.toFixed(1) : undefined}
            subtitle="Paint defects per 100"
            icon={Paintbrush}
            loading={statsLoading}
            valueClassName="text-purple-600"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Defect Trend Chart */}
          <Card className="lg:col-span-2 shadow-sm">
            <CardHeader>
              <CardTitle>Defect Trend</CardTitle>
            </CardHeader>
            <CardContent>
              {dailyLoading ? (
                <Skeleton className="h-[300px] w-full" />
              ) : dailyStats && dailyStats.length > 0 ? (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={dailyStats} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(val) => format(new Date(val), 'MMM d')}
                        fontSize={12}
                        tickMargin={10}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        fontSize={12}
                        axisLine={false}
                        tickLine={false}
                        label={{ value: 'Defects', angle: -90, position: 'insideLeft', offset: 20, style: { fontSize: 11, fill: '#94a3b8' } }}
                      />
                      <Tooltip
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
                        labelFormatter={(val) => format(new Date(val), 'MMM d, yyyy')}
                        formatter={(value: number, name: string) => [value, name === 'defects' ? 'Defects' : name]}
                      />
                      <Bar dataKey="defects" fill="var(--color-primary)" radius={[4, 4, 0, 0]} maxBarSize={40} name="defects" />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground border-2 border-dashed rounded-md">
                  No data available for the selected period
                </div>
              )}
            </CardContent>
          </Card>

          {/* Category breakdown */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Defect Categories</CardTitle>
              <CardDescription>Count and RPH per category</CardDescription>
            </CardHeader>
            <CardContent>
              {categoryLoading ? (
                <Skeleton className="h-[300px] w-full" />
              ) : categoryStats && categoryStats.length > 0 ? (
                <div className="flex flex-col gap-3">
                  <div className="h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryStats}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={2}
                          dataKey="count"
                        >
                          {categoryStats.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val: number, name: string) => [val, name === 'count' ? 'Defects' : name]} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 px-1 text-xs font-medium text-muted-foreground border-b pb-1">
                    <span>Category</span>
                    <span className="text-right">Count</span>
                    <span className="text-right">RPH</span>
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
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground border-2 border-dashed rounded-md">
                  No categories found
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Historical RPH */}
        <Card className="shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <CardTitle>Historical RPH</CardTitle>
                <CardDescription>View overall, assembly, and paint RPH by month or date</CardDescription>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={histYear}
                  onChange={(e) => setHistYear(Number(e.target.value))}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                >
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                <select
                  value={histMonth}
                  onChange={(e) => setHistMonth(Number(e.target.value))}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                >
                  {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
                </select>
                <input
                  type="number"
                  min={1} max={31}
                  value={histDay}
                  onChange={(e) => setHistDay(e.target.value)}
                  placeholder="Day (opt.)"
                  className="h-9 w-28 rounded-md border border-input bg-background px-3 text-sm"
                />
                <Button onClick={fetchHistorical} disabled={histLoading} size="sm" className="gap-1">
                  <TrendingUp className="h-4 w-4" />
                  {histLoading ? "Loading..." : "View"}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {histData === null ? (
              <div className="py-8 text-center text-muted-foreground border-2 border-dashed rounded-md text-sm">
                Select a year and month then click View to see historical RPH data
              </div>
            ) : histData.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground border-2 border-dashed rounded-md text-sm">
                No historical data for {MONTHS[histMonth - 1]} {histYear}{histDay ? ` day ${histDay}` : ""}.
                {isAdmin && " Upload an Excel file using the Import button above."}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {histData.map((row) => (
                  <div key={row.id} className="border rounded-lg p-4 space-y-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      {MONTHS[row.month - 1]} {row.year}{row.day ? ` — Day ${row.day}` : " (Monthly)"}
                    </p>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Overall RPH</span>
                        <span className="font-bold text-lg">{Number(row.overallRph).toFixed(1)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground flex items-center gap-1">
                          <Wrench className="h-3.5 w-3.5 text-blue-500" /> Assembly
                        </span>
                        <span className="font-semibold text-blue-600">{Number(row.assemblyRph).toFixed(1)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground flex items-center gap-1">
                          <Paintbrush className="h-3.5 w-3.5 text-purple-500" /> Paint
                        </span>
                        <span className="font-semibold text-purple-600">{Number(row.paintRph).toFixed(1)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Tractors */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Tractors</CardTitle>
              <CardDescription>Latest scanned defect cards</CardDescription>
            </div>
            <Link href="/sessions">
              <Button variant="ghost" size="sm" className="gap-1 text-primary">
                View all <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {sessionsLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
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
                      <div className="text-right hidden sm:block">
                        <div className="text-sm font-medium">{session.defectCount} Defects</div>
                      </div>
                      <Link href={`/sessions/${session.id}`}>
                        <Button variant="outline" size="sm">View</Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center border-2 border-dashed rounded-md flex flex-col items-center">
                <FileBox className="h-10 w-10 text-muted-foreground mb-2" />
                <h3 className="text-lg font-medium">No tractors yet</h3>
                <p className="text-muted-foreground mb-4">Start by scanning your first tractor barcode.</p>
                <Link href="/sessions/new">
                  <Button>Start Scan</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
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
            {loading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <p className={`text-3xl font-bold tracking-tight ${valueClassName}`}>
                {value !== undefined ? value : '—'}
              </p>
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
