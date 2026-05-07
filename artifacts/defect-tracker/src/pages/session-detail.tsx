import { useState } from "react";
import { Link, useParams, useLocation } from "wouter";
import { Layout } from "@/components/layout";
import {
  useGetSession,
  getGetSessionQueryKey,
  useDeleteDefectEntry,
  getListSessionDefectsQueryKey,
  useDeletePhoto,
  getListSessionPhotosQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  ArrowLeft,
  PlusCircle,
  Camera,
  Download,
  Trash2,
  Edit,
  AlertTriangle,
  MapPin,
  User,
  Calendar,
  ScanBarcode,
  FileText,
} from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

function getSeverityStyle(severity: number): string {
  if (severity >= 9) return "bg-red-100 text-red-800 border-red-200";
  if (severity >= 7) return "bg-orange-100 text-orange-800 border-orange-200";
  if (severity >= 4) return "bg-amber-100 text-amber-800 border-amber-200";
  return "bg-blue-100 text-blue-800 border-blue-200";
}

function getSeverityLabel(severity: number): string {
  if (severity >= 9) return "Critical";
  if (severity >= 7) return "Major";
  if (severity >= 4) return "Moderate";
  return "Minor";
}

const SEVERITY_CATEGORY_STYLES: Record<string, string> = {
  "V1+": "bg-red-100 text-red-800 border-red-300",
  "V1": "bg-orange-100 text-orange-800 border-orange-300",
  "V2": "bg-slate-100 text-slate-700 border-slate-300",
};

const DEFECT_TYPE_STYLES: Record<string, string> = {
  Assembly: "bg-blue-100 text-blue-800 border-blue-200",
  Paint: "bg-purple-100 text-purple-800 border-purple-200",
};

const CATEGORY_COLORS: Record<string, string> = {
  Fitment: "bg-slate-100 text-slate-800",
  Functional: "bg-red-100 text-red-800",
  Aesthetic: "bg-pink-100 text-pink-800",
  Electrical: "bg-yellow-100 text-yellow-800",
  Ergonomics: "bg-teal-100 text-teal-800",
  "Legal and Regulatory": "bg-orange-100 text-orange-800",
  "Abnormal Noise": "bg-indigo-100 text-indigo-800",
};

export default function SessionDetail() {
  const params = useParams<{ id: string }>();
  const id = parseInt(params.id, 10);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [deleteDefectId, setDeleteDefectId] = useState<number | null>(null);
  const [deletePhotoId, setDeletePhotoId] = useState<number | null>(null);

  const { data: session, isLoading } = useGetSession(id, {
    query: { enabled: !!id, queryKey: getGetSessionQueryKey(id) },
  });

  const deleteDefect = useDeleteDefectEntry({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListSessionDefectsQueryKey(id) });
        toast({ title: "Defect removed" });
        setDeleteDefectId(null);
      },
      onError: () => {
        toast({ title: "Failed to delete defect", variant: "destructive" });
        setDeleteDefectId(null);
      },
    },
  });

  const deletePhoto = useDeletePhoto({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListSessionPhotosQueryKey(id) });
        toast({ title: "Photo removed" });
        setDeletePhotoId(null);
      },
      onError: () => {
        toast({ title: "Failed to delete photo", variant: "destructive" });
        setDeletePhotoId(null);
      },
    },
  });

  const handleExport = () => {
    window.open(`/api/export?startDate=${session?.scannedAt?.split("T")[0]}&endDate=${session?.scannedAt?.split("T")[0]}`, "_blank");
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="p-6 max-w-4xl mx-auto w-full flex flex-col gap-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </Layout>
    );
  }

  if (!session) {
    return (
      <Layout>
        <div className="p-6 flex flex-col items-center gap-4 pt-20">
          <AlertTriangle className="h-12 w-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold">Session not found</h2>
          <Link href="/sessions">
            <Button variant="outline">Back to Sessions</Button>
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6 max-w-4xl mx-auto w-full flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/sessions")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <ScanBarcode className="h-5 w-5 text-primary" />
                <h1 className="text-2xl font-bold font-mono tracking-wider">{session.barcode}</h1>
              </div>
              <p className="text-muted-foreground text-sm mt-0.5">
                {session.defects?.length ?? 0} defects · {session.photos?.length ?? 0} photos
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" onClick={handleExport} className="gap-2">
              <Download className="h-4 w-4" />
              Export
            </Button>
            <Link href={`/sessions/${id}/photos`}>
              <Button variant="outline" className="gap-2">
                <Camera className="h-4 w-4" />
                Photos
              </Button>
            </Link>
            <Link href={`/sessions/${id}/add-defect`}>
              <Button className="gap-2" data-testid="button-add-defect">
                <PlusCircle className="h-4 w-4" />
                Add Defect
              </Button>
            </Link>
          </div>
        </div>

        {/* Session Info */}
        <Card className="shadow-sm">
          <CardContent className="p-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div className="flex items-start gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-muted-foreground text-xs">Scanned</p>
                  <p className="font-medium">{format(new Date(session.scannedAt), "MMM d, yyyy")}</p>
                  <p className="text-muted-foreground">{format(new Date(session.scannedAt), "h:mm a")}</p>
                </div>
              </div>
              {session.location && (
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-muted-foreground text-xs">Location</p>
                    <p className="font-medium">{session.location}</p>
                  </div>
                </div>
              )}
              {session.operatorName && (
                <div className="flex items-start gap-2">
                  <User className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-muted-foreground text-xs">Operator</p>
                    <p className="font-medium">{session.operatorName}</p>
                  </div>
                </div>
              )}
              {session.notes && (
                <div className="flex items-start gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-muted-foreground text-xs">Notes</p>
                    <p className="font-medium">{session.notes}</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Defects */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-lg">
              Defect Entries
              {session.defects && session.defects.length > 0 && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">({session.defects.length})</span>
              )}
            </CardTitle>
            <Link href={`/sessions/${id}/add-defect`}>
              <Button size="sm" variant="outline" className="gap-1">
                <PlusCircle className="h-3.5 w-3.5" />
                Add
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {session.defects && session.defects.length > 0 ? (
              <div className="divide-y">
                {session.defects.map((defect) => (
                  <div
                    key={defect.id}
                    className="p-4 flex items-start justify-between gap-4"
                    data-testid={`row-defect-${defect.id}`}
                  >
                    <div className="flex flex-col gap-2 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${DEFECT_TYPE_STYLES[defect.defectType] ?? "bg-secondary text-secondary-foreground border-transparent"}`}
                        >
                          {defect.defectType}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${CATEGORY_COLORS[defect.category] ?? "bg-secondary text-secondary-foreground"}`}
                        >
                          {defect.category}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${getSeverityStyle(defect.severity)}`}
                        >
                          {defect.severity}/10 · {getSeverityLabel(defect.severity)}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${SEVERITY_CATEGORY_STYLES[defect.severityCategory] ?? "bg-secondary text-secondary-foreground"}`}
                        >
                          {defect.severityCategory}
                        </span>
                      </div>
                      {defect.description && (
                        <p className="text-sm text-muted-foreground">{defect.description}</p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(defect.createdAt), "MMM d, h:mm a")}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Link href={`/sessions/${id}/add-defect?defectId=${defect.id}`}>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setDeleteDefectId(defect.id)}
                        data-testid={`button-delete-defect-${defect.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 flex flex-col items-center gap-3 text-center">
                <AlertTriangle className="h-10 w-10 text-muted-foreground/50" />
                <p className="text-muted-foreground text-sm">No defects logged yet</p>
                <Link href={`/sessions/${id}/add-defect`}>
                  <Button size="sm">Add First Defect</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Photos preview */}
        {session.photos && session.photos.length > 0 && (
          <Card className="shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-lg">
                Photos
                <span className="ml-2 text-sm font-normal text-muted-foreground">({session.photos.length})</span>
              </CardTitle>
              <Link href={`/sessions/${id}/photos`}>
                <Button size="sm" variant="outline" className="gap-1">
                  <Camera className="h-3.5 w-3.5" />
                  Manage
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {session.photos.slice(0, 6).map((photo) => (
                  <div
                    key={photo.id}
                    className="aspect-square rounded-md overflow-hidden bg-muted border relative group"
                    data-testid={`photo-${photo.id}`}
                  >
                    <img
                      src={`/api/storage${photo.objectPath}`}
                      alt={photo.caption ?? "Defect photo"}
                      className="w-full h-full object-cover"
                    />
                    <button
                      className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => setDeletePhotoId(photo.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {session.photos.length > 6 && (
                  <Link href={`/sessions/${id}/photos`}>
                    <div className="aspect-square rounded-md bg-muted border flex items-center justify-center text-muted-foreground text-sm font-medium hover:bg-muted/70 cursor-pointer">
                      +{session.photos.length - 6}
                    </div>
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog open={deleteDefectId !== null} onOpenChange={(open) => !open && setDeleteDefectId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete defect entry?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove this defect entry.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteDefectId !== null) {
                  deleteDefect.mutate({ id, defectId: deleteDefectId });
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deletePhotoId !== null} onOpenChange={(open) => !open && setDeletePhotoId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete photo?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove this photo.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deletePhotoId !== null) {
                  deletePhoto.mutate({ id: deletePhotoId });
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
