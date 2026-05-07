import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { useCreateSession, useListSessions, getListSessionsQueryKey } from "@workspace/api-client-react";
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
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScanBarcode, ArrowLeft, Keyboard, Users, PlusCircle, AlertCircle, ArrowRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

const schema = z.object({
  barcode: z.string().min(1, "Barcode is required"),
  operatorName: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function NewSession() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [debouncedBarcode, setDebouncedBarcode] = useState("");

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      barcode: "",
      operatorName: "",
    },
  });

  const barcodeValue = form.watch("barcode");

  // Debounce barcode input by 350ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedBarcode(barcodeValue.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [barcodeValue]);

  // Look up existing sessions with this barcode
  const { data: searchResults, isFetching: isLooking } = useListSessions(
    { params: { search: debouncedBarcode } },
    {
      query: {
        enabled: debouncedBarcode.length > 0,
        queryKey: getListSessionsQueryKey({ search: debouncedBarcode }),
      },
    }
  );

  // Find exact barcode match (case-insensitive)
  const existingSession = searchResults?.find(
    (s) => s.barcode.toLowerCase() === debouncedBarcode.toLowerCase()
  );

  const createSession = useCreateSession({
    mutation: {
      onSuccess: (session) => {
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        toast({ title: "Session created", description: `Barcode: ${session.barcode}` });
        navigate(`/sessions/${session.id}`);
      },
      onError: () => {
        toast({ title: "Failed to create session", variant: "destructive" });
      },
    },
  });

  const onSubmit = (data: FormData) => {
    createSession.mutate({
      data: {
        barcode: data.barcode,
        ...(data.operatorName ? { operatorName: data.operatorName } : {}),
      },
    });
  };

  const showLookup = debouncedBarcode.length > 0 && !isLooking;
  const showFound = showLookup && !!existingSession;
  const showNotFound = showLookup && !existingSession && debouncedBarcode === barcodeValue.trim();

  return (
    <Layout>
      <div className="p-6 max-w-2xl mx-auto w-full flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => history.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">New Defect Scan</h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              Scan or enter a barcode to start logging defects
            </p>
          </div>
        </div>

        {/* Barcode input card */}
        <Card className="border-2 border-primary/20 shadow-md bg-gradient-to-br from-primary/5 to-background">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <ScanBarcode className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Barcode / Card ID</CardTitle>
                <CardDescription className="flex items-center gap-1 mt-0.5">
                  <Keyboard className="h-3.5 w-3.5" />
                  Scan with a barcode scanner or type manually
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <FormField
                  control={form.control}
                  name="barcode"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="e.g. BC-2024-001"
                          className="text-2xl font-mono font-bold h-14 tracking-widest text-center border-2 focus-visible:ring-primary"
                          autoFocus
                          autoComplete="off"
                          data-testid="input-barcode"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Existing session found — join prompt */}
                {showFound && existingSession && (
                  <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-4 flex flex-col gap-3">
                    <div className="flex items-start gap-3">
                      <Users className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-amber-900 text-sm">
                          Session already exists for this barcode
                        </p>
                        <p className="text-amber-700 text-xs mt-0.5">
                          Started {format(new Date(existingSession.scannedAt), "MMM d 'at' h:mm a")}
                          {existingSession.operatorName && ` · ${existingSession.operatorName}`}
                        </p>
                        <div className="flex gap-3 mt-1 text-xs text-amber-700 font-medium">
                          <span>{existingSession.defectCount} defect{existingSession.defectCount !== 1 ? "s" : ""}</span>
                          <span>·</span>
                          <span>{existingSession.photoCount} photo{existingSession.photoCount !== 1 ? "s" : ""}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        className="flex-1 gap-2 bg-amber-600 hover:bg-amber-700 text-white"
                        onClick={() => navigate(`/sessions/${existingSession.id}`)}
                      >
                        <ArrowRight className="h-4 w-4" />
                        Join & Add Defects
                      </Button>
                    </div>
                    <div className="border-t border-amber-200 pt-3">
                      <p className="text-xs text-amber-700 mb-2 flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Or start a separate session for this barcode:
                      </p>
                      <FormField
                        control={form.control}
                        name="operatorName"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <Input
                                {...field}
                                placeholder="Your operator name (optional)"
                                className="text-sm h-9"
                                data-testid="input-operator"
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <Button
                        type="submit"
                        variant="outline"
                        className="w-full mt-2 gap-2 border-amber-300 text-amber-800 hover:bg-amber-100"
                        disabled={createSession.isPending}
                      >
                        <PlusCircle className="h-4 w-4" />
                        {createSession.isPending ? "Creating..." : "Create New Session"}
                      </Button>
                    </div>
                  </div>
                )}

                {/* No existing session — normal create form */}
                {(showNotFound || debouncedBarcode.length === 0) && (
                  <>
                    <FormField
                      control={form.control}
                      name="operatorName"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="Operator name (optional)"
                              data-testid="input-operator"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button
                      type="submit"
                      className="w-full h-12 text-base font-semibold gap-2 shadow-sm"
                      disabled={createSession.isPending || isLooking}
                      data-testid="button-create-session"
                    >
                      <ScanBarcode className="h-5 w-5" />
                      {createSession.isPending
                        ? "Creating..."
                        : isLooking
                        ? "Checking barcode..."
                        : "Create Session & Log Defects"}
                    </Button>
                  </>
                )}
              </form>
            </Form>
          </CardContent>
        </Card>

        {/* Info card about multi-user feature */}
        <div className="flex items-start gap-2 text-sm text-muted-foreground px-1">
          <Users className="h-4 w-4 mt-0.5 shrink-0" />
          <p>
            Multiple operators can scan the same barcode to add defects to the same session together.
          </p>
        </div>
      </div>
    </Layout>
  );
}
