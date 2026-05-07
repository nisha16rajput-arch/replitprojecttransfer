import { useState } from "react";
import { Link } from "wouter";
import { Layout } from "@/components/layout";
import {
  useListSessions,
  useDeleteSession,
  getListSessionsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ScanBarcode,
  Search,
  Trash2,
  Eye,
  FileBox,
  Camera,
  AlertCircle,
  Filter,
} from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const STATUS_ALL = "all";

export default function Sessions() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(STATUS_ALL);
  const [date, setDate] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const params: Record<string, string> = {};
  if (search) params.search = search;
  if (status !== STATUS_ALL) params.status = status;
  if (date) params.date = date;

  const { data: sessions, isLoading } = useListSessions(
    Object.keys(params).length > 0 ? params : undefined
  );

  const deleteSession = useDeleteSession({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        toast({ title: "Session deleted" });
        setDeleteId(null);
      },
      onError: () => {
        toast({ title: "Failed to delete session", variant: "destructive" });
        setDeleteId(null);
      },
    },
  });

  const handleDelete = () => {
    if (deleteId !== null) {
      deleteSession.mutate({ id: deleteId });
    }
  };

  const severityColor: Record<string, string> = {
    open: "bg-amber-100 text-amber-800 border-amber-200",
    closed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  };

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto w-full flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Scan Sessions</h1>
            <p className="text-muted-foreground mt-1">
              All barcode defect scan sessions
            </p>
          </div>
          <Link href="/sessions/new">
            <Button className="gap-2 shadow-sm" data-testid="button-new-scan">
              <ScanBarcode className="h-4 w-4" />
              New Scan
            </Button>
          </Link>
        </div>

        {/* Filters */}
        <Card className="shadow-sm">
          <CardContent className="p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search barcode..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
                data-testid="input-search"
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-full sm:w-40" data-testid="select-status">
                <Filter className="h-4 w-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={STATUS_ALL}>All Statuses</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full sm:w-44"
              data-testid="input-date"
            />
            {(search || status !== STATUS_ALL || date) && (
              <Button
                variant="ghost"
                onClick={() => { setSearch(""); setStatus(STATUS_ALL); setDate(""); }}
              >
                Clear
              </Button>
            )}
          </CardContent>
        </Card>

        {/* List */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-muted-foreground">
              {isLoading ? "Loading..." : `${sessions?.length ?? 0} session${sessions?.length !== 1 ? "s" : ""}`}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="divide-y">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-4 flex items-center justify-between gap-4">
                    <div className="flex flex-col gap-2 flex-1">
                      <Skeleton className="h-5 w-36" />
                      <Skeleton className="h-4 w-52" />
                    </div>
                    <Skeleton className="h-9 w-20" />
                  </div>
                ))}
              </div>
            ) : sessions && sessions.length > 0 ? (
              <div className="divide-y">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className="p-4 flex items-center justify-between gap-4 hover:bg-muted/30 transition-colors"
                    data-testid={`row-session-${session.id}`}
                  >
                    <div className="flex flex-col gap-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground font-mono">
                          {session.barcode}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${severityColor[session.status] ?? "bg-secondary text-secondary-foreground"}`}
                        >
                          {session.status.charAt(0).toUpperCase() + session.status.slice(1)}
                        </span>
                      </div>
                      <div className="text-sm text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>{format(new Date(session.scannedAt), "MMM d, yyyy h:mm a")}</span>
                        {session.location && <span>{session.location}</span>}
                        {session.operatorName && <span>by {session.operatorName}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="hidden sm:flex items-center gap-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <AlertCircle className="h-3.5 w-3.5" />
                          {session.defectCount}
                        </span>
                        <span className="flex items-center gap-1">
                          <Camera className="h-3.5 w-3.5" />
                          {session.photoCount}
                        </span>
                      </div>
                      <Link href={`/sessions/${session.id}`}>
                        <Button variant="outline" size="sm" className="gap-1" data-testid={`button-view-${session.id}`}>
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setDeleteId(session.id)}
                        data-testid={`button-delete-${session.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-16 flex flex-col items-center gap-3 text-center">
                <FileBox className="h-12 w-12 text-muted-foreground/50" />
                <h3 className="font-medium text-lg">No sessions found</h3>
                <p className="text-muted-foreground text-sm max-w-xs">
                  {search || status !== STATUS_ALL || date
                    ? "Try adjusting your filters."
                    : "Start by scanning your first defect card."}
                </p>
                {!search && status === STATUS_ALL && !date && (
                  <Link href="/sessions/new">
                    <Button className="mt-2">Start Scan</Button>
                  </Link>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete session?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this session and all its defects and photos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
