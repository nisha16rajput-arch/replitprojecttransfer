import { useRef, useState } from "react";
import { useParams, useLocation } from "wouter";
import { Layout } from "@/components/layout";
import {
  useListSessionPhotos,
  getListSessionPhotosQueryKey,
  useAddSessionPhoto,
  useDeletePhoto,
  useRequestUploadUrl,
  useGetSession,
  getGetSessionQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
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
import { ArrowLeft, Camera, Upload, Trash2, Image, X } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function Photos() {
  const params = useParams<{ id: string }>();
  const id = parseInt(params.id, 10);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [caption, setCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const { data: session } = useGetSession(id, {
    query: { enabled: !!id, queryKey: getGetSessionQueryKey(id) },
  });

  const { data: photos, isLoading } = useListSessionPhotos(id, {
    query: { enabled: !!id, queryKey: getListSessionPhotosQueryKey(id) },
  });

  const requestUrl = useRequestUploadUrl();
  const addPhoto = useAddSessionPhoto({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSessionPhotosQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        toast({ title: "Photo uploaded successfully" });
        setCaption("");
        setSelectedFile(null);
        setUploading(false);
        setUploadProgress(0);
      },
      onError: () => {
        toast({ title: "Failed to save photo", variant: "destructive" });
        setUploading(false);
      },
    },
  });

  const deletePhoto = useDeletePhoto({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSessionPhotosQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        toast({ title: "Photo deleted" });
        setDeleteId(null);
      },
      onError: () => {
        toast({ title: "Failed to delete photo", variant: "destructive" });
        setDeleteId(null);
      },
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setUploadProgress(10);

    try {
      const urlResult = await new Promise<{ uploadURL: string; objectPath: string }>((resolve, reject) => {
        requestUrl.mutate(
          {
            data: {
              name: selectedFile.name,
              size: selectedFile.size,
              contentType: selectedFile.type || "image/jpeg",
            },
          },
          {
            onSuccess: (data) => resolve(data),
            onError: reject,
          }
        );
      });

      setUploadProgress(40);

      const uploadResp = await fetch(urlResult.uploadURL, {
        method: "PUT",
        body: selectedFile,
        headers: { "Content-Type": selectedFile.type || "image/jpeg" },
      });

      if (!uploadResp.ok) throw new Error("Upload failed");
      setUploadProgress(80);

      addPhoto.mutate({
        id,
        data: {
          objectPath: urlResult.objectPath,
          ...(caption ? { caption } : {}),
        },
      });

      setUploadProgress(100);
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
      setUploading(false);
      setUploadProgress(0);
    }
  };

  return (
    <Layout>
      <div className="p-6 max-w-4xl mx-auto w-full flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/sessions/${id}`)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Defect Photos</h1>
            {session && (
              <p className="text-muted-foreground text-sm font-mono mt-0.5">{session.barcode}</p>
            )}
          </div>
        </div>

        {/* Upload Card */}
        <Card className="shadow-sm border-dashed border-2 border-primary/20">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Upload Photo</CardTitle>
            </div>
            <CardDescription>
              Capture or select defect evidence photos
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileSelect}
              className="hidden"
              data-testid="input-file"
            />

            {selectedFile ? (
              <div className="flex items-center gap-3 p-3 bg-muted rounded-md">
                <Image className="h-5 w-5 text-muted-foreground shrink-0" />
                <span className="text-sm flex-1 truncate">{selectedFile.name}</span>
                <button onClick={() => setSelectedFile(null)}>
                  <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                </button>
              </div>
            ) : (
              <Button
                variant="outline"
                className="h-24 border-dashed flex flex-col gap-1"
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-select-file"
              >
                <Upload className="h-6 w-6 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Click to select or take a photo</span>
              </Button>
            )}

            <Input
              placeholder="Caption (optional)"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              data-testid="input-caption"
            />

            {uploading && (
              <div className="space-y-1">
                <Progress value={uploadProgress} className="h-2" />
                <p className="text-xs text-muted-foreground text-center">Uploading...</p>
              </div>
            )}

            <Button
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
              className="gap-2"
              data-testid="button-upload"
            >
              <Upload className="h-4 w-4" />
              {uploading ? "Uploading..." : "Upload Photo"}
            </Button>
          </CardContent>
        </Card>

        {/* Photo Gallery */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">
              Photo Gallery
              {photos && photos.length > 0 && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ({photos.length} photo{photos.length !== 1 ? "s" : ""})
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="aspect-square rounded-md" />
                ))}
              </div>
            ) : photos && photos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="group relative rounded-md overflow-hidden border bg-muted"
                    data-testid={`photo-${photo.id}`}
                  >
                    <div className="aspect-square">
                      <img
                        src={`/api/storage${photo.objectPath}`}
                        alt={photo.caption ?? "Defect photo"}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2">
                      <div className="flex justify-end">
                        <button
                          className="bg-destructive text-destructive-foreground rounded p-1"
                          onClick={() => setDeleteId(photo.id)}
                          data-testid={`button-delete-photo-${photo.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {photo.caption && (
                        <p className="text-white text-xs truncate">{photo.caption}</p>
                      )}
                    </div>
                    {photo.caption && (
                      <div className="p-2 border-t">
                        <p className="text-xs text-muted-foreground truncate">{photo.caption}</p>
                      </div>
                    )}
                    <div className="px-2 py-1 border-t">
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(photo.createdAt), "MMM d, h:mm a")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 flex flex-col items-center gap-3 text-center">
                <Camera className="h-12 w-12 text-muted-foreground/50" />
                <p className="font-medium">No photos yet</p>
                <p className="text-muted-foreground text-sm">Upload defect photos as evidence</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete photo?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove this photo.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (deleteId !== null) deletePhoto.mutate({ id: deleteId }); }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
