import { Layout } from "@/components/layout";
import { useGetStats, useGetCategoryStats, useGetDailyStats, useListSessions, getExportToExcelQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { AlertCircle, CheckCircle2, Clock, Download, FileBox, Camera, ScanBarcode, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

const COLORS = ['#0055FF', '#FF5500', '#00B075', '#E6C200', '#8A2BE2', '#64748B', '#F56565'];

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetStats();
  const { data: categoryStats, isLoading: categoryLoading } = useGetCategoryStats();
  const { data: dailyStats, isLoading: dailyLoading } = useGetDailyStats();
  const { data: recentSessions, isLoading: sessionsLoading } = useListSessions();

  const handleExport = () => {
    window.open('/api/export', '_blank');
  };

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto w-full flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground mt-1">Overview of factory floor defect tracking</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={handleExport} className="gap-2">
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
            <Link href="/sessions/new">
              <Button className="gap-2 shadow-sm">
                <ScanBarcode className="h-4 w-4" />
                New Scan
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Today's Sessions" 
            value={stats?.todaySessions} 
            subtitle={`${stats?.totalSessions || 0} total`}
            icon={FileBox} 
            loading={statsLoading} 
          />
          <StatCard 
            title="Today's Defects" 
            value={stats?.todayDefects} 
            subtitle={`${stats?.totalDefects || 0} total`}
            icon={AlertCircle} 
            loading={statsLoading} 
            valueClassName={stats?.todayDefects && stats.todayDefects > 0 ? "text-destructive" : ""}
          />
          <StatCard 
            title="Open Sessions" 
            value={stats?.openSessions} 
            subtitle={`${stats?.closedSessions || 0} closed`}
            icon={Clock} 
            loading={statsLoading} 
          />
          <StatCard 
            title="Total Photos" 
            value={stats?.totalPhotos} 
            subtitle="Uploaded evidence"
            icon={Camera} 
            loading={statsLoading} 
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Charts */}
          <Card className="lg:col-span-2 shadow-sm">
            <CardHeader>
              <CardTitle>Daily Defect Trend</CardTitle>
              <CardDescription>Number of defects recorded over the last 30 days</CardDescription>
            </CardHeader>
            <CardContent>
              {dailyLoading ? (
                <Skeleton className="h-[300px] w-full" />
              ) : dailyStats && dailyStats.length > 0 ? (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyStats} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="date" tickFormatter={(val) => format(new Date(val), 'MMM d')} fontSize={12} tickMargin={10} axisLine={false} tickLine={false} />
                      <YAxis fontSize={12} axisLine={false} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
                        labelFormatter={(val) => format(new Date(val), 'MMM d, yyyy')}
                      />
                      <Bar dataKey="defects" fill="var(--color-primary)" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground border-2 border-dashed rounded-md">
                  No data available for the selected period
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Defect Categories</CardTitle>
              <CardDescription>Breakdown by category</CardDescription>
            </CardHeader>
            <CardContent>
              {categoryLoading ? (
                <Skeleton className="h-[300px] w-full" />
              ) : categoryStats && categoryStats.length > 0 ? (
                <div className="h-[300px] w-full flex flex-col">
                  <div className="flex-1">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryStats}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={2}
                          dataKey="count"
                        >
                          {categoryStats.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-4 max-h-32 overflow-y-auto pr-2">
                    {categoryStats.map((stat, i) => (
                      <div key={stat.category} className="flex items-center gap-2 text-sm">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                        <span className="truncate" title={stat.category}>{stat.category}</span>
                        <span className="ml-auto font-medium text-muted-foreground">{stat.count}</span>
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

        {/* Recent Sessions */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Sessions</CardTitle>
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
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{session.barcode}</span>
                        {session.status === 'open' ? (
                          <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-secondary text-secondary-foreground">
                            Open
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold border-transparent bg-emerald-100 text-emerald-800">
                            Closed
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground flex items-center gap-2">
                        <span>{format(new Date(session.scannedAt), 'MMM d, h:mm a')}</span>
                        {session.location && (
                          <>
                            <span>&bull;</span>
                            <span>{session.location}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right hidden sm:block">
                        <div className="text-sm font-medium">{session.defectCount} Defects</div>
                        <div className="text-xs text-muted-foreground">{session.photoCount} Photos</div>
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
                <h3 className="text-lg font-medium">No sessions yet</h3>
                <p className="text-muted-foreground mb-4">Start by scanning your first defect card.</p>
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

function StatCard({ title, value, subtitle, icon: Icon, loading, valueClassName = "" }: any) {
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
                {value !== undefined ? value : '-'}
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
