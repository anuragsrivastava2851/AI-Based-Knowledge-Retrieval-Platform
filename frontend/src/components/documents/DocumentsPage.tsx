import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { FileSpreadsheet, FileText, FileType, FolderOpen, Loader2, Search, Trash2, UploadCloud, X } from "lucide-react";
import { useId, useMemo, useState, type DragEvent } from "react";
import { toast } from "sonner";

import { DomainPill, EmptyState, FadeUp, PageIntro, pageWrap } from "@/components/app/parts";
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
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ApiError, deleteDocument, listDocuments, uploadDocument } from "@/lib/api";
import { ACCEPTED_TYPES, isAcceptedFile } from "@/lib/documents";
import type { DocumentItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const ALL = "all";
const accept = ACCEPTED_TYPES.map((t) => `.${t}`).join(",");

/** The server's reason for a failed upload, in plain words. */
function errorDetail(err: unknown): string {
  if (!(err instanceof ApiError)) return "Can't reach the server. Check that the backend is running.";
  try {
    const body = JSON.parse(err.message) as { detail?: unknown };
    if (typeof body.detail === "string") return body.detail;
  } catch {
    // the response was not JSON
  }
  return `The server returned an error (${err.status}).`;
}

function TypeIcon({ type }: { type: string }) {
  const Icon = type === "csv" ? FileSpreadsheet : type === "docx" ? FileType : FileText;
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-app-violet-soft text-primary">
      <Icon className="size-4.5" aria-hidden="true" />
    </span>
  );
}

function UploadCard() {
  const queryClient = useQueryClient();
  const domainId = useId();
  const listId = useId();
  const [files, setFiles] = useState<File[]>([]);
  const [domain, setDomain] = useState("");
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const busy = progress !== null;

  // Reuse the documents list so the domain field can suggest names that already exist.
  const { data: existing } = useQuery({ queryKey: ["documents"], queryFn: () => listDocuments() });
  const knownDomains = useMemo(() => [...new Set((existing ?? []).map((d) => d.domain))].sort(), [existing]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const incoming = Array.from(list);
    const rejected = incoming.filter((f) => !isAcceptedFile(f.name));
    if (rejected.length) {
      toast.error(`${rejected.map((f) => f.name).join(", ")} can't be uploaded`, {
        description: "Only PDF, DOCX, TXT and CSV files are accepted.",
      });
    }
    setFiles((current) => {
      const names = new Set(current.map((f) => f.name));
      return [...current, ...incoming.filter((f) => isAcceptedFile(f.name) && !names.has(f.name))];
    });
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (!busy) addFiles(event.dataTransfer.files);
  }

  async function upload() {
    const name = domain.trim().toLowerCase();
    if (!name) {
      toast.error("Add a domain first", { description: "For example: hr, finance or python." });
      return;
    }
    const failed: File[] = [];
    let reason = "";
    setProgress({ done: 0, total: files.length });
    for (const file of files) {
      try {
        await uploadDocument(file, name);
      } catch (err) {
        failed.push(file);
        reason = errorDetail(err);
      }
      setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }
    await queryClient.invalidateQueries({ queryKey: ["documents"] });
    const ok = files.length - failed.length;
    if (ok > 0) toast.success(`${ok} ${ok === 1 ? "document" : "documents"} uploaded to ${name}`);
    if (failed.length) {
      toast.error(`${failed.length} ${failed.length === 1 ? "file" : "files"} could not be uploaded`, {
        description: `${reason} They are still in the list so you can try again.`,
      });
    }
    setFiles(failed);
    setProgress(null);
  }

  return (
    <FadeUp delay={0.05} className="card-app p-5 sm:p-6">
      <h3 className="text-lg font-bold tracking-tight">Upload documents</h3>
      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-app-border bg-app-violet-soft/40 px-4 py-9 text-center transition-colors hover:border-primary/60 focus-within:border-primary focus-within:ring-3 focus-within:ring-ring/25",
            dragging && "border-primary bg-app-violet-soft",
            busy && "pointer-events-none opacity-60",
          )}
        >
          <input
            type="file"
            multiple
            accept={accept}
            disabled={busy}
            className="sr-only"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <span className="grid size-12 place-items-center rounded-2xl bg-card text-primary shadow-soft">
            <UploadCloud className="size-6" aria-hidden="true" />
          </span>
          <span className="mt-3 text-base font-bold">Drag files here or click to browse</span>
          <span className="mt-1 text-sm text-muted-foreground">PDF, DOCX, TXT or CSV</span>
        </label>

        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor={domainId} className="text-sm font-semibold">
              Domain
            </label>
            <input
              id={domainId}
              list={listId}
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="e.g. hr, finance, python"
              autoCapitalize="none"
              disabled={busy}
              className="input-app mt-1.5"
            />
            <datalist id={listId}>
              {knownDomains.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
            <p className="mt-1.5 text-xs text-muted-foreground">Groups these files so questions can be asked per topic.</p>
          </div>
          <button
            type="button"
            onClick={() => void upload()}
            disabled={busy || files.length === 0}
            className="btn-violet mt-auto h-11 px-5 text-sm"
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <UploadCloud className="size-4" aria-hidden="true" />}
            {busy ? "Uploading…" : files.length > 1 ? `Upload ${files.length} files` : "Upload"}
          </button>
        </div>
      </div>

      {files.length > 0 && (
        <ul aria-label="Files to upload" className="mt-4 flex flex-wrap gap-2">
          {files.map((file) => (
            <li
              key={file.name}
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-app-border bg-card py-1 pr-1 pl-3 text-sm font-medium"
            >
              <span className="truncate">{file.name}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => setFiles((current) => current.filter((f) => f !== file))}
                aria-label={`Remove ${file.name}`}
                className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-app-violet-soft hover:text-foreground disabled:opacity-50"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {progress && (
        <div className="mt-4" role="status" aria-live="polite">
          <div className="mb-1.5 flex justify-between text-xs font-semibold text-muted-foreground">
            <span>
              Uploading {Math.min(progress.done + 1, progress.total)} of {progress.total}
            </span>
            <span>{Math.round((progress.done / progress.total) * 100)}%</span>
          </div>
          <Progress value={Math.max(6, (progress.done / progress.total) * 100)} aria-label="Upload progress" className="h-2" />
        </div>
      )}
    </FadeUp>
  );
}

export function DocumentsPage() {
  const queryClient = useQueryClient();
  const [domain, setDomain] = useState(ALL);
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<DocumentItem | null>(null);

  const { data, isPending, isError, refetch } = useQuery({ queryKey: ["documents"], queryFn: () => listDocuments() });
  const documents = useMemo(() => data ?? [], [data]);
  const domains = useMemo(() => [...new Set(documents.map((d) => d.domain))].sort(), [documents]);
  const rows = documents.filter(
    (d) => (domain === ALL || d.domain === domain) && d.filename.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const remove = useMutation({
    mutationFn: (doc: DocumentItem) => deleteDocument(doc.document_id),
    onSuccess: async (_, doc) => {
      toast.success(`${doc.filename} deleted`);
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: (_, doc) => toast.error(`Could not delete ${doc.filename}`, { description: "Please try again." }),
  });

  return (
    <div className={pageWrap}>
      <PageIntro
        title="Your"
        word="documents"
        text="Upload the files your answers should come from, group them by domain and remove the ones you no longer need."
      />
      <UploadCard />

      <FadeUp delay={0.1} className="card-app">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold tracking-tight">Indexed documents</h3>
            <p className="text-sm text-muted-foreground">
              {isPending ? "Loading…" : `${rows.length} of ${documents.length} shown`}
            </p>
          </div>
          <div className="relative sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by filename"
              aria-label="Search documents by filename"
              className="input-app pl-9"
            />
          </div>
          <Select value={domain} onValueChange={setDomain}>
            <SelectTrigger aria-label="Filter by domain" className="h-[2.625rem] rounded-xl border-app-border bg-card sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All domains</SelectItem>
              {domains.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="border-t border-app-border">
          {isPending ? (
            <div className="space-y-3 p-5 sm:p-6" role="status" aria-label="Loading documents">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-11 w-full rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <div className="p-5 text-center sm:p-6">
              <p className="text-sm text-muted-foreground">
                The document list could not be loaded. Check that the backend is running.
              </p>
              <button type="button" onClick={() => void refetch()} className="btn-outline mt-3 h-10 px-4 text-sm">
                Try again
              </button>
            </div>
          ) : rows.length === 0 ? (
            documents.length === 0 ? (
              <EmptyState icon={FolderOpen} title="No documents yet" text="Upload your first file above and it will appear here once it is indexed." />
            ) : (
              <EmptyState icon={Search} title="Nothing matches" text="Try a different filename or choose another domain." />
            )
          ) : (
            <Table className="min-w-[44rem]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 sm:pl-6">Filename</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Domain</TableHead>
                  <TableHead className="text-right">Chunks</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead className="pr-5 text-right sm:pr-6">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((doc) => (
                  <TableRow key={doc.document_id} className="hover:bg-app-violet-soft/40">
                    <TableCell className="pl-5 sm:pl-6">
                      <div className="flex items-center gap-3">
                        <TypeIcon type={doc.file_type} />
                        <span className="font-semibold">{doc.filename}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground uppercase">{doc.file_type}</TableCell>
                    <TableCell>
                      <DomainPill domain={doc.domain} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{doc.num_chunks}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {format(new Date(doc.uploaded_at), "d MMM yyyy")}
                    </TableCell>
                    <TableCell className="pr-5 text-right sm:pr-6">
                      <button
                        type="button"
                        onClick={() => setPending(doc)}
                        disabled={remove.isPending}
                        aria-label={`Delete ${doc.filename}`}
                        className="inline-grid size-9 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </FadeUp>

      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this document?</AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.filename} will be removed and answers will no longer draw on it. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (pending) remove.mutate(pending);
                setPending(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}