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
import { ArrowLeft, AlertTriangle, Paintbrush, Wrench, Image, X, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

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

const schema = z.object({
  defectType: z.enum(["Assembly", "Paint"]),
  category: z.string().min(1, "Category is required"),
  description: z.string().optional(),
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
      defectType: "Assembly",
      category: "",
      description: "",
    },
  });

  useEffect(() => {
    if (existingDefect) {
      form.reset({
        defectType: (existingDefect.defectType as "Assembly" | "Paint") ?? "Assembly",
        category: existingDefect.category,
        description: existingDefect.description ?? "",
      });
    }
  }, [existingDefect, form]);

  const watchedDefectType = form.watch("defectType");
  const watchedCategory = form.watch("category");

  useEffect(() => {
    if (!watchedCategory) { setSuggestions([]); return; }
    if (suggestionsAbortRef.current) suggestionsAbortRef.current.abort();
    const ctrl = new AbortController();
    suggestionsAbortRef.current = ctrl;
    const params = new URLSearchParams({ category: watchedCategory, defectType: watchedDefectType });
    fetch(`/api/defect-library?${params}`, { credentials: "include", signal: ctrl.signal })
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
      data: { objectPath: urlResult.objectPath },
    });

    setUploadProgress(100);
  };

  const createDefect = useCreateDefectEntry({
    mutation: {
      onSuccess: async () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListSessionDefectsQueryKey(id) });
        toast({ title: "Defect entry added" });
        if (selectedFile) {
          try {
            await uploadPhoto();
          } catch {
            toast({ title: "Defect saved, but photo upload failed", variant: "destructive" });
            navigate(`/sessions/${id}`);
          }
        } else {
          navigate(`/sessions/${id}`);
        }
      },
      onError: () => {
        toast({ title: "Failed to add defect", variant: "destructive" });
      },
    },
  });

  const updateDefect = useUpdateDefectEntry({
    mutation: {
      onSuccess: async () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListSessionDefectsQueryKey(id) });
        toast({ title: "Defect entry updated" });
        if (selectedFile) {
          try {
            await uploadPhoto();
          } catch {
            toast({ title: "Defect saved, but photo upload failed", variant: "destructive" });
            navigate(`/sessions/${id}`);
          }
        } else {
          navigate(`/sessions/${id}`);
        }
      },
      onError: () => {
        toast({ title: "Failed to update defect", variant: "destructive" });
      },
    },
  });

  const onSubmit = (data: FormData) => {
    const body = {
      defectType: data.defectType,
      category: data.category,
      ...(data.description ? { description: data.description } : {}),
    };
    if (isEdit && defectId) {
      updateDefect.mutate({ id, defectId, data: body });
    } else {
      createDefect.mutate({ id, data: body });
    }
  };

  const isPending = createDefect.isPending || updateDefect.isPending || uploading;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
  };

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
              <p className="text-muted-foreground text-sm font-mono mt-0.5">
                {session.barcode}
              </p>
            )}
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
            {/* Defect Type */}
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
                            "flex flex-col items-center justify-center gap-2 rounded-xl border-2 p-5 transition-all cursor-pointer",
                            isSelected
                              ? type === "Assembly"
                                ? "border-blue-500 bg-blue-50 text-blue-700"
                                : "border-purple-500 bg-purple-50 text-purple-700"
                              : "border-muted bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          )}
                        >
                          <Icon className={cn("h-7 w-7", isSelected ? "" : "opacity-50")} />
                          <span className="font-semibold text-sm">{type}</span>
                        </button>
                      );
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Defect Details Card */}
            <Card className={cn(
              "shadow-sm border-2 transition-colors",
              watchedDefectType === "Assembly" ? "border-blue-200" : "border-purple-200"
            )}>
              <CardHeader className="pb-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  <CardTitle className="text-lg">Defect Details</CardTitle>
                </div>
                <CardDescription>
                  Select the defect category and describe what was found
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Category */}
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category *</FormLabel>
                      <div className="grid grid-cols-2 gap-2">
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

                {/* Description with autocomplete suggestions */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          placeholder="Describe the defect in detail..."
                          rows={3}
                          data-testid="input-description"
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

                {/* Photo Upload */}
                <div className="space-y-2">
                  <p className="text-sm font-medium leading-none">Photo (optional)</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileSelect}
                    data-testid="input-file"
                  />
                  {selectedFile ? (
                    <div className="flex items-center gap-3 p-3 bg-muted rounded-md">
                      <Image className="h-5 w-5 text-muted-foreground shrink-0" />
                      <span className="text-sm flex-1 truncate">{selectedFile.name}</span>
                      <button type="button" onClick={() => setSelectedFile(null)}>
                        <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                      </button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full h-16 border-dashed flex gap-2"
                      onClick={() => fileInputRef.current?.click()}
                      data-testid="button-select-photo"
                    >
                      <Upload className="h-5 w-5 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Select photo from gallery</span>
                    </Button>
                  )}
                  {uploading && (
                    <div className="space-y-1">
                      <Progress value={uploadProgress} className="h-2" />
                      <p className="text-xs text-muted-foreground text-center">Uploading photo...</p>
                    </div>
                  )}
                </div>

                <div className="flex gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => navigate(`/sessions/${id}`)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1"
                    disabled={isPending}
                    data-testid="button-submit-defect"
                  >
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
