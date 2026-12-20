import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Film,
  GripVertical,
  Info,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { Badge, Button, Card, cn } from '@royal-cars/ui';
import { resolveAssetUrl } from '../lib/api';
import type { CarSpinFrame } from '../lib/types';

export interface PendingSpinFrame {
  id: string;
  file: File;
  previewUrl: string;
}

export interface Spin360UploadCardProps {
  isEdit: boolean;
  spinFrames: CarSpinFrame[];
  pendingFrames: PendingSpinFrame[];
  modelGlbUrl: string | null;
  pendingVideo: File | null;
  pendingGlb: File | null;
  uploadingFrames: boolean;
  uploadingVideo: boolean;
  uploadingModel: boolean;
  onUploadFrames: (files: File[], mode: 'replace' | 'append') => void;
  onReorderFrames: (frameIds: string[]) => void;
  onReorderPendingFrames: (next: PendingSpinFrame[]) => void;
  onDeleteAllFrames: () => void;
  onUploadVideo: (file: File) => void;
  onUploadModel: (file: File) => void;
  onDeleteModel: () => void;
}

export const Spin360UploadCard: React.FC<Spin360UploadCardProps> = ({
  isEdit,
  spinFrames,
  pendingFrames,
  modelGlbUrl,
  pendingVideo,
  pendingGlb,
  uploadingFrames,
  uploadingVideo,
  uploadingModel,
  onUploadFrames,
  onReorderFrames,
  onReorderPendingFrames,
  onDeleteAllFrames,
  onUploadVideo,
  onUploadModel,
  onDeleteModel,
}) => {
  const [previewIdx, setPreviewIdx] = React.useState(0);
  const [dragIdx, setDragIdx] = React.useState<number | null>(null);
  const [dropActive, setDropActive] = React.useState(false);

  const displayFrames = isEdit
    ? spinFrames.map((f) => ({
        id: f.id,
        url: resolveAssetUrl(f.urlSmall || f.url),
      }))
    : pendingFrames.map((p) => ({
        id: p.id,
        url: p.previewUrl,
      }));

  const frameCount = pendingVideo ? 36 : displayFrames.length;
  React.useEffect(() => {
    if (previewIdx >= displayFrames.length && displayFrames.length > 0) {
      setPreviewIdx(0);
    }
  }, [displayFrames.length, previewIdx]);

  const moveFrame = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= displayFrames.length) return;
    if (isEdit) {
      const next = [...spinFrames];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      onReorderFrames(next.map((f) => f.id));
    } else {
      const next = [...pendingFrames];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      onReorderPendingFrames(next);
    }
  };

  const activePreview = displayFrames[previewIdx] ?? displayFrames[0];
  const hasModel = Boolean(modelGlbUrl || pendingGlb);

  return (
    <Card padding="md" className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-2 border-b border-outline-variant pb-2.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-display text-base font-extrabold text-on-surface flex items-center gap-1.5">
              <RotateCw className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>360° View</span>
            </h2>
            {frameCount > 0 ? (
              <Badge variant="available" size="sm">
                {frameCount} frames &middot; 360° ready
              </Badge>
            ) : (
              <Badge variant="contacted" size="sm">
                Tier 3 Photos Fallback
              </Badge>
            )}
            {hasModel && (
              <Badge variant="t-board" size="sm">
                3D GLB ready
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {pendingVideo
              ? `Queued video (${pendingVideo.name}) — extracts 36 frames on save`
              : frameCount > 0
                ? `${frameCount} ${frameCount === 1 ? 'frame' : 'frames'} · drag thumbnails or slider to test rotation`
                : 'Upload 24–36 walkaround photos or a walkaround video'}
          </p>
        </div>

        {(displayFrames.length > 0 || pendingVideo) && (
          <Button
            type="button"
            variant="danger-soft"
            size="sm"
            onClick={onDeleteAllFrames}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
          >
            Clear
          </Button>
        )}
      </div>

      {/* How-to-shoot Tip */}
      <div className="rounded-btn bg-own-board-bg/65 border border-outline-variant px-3 py-2 flex items-start gap-2 text-[11px] text-on-surface">
        <Info className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>How to shoot:</strong> Walk around the car in a full circle at the
          same distance and height, 24 to 36 photos, even lighting, car centred,
          doors closed.
        </span>
      </div>

      {/* Drop Zone for Walkaround Frames */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDropActive(true);
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDropActive(false);
          const dropped = Array.from(e.dataTransfer.files).filter((f) =>
            f.type.startsWith('image/')
          );
          if (dropped.length > 0) {
            onUploadFrames(dropped, displayFrames.length > 0 ? 'append' : 'replace');
          }
        }}
        className={cn(
          'cursor-pointer rounded-card border border-dashed p-4 text-center flex flex-col items-center gap-1.5 transition-colors',
          dropActive
            ? 'border-primary bg-own-board-bg/80'
            : 'border-outline-variant bg-surface-container/50 hover:bg-surface-container'
        )}
      >
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            e.target.value = '';
            if (list.length > 0) {
              onUploadFrames(list, displayFrames.length > 0 ? 'append' : 'replace');
            }
          }}
          className="sr-only"
        />
        <Upload className="h-5 w-5 text-primary" aria-hidden="true" />
        <span className="text-xs font-semibold text-on-surface">
          {uploadingFrames
            ? 'Processing walkaround frames...'
            : 'Drop 24–36 walkaround photos or click to select'}
        </span>
        <span className="text-[11px] text-on-surface-variant">
          Sorted naturally by filename (JPG, PNG, WebP · 800w + 1600w WebP)
        </span>
      </label>

      {/* Live Mini-Preview & Rotation Slider */}
      {displayFrames.length > 0 && activePreview && (
        <div className="rounded-card border border-outline-variant bg-surface-container/40 p-2.5 flex flex-col gap-2">
          <div className="aspect-[16/10] w-full rounded-btn overflow-hidden bg-surface-card border border-outline-variant flex items-center justify-center">
            <img
              src={activePreview.url}
              alt={`360 preview frame ${previewIdx + 1}`}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="flex items-center gap-2.5 px-1">
            <span className="font-mono text-[11px] font-bold text-primary tabular-nums whitespace-nowrap">
              Frame {previewIdx + 1}/{displayFrames.length}
            </span>
            <input
              type="range"
              min={0}
              max={displayFrames.length - 1}
              value={previewIdx}
              aria-label="Test 360 degree frame rotation"
              onChange={(e) => setPreviewIdx(Number(e.target.value))}
              className="flex-1 accent-[#002046] cursor-pointer"
            />
          </div>

          {/* Drag-to-reorder Compact Frame Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto rc-scrollbar-none py-1">
            {displayFrames.map((f, idx) => (
              <div
                key={f.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null) {
                    moveFrame(dragIdx, idx);
                    setDragIdx(null);
                  }
                }}
                onClick={() => setPreviewIdx(idx)}
                className={cn(
                  'relative shrink-0 w-16 rounded-btn border bg-surface-card overflow-hidden cursor-pointer',
                  idx === previewIdx ? 'border-primary ring-2 ring-primary/40' : 'border-outline-variant',
                  dragIdx === idx && 'opacity-50'
                )}
              >
                <div className="aspect-[4/3] w-full">
                  <img
                    src={f.url}
                    alt={`Spin frame ${idx + 1}`}
                    className="h-full w-full object-contain bg-surface-container"
                  />
                </div>
                <span className="absolute top-0.5 left-0.5 rounded bg-black/65 px-1 text-[9px] font-mono font-bold text-white">
                  {idx + 1}
                </span>
                <GripVertical
                  className="hidden lg:block absolute top-0.5 right-0.5 h-3 w-3 text-white drop-shadow"
                  aria-hidden="true"
                />
                <div className="flex items-center justify-between px-0.5 py-0.5 border-t border-outline-variant bg-surface-card">
                  <button
                    type="button"
                    disabled={idx === 0}
                    aria-label={`Move spin frame ${idx + 1} left`}
                    onClick={(e) => {
                      e.stopPropagation();
                      moveFrame(idx, idx - 1);
                    }}
                    className="p-0.5 rounded hover:bg-surface-container disabled:opacity-30"
                  >
                    <ArrowLeft className="h-2.5 w-2.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === displayFrames.length - 1}
                    aria-label={`Move spin frame ${idx + 1} right`}
                    onClick={(e) => {
                      e.stopPropagation();
                      moveFrame(idx, idx + 1);
                    }}
                    className="p-0.5 rounded hover:bg-surface-container disabled:opacity-30"
                  >
                    <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Alternative Uploads: Walkaround Video & Optional .GLB 3D Model */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <label className="cursor-pointer rounded-btn border border-outline-variant bg-surface-card hover:bg-surface-container p-2.5 flex items-center gap-2.5 transition-colors">
          <input
            type="file"
            accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) onUploadVideo(file);
            }}
            className="sr-only"
          />
          <Film className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-on-surface truncate">
              {uploadingVideo ? 'Extracting 36 frames...' : 'Upload walkaround video instead'}
            </p>
            <p className="text-[10px] text-on-surface-variant truncate">
              MP4/MOV 10–20s &rarr; auto 36 frames
            </p>
          </div>
        </label>

        <div className="rounded-btn border border-outline-variant bg-surface-card p-2.5 flex items-center justify-between gap-2">
          <label className="cursor-pointer flex items-center gap-2.5 min-w-0 flex-1">
            <input
              type="file"
              accept=".glb,model/gltf-binary"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onUploadModel(file);
              }}
              className="sr-only"
            />
            <Box className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-on-surface truncate">
                {uploadingModel
                  ? 'Uploading GLB...'
                  : hasModel
                    ? pendingGlb
                      ? `GLB: ${pendingGlb.name}`
                      : 'Replace 3D model (.glb)'
                    : 'Upload 3D model (.glb)'}
              </p>
              <p className="text-[10px] text-on-surface-variant truncate">
                Optional Polycam/Luma GLB (&le;50 MB)
              </p>
            </div>
          </label>
          {hasModel && (
            <button
              type="button"
              onClick={onDeleteModel}
              aria-label="Remove 3D model"
              className="p-1.5 rounded text-error hover:bg-error-container shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </Card>
  );
};
