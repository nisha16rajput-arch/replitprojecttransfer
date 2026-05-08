import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useParams, useLocation, useSearch } from "wouter";
import { Layout } from "@/components/layout";
import {
  useCreateDefectEntry,
  useUpdateDefectEntry,
  useGetSession,
  getGetSessionQueryKey,
  getListSessionDefectsQueryKey,
  useRequestUploadUrl,
  useAddSessionPhoto,
  getListSessionPhotosQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, AlertTriangle, Paintbrush, Wrench, Image, X, Upload, MapPin, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_DIMENSION = 1920;

async function compressImage(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      // Scale down if larger than max dimension
      if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
        const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas not available")); return; }
      ctx.drawImage(img, 0, 0, width, height);

      // Iteratively reduce quality until under 2 MB
      let quality = 0.85;
      const tryCompress = () => {
        canvas.toBlob(
          (blob) => {
            if (!blob) { reject(new Error("Compression failed")); return; }
            if (blob.size <= MAX_BYTES || quality <= 0.1) {
              const compressed = new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
                type: "image/jpeg",
                lastModified: Date.now(),
              });
              resolve(compressed);
            } else {
              quality = Math.max(0.1, quality - 0.1);
              tryCompress();
            }
          },
          "image/jpeg",
          quality,
        );
      };
      tryCompress();
    };

    img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error("Failed to load image")); };
    img.src = objectUrl;
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const DEFECT_TYPES = ["Assembly", "Paint"] as const;

const CATEGORIES = [
  "Fitment",
  "Functional",
  "Aesthetic",
  "Electrical",
  "Ergonomics",
  "Legal and Regulatory",
  "Abnormal Noise",
] as const;

const LOCATIONS = ["LH", "RH", "Bottom", "Top", "Rear", "Front"] as const;

const schema = z.object({
  category: z.string().min(1, "Category is required"),
  description: z.string().optional(),
  location: z.string().optional(),
  defectType: z.enum(["Assembly", "Paint"]),
});

type FormData = z.infer<typeof schema>;

export default function AddDefect() {
  const params = useParams<{ id: string }>();
  const id = parseInt(params.id, 10);
  const searchString = useSearch();
  const urlParams = new URLSearchParams(searchString);
  const defectIdStr = urlParams.get("defectId");
  const defectId = defectIdStr ? parseInt(defectIdStr, 10) : null;
  const isEdit = defectId !== null;

  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [originalSize, setOriginalSize] = useState<number>(0);
  const [compressing, setCompressing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const suggestionsAbortRef = useRef<AbortController | null>(null);

  const { data: session } = useGetSession(id, {
    query: { enabled: !!id, queryKey: getGetSessionQueryKey(id) },
  });

  const existingDefect = defectId
    ? session?.defects?.find((d) => d.id === defectId)
    : undefined;

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      category: "",
      description: "",
      location: "",
      defectType: "Assembly",
    },
  });

  useEffect(() => {
    if (existingDefect) {
      form.reset({
        category: existingDefect.category,
        description: existingDefect.description ?? "",
        location: (existingDefect as any).location ?? "",
        defectType: (existingDefect.defectType as "Assembly" | "Paint") ?? "Assembly",
      });
    }
  }, [existingDefect, form]);

  const watchedCategory = form.watch("category");
  const watchedDefectType = form.watch("defectType");

  useEffect(() => {
    if (!watchedCategory) { setSuggestions([]); return; }
    if (suggestionsAbortRef.current) suggestionsAbortRef.current.abort();
    const ctrl = new AbortController();
    suggestionsAbortRef.current = ctrl;
    const p = new URLSearchParams({ category: watchedCategory, defectType: watchedDefectType });
    fetch(`/api/defect-library?${p}`, { credentials: "include", signal: ctrl.signal })
      .then((r) => r.json())
      .then((data: { description: string }[]) => setSuggestions(data.map((d) => d.description)))
      .catch(() => {});
  }, [watchedCategory, watchedDefectType]);

  const requestUrl = useRequestUploadUrl();
  const addPhoto = useAddSessionPhoto({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSessionPhotosQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        setUploading(false);
        setUploadProgress(0);
        navigate(`/sessions/${id}`);
      },
      onError: () => {
        toast({ title: "Defect saved, but photo upload failed", variant: "destructive" });
        setUploading(false);
        navigate(`/sessions/${id}`);
      },
    },
  });

  const uploadPhoto = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setUploadProgress(10);

    const urlResult = await new Promise<{ uploadURL: string; objectPath: string }>((resolve, reject) => {
      requestUrl.mutate(
        { data: { name: selectedFile.name, size: selectedFile.size, contentType: selectedFile.type || "image/jpeg" } },
        { onSuccess: (data) => resolve(data), onError: reject }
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
    addPhoto.mutate({ id, data: { objectPath: urlResult.objectPath } });
    setUploadProgress(100);
  };

  const createDefect = useCreateDefectEntry({
    mutation: {
      onSuccess: async () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListSessionDefectsQueryKey(id) });
        toast({ title: "Defect entry added" });
        if (selectedFile) {
          try { await uploadPhoto(); }
          catch { toast({ title: "Defect saved, but photo upload failed", variant: "destructive" }); navigate(`/sessions/${id}`); }
        } else {
          navigate(`/sessions/${id}`);
        }
      },
      onError: () => toast({ title: "Failed to add defect", variant: "destructive" }),
    },
  });

  const updateDefect = useUpdateDefectEntry({
    mutation: {
      onSuccess: async () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListSessionDefectsQueryKey(id) });
        toast({ title: "Defect entry updated" });
        if (selectedFile) {
          try { await uploadPhoto(); }
          catch { toast({ title: "Defect saved, but photo upload failed", variant: "destructive" }); navigate(`/sessions/${id}`); }
        } else {
          navigate(`/sessions/${id}`);
        }
      },
      onError: () => toast({ title: "Failed to update defect", variant: "destructive" }),
    },
  });

  const onSubmit = (data: FormData) => {
    const body = {
      defectType: data.defectType,
      category: data.category,
      ...(data.description ? { description: data.description } : {}),
      ...(data.location ? { location: data.location } : {}),
    };
    if (isEdit && defectId) {
      updateDefect.mutate({ id, defectId, data: body });
    } else {
      createDefect.mutate({ id, data: body });
    }
  };

  const isPending = createDefect.isPending || updateDefect.isPending || uploading;

  return (
    <Layout>
      <div className="p-6 max-w-xl mx-auto w-full flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/sessions/${id}`)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {isEdit ? "Edit Defect" : "Enter Defect"}
            </h1>
            {session && (
              <p className="text-muted-foreground text-sm font-mono mt-0.5">{session.barcode}</p>
            )}
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
            <Card className="shadow-sm border-2">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  <CardTitle className="text-lg">Defect Details</CardTitle>
                </div>
                <CardDescription>Fill in all defect information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">

                {/* 1. Category */}
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Category *</FormLabel>
                      <div className="grid grid-cols-2 gap-2 mt-1">
                        {CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => field.onChange(cat)}
                            className={cn(
                              "rounded-lg border px-3 py-2 text-sm font-medium text-left transition-all",
                              field.value === cat
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-muted bg-muted/30 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                            )}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 2. Description */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Description</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          placeholder="Describe the defect in detail..."
                          rows={3}
                        />
                      </FormControl>
                      {suggestions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <span className="text-xs text-muted-foreground w-full">Suggestions:</span>
                          {suggestions.slice(0, 8).map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => field.onChange(s)}
                              className="text-xs px-2 py-1 rounded-full border border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 transition-colors"
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 3. Location */}
                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        Location
                      </FormLabel>
                      <div className="grid grid-cols-3 gap-2 mt-1">
                        {LOCATIONS.map((loc) => (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => field.onChange(field.value === loc ? "" : loc)}
                            className={cn(
                              "rounded-lg border px-3 py-2 text-sm font-semibold text-center transition-all",
                              field.value === loc
                                ? "border-blue-500 bg-blue-500 text-white"
                                : "border-muted bg-muted/30 text-muted-foreground hover:border-blue-300 hover:text-foreground"
                            )}
                          >
                            {loc}
                          </button>
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 4. Defect Type */}
                <FormField
                  control={form.control}
                  name="defectType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Defect Type</FormLabel>
                      <div className="grid grid-cols-2 gap-3 mt-1">
                        {DEFECT_TYPES.map((type) => {
                          const Icon = type === "Assembly" ? Wrench : Paintbrush;
                          const isSelected = field.value === type;
                          return (
                            <button
                              key={type}
                              type="button"
                              onClick={() => field.onChange(type)}
                              className={cn(
                                "flex flex-col items-center justify-center gap-2 rounded-xl border-2 p-4 transition-all cursor-pointer",
                                isSelected
                                  ? type === "Assembly"
                                    ? "border-blue-500 bg-blue-50 text-blue-700"
                                    : "border-purple-500 bg-purple-50 text-purple-700"
                                  : "border-muted bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                              )}
                            >
                              <Icon className={cn("h-6 w-6", isSelected ? "" : "opacity-50")} />
                              <span className="font-semibold text-sm">{type}</span>
                            </button>
                          );
                        })}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 5. Photo */}
                <div className="space-y-2">
                  <p className="text-sm font-semibold">Photo (optional)</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setOriginalSize(f.size);
                      if (f.size <= MAX_BYTES && f.type === "image/jpeg") {
                        setSelectedFile(f);
                        return;
                      }
                      setCompressing(true);
                      try {
                        const compressed = await compressImage(f);
                        setSelectedFile(compressed);
                      } catch {
                        toast({ title: "Could not compress image", description: "Using original file", variant: "destructive" });
                        setSelectedFile(f);
                      } finally {
                        setCompressing(false);
                      }
                    }}
                  />
                  {compressing ? (
                    <div className="flex items-center gap-3 p-3 bg-muted rounded-md border border-dashed">
                      <Loader2 className="h-5 w-5 text-primary animate-spin shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">Compressing photo…</p>
                        <p className="text-xs text-muted-foreground">Reducing to under 2 MB</p>
                      </div>
                    </div>
                  ) : selectedFile ? (
                    <div className="flex items-center gap-3 p-3 bg-muted rounded-md">
                      <Image className="h-5 w-5 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{selectedFile.name}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          {originalSize > 0 && originalSize !== selectedFile.size ? (
                            <>
                              <span className="line-through text-muted-foreground/60">{formatBytes(originalSize)}</span>
                              <span>→</span>
                              <span className="text-green-600 font-medium">{formatBytes(selectedFile.size)}</span>
                            </>
                          ) : (
                            <span>{formatBytes(selectedFile.size)}</span>
                          )}
                        </p>
                      </div>
                      <button type="button" onClick={() => { setSelectedFile(null); setOriginalSize(0); }}>
                        <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                      </button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full h-14 border-dashed flex gap-2"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-5 w-5 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Select photo — max 2 MB (auto-compressed)</span>
                    </Button>
                  )}
                  {uploading && (
                    <div className="space-y-1">
                      <Progress value={uploadProgress} className="h-2" />
                      <p className="text-xs text-muted-foreground text-center">Uploading photo…</p>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => navigate(`/sessions/${id}`)}>
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1" disabled={isPending}>
                    {isPending
                      ? isEdit ? "Saving..." : "Adding..."
                      : isEdit ? "Save Changes" : "Enter Defect"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </Form>
      </div>
    </Layout>
  );
}
