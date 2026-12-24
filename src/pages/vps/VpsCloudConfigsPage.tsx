import { useEffect, useMemo, useState } from "react";

import { FileText } from "@/components/animate-ui/icons/file-text";
import { Plus } from "@/components/animate-ui/icons/plus";
import { Search } from "@/components/animate-ui/icons/search";
import { Trash2 } from "@/components/animate-ui/icons/trash-2";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { CopyIconButton } from "../../components/atoms";
import { CloudConfigEditor } from "./CloudConfigEditor";
import {
  addVpsCloudConfig,
  checkYaml,
  CLOUD_CONFIG_EXAMPLE,
  deleteVpsCloudConfig,
  formatConfigDate,
  VPS_CLOUD_CONFIGS,
  type VpsCloudConfig,
} from "./vpsCloudConfigs";

/* ------------------------------------------------------------------ *
 * VPS → Cloud Configs — the account's cloud-init documents.
 *
 * Same shape as SSH Keys, and for the same reason: a config isn't
 * owned by a server, it's handed to one at create time and run on
 * first boot. So you keep the set here and choose from it there.
 * ------------------------------------------------------------------ */

export function VpsCloudConfigsPage() {
  const [configs, setConfigs] = useState<VpsCloudConfig[]>(() => [...VPS_CLOUD_CONFIGS]);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VpsCloudConfig | null>(null);
  const [query, setQuery] = useState("");

  /* Search covers the description as well as the name: six months on,
     "the one that installs nginx" is how you remember a config, not by
     whatever you called the file. */
  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      q
        ? configs.filter(
            (c) =>
              c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)
          )
        : configs,
    [configs, q]
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
            Cloud Configs
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
            cloud-init documents saved on your account, ready to run on a server&apos;s first
            boot.
          </p>
        </div>
        <Button
          variant="brand"
          onClick={() => setAddOpen(true)}
          className="h-9 shrink-0 gap-1.5 px-4 text-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} animateOnHover animateOnTap />
          Add Cloud Config
        </Button>
      </div>

      {configs.length > 0 && (
        <div className="mt-5 flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950">
          <Search className="h-4 w-4 shrink-0 text-zinc-400" animateOnHover />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search configs on this page"
            aria-label="Search cloud configs"
            className="min-w-0 flex-1 bg-transparent text-sm text-zinc-700 outline-none placeholder:text-zinc-400 dark:text-zinc-200 dark:placeholder:text-zinc-600"
          />
        </div>
      )}

      <Card className={visible.length > 0 ? "mt-4 p-0" : "mt-4"}>
        {visible.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((config) => (
                <TableRow key={config.id}>
                  <TableCell className="whitespace-nowrap font-medium text-zinc-900 dark:text-zinc-100">
                    {config.name}
                  </TableCell>
                  <TableCell className="max-w-[360px]">
                    <span className="block truncate text-zinc-500 dark:text-zinc-400">
                      {config.description || "—"}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                    {formatConfigDate(config.updatedAt)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                    {formatConfigDate(config.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <CopyIconButton value={config.content} label={config.name} />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${config.name}`}
                        onClick={() => setDeleteTarget(config)}
                        className="h-8 w-8 text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" animateOnHover animateOnTap />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : configs.length > 0 ? (
          /* Searched and found nothing — a different situation from
             having none, and it needs the query back, not an invitation
             to write one. */
          <div className="py-10 text-center">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              No config matches &ldquo;{query.trim()}&rdquo;
            </p>
            <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
              Try part of a name, or what the config sets up.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
              <FileText className="h-5 w-5 text-zinc-400" animateOnView />
            </span>
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                No cloud configs yet
              </p>
              <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                Write one to install packages, add users, or drop files on a new server
                automatically.
              </p>
            </div>
            <Button variant="brand" onClick={() => setAddOpen(true)} className="mt-1 h-9 text-sm">
              Add Cloud Config
            </Button>
          </div>
        )}
      </Card>

      <AddCloudConfigDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onAdd={(config) => setConfigs((prev) => [...prev, addVpsCloudConfig(config)])}
      />

      <ConfirmDialog
        open={deleteTarget != null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : "Delete cloud config?"}
        description="Servers already booted with this config keep what it did — this only stops it being offered for new ones."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => {
          if (deleteTarget) {
            deleteVpsCloudConfig(deleteTarget.id);
            setConfigs((prev) => prev.filter((c) => c.id !== deleteTarget.id));
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Add Cloud Config
 * ------------------------------------------------------------------ */

export function AddCloudConfigDialog({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (config: { name: string; description: string; content: string }) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");

  useEffect(() => {
    if (open) {
      setName("");
      setDescription("");
      setContent("");
    }
  }, [open]);

  const check = checkYaml(content);
  const valid = name.trim().length > 0 && content.trim().length > 0 && check.ok;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Add Cloud Config</DialogTitle>
          <DialogDescription>
            Saved to your account, to run on a server&apos;s first boot.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="cloud-config-name" className="text-zinc-900 dark:text-zinc-100">
              Name <span className="text-red-500">*</span>
            </Label>
            <Input
              id="cloud-config-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. nginx-web-server"
              className="mt-2"
            />
          </div>

          <div>
            <div className="flex items-end justify-between gap-3">
              <Label htmlFor="cloud-config-content" className="text-zinc-900 dark:text-zinc-100">
                Content <span className="text-red-500">*</span>
              </Label>
              {/* A blank YAML box is the hardest thing in this dialog.
                  The example is a working config, not a snippet, so the
                  fastest path is to load it and edit two lines. */}
              <Button
                type="button"
                variant="outline"
                onClick={() => setContent(CLOUD_CONFIG_EXAMPLE)}
                className="h-7 gap-1.5 px-2.5 text-[12px]"
              >
                <FileText className="h-3.5 w-3.5" animateOnHover />
                Use example
              </Button>
            </div>
            <div className="mt-2">
              <CloudConfigEditor id="cloud-config-content" value={content} onChange={setContent} />
            </div>
          </div>

          <div>
            <Label htmlFor="cloud-config-description" className="text-zinc-900 dark:text-zinc-100">
              Description
            </Label>
            <Textarea
              id="cloud-config-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What it sets up"
              rows={2}
              className="mt-2"
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="outline" className="h-9 text-sm">
              Cancel
            </Button>
          </DialogClose>
          <Button
            variant="brand"
            disabled={!valid}
            onClick={() => {
              onAdd({ name: name.trim(), description: description.trim(), content });
              onOpenChange(false);
            }}
            className="h-9 text-sm"
          >
            Add Config
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
