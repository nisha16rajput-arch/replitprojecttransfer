import { useEffect } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const CATEGORIES = [
  "Surface Defect",
  "Dimensional Defect",
  "Assembly Defect",
  "Functional Defect",
  "Cosmetic Defect",
  "Packaging Defect",
  "Material Defect",
  "Other",
];

const SEVERITY_CATEGORY_OPTIONS = ["V1+", "V1", "V2"] as const;

const SEVERITY_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

function getSeverityColor(n: number) {
  if (n >= 9) return "text-red-600";
  if (n >= 7) return "text-orange-500";
  if (n >= 4) return "text-amber-500";
  return "text-blue-500";
}

const schema = z.object({
  category: z.string().min(1, "Category is required"),
  severity: z.coerce.number().int().min(1).max(10),
  severityCategory: z.enum(["V1+", "V1", "V2"]),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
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
      severity: 5,
      severityCategory: "V2",
      quantity: 1,
      description: "",
    },
  });

  useEffect(() => {
    if (existingDefect) {
      form.reset({
        category: existingDefect.category,
        severity: existingDefect.severity,
        severityCategory: (existingDefect.severityCategory as "V1+" | "V1" | "V2") ?? "V2",
        quantity: existingDefect.quantity,
        description: existingDefect.description ?? "",
      });
    }
  }, [existingDefect, form]);

  const createDefect = useCreateDefectEntry({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListSessionDefectsQueryKey(id) });
        toast({ title: "Defect entry added" });
        navigate(`/sessions/${id}`);
      },
      onError: () => {
        toast({ title: "Failed to add defect", variant: "destructive" });
      },
    },
  });

  const updateDefect = useUpdateDefectEntry({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListSessionDefectsQueryKey(id) });
        toast({ title: "Defect entry updated" });
        navigate(`/sessions/${id}`);
      },
      onError: () => {
        toast({ title: "Failed to update defect", variant: "destructive" });
      },
    },
  });

  const onSubmit = (data: FormData) => {
    const body = {
      category: data.category,
      severity: data.severity,
      severityCategory: data.severityCategory,
      quantity: data.quantity,
      ...(data.description ? { description: data.description } : {}),
    };
    if (isEdit && defectId) {
      updateDefect.mutate({ id, defectId, data: body });
    } else {
      createDefect.mutate({ id, data: body });
    }
  };

  const isPending = createDefect.isPending || updateDefect.isPending;
  const watchedSeverity = form.watch("severity");

  return (
    <Layout>
      <div className="p-6 max-w-xl mx-auto w-full flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/sessions/${id}`)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {isEdit ? "Edit Defect" : "Add Defect"}
            </h1>
            {session && (
              <p className="text-muted-foreground text-sm font-mono mt-0.5">
                {session.barcode}
              </p>
            )}
          </div>
        </div>

        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <CardTitle className="text-lg">Defect Details</CardTitle>
            </div>
            <CardDescription>
              Select the defect category and describe what was found
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-category">
                            <SelectValue placeholder="Select defect category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {CATEGORIES.map((cat) => (
                            <SelectItem key={cat} value={cat}>
                              {cat}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="severity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          Severity *{" "}
                          <span className={`font-bold ${getSeverityColor(Number(watchedSeverity))}`}>
                            {watchedSeverity}/10
                          </span>
                        </FormLabel>
                        <Select
                          onValueChange={(val) => field.onChange(parseInt(val, 10))}
                          value={String(field.value)}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-severity">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {SEVERITY_NUMBERS.map((n) => (
                              <SelectItem key={n} value={String(n)}>
                                <span className={getSeverityColor(n)}>
                                  {n} — {n <= 3 ? "Minor" : n <= 6 ? "Moderate" : n <= 8 ? "Major" : "Critical"}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="severityCategory"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Severity Category *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-severity-category">
                              <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {SEVERITY_CATEGORY_OPTIONS.map((opt) => (
                              <SelectItem key={opt} value={opt}>
                                {opt}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantity *</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={1}
                          {...field}
                          data-testid="input-quantity"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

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
                      <FormMessage />
                    </FormItem>
                  )}
                />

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
                      : isEdit ? "Save Changes" : "Add Defect"}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
