import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { useCreateSession, getListSessionsQueryKey } from "@workspace/api-client-react";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ScanBarcode, ArrowLeft, Keyboard } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const schema = z.object({
  barcode: z.string().min(1, "Barcode is required"),
  location: z.string().optional(),
  operatorName: z.string().optional(),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function NewSession() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      barcode: "",
      location: "",
      operatorName: "",
      notes: "",
    },
  });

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
        ...(data.location ? { location: data.location } : {}),
        ...(data.operatorName ? { operatorName: data.operatorName } : {}),
        ...(data.notes ? { notes: data.notes } : {}),
      },
    });
  };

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

        {/* Barcode input hero card */}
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Location</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="e.g. Line A - Station 1"
                            data-testid="input-location"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="operatorName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Operator Name</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="e.g. John Smith"
                            data-testid="input-operator"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          placeholder="Additional observations..."
                          rows={3}
                          data-testid="input-notes"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  className="w-full h-12 text-base font-semibold gap-2 shadow-sm"
                  disabled={createSession.isPending}
                  data-testid="button-create-session"
                >
                  <ScanBarcode className="h-5 w-5" />
                  {createSession.isPending ? "Creating..." : "Create Session & Log Defects"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
