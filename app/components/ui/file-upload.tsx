"use client"

import * as React from "react"
import { FileIcon, ImageIcon, UploadCloud, X } from "lucide-react"
import { cn } from "@/app/lib/utils"
import { Button } from "@/app/components/ui/button"

type FileUploadProps = {
  accept?: string
  multiple?: boolean
  disabled?: boolean
  loading?: boolean
  label?: string
  description?: string
  buttonLabel?: string
  className?: string
  valueLabel?: string | null
  onFiles: (files: File[]) => void
  onClear?: () => void
  inputRef?: React.RefObject<HTMLInputElement | null>
}

function formatBytes(bytes: number) {
  if (!bytes) return ""
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function FileUpload({
  accept,
  multiple = false,
  disabled = false,
  loading = false,
  label = "Upload a file",
  description,
  buttonLabel = "Choose file",
  className,
  valueLabel,
  onFiles,
  onClear,
  inputRef,
}: FileUploadProps) {
  const localRef = React.useRef<HTMLInputElement>(null)
  const ref = inputRef ?? localRef
  const [isDragging, setIsDragging] = React.useState(false)
  const [selectedName, setSelectedName] = React.useState<string | null>(null)
  const [selectedSize, setSelectedSize] = React.useState<number | null>(null)

  const isImage = Boolean(accept?.includes("image"))
  const isBusy = disabled || loading

  const handleFiles = (files: FileList | File[] | null) => {
    if (!files) return
    const list = Array.from(files)
    if (!list.length) return
    setSelectedName(list.length === 1 ? list[0].name : `${list.length} files selected`)
    setSelectedSize(list.length === 1 ? list[0].size : null)
    onFiles(list)
    if (ref.current) ref.current.value = ""
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div
        onDragEnter={(e) => {
          e.preventDefault()
          if (!isBusy) setIsDragging(true)
        }}
        onDragOver={(e) => {
          e.preventDefault()
          if (!isBusy) setIsDragging(true)
        }}
        onDragLeave={(e) => {
          e.preventDefault()
          setIsDragging(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragging(false)
          if (isBusy) return
          handleFiles(e.dataTransfer.files)
        }}
        className={cn(
          "relative flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed px-4 py-6 text-center transition-all",
          isDragging
            ? "border-indigo-400 bg-indigo-50/80 shadow-sm"
            : "border-slate-300 bg-gradient-to-b from-slate-50 to-white hover:border-indigo-300 hover:bg-indigo-50/40",
          isBusy && "cursor-not-allowed opacity-60"
        )}
      >
        <div
          className={cn(
            "flex h-11 w-11 items-center justify-center rounded-2xl border shadow-sm",
            isDragging
              ? "border-indigo-200 bg-white text-indigo-600"
              : "border-slate-200 bg-white text-slate-500"
          )}
        >
          {isImage ? <ImageIcon className="h-5 w-5" /> : <UploadCloud className="h-5 w-5" />}
        </div>

        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-900">{label}</p>
          {description ? (
            <p className="text-xs text-slate-500">{description}</p>
          ) : (
            <p className="text-xs text-slate-500">Drag and drop, or browse from your device</p>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isBusy}
          className="rounded-xl"
          onClick={() => ref.current?.click()}
        >
          {loading ? "Uploading..." : buttonLabel}
        </Button>

        <input
          ref={ref}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={isBusy}
          className="sr-only"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {(valueLabel || selectedName) && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm">
          <div className="flex min-w-0 items-center gap-2">
            <FileIcon className="h-4 w-4 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-800">
                {valueLabel || selectedName}
              </p>
              {selectedSize != null ? (
                <p className="text-xs text-slate-500">{formatBytes(selectedSize)}</p>
              ) : null}
            </div>
          </div>
          {onClear ? (
            <button
              type="button"
              onClick={() => {
                setSelectedName(null)
                setSelectedSize(null)
                onClear()
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              aria-label="Clear file"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}
